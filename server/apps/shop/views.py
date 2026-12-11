from decimal import Decimal, InvalidOperation
from django.db.models import Count, Exists, F, Max, Min, OuterRef, Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, parsers, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    ChainColor,
    Material,
    Product,
    ProductCategory,
    ProductCustomization,
    ProductVariant,
    SizeOption,
)
from .serializers import (
    ChainColorSerializer,
    MaterialSerializer,
    PriceCalculationRequestSerializer,
    ProductCategorySerializer,
    ProductCustomizationSerializer,
    ProductDetailSerializer,
    ProductListSerializer,
    SizeOptionSerializer,
)
from .services import PricingValidationError, calculate_customization_pricing


class ProductPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = 'page_size'
    max_page_size = 48

    def get_paginated_response(self, data):
        return Response({
            'count': self.page.paginator.count,
            'total_pages': self.page.paginator.num_pages,
            'current_page': self.page.number,
            'page_size': self.get_page_size(self.request),
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        })


class ProductCategoryListView(generics.ListAPIView):
    """Public list of active shop categories."""

    permission_classes = [permissions.AllowAny]
    serializer_class = ProductCategorySerializer

    def get_queryset(self):
        return (
            ProductCategory.objects.filter(is_active=True)
            .annotate(product_count=Count('products', filter=Q(products__is_active=True)))
            .order_by('display_order', 'name')
        )


class ShopFiltersMetaView(APIView):
    """Public filter metadata (categories, colors, materials, sizes, price bounds)."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(summary='Get boutique shop filter options and price bounds')
    def get(self, request):
        active_products = Product.objects.filter(is_active=True)
        price_bounds = active_products.aggregate(
            min_price=Min('base_price'),
            max_price=Max('base_price'),
        )
        categories = (
            ProductCategory.objects.filter(is_active=True)
            .annotate(product_count=Count('products', filter=Q(products__is_active=True)))
            .order_by('display_order', 'name')
        )
        return Response({
            'categories': ProductCategorySerializer(
                categories, many=True, context={'request': request}
            ).data,
            'colors': ChainColorSerializer(
                ChainColor.objects.filter(is_active=True),
                many=True,
                context={'request': request},
            ).data,
            'materials': MaterialSerializer(
                Material.objects.filter(is_active=True),
                many=True,
                context={'request': request},
            ).data,
            'sizes': SizeOptionSerializer(
                SizeOption.objects.filter(is_active=True),
                many=True,
                context={'request': request},
            ).data,
            'price_range': {
                'min': str(price_bounds['min_price'] or Decimal('0.00')),
                'max': str(price_bounds['max_price'] or Decimal('0.00')),
            },
        })


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Public read-only product catalog with search, filtering, sorting,
    pagination, and server-side customization price calculation.
    """

    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'
    pagination_class = ProductPagination

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return ProductDetailSerializer
        return ProductListSerializer

    def get_queryset(self):
        queryset = (
            Product.objects.filter(is_active=True, category__is_active=True)
            .select_related('category')
            .prefetch_related(
                'images',
                'available_colors',
                'available_chain_models',
                'available_lockets',
                'available_materials',
                'available_sizes',
                'variants',
                'variants__color',
                'variants__material',
                'variants__size',
            )
        )

        if self.action != 'list':
            return queryset

        params = self.request.query_params

        search = params.get('search', '').strip()
        if search:
            matching_ids = Product.objects.filter(
                Q(name__icontains=search)
                | Q(product_type__icontains=search)
                | Q(short_description__icontains=search)
                | Q(category__name__icontains=search)
                | Q(available_chain_models__name__icontains=search)
                | Q(available_lockets__name__icontains=search)
                | Q(available_materials__name__icontains=search)
                | Q(variants__material__name__icontains=search)
            ).values('id')
            queryset = queryset.filter(id__in=matching_ids)

        category = params.get('category', '').strip()
        if category:
            queryset = queryset.filter(category__slug=category)

        color = params.get('color', '').strip()
        if color:
            queryset = queryset.filter(
                Q(available_colors__slug=color)
                | Exists(
                    ProductVariant.objects.filter(
                        product_id=OuterRef('pk'),
                        is_active=True,
                        color__slug=color,
                    )
                )
            )

        material = params.get('material', '').strip()
        if material:
            queryset = queryset.filter(
                Q(available_materials__slug=material)
                | Exists(
                    ProductVariant.objects.filter(
                        product_id=OuterRef('pk'),
                        is_active=True,
                        material__slug=material,
                    )
                )
            )

        size = params.get('size', '').strip().upper()
        if size:
            queryset = queryset.filter(
                Q(available_sizes__code=size)
                | Exists(
                    ProductVariant.objects.filter(
                        product_id=OuterRef('pk'),
                        is_active=True,
                        size__code=size,
                    )
                )
            )

        min_price = params.get('min_price', '').strip()
        if min_price:
            try:
                queryset = queryset.filter(base_price__gte=Decimal(min_price))
            except (InvalidOperation, ValueError):
                return queryset.none()

        max_price = params.get('max_price', '').strip()
        if max_price:
            try:
                queryset = queryset.filter(base_price__lte=Decimal(max_price))
            except (InvalidOperation, ValueError):
                return queryset.none()

        in_stock = params.get('in_stock', '').strip().lower()
        if in_stock in ('true', '1', 'yes'):
            queryset = queryset.filter(
                Exists(
                    ProductVariant.objects.filter(
                        product_id=OuterRef('pk'),
                        is_active=True,
                        stock_quantity__gt=F('reserved_quantity'),
                    )
                )
            )

        customizable = params.get('customizable', '').strip().lower()
        if customizable in ('true', '1', 'yes'):
            queryset = queryset.filter(is_customizable=True)

        qr_enabled = params.get('qr_enabled', '').strip().lower()
        if qr_enabled in ('true', '1', 'yes'):
            queryset = queryset.filter(is_qr_enabled=True)

        queryset = queryset.distinct()

        sort = params.get('sort', 'newest').strip().lower()
        sort_map = {
            'newest': '-created_at',
            'price_asc': 'base_price',
            'price_desc': '-base_price',
            'popular': '-popularity_score',
        }
        queryset = queryset.order_by(sort_map.get(sort, '-created_at'), 'name')
        return queryset

    @extend_schema(
        summary='List boutique products with search, filters, and sorting',
        parameters=[
            OpenApiParameter('search', OpenApiTypes.STR),
            OpenApiParameter('category', OpenApiTypes.STR),
            OpenApiParameter('color', OpenApiTypes.STR),
            OpenApiParameter('material', OpenApiTypes.STR),
            OpenApiParameter('size', OpenApiTypes.STR),
            OpenApiParameter('min_price', OpenApiTypes.NUMBER),
            OpenApiParameter('max_price', OpenApiTypes.NUMBER),
            OpenApiParameter('in_stock', OpenApiTypes.BOOL),
            OpenApiParameter('customizable', OpenApiTypes.BOOL),
            OpenApiParameter('sort', OpenApiTypes.STR, description='newest, price_asc, price_desc, popular'),
        ],
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        summary='Calculate and validate server-side customization pricing',
        request=PriceCalculationRequestSerializer,
    )
    @action(detail=True, methods=['post'], url_path='calculate-price')
    def calculate_price(self, request, slug=None):
        product = self.get_object()
        serializer = PriceCalculationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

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
                quantity=data.get('quantity', 1),
            )
        except PricingValidationError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                'product_id': pricing['product_id'],
                'variant_id': pricing['variant_id'],
                'sku': pricing['sku'],
                'available_stock': pricing['available_stock'],
                'in_stock': pricing['in_stock'],
                'unavailable_reason': pricing['unavailable_reason'],
                'is_qr_enabled': pricing['is_qr_enabled'],
                'qr_available_count': pricing['qr_available_count'],
                'qr_in_stock': pricing['qr_in_stock'],
                'unit_price': pricing['unit_price'],
                'quantity': pricing['quantity'],
                'total_price': pricing['total_price'],
                'breakdown': pricing['breakdown'],
            },
            status=status.HTTP_200_OK,
        )


class ProductCustomizationViewSet(
    viewsets.GenericViewSet,
    generics.mixins.CreateModelMixin,
    generics.mixins.RetrieveModelMixin,
    generics.mixins.UpdateModelMixin,
    generics.mixins.ListModelMixin,
):
    """
    Authenticated endpoints for saving and retrieving private customization
    & virtual try-on previews belonging strictly to `request.user`.
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ProductCustomizationSerializer
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return ProductCustomization.objects.none()
        return (
            ProductCustomization.objects.filter(user=self.request.user)
            .select_related('product', 'color', 'chain_model', 'locket_design', 'material', 'size')
        )
