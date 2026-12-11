from decimal import Decimal
from rest_framework import serializers
from apps.shop.models import Product, ProductCustomization
from apps.shop.serializers import (
    ChainColorSerializer,
    ChainModelSerializer,
    LocketDesignSerializer,
    MaterialSerializer,
    SizeOptionSerializer,
)
from apps.shop.services import PricingValidationError, calculate_customization_pricing
from .models import Cart, CartItem


def _build_product_image_url(product: Product, request=None):
    images = list(product.images.all())
    if not images:
        return None
    primary = next((img for img in images if img.is_primary), images[0])
    if not primary.image:
        return None
    if request:
        return request.build_absolute_uri(primary.image.url)
    return primary.image.url


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.UUIDField(source='product.id', read_only=True)
    product_slug = serializers.SlugField(source='product.slug', read_only=True)
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_image = serializers.SerializerMethodField()
    try_on_preview_image = serializers.SerializerMethodField()
    color = ChainColorSerializer(read_only=True)
    chain_model = ChainModelSerializer(read_only=True)
    locket_design = LocketDesignSerializer(read_only=True)
    material = MaterialSerializer(read_only=True)
    size = SizeOptionSerializer(read_only=True)
    sku = serializers.SerializerMethodField()
    unit_price = serializers.SerializerMethodField()
    line_total = serializers.SerializerMethodField()
    price_breakdown = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    available_stock = serializers.SerializerMethodField()
    is_qr_enabled = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            'id',
            'product_id',
            'product_slug',
            'product_name',
            'product_image',
            'customization_id',
            'try_on_preview_image',
            'variant_id',
            'sku',
            'color',
            'chain_model',
            'locket_design',
            'material',
            'size',
            'engraving_pet_name',
            'engraving_text',
            'quantity',
            'unit_price',
            'line_total',
            'price_breakdown',
            'in_stock',
            'available_stock',
            'is_qr_enabled',
            'created_at',
            'updated_at',
        ]

    def _get_pricing(self, obj: CartItem) -> dict:
        cache = self.context.setdefault('_pricing_cache', {})
        key = str(obj.id)
        if key not in cache:
            try:
                cache[key] = calculate_customization_pricing(
                    obj.product,
                    variant_id=obj.variant_id,
                    color_id=obj.color_id,
                    chain_model_id=obj.chain_model_id,
                    locket_design_id=obj.locket_design_id,
                    material_id=obj.material_id,
                    size_id=obj.size_id,
                    engraving_pet_name=obj.engraving_pet_name,
                    engraving_text=obj.engraving_text,
                    quantity=obj.quantity,
                )
            except PricingValidationError:
                cache[key] = {
                    'sku': obj.variant.sku if obj.variant else None,
                    'unit_price': str(obj.product.base_price),
                    'total_price': str((obj.product.base_price * obj.quantity).quantize(Decimal('0.01'))),
                    'breakdown': {},
                    'in_stock': False,
                    'available_stock': 0,
                    'is_qr_enabled': bool(obj.product.is_qr_enabled),
                }
        return cache[key]

    def get_product_image(self, obj):
        return _build_product_image_url(obj.product, self.context.get('request'))

    def get_try_on_preview_image(self, obj):
        if obj.customization and obj.customization.try_on_preview_image:
            request = self.context.get('request')
            url = obj.customization.try_on_preview_image.url
            return request.build_absolute_uri(url) if request else url
        return None

    def get_sku(self, obj):
        return self._get_pricing(obj).get('sku')

    def get_unit_price(self, obj):
        return self._get_pricing(obj).get('unit_price')

    def get_line_total(self, obj):
        return self._get_pricing(obj).get('total_price')

    def get_price_breakdown(self, obj):
        return self._get_pricing(obj).get('breakdown')

    def get_in_stock(self, obj):
        return self._get_pricing(obj).get('in_stock', False)

    def get_available_stock(self, obj):
        return self._get_pricing(obj).get('available_stock', 0)

    def get_is_qr_enabled(self, obj):
        return self._get_pricing(obj).get('is_qr_enabled', False)


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ['id', 'items', 'total_items', 'subtotal', 'updated_at']

    def get_total_items(self, obj):
        return sum(item.quantity for item in obj.items.all())

    def get_subtotal(self, obj):
        item_serializer = self.fields['items'].child
        total = Decimal('0.00')
        for item in obj.items.all():
            pricing = item_serializer._get_pricing(item)
            total += Decimal(pricing['total_price'])
        return str(total.quantize(Decimal('0.01')))


class AddToCartSerializer(serializers.Serializer):
    product_id = serializers.UUIDField()
    customization_id = serializers.UUIDField(required=False, allow_null=True)
    variant_id = serializers.UUIDField(required=False, allow_null=True)
    color_id = serializers.UUIDField(required=False, allow_null=True)
    chain_model_id = serializers.UUIDField(required=False, allow_null=True)
    locket_design_id = serializers.UUIDField(required=False, allow_null=True)
    material_id = serializers.UUIDField(required=False, allow_null=True)
    size_id = serializers.UUIDField(required=False, allow_null=True)
    engraving_pet_name = serializers.CharField(
        max_length=40, required=False, allow_blank=True, default=''
    )
    engraving_text = serializers.CharField(
        max_length=60, required=False, allow_blank=True, default=''
    )
    quantity = serializers.IntegerField(min_value=1, max_value=50, default=1)


class UpdateCartItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=50)
