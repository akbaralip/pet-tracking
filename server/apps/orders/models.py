import hashlib
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from apps.common.models import TimeStampedUUIDModel


class Cart(TimeStampedUUIDModel):
    """Persistent server-side shopping cart belonging to an authenticated user."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='cart',
    )

    class Meta:
        verbose_name = 'Shopping Cart'
        verbose_name_plural = 'Shopping Carts'
        ordering = ['-updated_at']

    def __str__(self):
        return f"Cart for {self.user.email}"


class CartItem(TimeStampedUUIDModel):
    """
    Individual cart line item preserving its full product customization configuration.
    Distinct configurations produce separate CartItem rows via `configuration_hash`.
    """

    cart = models.ForeignKey(
        Cart,
        on_delete=models.CASCADE,
        related_name='items',
    )
    product = models.ForeignKey(
        'shop.Product',
        on_delete=models.CASCADE,
        related_name='cart_items',
    )
    variant = models.ForeignKey(
        'shop.ProductVariant',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cart_items',
    )
    customization = models.ForeignKey(
        'shop.ProductCustomization',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cart_items',
    )
    color = models.ForeignKey(
        'shop.ChainColor',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    chain_model = models.ForeignKey(
        'shop.ChainModel',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    locket_design = models.ForeignKey(
        'shop.LocketDesign',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    material = models.ForeignKey(
        'shop.Material',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    size = models.ForeignKey(
        'shop.SizeOption',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
    )
    engraving_pet_name = models.CharField(max_length=40, blank=True, default='')
    engraving_text = models.CharField(max_length=60, blank=True, default='')
    configuration_hash = models.CharField(max_length=64, db_index=True)
    quantity = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(50)],
    )

    class Meta:
        verbose_name = 'Cart Item'
        verbose_name_plural = 'Cart Items'
        ordering = ['created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['cart', 'configuration_hash'],
                name='unique_cart_item_configuration',
            ),
        ]

    @staticmethod
    def compute_configuration_hash(
        *,
        product_id,
        color_id=None,
        chain_model_id=None,
        locket_design_id=None,
        material_id=None,
        size_id=None,
        engraving_pet_name: str = '',
        engraving_text: str = '',
        customization_id=None,
    ) -> str:
        raw = '|'.join([
            str(product_id),
            str(color_id or ''),
            str(chain_model_id or ''),
            str(locket_design_id or ''),
            str(material_id or ''),
            str(size_id or ''),
            (engraving_pet_name or '').strip(),
            (engraving_text or '').strip(),
            str(customization_id or ''),
        ])
        return hashlib.sha256(raw.encode('utf-8')).hexdigest()

    def __str__(self):
        return f"{self.product.name} x{self.quantity}"
