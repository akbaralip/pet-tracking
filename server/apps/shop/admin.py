from django.contrib import admin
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


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1
    fields = ['image', 'alt_text', 'is_primary', 'display_order']


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1
    fields = ['sku', 'color', 'material', 'size', 'price_override', 'stock_quantity', 'reserved_quantity', 'is_active']
    readonly_fields = ['reserved_quantity']


@admin.register(ProductCategory)
class ProductCategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'slug', 'display_order', 'is_active', 'created_at']
    list_filter = ['is_active']
    search_fields = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}


@admin.register(ChainColor)
class ChainColorAdmin(admin.ModelAdmin):
    list_display = ['name', 'hex_code', 'additional_price', 'display_order', 'is_active']
    list_filter = ['is_active']
    search_fields = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}


@admin.register(ChainModel)
class ChainModelAdmin(admin.ModelAdmin):
    list_display = ['name', 'additional_price', 'display_order', 'is_active', 'has_overlay']
    list_filter = ['is_active']
    search_fields = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}

    @admin.display(boolean=True, description='Try-On Overlay')
    def has_overlay(self, obj):
        return bool(obj.overlay_image)


@admin.register(LocketDesign)
class LocketDesignAdmin(admin.ModelAdmin):
    list_display = [
        'name',
        'supports_engraving',
        'is_qr_enabled',
        'additional_price',
        'engraving_price',
        'is_active',
        'has_overlay',
    ]
    list_filter = ['is_active', 'supports_engraving', 'is_qr_enabled']
    search_fields = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}

    @admin.display(boolean=True, description='Try-On Overlay')
    def has_overlay(self, obj):
        return bool(obj.overlay_image)


@admin.register(Material)
class MaterialAdmin(admin.ModelAdmin):
    list_display = ['name', 'additional_price', 'display_order', 'is_active']
    list_filter = ['is_active']
    search_fields = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}


@admin.register(SizeOption)
class SizeOptionAdmin(admin.ModelAdmin):
    list_display = [
        'code',
        'label',
        'neck_min_cm',
        'neck_max_cm',
        'chain_length_cm',
        'additional_price',
        'is_active',
    ]
    list_filter = ['is_active']
    search_fields = ['code', 'label']


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = [
        'name',
        'category',
        'product_type',
        'base_price',
        'is_customizable',
        'supports_virtual_try_on',
        'is_qr_enabled',
        'is_active',
        'popularity_score',
    ]
    list_filter = [
        'is_active',
        'is_customizable',
        'supports_virtual_try_on',
        'is_qr_enabled',
        'product_type',
        'category',
    ]
    search_fields = ['name', 'slug', 'short_description']
    prepopulated_fields = {'slug': ('name',)}
    filter_horizontal = [
        'available_colors',
        'available_chain_models',
        'available_lockets',
        'available_materials',
        'available_sizes',
    ]
    inlines = [ProductImageInline, ProductVariantInline]


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = [
        'sku',
        'product',
        'color',
        'material',
        'size',
        'stock_quantity',
        'reserved_quantity',
        'is_active',
    ]
    list_filter = ['is_active', 'color', 'material', 'size']
    search_fields = ['sku', 'product__name']
    readonly_fields = ['combination_key', 'reserved_quantity']


@admin.register(ProductCustomization)
class ProductCustomizationAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'product', 'color', 'chain_model', 'locket_design', 'calculated_price', 'created_at']
    list_filter = ['product', 'color', 'chain_model', 'locket_design']
    search_fields = ['user__email', 'product__name', 'engraving_pet_name']
    readonly_fields = ['calculated_price', 'price_breakdown', 'created_at', 'updated_at']
