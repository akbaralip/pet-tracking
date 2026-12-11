from decimal import Decimal
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.shop.models import (
    ChainColor,
    ChainModel,
    LocketDesign,
    Material,
    Product,
    ProductCustomization,
    SizeOption,
)
from apps.shop.tests import create_test_png

User = get_user_model()


class ShoppingCartAPITests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp()
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media)
        self.media_override.enable()

        self.user1 = User.objects.create_user(
            email='cart_user1@example.com',
            password='Password123!',
            first_name='Clara',
            last_name='Kent',
        )
        self.user2 = User.objects.create_user(
            email='cart_user2@example.com',
            password='Password123!',
            first_name='Dan',
            last_name='Vega',
        )

        call_command('seed_shop')

        self.product = Product.objects.get(slug='sovereign-cuban-pet-chain')
        self.gold = ChainColor.objects.get(slug='gold')
        self.silver = ChainColor.objects.get(slug='silver')
        self.cuban = ChainModel.objects.get(slug='cuban-link')
        self.rope = ChainModel.objects.get(slug='rope-chain')
        self.qr_locket = LocketDesign.objects.get(slug='qr-locket')
        self.steel = Material.objects.get(slug='stainless-steel')
        self.size_m = SizeOption.objects.get(code='M')

        self.cart_url = reverse('orders:cart-detail')
        self.add_url = reverse('orders:cart-item-add')

    def tearDown(self):
        self.media_override.disable()
        shutil.rmtree(self.temp_media, ignore_errors=True)

    def test_unauthenticated_cart_rejected(self):
        self.assertEqual(self.client.get(self.cart_url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post(self.add_url, {}).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_distinct_configurations_stay_separate_and_prices_validated_server_side(self):
        self.client.force_authenticate(user=self.user1)

        customization = ProductCustomization.objects.create(
            user=self.user1,
            product=self.product,
            color=self.gold,
            chain_model=self.cuban,
            locket_design=self.qr_locket,
            material=self.steel,
            size=self.size_m,
            engraving_pet_name='Milo',
            try_on_preview_image=create_test_png('milo_tryon.png', 'gold'),
            calculated_price=Decimal('74.00'),
        )

        # Item 1: Gold + Cuban + QR Locket + Engraving + Try-on customization (tampered price ignored)
        res1 = self.client.post(
            self.add_url,
            {
                'product_id': str(self.product.id),
                'customization_id': str(customization.id),
                'color_id': str(self.gold.id),
                'chain_model_id': str(self.cuban.id),
                'locket_design_id': str(self.qr_locket.id),
                'material_id': str(self.steel.id),
                'size_id': str(self.size_m.id),
                'engraving_pet_name': 'Milo',
                'quantity': 1,
                'unit_price': '0.01',
            },
            format='json',
        )
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(res1.data['total_items'], 1)
        item1 = res1.data['items'][0]
        expected_unit1 = (
            self.product.base_price
            + self.gold.additional_price
            + self.cuban.additional_price
            + self.qr_locket.additional_price
            + self.qr_locket.engraving_price
            + self.steel.additional_price
            + self.size_m.additional_price
        )
        self.assertEqual(Decimal(item1['unit_price']), expected_unit1)
        self.assertIsNotNone(item1['try_on_preview_image'])

        # Item 2: Same product, different color & chain model -> separate line item
        res2 = self.client.post(
            self.add_url,
            {
                'product_id': str(self.product.id),
                'color_id': str(self.silver.id),
                'chain_model_id': str(self.rope.id),
                'locket_design_id': str(self.qr_locket.id),
                'material_id': str(self.steel.id),
                'size_id': str(self.size_m.id),
                'quantity': 2,
            },
            format='json',
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res2.data['items']), 2)
        self.assertEqual(res2.data['total_items'], 3)

        expected_unit2 = (
            self.product.base_price
            + self.silver.additional_price
            + self.rope.additional_price
            + self.qr_locket.additional_price
            + self.steel.additional_price
            + self.size_m.additional_price
        )
        expected_subtotal = expected_unit1 + (expected_unit2 * 2)
        self.assertEqual(Decimal(res2.data['subtotal']), expected_subtotal)

        # Adding identical config as Item 2 increments Item 2 quantity instead of creating a 3rd row
        res3 = self.client.post(
            self.add_url,
            {
                'product_id': str(self.product.id),
                'color_id': str(self.silver.id),
                'chain_model_id': str(self.rope.id),
                'locket_design_id': str(self.qr_locket.id),
                'material_id': str(self.steel.id),
                'size_id': str(self.size_m.id),
                'quantity': 1,
            },
            format='json',
        )
        self.assertEqual(res3.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res3.data['items']), 2)
        self.assertEqual(res3.data['total_items'], 4)

    def test_update_remove_and_owner_isolation(self):
        self.client.force_authenticate(user=self.user1)
        add_res = self.client.post(
            self.add_url,
            {
                'product_id': str(self.product.id),
                'color_id': str(self.gold.id),
                'chain_model_id': str(self.cuban.id),
                'locket_design_id': str(self.qr_locket.id),
                'material_id': str(self.steel.id),
                'size_id': str(self.size_m.id),
                'quantity': 1,
            },
            format='json',
        )
        item_id = add_res.data['items'][0]['id']
        detail_url = reverse('orders:cart-item-detail', kwargs={'item_id': item_id})

        # User2 cannot update or delete User1's cart item
        self.client.force_authenticate(user=self.user2)
        self.assertEqual(
            self.client.patch(detail_url, {'quantity': 2}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get(self.cart_url).data['total_items'], 0)

        # User1 updates quantity & then deletes item
        self.client.force_authenticate(user=self.user1)
        patch_res = self.client.patch(detail_url, {'quantity': 3}, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['total_items'], 3)

        # Exceeding stock fails cleanly
        too_many = self.client.patch(detail_url, {'quantity': 40}, format='json')
        self.assertEqual(too_many.status_code, status.HTTP_400_BAD_REQUEST)

        # Delete item
        del_res = self.client.delete(detail_url)
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertEqual(del_res.data['total_items'], 0)
        self.assertEqual(Decimal(del_res.data['subtotal']), Decimal('0.00'))
