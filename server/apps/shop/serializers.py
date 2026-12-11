from rest_framework import serializers
from apps.pets.serializers import validate_image_file
from .models import (
    ChainColor,
    ChainModel,
    LocketDesign,
    Material,
    Product,
    ProductCategory,
    ProductCustomization,
    ProductImage,
    ProductVariant,
    SizeOption,
)
from .services import PricingValidationError, calculate_customization_pricing


class ProductCategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = ProductCategory
        fields = ['id', 'name', 'slug', 'description', 'image', 'display_order', 'product_count']


class ChainColorSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChainColor
        fields = [
            'id',
            'name',
            'slug',
            'hex_code',
            'secondary_hex_code',
            'swatch_image',
            'additional_price',
        ]


class ChainModelSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChainModel
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'preview_image',
            'overlay_image',
            'default_overlay_config',
            'additional_price',
        ]


class LocketDesignSerializer(serializers.ModelSerializer):
    class Meta:
        model = LocketDesign
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'preview_image',
            'overlay_image',
            'supports_engraving',
            'max_engraving_chars',
            'is_qr_enabled',
            'additional_price',
            'engraving_price',
        ]


class MaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = Material
        fields = ['id', 'name', 'slug', 'description', 'additional_price']


class SizeOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = SizeOption
        fields = [
            'id',
            'code',
            'label',
            'neck_min_cm',
            'neck_max_cm',
            'chain_length_cm',
            'fit_guidance',
            'additional_price',
        ]


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ['id', 'image', 'alt_text', 'is_primary', 'display_order']


class ProductVariantSerializer(serializers.ModelSerializer):
    color = ChainColorSerializer(read_only=True)
    material = MaterialSerializer(read_only=True)
    size = SizeOptionSerializer(read_only=True)
    available_stock = serializers.IntegerField(read_only=True)

    class Meta:
        model = ProductVariant
        fields = [
            'id',
            'sku',
            'color',
            'material',
            'size',
            'price_override',
            'available_stock',
            'is_active',
        ]


class ProductListSerializer(serializers.ModelSerializer):
    category = ProductCategorySerializer(read_only=True)
    product_type_display = serializers.CharField(source='get_product_type_display', read_only=True)
    primary_image = serializers.SerializerMethodField()
    available_colors = ChainColorSerializer(many=True, read_only=True)
    starting_price = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id',
            'name',
            'slug',
            'product_type',
            'product_type_display',
            'category',
            'short_description',
            'base_price',
            'starting_price',
            'is_customizable',
            'supports_virtual_try_on',
            'is_qr_enabled',
            'popularity_score',
            'primary_image',
            'available_colors',
            'in_stock',
            'created_at',
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())
        if not images:
            return None
        primary = next((img for img in images if img.is_primary), images[0])
        request = self.context.get('request')
        if request and primary.image:
            return request.build_absolute_uri(primary.image.url)
        return primary.image.url if primary.image else None

    def get_starting_price(self, obj):
        override_prices = [
            v.price_override
            for v in obj.variants.all()
            if v.is_active and v.price_override is not None
        ]
        if override_prices:
            return str(min([obj.base_price, *override_prices]))
        return str(obj.base_price)

    def get_in_stock(self, obj):
        return any(
            v.is_active and v.available_stock > 0
            for v in obj.variants.all()
        )


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = serializers.SerializerMethodField()
    available_chain_models = ChainModelSerializer(many=True, read_only=True)
    available_lockets = LocketDesignSerializer(many=True, read_only=True)
    available_materials = MaterialSerializer(many=True, read_only=True)
    available_sizes = SizeOptionSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            'description',
            'images',
            'variants',
            'available_chain_models',
            'available_lockets',
            'available_materials',
            'available_sizes',
        ]

    def get_variants(self, obj):
        active_variants = [v for v in obj.variants.all() if v.is_active]
        return ProductVariantSerializer(active_variants, many=True, context=self.context).data


class PriceCalculationRequestSerializer(serializers.Serializer):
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
    quantity = serializers.IntegerField(min_value=1, max_value=50, required=False, default=1)


class ProductCustomizationSerializer(serializers.ModelSerializer):
    color = ChainColorSerializer(read_only=True)
    chain_model = ChainModelSerializer(read_only=True)
    locket_design = LocketDesignSerializer(read_only=True)
    material = MaterialSerializer(read_only=True)
    size = SizeOptionSerializer(read_only=True)
    product_slug = serializers.SlugField(source='product.slug', read_only=True)
    product_name = serializers.CharField(source='product.name', read_only=True)

    product_id = serializers.UUIDField(write_only=True)
    variant_id = serializers.UUIDField(write_only=True, required=False, allow_null=True)
    color_id = serializers.UUIDField(write_only=True, required=False, allow_null=True)
    chain_model_id = serializers.UUIDField(write_only=True, required=False, allow_null=True)
    locket_design_id = serializers.UUIDField(write_only=True, required=False, allow_null=True)
    material_id = serializers.UUIDField(write_only=True, required=False, allow_null=True)
    size_id = serializers.UUIDField(write_only=True, required=False, allow_null=True)

    class Meta:
        model = ProductCustomization
        fields = [
            'id',
            'product_id',
            'product_slug',
            'product_name',
            'variant',
            'variant_id',
            'color',
            'color_id',
            'chain_model',
            'chain_model_id',
            'locket_design',
            'locket_design_id',
            'material',
            'material_id',
            'size',
            'size_id',
            'engraving_pet_name',
            'engraving_text',
            'try_on_source_image',
            'try_on_preview_image',
            'try_on_transform',
            'calculated_price',
            'price_breakdown',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'variant',
            'calculated_price',
            'price_breakdown',
            'created_at',
            'updated_at',
        ]

    def validate_try_on_source_image(self, value):
        return validate_image_file(value)

    def validate_try_on_preview_image(self, value):
        return validate_image_file(value)

    def create(self, validated_data):
        product_id = validated_data.pop('product_id')
        product = Product.objects.filter(id=product_id, is_active=True).first()
        if not product:
            raise serializers.ValidationError({'product_id': 'Product not found or inactive.'})

        try:
            pricing = calculate_customization_pricing(
                product,
                variant_id=validated_data.pop('variant_id', None),
                color_id=validated_data.pop('color_id', None),
                chain_model_id=validated_data.pop('chain_model_id', None),
                locket_design_id=validated_data.pop('locket_design_id', None),
                material_id=validated_data.pop('material_id', None),
                size_id=validated_data.pop('size_id', None),
                engraving_pet_name=validated_data.get('engraving_pet_name', ''),
                engraving_text=validated_data.get('engraving_text', ''),
                quantity=1,
            )
        except PricingValidationError as exc:
            raise serializers.ValidationError({'detail': str(exc)}) from exc

        resolved = pricing['resolved']
        return ProductCustomization.objects.create(
            user=self.context['request'].user,
            product=product,
            variant=resolved['variant'],
            color=resolved['color'],
            chain_model=resolved['chain_model'],
            locket_design=resolved['locket_design'],
            material=resolved['material'],
            size=resolved['size'],
            engraving_pet_name=resolved['engraving_pet_name'],
            engraving_text=resolved['engraving_text'],
            try_on_source_image=validated_data.get('try_on_source_image'),
            try_on_preview_image=validated_data.get('try_on_preview_image'),
            try_on_transform=validated_data.get('try_on_transform') or {},
            calculated_price=pricing['unit_price'],
            price_breakdown=pricing['breakdown'],
        )

    def update(self, instance, validated_data):
        product = instance.product
        if 'product_id' in validated_data:
            pid = validated_data.pop('product_id')
            if pid != product.id:
                raise serializers.ValidationError({'product_id': 'Cannot change product on an existing customization.'})

        try:
            pricing = calculate_customization_pricing(
                product,
                variant_id=validated_data.pop('variant_id', instance.variant_id),
                color_id=validated_data.pop('color_id', instance.color_id),
                chain_model_id=validated_data.pop('chain_model_id', instance.chain_model_id),
                locket_design_id=validated_data.pop('locket_design_id', instance.locket_design_id),
                material_id=validated_data.pop('material_id', instance.material_id),
                size_id=validated_data.pop('size_id', instance.size_id),
                engraving_pet_name=validated_data.get('engraving_pet_name', instance.engraving_pet_name),
                engraving_text=validated_data.get('engraving_text', instance.engraving_text),
                quantity=1,
            )
        except PricingValidationError as exc:
            raise serializers.ValidationError({'detail': str(exc)}) from exc

        resolved = pricing['resolved']
        instance.variant = resolved['variant']
        instance.color = resolved['color']
        instance.chain_model = resolved['chain_model']
        instance.locket_design = resolved['locket_design']
        instance.material = resolved['material']
        instance.size = resolved['size']
        instance.engraving_pet_name = resolved['engraving_pet_name']
        instance.engraving_text = resolved['engraving_text']
        if 'try_on_source_image' in validated_data:
            instance.try_on_source_image = validated_data['try_on_source_image']
        if 'try_on_preview_image' in validated_data:
            instance.try_on_preview_image = validated_data['try_on_preview_image']
        if 'try_on_transform' in validated_data:
            instance.try_on_transform = validated_data['try_on_transform'] or {}
        instance.calculated_price = pricing['unit_price']
        instance.price_breakdown = pricing['breakdown']
        instance.save()
        return instance
