from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    ProductCategoryListView,
    ProductCustomizationViewSet,
    ProductViewSet,
    ShopFiltersMetaView,
)

app_name = 'shop'

router = DefaultRouter()
router.register('products', ProductViewSet, basename='product')
router.register('customizations', ProductCustomizationViewSet, basename='customization')

urlpatterns = [
    path('categories/', ProductCategoryListView.as_view(), name='category-list'),
    path('filters/', ShopFiltersMetaView.as_view(), name='filters-meta'),
    path('', include(router.urls)),
]
