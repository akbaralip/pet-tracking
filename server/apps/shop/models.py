from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import F, Q
from apps.common.models import TimeStampedUUIDModel
from apps.pets.serializers import validate_image_file
from .validators import validate_hex_color, validate_image_or_svg_file


class ProductCategory(TimeStampedUUIDModel):
    """Boutique category (e.g. Pet Chains, Pet Collars, QR Lockets)."""

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True, default='')
    image = models.FileField(
        upload_to='shop/categories/',
        null=True,
        blank=True,
        validators=[validate_image_or_svg_file],
    )
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Product Category'
        verbose_name_plural = 'Product Categories'
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class ChainColor(TimeStampedUUIDModel):
    """Admin-managed finish/color options with swatch visuals."""

    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=100, unique=True)
    hex_code = models.CharField(max_length=7, default='#C0C0C0', validators=[validate_hex_color])
    secondary_hex_code = models.CharField(
        max_length=7,
        blank=True,
        default='',
        validators=[validate_hex_color],
    )
    swatch_image = models.FileField(
        upload_to='shop/swatches/',
        null=True,
        blank=True,
        validators=[validate_image_or_svg_file],
    )
    additional_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Chain Color'
        verbose_name_plural = 'Chain Colors'
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class ChainModel(TimeStampedUUIDModel):
    """Admin-managed chain link styles with transparent try-on overlay assets."""

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True, default='')
    preview_image = models.FileField(
        upload_to='shop/chain_models/previews/',
        null=True,
        blank=True,
        validators=[validate_image_or_svg_file],
    )
    overlay_image = models.FileField(
        upload_to='shop/chain_models/overlays/',
        null=True,
        blank=True,
        validators=[validate_image_or_svg_file],
    )
    default_overlay_config = models.JSONField(default=dict, blank=True)
    additional_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Chain Model'
        verbose_name_plural = 'Chain Models'
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class LocketDesign(TimeStampedUUIDModel):
    """Admin-managed locket styles, engraving rules, QR support, and transparent overlays."""

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True, default='')
    preview_image = models.FileField(
        upload_to='shop/lockets/previews/',
        null=True,
        blank=True,
        validators=[validate_image_or_svg_file],
    )
    overlay_image = models.FileField(
        upload_to='shop/lockets/overlays/',
        null=True,
        blank=True,
        validators=[validate_image_or_svg_file],
    )
    supports_engraving = models.BooleanField(default=True)
    max_engraving_chars = models.PositiveSmallIntegerField(default=24)
    is_qr_enabled = models.BooleanField(default=False)
    additional_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    engraving_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Locket Design'
        verbose_name_plural = 'Locket Designs'
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class Material(TimeStampedUUIDModel):
    """Material options (e.g. Stainless Steel, Alloy, Titanium)."""

    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True)
    description = models.TextField(blank=True, default='')
    additional_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Material'
        verbose_name_plural = 'Materials'
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class SizeOption(TimeStampedUUIDModel):
    """Admin-configurable pet and chain size guide options."""

    code = models.CharField(max_length=10, unique=True)
    label = models.CharField(max_length=80)
    neck_min_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    neck_max_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    chain_length_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    fit_guidance = models.CharField(max_length=255, blank=True, default='')
    additional_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Size Option'
        verbose_name_plural = 'Size Options'
        ordering = ['display_order', 'code']

    def __str__(self):
        return f"{self.code} - {self.label}"


class Product(TimeStampedUUIDModel):
    """Main shop product supporting both customizable and standard accessories."""

    class ProductType(models.TextChoices):
        CHAIN = 'CHAIN', 'Pet Chain'
        COLLAR = 'COLLAR', 'Pet Collar'
        QR_LOCKET = 'QR_LOCKET', 'QR Locket'
        NAME_LOCKET = 'NAME_LOCKET', 'Personalized Name Locket'
        TAG = 'TAG', 'Pet Tag'
        ACCESSORY = 'ACCESSORY', 'Pet Accessory'

    category = models.ForeignKey(
        ProductCategory,
        on_delete=models.PROTECT,
        related_name='products',
    )
    name = models.CharField(max_length=180, db_index=True)
    slug = models.SlugField(max_length=200, unique=True)
    product_type = models.CharField(
        max_length=30,
        choices=ProductType.choices,
        default=ProductType.CHAIN,
        db_index=True,
    )
    short_description = models.CharField(max_length=280)
    description = models.TextField(blank=True, default='')
    base_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    is_customizable = models.BooleanField(default=True, db_index=True)
    supports_virtual_try_on = models.BooleanField(default=True)
    is_qr_enabled = models.BooleanField(default=False, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    popularity_score = models.PositiveIntegerField(default=0, db_index=True)

    available_colors = models.ManyToManyField(ChainColor, blank=True, related_name='products')
    available_chain_models = models.ManyToManyField(ChainModel, blank=True, related_name='products')
    available_lockets = models.ManyToManyField(LocketDesign, blank=True, related_name='products')
    available_materials = models.ManyToManyField(Material, blank=True, related_name='products')
    available_sizes = models.ManyToManyField(SizeOption, blank=True, related_name='products')

    class Meta:
        verbose_name = 'Product'
        verbose_name_plural = 'Products'
        ordering = ['-created_at']

    def __str__(self):
        return self.name


class ProductImage(TimeStampedUUIDModel):
    """Gallery images for a product."""

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='images',
    )
    image = models.FileField(
        upload_to='shop/products/',
        validators=[validate_image_or_svg_file],
    )
    alt_text = models.CharField(max_length=160, blank=True, default='')
    is_primary = models.BooleanField(default=False)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = 'Product Image'
        verbose_name_plural = 'Product Images'
        ordering = ['-is_primary', 'display_order', 'created_at']

    def __str__(self):
        return f"Image for {self.product.name}"


class ProductVariant(TimeStampedUUIDModel):
    """
    Sellable SKU with stock tracking and optional variant price override.
    """

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='variants',
    )
    sku = models.CharField(max_length=80, unique=True)
    color = models.ForeignKey(
        ChainColor,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='variants',
    )
    material = models.ForeignKey(
        Material,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='variants',
    )
    size = models.ForeignKey(
        SizeOption,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='variants',
    )
    combination_key = models.CharField(max_length=160, editable=False, default='')
    price_override = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    stock_quantity = models.PositiveIntegerField(default=0)
    reserved_quantity = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Product Variant'
        verbose_name_plural = 'Product Variants'
        ordering = ['sku']
        constraints = [
            models.UniqueConstraint(
                fields=['product', 'combination_key'],
                name='unique_product_variant_combination_key',
            ),
            models.CheckConstraint(
                condition=Q(reserved_quantity__lte=F('stock_quantity')),
                name='variant_reserved_lte_stock',
            ),
        ]

    @staticmethod
    def build_combination_key(color_id=None, material_id=None, size_id=None) -> str:
        return f"{color_id or 'none'}:{material_id or 'none'}:{size_id or 'none'}"

    def save(self, *args, **kwargs):
        self.combination_key = self.build_combination_key(
            self.color_id,
            self.material_id,
            self.size_id,
        )
        super().save(*args, **kwargs)

    @property
    def available_stock(self) -> int:
        return max(self.stock_quantity - self.reserved_quantity, 0)

    def __str__(self):
        return f"{self.product.name} [{self.sku}]"


class ProductCustomization(TimeStampedUUIDModel):
    """
    Saved customer customization and virtual try-on preview state.
    Protected per user so uploaded dog photos remain private.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='product_customizations',
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='customizations',
    )
    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='customizations',
    )
    color = models.ForeignKey(
        ChainColor,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    chain_model = models.ForeignKey(
        ChainModel,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    locket_design = models.ForeignKey(
        LocketDesign,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    material = models.ForeignKey(
        Material,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    size = models.ForeignKey(
        SizeOption,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    engraving_pet_name = models.CharField(max_length=40, blank=True, default='')
    engraving_text = models.CharField(max_length=60, blank=True, default='')
    try_on_source_image = models.ImageField(
        upload_to='shop/tryon/sources/',
        null=True,
        blank=True,
        validators=[validate_image_file],
    )
    try_on_preview_image = models.ImageField(
        upload_to='shop/tryon/previews/',
        null=True,
        blank=True,
        validators=[validate_image_file],
    )
    try_on_transform = models.JSONField(default=dict, blank=True)
    calculated_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    price_breakdown = models.JSONField(default=dict, blank=True)

    class Meta:
        verbose_name = 'Product Customization'
        verbose_name_plural = 'Product Customizations'
        ordering = ['-created_at']

    def __str__(self):
        return f"Customization {self.id} for {self.product.name}"
