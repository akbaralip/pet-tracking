from django.db import transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.shop.models import Product, ProductCustomization
from apps.shop.services import PricingValidationError, calculate_customization_pricing
from .models import Cart, CartItem
from .serializers import AddToCartSerializer, CartSerializer, UpdateCartItemSerializer


def _get_user_cart(user) -> Cart:
    cart, _ = Cart.objects.get_or_create(user=user)
    return (
        Cart.objects.filter(id=cart.id)
        .prefetch_related(
            'items',
            'items__product',
            'items__product__images',
            'items__variant',
            'items__customization',
            'items__color',
            'items__chain_model',
            'items__locket_design',
            'items__material',
            'items__size',
        )
        .first()
    )


class CartDetailView(APIView):
    """Retrieve or clear the authenticated user's persistent cart."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary='Get current user cart', responses={200: CartSerializer})
    def get(self, request):
        cart = _get_user_cart(request.user)
        serializer = CartSerializer(cart, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(summary='Clear all items from cart', responses={200: CartSerializer})
    def delete(self, request):
        cart = _get_user_cart(request.user)
        cart.items.all().delete()
        cart = _get_user_cart(request.user)
        return Response(CartSerializer(cart, context={'request': request}).data, status=status.HTTP_200_OK)


class CartItemAddView(APIView):
    """Add a customized or standard product to the authenticated user's cart."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary='Add an item to cart with server-side validation',
        request=AddToCartSerializer,
        responses={200: CartSerializer},
    )
    def post(self, request):
        serializer = AddToCartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        product = Product.objects.filter(id=data['product_id'], is_active=True).first()
        if not product:
            return Response({'detail': 'Product not found or unavailable.'}, status=status.HTTP_404_NOT_FOUND)

        customization = None
        if data.get('customization_id'):
            customization = ProductCustomization.objects.filter(
                id=data['customization_id'],
                user=request.user,
                product=product,
            ).first()
            if not customization:
                return Response(
                    {'detail': 'Saved customization was not found for this account.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if product.available_sizes.exists() and not data.get('size_id'):
            return Response(
                {'detail': 'Please select a measured neck size before adding to cart.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        quantity = data['quantity']

        with transaction.atomic():
            cart, _ = Cart.objects.get_or_create(user=request.user)

            try:
                pricing = calculate_customization_pricing(
                    product,
                    variant_id=data.get('variant_id'),
                    color_id=data.get('color_id'),
                    chain_model_id=data.get('chain_model_id'),
                    locket_design_id=data.get('locket_design_id'),
                    material_id=data.get('material_id'),
                    size_id=data.get('size_id'),
                    engraving_pet_name=data.get('engraving_pet_name', ''),
                    engraving_text=data.get('engraving_text', ''),
                    quantity=quantity,
                )
            except PricingValidationError as exc:
                return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

            if not pricing['in_stock']:
                return Response(
                    {'detail': pricing['unavailable_reason'] or 'Selected configuration is out of stock.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            resolved = pricing['resolved']
            config_hash = CartItem.compute_configuration_hash(
                product_id=product.id,
                color_id=resolved['color'].id if resolved['color'] else None,
                chain_model_id=resolved['chain_model'].id if resolved['chain_model'] else None,
                locket_design_id=resolved['locket_design'].id if resolved['locket_design'] else None,
                material_id=resolved['material'].id if resolved['material'] else None,
                size_id=resolved['size'].id if resolved['size'] else None,
                engraving_pet_name=resolved['engraving_pet_name'],
                engraving_text=resolved['engraving_text'],
                customization_id=customization.id if customization else None,
            )

            existing = CartItem.objects.select_for_update().filter(
                cart=cart,
                configuration_hash=config_hash,
            ).first()

            if existing:
                next_qty = existing.quantity + quantity
                if next_qty > 50 or next_qty > pricing['available_stock']:
                    return Response(
                        {'detail': f"Only {pricing['available_stock']} unit(s) available in stock."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                existing.quantity = next_qty
                existing.variant = resolved['variant']
                existing.save(update_fields=['quantity', 'variant', 'updated_at'])
            else:
                CartItem.objects.create(
                    cart=cart,
                    product=product,
                    variant=resolved['variant'],
                    customization=customization,
                    color=resolved['color'],
                    chain_model=resolved['chain_model'],
                    locket_design=resolved['locket_design'],
                    material=resolved['material'],
                    size=resolved['size'],
                    engraving_pet_name=resolved['engraving_pet_name'],
                    engraving_text=resolved['engraving_text'],
                    configuration_hash=config_hash,
                    quantity=quantity,
                )

        refreshed = _get_user_cart(request.user)
        return Response(CartSerializer(refreshed, context={'request': request}).data, status=status.HTTP_200_OK)


class CartItemDetailView(APIView):
    """Update quantity or remove a specific item from the authenticated user's cart."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary='Update cart item quantity',
        request=UpdateCartItemSerializer,
        responses={200: CartSerializer},
    )
    def patch(self, request, item_id):
        item = get_object_or_404(CartItem, id=item_id, cart__user=request.user)
        serializer = UpdateCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_qty = serializer.validated_data['quantity']

        try:
            pricing = calculate_customization_pricing(
                item.product,
                variant_id=item.variant_id,
                color_id=item.color_id,
                chain_model_id=item.chain_model_id,
                locket_design_id=item.locket_design_id,
                material_id=item.material_id,
                size_id=item.size_id,
                engraving_pet_name=item.engraving_pet_name,
                engraving_text=item.engraving_text,
                quantity=next_qty,
            )
        except PricingValidationError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if not pricing['in_stock']:
            return Response(
                {'detail': pricing['unavailable_reason'] or 'Requested quantity exceeds available stock.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item.quantity = next_qty
        item.save(update_fields=['quantity', 'updated_at'])

        refreshed = _get_user_cart(request.user)
        return Response(CartSerializer(refreshed, context={'request': request}).data, status=status.HTTP_200_OK)

    @extend_schema(summary='Remove item from cart', responses={200: CartSerializer})
    def delete(self, request, item_id):
        item = get_object_or_404(CartItem, id=item_id, cart__user=request.user)
        item.delete()
        refreshed = _get_user_cart(request.user)
        return Response(CartSerializer(refreshed, context={'request': request}).data, status=status.HTTP_200_OK)
