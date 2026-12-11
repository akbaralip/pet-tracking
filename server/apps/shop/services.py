from decimal import Decimal
from typing import Any
from django.db import transaction
from apps.qrcodes.models import QRCodeTag
from .models import (
    ChainColor,
    ChainModel,
    LocketDesign,
    Material,
    Product,
    ProductVariant,
    SizeOption,
)


class PricingValidationError(Exception):
    """Raised when selected customization options or quantities are invalid."""


class InsufficientStockError(Exception):
    """Raised when a product variant does not have enough available stock."""


def _q2(value: Decimal) -> Decimal:
    return value.quantize(Decimal('0.01'))


def _resolve_option(model_cls, option_id, allowed_qs, label: str):
    if not option_id:
        return None
    obj = model_cls.objects.filter(id=option_id, is_active=True).first()
    if not obj:
        raise PricingValidationError(f'Selected {label} is not available.')
    if not allowed_qs.filter(id=obj.id).exists():
        raise PricingValidationError(f'Selected {label} is not supported for this product.')
    return obj


def _find_matching_variant(product: Product, color, material, size) -> ProductVariant | None:
    active_variants = product.variants.filter(is_active=True).select_related('color', 'material', 'size')
    if not active_variants.exists():
        return None

    exact_key = ProductVariant.build_combination_key(
        color.id if color else None,
        material.id if material else None,
        size.id if size else None,
    )
    variant = active_variants.filter(combination_key=exact_key).first()
    if variant:
        return variant

    # Fallback when product variants omit material or size dimensions (e.g. null wildcard)
    qs = active_variants
    if color is not None:
        qs_color = qs.filter(color=color)
        if qs_color.exists():
            qs = qs_color
        else:
            return None
    if material is not None:
        qs_mat = qs.filter(material=material)
        if qs_mat.exists():
            qs = qs_mat
        elif qs.filter(material__isnull=True).exists():
            qs = qs.filter(material__isnull=True)
        else:
            return None
    if size is not None:
        qs_size = qs.filter(size=size)
        if qs_size.exists():
            qs = qs_size
        elif qs.filter(size__isnull=True).exists():
            qs = qs.filter(size__isnull=True)
        else:
            return None

    return qs.order_by('sku').first()


def calculate_customization_pricing(
    product: Product,
    *,
    variant_id=None,
    color_id=None,
    chain_model_id=None,
    locket_design_id=None,
    material_id=None,
    size_id=None,
    engraving_pet_name: str = '',
    engraving_text: str = '',
    quantity: int = 1,
) -> dict[str, Any]:
    """
    Independently compute and validate unit price, breakdown, variant match,
    engraving rules, and stock availability on the backend.
    """
    if not product.is_active:
        raise PricingValidationError('This product is currently unavailable.')
    if quantity < 1 or quantity > 50:
        raise PricingValidationError('Quantity must be between 1 and 50.')

    explicit_variant = None
    if variant_id:
        explicit_variant = ProductVariant.objects.select_related(
            'color', 'material', 'size'
        ).filter(id=variant_id, product=product, is_active=True).first()
        if not explicit_variant:
            raise PricingValidationError('Selected product variant is not available.')
        color_id = color_id or explicit_variant.color_id
        material_id = material_id or explicit_variant.material_id
        size_id = size_id or explicit_variant.size_id

    color = _resolve_option(ChainColor, color_id, product.available_colors.all(), 'chain color')
    chain_model = _resolve_option(
        ChainModel, chain_model_id, product.available_chain_models.all(), 'chain model'
    )
    locket_design = _resolve_option(
        LocketDesign, locket_design_id, product.available_lockets.all(), 'locket design'
    )
    material = _resolve_option(Material, material_id, product.available_materials.all(), 'material')
    size = _resolve_option(SizeOption, size_id, product.available_sizes.all(), 'size')

    pet_name = (engraving_pet_name or '').strip()
    extra_text = (engraving_text or '').strip()
    has_engraving = bool(pet_name or extra_text)

    if has_engraving:
        if locket_design and not locket_design.supports_engraving:
            raise PricingValidationError(
                f'{locket_design.name} does not support custom engraving.'
            )
        max_chars = locket_design.max_engraving_chars if locket_design else 24
        if len(pet_name) > max_chars:
            raise PricingValidationError(
                f'Pet name engraving must not exceed {max_chars} characters.'
            )
        if len(extra_text) > 60:
            raise PricingValidationError('Optional engraving text must not exceed 60 characters.')

    variant = explicit_variant or _find_matching_variant(product, color, material, size)

    line_items = []
    if variant and variant.price_override is not None:
        base_amount = _q2(variant.price_override)
        line_items.append({'key': 'base', 'label': f'{product.name} ({variant.sku})', 'amount': str(base_amount)})
        color_amount = Decimal('0.00')
        material_amount = Decimal('0.00')
        size_amount = Decimal('0.00')
    else:
        base_amount = _q2(product.base_price)
        line_items.append({'key': 'base', 'label': 'Base product price', 'amount': str(base_amount)})

        color_amount = _q2(color.additional_price) if color else Decimal('0.00')
        if color and color_amount > 0:
            line_items.append({'key': 'color', 'label': f'Finish: {color.name}', 'amount': str(color_amount)})

        material_amount = _q2(material.additional_price) if material else Decimal('0.00')
        if material and material_amount > 0:
            line_items.append({'key': 'material', 'label': f'Material: {material.name}', 'amount': str(material_amount)})

        size_amount = _q2(size.additional_price) if size else Decimal('0.00')
        if size and size_amount > 0:
            line_items.append({'key': 'size', 'label': f'Size: {size.code}', 'amount': str(size_amount)})

    chain_amount = _q2(chain_model.additional_price) if chain_model else Decimal('0.00')
    if chain_model and chain_amount > 0:
        line_items.append(
            {'key': 'chain_model', 'label': f'Chain model: {chain_model.name}', 'amount': str(chain_amount)}
        )

    locket_amount = _q2(locket_design.additional_price) if locket_design else Decimal('0.00')
    if locket_design and locket_amount > 0:
        line_items.append(
            {'key': 'locket_design', 'label': f'Locket: {locket_design.name}', 'amount': str(locket_amount)}
        )

    engraving_amount = (
        _q2(locket_design.engraving_price)
        if (has_engraving and locket_design and locket_design.engraving_price > 0)
        else Decimal('0.00')
    )
    if engraving_amount > 0:
        line_items.append(
            {'key': 'engraving', 'label': 'Custom engraving', 'amount': str(engraving_amount)}
        )

    unit_price = _q2(
        base_amount
        + color_amount
        + material_amount
        + size_amount
        + chain_amount
        + locket_amount
        + engraving_amount
    )
    total_price = _q2(unit_price * quantity)

    available_stock = variant.available_stock if variant else 0
    is_qr_enabled = bool(product.is_qr_enabled or (locket_design and locket_design.is_qr_enabled))

    qr_available_count = None
    qr_in_stock = True
    if is_qr_enabled:
        qr_available_count = QRCodeTag.objects.filter(
            status__in=[QRCodeTag.Status.PRINTED, QRCodeTag.Status.GENERATED],
            allocated_order_item_id__isnull=True,
            reservation_reference__isnull=True,
            pet__isnull=True,
        ).count()
        qr_in_stock = qr_available_count >= quantity

    has_active_variants = product.variants.filter(is_active=True).exists()
    if has_active_variants and not variant:
        unavailable_reason = 'Selected combination of color, material, and size is not available.'
        in_stock = False
    elif has_active_variants and available_stock < quantity:
        unavailable_reason = (
            'This combination is currently out of stock.'
            if available_stock == 0
            else f'Only {available_stock} unit(s) remaining in stock.'
        )
        in_stock = False
    elif is_qr_enabled and not qr_in_stock:
        unavailable_reason = 'Not enough QR tags available in the PetTrace QR inventory pool.'
        in_stock = False
    else:
        unavailable_reason = ''
        in_stock = bool(variant and available_stock >= quantity and qr_in_stock)

    return {
        'product_id': str(product.id),
        'variant_id': str(variant.id) if variant else None,
        'sku': variant.sku if variant else None,
        'available_stock': available_stock,
        'in_stock': in_stock,
        'unavailable_reason': unavailable_reason,
        'is_qr_enabled': is_qr_enabled,
        'qr_available_count': qr_available_count,
        'qr_in_stock': qr_in_stock,
        'unit_price': str(unit_price),
        'quantity': quantity,
        'total_price': str(total_price),
        'resolved': {
            'variant': variant,
            'color': color,
            'chain_model': chain_model,
            'locket_design': locket_design,
            'material': material,
            'size': size,
            'engraving_pet_name': pet_name,
            'engraving_text': extra_text,
        },
        'breakdown': {
            'base_price': str(base_amount),
            'color_price': str(color_amount),
            'material_price': str(material_amount),
            'size_price': str(size_amount),
            'chain_model_price': str(chain_amount),
            'locket_price': str(locket_amount),
            'engraving_price': str(engraving_amount),
            'unit_price': str(unit_price),
            'total_price': str(total_price),
            'line_items': line_items,
        },
    }


def reserve_variant_stock(variant_id, quantity: int) -> ProductVariant:
    """
    Atomically reserve stock for a ProductVariant using row-level locking
    so two concurrent checkouts cannot allocate the same unit.
    """
    if quantity <= 0:
        raise ValueError('Reservation quantity must be positive.')

    with transaction.atomic():
        variant = ProductVariant.objects.select_for_update().get(id=variant_id, is_active=True)
        if variant.available_stock < quantity:
            raise InsufficientStockError(
                f'Insufficient stock for SKU {variant.sku}. '
                f'Requested {quantity}, available {variant.available_stock}.'
            )
        variant.reserved_quantity += quantity
        variant.save(update_fields=['reserved_quantity', 'updated_at'])
        return variant


def confirm_variant_stock_deduction(variant_id, quantity: int) -> ProductVariant:
    """Finalize stock deduction once payment succeeds."""
    if quantity <= 0:
        raise ValueError('Deduction quantity must be positive.')

    with transaction.atomic():
        variant = ProductVariant.objects.select_for_update().get(id=variant_id)
        if variant.reserved_quantity < quantity or variant.stock_quantity < quantity:
            raise InsufficientStockError(
                f'Cannot finalize {quantity} units for SKU {variant.sku}; '
                f'stock={variant.stock_quantity}, reserved={variant.reserved_quantity}.'
            )
        variant.stock_quantity -= quantity
        variant.reserved_quantity -= quantity
        variant.save(update_fields=['stock_quantity', 'reserved_quantity', 'updated_at'])
        return variant


def release_variant_stock(variant_id, quantity: int) -> ProductVariant:
    """Release reserved stock if an order is cancelled or reservation expires."""
    if quantity <= 0:
        raise ValueError('Release quantity must be positive.')

    with transaction.atomic():
        variant = ProductVariant.objects.select_for_update().get(id=variant_id)
        variant.reserved_quantity = max(variant.reserved_quantity - quantity, 0)
        variant.save(update_fields=['reserved_quantity', 'updated_at'])
        return variant
