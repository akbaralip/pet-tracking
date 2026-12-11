from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.qrcodes.models import QRCodeTag
from apps.qrcodes.services import generate_qr_batch
from apps.shop.models import (
    ChainColor,
    ChainModel,
    LocketDesign,
    Material,
    Product,
    ProductCategory,
    ProductImage,
    ProductVariant,
    SizeOption,
)
from apps.shop.seed_assets import get_chain_svg, get_locket_svg, get_product_svg


class Command(BaseCommand):
    help = 'Idempotently seed PetTrace boutique catalog, customization assets, and QR pool.'

    @transaction.atomic
    def handle(self, *args, **options):
        categories_data = [
            ('Pet Chains', 'pet-chains', 'Heavyweight & sleek pet chains crafted for everyday comfort.', 1),
            ('Pet Collars', 'pet-collars', 'Refined collars with custom hardware and ID locket mounts.', 2),
            ('QR Lockets', 'qr-lockets', 'Smart PetTrace QR-enabled lockets ready for instant finder alerts.', 3),
            ('Personalized Name Lockets', 'personalized-name-lockets', 'Custom engraved lockets with your pet name and message.', 4),
            ('Pet Tags', 'pet-tags', 'Durable precision-cut ID tags for collars and harnesses.', 5),
            ('Pet Accessories', 'pet-accessories', 'Essential clasps, extenders, and boutique care accessories.', 6),
        ]
        categories = {}
        for name, slug, desc, order in categories_data:
            cat, _ = ProductCategory.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'description': desc,
                    'display_order': order,
                    'is_active': True,
                },
            )
            categories[slug] = cat

        colors_data = [
            ('Silver', 'silver', '#CBD5E1', '#F8FAFC', Decimal('0.00'), 1),
            ('Gold', 'gold', '#D4AF37', '#FDE68A', Decimal('6.00'), 2),
            ('Rose Gold', 'rose-gold', '#E09F87', '#FBCFE8', Decimal('7.00'), 3),
            ('Black', 'black', '#1E293B', '#475569', Decimal('4.00'), 4),
        ]
        colors = {}
        for name, slug, hex_code, sec_hex, price, order in colors_data:
            color, _ = ChainColor.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'hex_code': hex_code,
                    'secondary_hex_code': sec_hex,
                    'additional_price': price,
                    'display_order': order,
                    'is_active': True,
                },
            )
            colors[slug] = color

        chain_models_data = [
            ('Classic Link', 'classic-link', 'Timeless balanced curb links with smooth rounded edges.', Decimal('0.00'), 1),
            ('Cuban Link', 'cuban-link', 'Bold, interlocking heavyweight links for statement presence.', Decimal('12.00'), 2),
            ('Rope Chain', 'rope-chain', 'Twisted spiral weave with subtle multi-angle shimmer.', Decimal('8.00'), 3),
            ('Figaro Chain', 'figaro-chain', 'Alternating elongated and round link rhythm.', Decimal('7.00'), 4),
            ('Snake Chain', 'snake-chain', 'Sleek liquid-metal profile that resists fur snagging.', Decimal('9.00'), 5),
            ('Minimal Chain', 'minimal-chain', 'Featherweight everyday chain ideal for smaller breeds.', Decimal('0.00'), 6),
        ]
        chain_models = {}
        for name, slug, desc, price, order in chain_models_data:
            cm, _ = ChainModel.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'description': desc,
                    'additional_price': price,
                    'display_order': order,
                    'default_overlay_config': {'x': 0.5, 'y': 0.58, 'scale': 0.52, 'rotation': 0},
                    'is_active': True,
                },
            )
            if not cm.preview_image:
                cm.preview_image.save(f'{slug}-preview.svg', get_chain_svg(slug), save=False)
            if not cm.overlay_image:
                cm.overlay_image.save(f'{slug}-overlay.svg', get_chain_svg(slug), save=False)
            cm.save()
            chain_models[slug] = cm

        lockets_data = [
            ('Round Locket', 'round-locket', 'Classic circular medallion with crisp engraved border.', True, 20, False, Decimal('0.00'), Decimal('5.00'), 1),
            ('Heart Locket', 'heart-locket', 'Softly bevelled heart silhouette with custom engraving.', True, 18, False, Decimal('4.00'), Decimal('5.00'), 2),
            ('Bone-Shaped Locket', 'bone-shaped-locket', 'Playful contoured dog bone tag with polished finish.', True, 20, False, Decimal('4.00'), Decimal('5.00'), 3),
            ('Paw-Shaped Locket', 'paw-shaped-locket', 'Sculpted paw silhouette with space for pet name.', True, 16, False, Decimal('5.00'), Decimal('5.00'), 4),
            ('Name Locket', 'name-locket', 'Wide nameplate bar tailored for bold pet name engraving.', True, 24, False, Decimal('6.00'), Decimal('4.00'), 5),
            ('QR Locket', 'qr-locket', 'Laser-etched PetTrace QR shield linked to your pet emergency profile.', True, 18, True, Decimal('10.00'), Decimal('4.00'), 6),
        ]
        lockets = {}
        for name, slug, desc, eng, max_c, qr, price, eng_price, order in lockets_data:
            lk, _ = LocketDesign.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'description': desc,
                    'supports_engraving': eng,
                    'max_engraving_chars': max_c,
                    'is_qr_enabled': qr,
                    'additional_price': price,
                    'engraving_price': eng_price,
                    'display_order': order,
                    'is_active': True,
                },
            )
            if not lk.preview_image:
                lk.preview_image.save(f'{slug}-preview.svg', get_locket_svg(slug), save=False)
            if not lk.overlay_image:
                lk.overlay_image.save(f'{slug}-overlay.svg', get_locket_svg(slug), save=False)
            lk.save()
            lockets[slug] = lk

        materials_data = [
            ('Stainless Steel', 'stainless-steel', '316L surgical-grade waterproof stainless steel.', Decimal('0.00'), 1),
            ('Titanium Alloy', 'titanium-alloy', 'Featherlight, hypoallergenic high-tensile alloy.', Decimal('10.00'), 2),
            ('Brass Alloy', 'brass-alloy', 'Warm artisan alloy with protective clear coat.', Decimal('4.00'), 3),
        ]
        materials = {}
        for name, slug, desc, price, order in materials_data:
            mat, _ = Material.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'description': desc,
                    'additional_price': price,
                    'display_order': order,
                    'is_active': True,
                },
            )
            materials[slug] = mat

        sizes_data = [
            ('XS', 'Extra Small (XS)', Decimal('20.0'), Decimal('27.0'), Decimal('30.0'), 'Toy breeds (e.g., Chihuahua, Yorkie). Leave two-finger slack.', Decimal('0.00'), 1),
            ('S', 'Small (S)', Decimal('27.0'), Decimal('35.0'), Decimal('38.0'), 'Small dogs (e.g., Dachshund, French Bulldog).', Decimal('0.00'), 2),
            ('M', 'Medium (M)', Decimal('35.0'), Decimal('45.0'), Decimal('48.0'), 'Medium dogs (e.g., Beagle, Corgi, Border Collie).', Decimal('2.00'), 3),
            ('L', 'Large (L)', Decimal('45.0'), Decimal('56.0'), Decimal('58.0'), 'Large dogs (e.g., Golden Retriever, Labrador, Husky).', Decimal('4.00'), 4),
            ('XL', 'Extra Large (XL)', Decimal('56.0'), Decimal('68.0'), Decimal('70.0'), 'Giant breeds (e.g., Mastiff, Great Dane).', Decimal('6.00'), 5),
        ]
        sizes = {}
        for code, label, n_min, n_max, c_len, guide, price, order in sizes_data:
            sz, _ = SizeOption.objects.get_or_create(
                code=code,
                defaults={
                    'label': label,
                    'neck_min_cm': n_min,
                    'neck_max_cm': n_max,
                    'chain_length_cm': c_len,
                    'fit_guidance': guide,
                    'additional_price': price,
                    'display_order': order,
                    'is_active': True,
                },
            )
            sizes[code] = sz

        products_spec = [
            {
                'slug': 'sovereign-cuban-pet-chain',
                'name': 'Sovereign Custom Pet Chain',
                'category': categories['pet-chains'],
                'product_type': Product.ProductType.CHAIN,
                'short_description': 'Signature architectural pet chain with custom link, locket, and virtual try-on.',
                'description': 'Hand-finished waterproof chain engineered for fur-safe daily wear. Customize the metal finish, link architecture, and attachable ID or QR locket.',
                'base_price': Decimal('42.00'),
                'is_customizable': True,
                'supports_virtual_try_on': True,
                'is_qr_enabled': False,
                'popularity_score': 98,
                'colors': ['silver', 'gold', 'rose-gold', 'black'],
                'chain_models': ['classic-link', 'cuban-link', 'rope-chain', 'figaro-chain', 'snake-chain', 'minimal-chain'],
                'lockets': ['round-locket', 'heart-locket', 'bone-shaped-locket', 'paw-shaped-locket', 'name-locket', 'qr-locket'],
                'materials': ['stainless-steel', 'titanium-alloy', 'brass-alloy'],
                'sizes': ['XS', 'S', 'M', 'L', 'XL'],
                'accent': '#D4AF37',
                'bg_end': '#FEF3C7',
            },
            {
                'slug': 'atelier-smart-qr-chain-collar',
                'name': 'Atelier Smart QR Collar Chain',
                'category': categories['qr-lockets'],
                'product_type': Product.ProductType.QR_LOCKET,
                'short_description': 'Precision PetTrace QR locket paired with your choice of chain and finish.',
                'description': 'Combines boutique aesthetics with PetTrace instant finder alerts. Includes an individually provisioned QR locket linked to your pet emergency profile.',
                'base_price': Decimal('49.00'),
                'is_customizable': True,
                'supports_virtual_try_on': True,
                'is_qr_enabled': True,
                'popularity_score': 95,
                'colors': ['silver', 'gold', 'rose-gold', 'black'],
                'chain_models': ['classic-link', 'figaro-chain', 'snake-chain', 'minimal-chain'],
                'lockets': ['qr-locket', 'round-locket'],
                'materials': ['stainless-steel', 'titanium-alloy'],
                'sizes': ['XS', 'S', 'M', 'L', 'XL'],
                'accent': '#4F46E5',
                'bg_end': '#E0E7FF',
            },
            {
                'slug': 'velvet-touch-boutique-collar',
                'name': 'Heritage Chain-Accent Collar',
                'category': categories['pet-collars'],
                'product_type': Product.ProductType.COLLAR,
                'short_description': 'Refined everyday collar with custom metal plaque, finish, and locket mount.',
                'description': 'Designed for sensitive coats with smooth rounded hardware, adjustable fit, and custom engraved or QR locket options.',
                'base_price': Decimal('36.00'),
                'is_customizable': True,
                'supports_virtual_try_on': True,
                'is_qr_enabled': False,
                'popularity_score': 86,
                'colors': ['silver', 'gold', 'rose-gold', 'black'],
                'chain_models': ['classic-link', 'minimal-chain'],
                'lockets': ['round-locket', 'bone-shaped-locket', 'paw-shaped-locket', 'name-locket', 'qr-locket'],
                'materials': ['stainless-steel', 'brass-alloy'],
                'sizes': ['XS', 'S', 'M', 'L', 'XL'],
                'accent': '#0EA5E9',
                'bg_end': '#E0F2FE',
            },
            {
                'slug': 'monogram-personalized-name-locket',
                'name': 'Monogram Engraved Name Locket Set',
                'category': categories['personalized-name-lockets'],
                'product_type': Product.ProductType.NAME_LOCKET,
                'short_description': 'Custom-engraved pet name locket on a lightweight polished chain.',
                'description': 'Deep laser-engraved personalization paired with tarnish-resistant finishes so your dog’s name stays crisp through rain and play.',
                'base_price': Decimal('34.00'),
                'is_customizable': True,
                'supports_virtual_try_on': True,
                'is_qr_enabled': False,
                'popularity_score': 82,
                'colors': ['silver', 'gold', 'rose-gold'],
                'chain_models': ['minimal-chain', 'snake-chain', 'classic-link'],
                'lockets': ['name-locket', 'heart-locket', 'bone-shaped-locket', 'paw-shaped-locket'],
                'materials': ['stainless-steel', 'brass-alloy'],
                'sizes': ['XS', 'S', 'M', 'L'],
                'accent': '#EC4899',
                'bg_end': '#FCE7F3',
            },
            {
                'slug': 'guardian-qr-shield-pet-tag',
                'name': 'Guardian QR Pet ID Tag',
                'category': categories['pet-tags'],
                'product_type': Product.ProductType.TAG,
                'short_description': 'Standalone waterproof QR ID tag compatible with any existing collar.',
                'description': 'Ultra-durable laser-etched QR shield tag with a quiet silicone rim and split ring.',
                'base_price': Decimal('22.00'),
                'is_customizable': True,
                'supports_virtual_try_on': False,
                'is_qr_enabled': True,
                'popularity_score': 90,
                'colors': ['silver', 'gold', 'black'],
                'chain_models': [],
                'lockets': ['qr-locket', 'round-locket'],
                'materials': ['stainless-steel', 'titanium-alloy'],
                'sizes': ['S', 'M', 'L'],
                'accent': '#10B981',
                'bg_end': '#D1FAE5',
            },
            {
                'slug': 'quick-release-clasp-extender',
                'name': 'Boutique Clasp & Chain Extender Kit',
                'category': categories['pet-accessories'],
                'product_type': Product.ProductType.ACCESSORY,
                'short_description': 'Swivel lobster clasp and 5 cm extender links for growing dogs.',
                'description': 'Machined stainless clasp set matching all PetTrace chain finishes.',
                'base_price': Decimal('16.00'),
                'is_customizable': False,
                'supports_virtual_try_on': False,
                'is_qr_enabled': False,
                'popularity_score': 64,
                'colors': ['silver', 'gold', 'black'],
                'chain_models': [],
                'lockets': [],
                'materials': ['stainless-steel'],
                'sizes': ['S', 'M', 'L'],
                'accent': '#64748B',
                'bg_end': '#F1F5F9',
            },
        ]

        for spec in products_spec:
            product, _ = Product.objects.get_or_create(
                slug=spec['slug'],
                defaults={
                    'name': spec['name'],
                    'category': spec['category'],
                    'product_type': spec['product_type'],
                    'short_description': spec['short_description'],
                    'description': spec['description'],
                    'base_price': spec['base_price'],
                    'is_customizable': spec['is_customizable'],
                    'supports_virtual_try_on': spec['supports_virtual_try_on'],
                    'is_qr_enabled': spec['is_qr_enabled'],
                    'popularity_score': spec['popularity_score'],
                    'is_active': True,
                },
            )
            if not product.available_colors.exists() and spec['colors']:
                product.available_colors.set([colors[c] for c in spec['colors']])
            if not product.available_chain_models.exists() and spec['chain_models']:
                product.available_chain_models.set([chain_models[m] for m in spec['chain_models']])
            if not product.available_lockets.exists() and spec['lockets']:
                product.available_lockets.set([lockets[lk] for lk in spec['lockets']])
            if not product.available_materials.exists() and spec['materials']:
                product.available_materials.set([materials[m] for m in spec['materials']])
            if not product.available_sizes.exists() and spec['sizes']:
                product.available_sizes.set([sizes[s] for s in spec['sizes']])

            if not product.images.exists():
                img_file = get_product_svg(
                    spec['slug'],
                    spec['name'],
                    spec['category'].name,
                    spec['accent'],
                    spec['bg_end'],
                )
                ProductImage.objects.create(
                    product=product,
                    image=img_file,
                    alt_text=spec['name'],
                    is_primary=True,
                    display_order=0,
                )

            # Seed deterministic SKU variants across all color x material x size combinations
            sku_prefix = spec['slug'][:10].upper().replace('-', '')
            for c_slug in spec['colors']:
                for m_slug in spec['materials']:
                    mat_obj = materials[m_slug]
                    mat_code = m_slug[:3].upper()
                    for s_code in spec['sizes']:
                        comb_key = ProductVariant.build_combination_key(
                            colors[c_slug].id,
                            mat_obj.id,
                            sizes[s_code].id,
                        )
                        if not product.variants.filter(combination_key=comb_key).exists():
                            sku = f"{sku_prefix}-{c_slug[:3].upper()}-{mat_code}-{s_code}"
                            # Leave one explicit combo out of stock for realistic testing
                            is_sample_oos = (
                                spec['slug'] == 'sovereign-cuban-pet-chain'
                                and c_slug == 'black'
                                and m_slug == 'brass-alloy'
                                and s_code == 'XL'
                            )
                            ProductVariant.objects.get_or_create(
                                sku=sku,
                                defaults={
                                    'product': product,
                                    'color': colors[c_slug],
                                    'material': mat_obj,
                                    'size': sizes[s_code],
                                    'stock_quantity': 0 if is_sample_oos else 25,
                                    'is_active': True,
                                },
                            )

        available_qr_count = QRCodeTag.objects.filter(
            status__in=[QRCodeTag.Status.PRINTED, QRCodeTag.Status.GENERATED],
            allocated_order_item_id__isnull=True,
            reservation_reference__isnull=True,
        ).count()
        if available_qr_count < 20:
            generate_qr_batch(batch_number='SEED-BATCH-001', count=50)

        self.stdout.write(self.style.SUCCESS('Shop catalog, try-on assets, and QR pool seeded safely.'))
