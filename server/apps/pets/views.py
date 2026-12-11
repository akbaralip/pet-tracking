from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, parsers, permissions, status, viewsets
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .models import Pet, PetPhoto
from .permissions import IsPetOwner
from .serializers import (
    PetPhotoBatchUploadSerializer,
    PetPhotoSerializer,
    PetSerializer,
)


class PetPagination(PageNumberPagination):
    """Server-side pagination for the authenticated owner's pet list."""

    page_size = 6
    page_size_query_param = 'page_size'
    max_page_size = 50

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

    def get_paginated_response_schema(self, schema):
        return {
            'type': 'object',
            'required': ['count', 'results'],
            'properties': {
                'count': {'type': 'integer', 'example': 12},
                'total_pages': {'type': 'integer', 'example': 2},
                'current_page': {'type': 'integer', 'example': 1},
                'page_size': {'type': 'integer', 'example': 6},
                'next': {'type': 'string', 'nullable': True, 'format': 'uri'},
                'previous': {'type': 'string', 'nullable': True, 'format': 'uri'},
                'results': schema,
            },
        }


class PetViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for authenticated pet owners to manage their own pets.
    """

    serializer_class = PetSerializer
    permission_classes = [permissions.IsAuthenticated, IsPetOwner]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]
    pagination_class = PetPagination

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Pet.objects.none()

        queryset = (
            Pet.objects.filter(owner=self.request.user)
            .prefetch_related('gallery_photos')
        )

        # Only apply list search/filters on collection list requests
        if self.action != 'list':
            return queryset

        params = self.request.query_params

        search = params.get('search', '').strip()
        if search:
            queryset = queryset.filter(name__icontains=search)

        species = params.get('species', '').strip().upper()
        if species:
            if species in Pet.Species.values:
                queryset = queryset.filter(species=species)
            else:
                return queryset.none()

        gender = params.get('gender', '').strip().upper()
        if gender:
            if gender in Pet.Gender.values:
                queryset = queryset.filter(gender=gender)
            else:
                return queryset.none()

        size_category = params.get('size_category', '').strip().upper()
        if size_category:
            if size_category in Pet.SizeCategory.values:
                queryset = queryset.filter(size_category=size_category)
            else:
                return queryset.none()

        breed = params.get('breed', '').strip()
        if breed:
            queryset = queryset.filter(breed__icontains=breed)

        return queryset

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @extend_schema(
        summary='List all pets owned by the authenticated user',
        parameters=[
            OpenApiParameter('search', OpenApiTypes.STR, description='Case-insensitive search by pet name'),
            OpenApiParameter('species', OpenApiTypes.STR, description='Filter by species (DOG, CAT, BIRD, RABBIT, OTHER)'),
            OpenApiParameter('gender', OpenApiTypes.STR, description='Filter by gender (MALE, FEMALE, UNKNOWN)'),
            OpenApiParameter('size_category', OpenApiTypes.STR, description='Filter by size category (XS, S, M, L, XL)'),
            OpenApiParameter('breed', OpenApiTypes.STR, description='Case-insensitive filter by breed'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Page number'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Results per page (max 50)'),
        ],
    )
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
