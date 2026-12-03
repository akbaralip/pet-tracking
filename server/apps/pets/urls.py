from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    PetPhotoDestroyView,
    PetPhotoListCreateView,
    PetViewSet,
)

app_name = 'pets'

router = DefaultRouter()
router.register('', PetViewSet, basename='pet')

urlpatterns = [
    path('<uuid:pet_id>/photos/', PetPhotoListCreateView.as_view(), name='pet-photo-list'),
    path(
        '<uuid:pet_id>/photos/<uuid:photo_id>/',
        PetPhotoDestroyView.as_view(),
        name='pet-photo-detail',
    ),
    path('', include(router.urls)),
]
