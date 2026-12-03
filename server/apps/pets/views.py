from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics, parsers, permissions, status, viewsets
from rest_framework.response import Response

from .models import Pet, PetPhoto
from .permissions import IsPetOwner
from .serializers import (
    PetPhotoBatchUploadSerializer,
    PetPhotoSerializer,
    PetSerializer,
)


class PetViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for authenticated pet owners to manage their own pets.
    """

    serializer_class = PetSerializer
    permission_classes = [permissions.IsAuthenticated, IsPetOwner]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Pet.objects.none()
        return (
            Pet.objects.filter(owner=self.request.user)
            .prefetch_related('gallery_photos')
        )

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @extend_schema(summary='List all pets owned by the authenticated user')
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(summary='Create a new pet profile')
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @extend_schema(summary='Retrieve a single pet profile')
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(summary='Replace a pet profile')
    def update(self, request, *args, **kwargs):
        return super().update(request, *args, **kwargs)

    @extend_schema(summary='Partially update a pet profile')
    def partial_update(self, request, *args, **kwargs):
        return super().partial_update(request, *args, **kwargs)

    @extend_schema(summary='Delete a pet profile')
    def destroy(self, request, *args, **kwargs):
        return super().destroy(request, *args, **kwargs)


class PetPhotoListCreateView(generics.GenericAPIView):
    """List or upload additional gallery photos for an owned pet."""

    permission_classes = [permissions.IsAuthenticated, IsPetOwner]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser]
    serializer_class = PetPhotoBatchUploadSerializer

    def _get_owned_pet(self):
        pet = get_object_or_404(Pet, id=self.kwargs['pet_id'], owner=self.request.user)
        self.check_object_permissions(self.request, pet)
        return pet

    @extend_schema(
        summary='List gallery photos for a pet',
        responses={200: PetPhotoSerializer(many=True)},
    )
    def get(self, request, pet_id):
        pet = self._get_owned_pet()
        serializer = PetPhotoSerializer(
            pet.gallery_photos.all(),
            many=True,
            context={'request': request},
        )
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        summary='Upload one or more gallery photos for a pet',
        request=PetPhotoBatchUploadSerializer,
        responses={201: PetPhotoSerializer(many=True)},
    )
    def post(self, request, pet_id):
        pet = self._get_owned_pet()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        caption = serializer.validated_data.get('caption', '')
        files = []
        if serializer.validated_data.get('image'):
            files.append(serializer.validated_data['image'])
        if serializer.validated_data.get('images'):
            files.extend(serializer.validated_data['images'])

        created_photos = [
            PetPhoto.objects.create(pet=pet, image=img, caption=caption)
            for img in files
        ]
        response_serializer = PetPhotoSerializer(
            created_photos,
            many=True,
            context={'request': request},
        )
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class PetPhotoDestroyView(generics.DestroyAPIView):
    """Delete an additional gallery photo for an owned pet."""

    permission_classes = [permissions.IsAuthenticated, IsPetOwner]
    serializer_class = PetPhotoSerializer

    def get_object(self):
        photo = get_object_or_404(
            PetPhoto,
            id=self.kwargs['photo_id'],
            pet_id=self.kwargs['pet_id'],
            pet__owner=self.request.user,
        )
        self.check_object_permissions(self.request, photo)
        return photo

    @extend_schema(summary='Delete a gallery photo from a pet')
    def delete(self, request, *args, **kwargs):
        return super().delete(request, *args, **kwargs)
