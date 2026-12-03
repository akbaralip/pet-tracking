import os
from datetime import date
from decimal import Decimal
from django.http import QueryDict
from rest_framework import serializers
from .models import Pet, PetPhoto

MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_GALLERY_BATCH_COUNT = 10
ALLOWED_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
ALLOWED_IMAGE_FORMATS = {'JPEG', 'PNG', 'WEBP', 'GIF'}


def validate_image_file(image):
    """Validate uploaded image file size (<= 5 MB), extension, and Pillow format."""
    if image is None:
        return image

    if getattr(image, 'size', 0) > MAX_PHOTO_SIZE_BYTES:
        raise serializers.ValidationError('Image file size must not exceed 5 MB.')

    filename = getattr(image, 'name', '') or ''
    ext = os.path.splitext(filename)[1].lower()
    if ext and ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise serializers.ValidationError(
            'Unsupported image file type. Allowed formats: JPG, JPEG, PNG, WEBP, GIF.'
        )

    pillow_image = getattr(image, 'image', None)
    image_format = getattr(pillow_image, 'format', None)
    if image_format and image_format.upper() not in ALLOWED_IMAGE_FORMATS:
        raise serializers.ValidationError(
            'Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP, GIF.'
        )

    return image


class PetPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = PetPhoto
        fields = ['id', 'image', 'caption', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate_image(self, value):
        return validate_image_file(value)


class PetPhotoBatchUploadSerializer(serializers.Serializer):
    """Supports uploading either a single `image` or multiple `images`."""

    image = serializers.ImageField(required=False, write_only=True)
    images = serializers.ListField(
        child=serializers.ImageField(),
        required=False,
        write_only=True,
    )
    caption = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')

    def validate_image(self, value):
        return validate_image_file(value)

    def validate_images(self, value):
        if len(value) > MAX_GALLERY_BATCH_COUNT:
            raise serializers.ValidationError(
                f'You can upload up to {MAX_GALLERY_BATCH_COUNT} gallery photos at once.'
            )
        for img in value:
            validate_image_file(img)
        return value

    def validate(self, attrs):
        single = attrs.get('image')
        multiple = attrs.get('images') or []
        if not single and not multiple:
            raise serializers.ValidationError(
                {'image': 'Please provide at least one image to upload.'}
            )
        return attrs


class PetSerializer(serializers.ModelSerializer):
    gallery_photos = PetPhotoSerializer(many=True, read_only=True)
    species_display = serializers.CharField(source='get_species_display', read_only=True)
    gender_display = serializers.CharField(source='get_gender_display', read_only=True)
    size_category_display = serializers.CharField(source='get_size_category_display', read_only=True)
    display_age = serializers.CharField(read_only=True)
    remove_profile_photo = serializers.BooleanField(write_only=True, required=False, default=False)
    uploaded_gallery_photos = serializers.ListField(
        child=serializers.ImageField(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = Pet
        fields = [
            'id',
            'owner',
            'name',
            'species',
            'species_display',
            'breed',
            'gender',
            'gender_display',
            'is_spayed_neutered',
            'birth_date',
            'approximate_age',
            'display_age',
            'weight_kg',
            'size_category',
            'size_category_display',
            'microchip_id',
            'license_tag_id',
            'medical_alerts',
            'medications_required',
            'behavioral_warnings',
            'veterinarian_details',
            'clinic_emergency_phone',
            'profile_photo',
            'gallery_photos',
            'remove_profile_photo',
            'uploaded_gallery_photos',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']
        extra_kwargs = {
            'breed': {'required': False, 'allow_blank': True},
            'approximate_age': {'required': False, 'allow_blank': True},
            'birth_date': {'required': False, 'allow_null': True},
            'weight_kg': {'required': False, 'allow_null': True},
            'microchip_id': {'required': False, 'allow_blank': True},
            'license_tag_id': {'required': False, 'allow_blank': True},
            'medical_alerts': {'required': False, 'allow_blank': True},
            'medications_required': {'required': False, 'allow_blank': True},
            'behavioral_warnings': {'required': False, 'allow_blank': True},
            'veterinarian_details': {'required': False, 'allow_blank': True},
            'clinic_emergency_phone': {'required': False, 'allow_blank': True},
            'profile_photo': {'required': False, 'allow_null': True},
        }

    def to_internal_value(self, data):
        # Normalize empty strings sent via multipart/form-data for nullable fields
        # Shallow-copy QueryDict lists to avoid deep-copying TemporaryUploadedFile handles.
        if isinstance(data, QueryDict):
            mutable_data = QueryDict('', mutable=True)
            for key, values in data.lists():
                if key in ('birth_date', 'weight_kg'):
                    mutable_data.setlist(key, [None if v == '' else v for v in values])
                elif key == 'profile_photo' and values == ['']:
                    continue
                else:
                    mutable_data.setlist(key, values)
        elif isinstance(data, dict):
            mutable_data = dict(data)
            for nullable_field in ('birth_date', 'weight_kg'):
                if mutable_data.get(nullable_field) == '':
                    mutable_data[nullable_field] = None
            if mutable_data.get('profile_photo') == '':
                mutable_data.pop('profile_photo', None)
        else:
            mutable_data = data

        return super().to_internal_value(mutable_data)

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Pet name cannot be blank.')
        return cleaned

    def validate_birth_date(self, value):
        if value is not None and value > date.today():
            raise serializers.ValidationError('Date of birth cannot be in the future.')
        return value

    def validate_weight_kg(self, value):
        if value is not None and value <= Decimal('0'):
            raise serializers.ValidationError('Weight must be greater than zero.')
        return value

    def validate_profile_photo(self, value):
        return validate_image_file(value)

    def validate_uploaded_gallery_photos(self, value):
        if len(value) > MAX_GALLERY_BATCH_COUNT:
            raise serializers.ValidationError(
                f'You can upload up to {MAX_GALLERY_BATCH_COUNT} gallery photos at once.'
            )
        for img in value:
            validate_image_file(img)
        return value

    def _create_gallery_photos(self, pet, photos):
        for img in photos:
            PetPhoto.objects.create(pet=pet, image=img)

    def create(self, validated_data):
        validated_data.pop('remove_profile_photo', False)
        gallery_files = validated_data.pop('uploaded_gallery_photos', [])
        pet = super().create(validated_data)
        self._create_gallery_photos(pet, gallery_files)
        return pet

    def update(self, instance, validated_data):
        remove_photo = validated_data.pop('remove_profile_photo', False)
        gallery_files = validated_data.pop('uploaded_gallery_photos', [])

        if remove_photo and 'profile_photo' not in validated_data:
            instance.profile_photo = None

        pet = super().update(instance, validated_data)
        self._create_gallery_photos(pet, gallery_files)
        return pet
