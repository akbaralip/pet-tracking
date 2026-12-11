import io
import shutil
import tempfile
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .models import (
    ChainColor,
    ChainModel,
    LocketDesign,
    Material,
    Product,
    ProductCategory,
    ProductCustomization,
    ProductVariant,
    SizeOption,
)
from .services import (
    InsufficientStockError,
    confirm_variant_stock_deduction,
    release_variant_stock,
    reserve_variant_stock,
)
from .validators import validate_image_or_svg_file

User = get_user_model()


def create_test_png(name='dog.png', color='gold'):
    buf = io.BytesIO()
    img = Image.new('RGB', (60, 60), color=color)
    img.save(buf, format='PNG')
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type='image/png')


class ShopCatalogPricingAndSecurityTests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp()
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media)
        self.media_override.enable()

        self.user1 = User.objects.create_user(
            email='shopper1@example.com',
            password='Password123!',
            first_name='Mia',
            last_name='Walker',
        )
        self.user2 = User.objects.create_user(
            email='shopper2@example.com',
            password='Password123!',
            first_name='Leo',
            last_name='Chen',
        )

        call_command('seed_shop')

        self.product = Product.objects.get(slug='sovereign-cuban-pet-chain')
        self.gold = ChainColor.objects.get(slug='gold')
        self.cuban = ChainModel.objects.get(slug='cuban-link')
        self.qr_locket = LocketDesign.objects.get(slug='qr-locket')
        self.steel = Material.objects.get(slug='stainless-steel')
        self.titanium = Material.objects.get(slug='titanium-alloy')
        self.size_m = SizeOption.objects.get(code='M')

    def tearDown(self):
        self.media_override.disable()
        shutil.rmtree(self.temp_media, ignore_errors=True)

    def test_seed_shop_is_idempotent(self):
        product_count_before = Product.objects.count()
        variant_count_before = ProductVariant.objects.count()
        category_count_before = ProductCategory.objects.count()

        call_command('seed_shop')

        self.assertEqual(Product.objects.count(), product_count_before)
        self.assertEqual(ProductVariant.objects.count(), variant_count_before)
        self.assertEqual(ProductCategory.objects.count(), category_count_before)

    def test_catalog_search_filters_and_sorting(self):
        list_url = reverse('shop:product-list')

        # Search by chain model name
        res_search = self.client.get(list_url, {'search': 'Cuban'})
        self.assertEqual(res_search.status_code, status.HTTP_200_OK)
        slugs = [item['slug'] for item in res_search.data['results']]
        self.assertIn('sovereign-cuban-pet-chain', slugs)

        # Filter by category & customizable
        res_cat = self.client.get(list_url, {'category': 'qr-lockets', 'customizable': 'true'})
        self.assertEqual(res_cat.status_code, status.HTTP_200_OK)
        self.assertTrue(
            all(item['category']['slug'] == 'qr-lockets' and item['is_customizable'] for item in res_cat.data['results'])
        )

        # Sort price_asc
        res_sort = self.client.get(list_url, {'sort': 'price_asc'})
        self.assertEqual(res_sort.status_code, status.HTTP_200_OK)
        prices = [Decimal(item['base_price']) for item in res_sort.data['results']]
        self.assertEqual(prices, sorted(prices))

        # Combined filters: color + material + size + price range + in_stock + pagination
        res_combo = self.client.get(
            list_url,
            {
                'color': 'gold',
                'material': 'stainless-steel',
                'size': 'M',
                'min_price': '30',
                'max_price': '55',
                'in_stock': 'true',
                'sort': 'popular',
                'page': 1,
                'page_size': 2,
            },
        )
        self.assertEqual(res_combo.status_code, status.HTTP_200_OK)
        self.assertLessEqual(len(res_combo.data['results']), 2)
        self.assertGreaterEqual(res_combo.data['count'], 1)

        # Categories & filters meta endpoints
        cats_res = self.client.get(reverse('shop:category-list'))
        self.assertEqual(cats_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(cats_res.data), 6)

        meta_res = self.client.get(reverse('shop:filters-meta'))
        self.assertEqual(meta_res.status_code, status.HTTP_200_OK)
        self.assertIn('colors', meta_res.data)
        self.assertIn('materials', meta_res.data)
        self.assertIn('sizes', meta_res.data)
        self.assertIn('price_range', meta_res.data)

    def test_server_side_price_calculation_and_validation(self):
        calc_url = reverse('shop:product-calculate-price', kwargs={'slug': self.product.slug})
        payload = {
            'color_id': str(self.gold.id),
            'chain_model_id': str(self.cuban.id),
            'locket_design_id': str(self.qr_locket.id),
            'material_id': str(self.titanium.id),
            'size_id': str(self.size_m.id),
            'engraving_pet_name': 'Buddy',
            'quantity': 2,
            # Client-tampered prices must be ignored
            'unit_price': '1.00',
            'total_price': '2.00',
        }
        res = self.client.post(calc_url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        expected_unit = (
            self.product.base_price
            + self.gold.additional_price
            + self.cuban.additional_price
            + self.qr_locket.additional_price
            + self.qr_locket.engraving_price
            + self.titanium.additional_price
            + self.size_m.additional_price
        )
        self.assertEqual(Decimal(res.data['unit_price']), expected_unit)
        self.assertEqual(Decimal(res.data['total_price']), expected_unit * 2)
        self.assertTrue(res.data['is_qr_enabled'])

        # Rejects engraving exceeding locket limit
        res_too_long = self.client.post(
            calc_url,
            {
                'locket_design_id': str(self.qr_locket.id),
                'engraving_pet_name': 'A' * 35,
            },
            format='json',
        )
        self.assertEqual(res_too_long.status_code, status.HTTP_400_BAD_REQUEST)

    def test_stock_reservation_prevents_double_allocation(self):
        variant = ProductVariant.objects.filter(
            product=self.product,
            color=self.gold,
            material=self.steel,
            size=self.size_m,
        ).first()
        self.assertIsNotNone(variant)
        variant.stock_quantity = 3
        variant.reserved_quantity = 0
        variant.save()

        reserve_variant_stock(variant.id, 2)
        variant.refresh_from_db()
        self.assertEqual(variant.available_stock, 1)

        with self.assertRaises(InsufficientStockError):
            reserve_variant_stock(variant.id, 2)

        confirm_variant_stock_deduction(variant.id, 2)
        variant.refresh_from_db()
        self.assertEqual(variant.stock_quantity, 1)
        self.assertEqual(variant.reserved_quantity, 0)

        reserve_variant_stock(variant.id, 1)
        release_variant_stock(variant.id, 1)
        variant.refresh_from_db()
        self.assertEqual(variant.available_stock, 1)

    def test_private_customization_access_control(self):
        url = reverse('shop:customization-list')
        self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.user1)
        res = self.client.post(
            url,
            {
                'product_id': str(self.product.id),
                'color_id': str(self.gold.id),
                'chain_model_id': str(self.cuban.id),
                'locket_design_id': str(self.qr_locket.id),
                'material_id': str(self.steel.id),
                'size_id': str(self.size_m.id),
                'engraving_pet_name': 'Bella',
                'try_on_source_image': create_test_png('bella_src.png', 'orange'),
                'try_on_preview_image': create_test_png('bella_prev.png', 'yellow'),
            },
            format='multipart',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        cust_id = res.data['id']

        # Other user cannot read or access user1's customization/pet try-on image
        self.client.force_authenticate(user=self.user2)
        detail_url = reverse('shop:customization-detail', kwargs={'pk': cust_id})
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(len(self.client.get(url).data), 0)

        # User1 can PATCH customization and tampered price is recalculated server-side
        self.client.force_authenticate(user=self.user1)
        patch_res = self.client.patch(
            detail_url,
            {
                'material_id': str(self.titanium.id),
                'engraving_text': 'Call Mom',
                'calculated_price': '0.01',
            },
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertGreater(Decimal(patch_res.data['calculated_price']), Decimal(res.data['calculated_price']))

        # Updating only try_on_preview_image + try_on_transform via multipart preserves try_on_source_image
        source_name_before = patch_res.data['try_on_source_image']
        patch_tryon = self.client.patch(
            detail_url,
            {
                'try_on_preview_image': create_test_png('bella_prev_v2.png', 'green'),
                'try_on_transform': '{"photoZoom":1.2,"chain":{"x":0.5,"y":0.6,"scale":0.5,"rotation":5,"visible":true},"locket":{"x":0.5,"y":0.7,"scale":0.25,"rotation":0,"visible":true}}',
            },
            format='multipart',
        )
        self.assertEqual(patch_tryon.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_tryon.data['try_on_source_image'], source_name_before)
        self.assertEqual(patch_tryon.data['try_on_transform']['photoZoom'], 1.2)

    def test_invalid_combinations_out_of_stock_and_qr_pool_checks(self):
        calc_url = reverse('shop:product-calculate-price', kwargs={'slug': self.product.slug})
        black = ChainColor.objects.get(slug='black')
        brass = Material.objects.get(slug='brass-alloy')
        size_xl = SizeOption.objects.get(code='XL')

        # Sample out-of-stock variant combination (Black + Brass Alloy + XL)
        oos_res = self.client.post(
            calc_url,
            {
                'color_id': str(black.id),
                'material_id': str(brass.id),
                'size_id': str(size_xl.id),
            },
            format='json',
        )
        self.assertEqual(oos_res.status_code, status.HTTP_200_OK)
        self.assertFalse(oos_res.data['in_stock'])
        self.assertIn('out of stock', oos_res.data['unavailable_reason'].lower())

        # Invalid option not supported by Guardian QR Tag (Cuban Link chain not in available_chain_models)
        tag_product = Product.objects.get(slug='guardian-qr-shield-pet-tag')
        tag_calc_url = reverse('shop:product-calculate-price', kwargs={'slug': tag_product.slug})
        invalid_opt = self.client.post(
            tag_calc_url,
            {'chain_model_id': str(self.cuban.id)},
            format='json',
        )
        self.assertEqual(invalid_opt.status_code, status.HTTP_400_BAD_REQUEST)

        # Engraving rejected if locket has supports_engraving=False
        self.qr_locket.supports_engraving = False
        self.qr_locket.save()
        no_eng = self.client.post(
            calc_url,
            {
                'locket_design_id': str(self.qr_locket.id),
                'engraving_pet_name': 'Rex',
            },
            format='json',
        )
        self.assertEqual(no_eng.status_code, status.HTTP_400_BAD_REQUEST)

        # QR pool readiness check integrated with QRCodeTag
        qr_res = self.client.post(
            calc_url,
            {
                'color_id': str(self.gold.id),
                'material_id': str(self.steel.id),
                'size_id': str(self.size_m.id),
                'locket_design_id': str(self.qr_locket.id),
            },
            format='json',
        )
        self.assertEqual(qr_res.status_code, status.HTTP_200_OK)
        self.assertTrue(qr_res.data['is_qr_enabled'])
        self.assertTrue(qr_res.data['qr_in_stock'])
        self.assertGreaterEqual(qr_res.data['qr_available_count'], 1)

    def test_svg_xss_validator_rejects_script(self):
        bad_svg = ContentFile(b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', name='bad.svg')
        with self.assertRaises(ValidationError):
            validate_image_or_svg_file(bad_svg)
