import io
import os
import shutil
import tempfile
from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Pet, PetPhoto

User = get_user_model()


def create_test_image(name='test.png', color='blue', fmt='PNG', content_type='image/png'):
    """Generate a valid in-memory image for upload tests."""
    buffer = io.BytesIO()
    image = Image.new('RGB', (40, 40), color=color)
    image.save(buffer, format=fmt)
    buffer.seek(0)
    return SimpleUploadedFile(name, buffer.read(), content_type=content_type)


class PetManagementAPITests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp()
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media)
        self.media_override.enable()

        self.owner1 = User.objects.create_user(
            email='owner1@example.com',
            password='Password123!',
            first_name='Alice',
            last_name='Smith',
        )
        self.owner2 = User.objects.create_user(
            email='owner2@example.com',
            password='Password123!',
            first_name='Bob',
            last_name='Jones',
        )
        self.list_url = reverse('pets:pet-list')

    def tearDown(self):
        self.media_override.disable()
        shutil.rmtree(self.temp_media, ignore_errors=True)

    def _detail_url(self, pet_id):
        return reverse('pets:pet-detail', kwargs={'pk': pet_id})

    def _photos_url(self, pet_id):
        return reverse('pets:pet-photo-list', kwargs={'pet_id': pet_id})

    def _photo_detail_url(self, pet_id, photo_id):
        return reverse('pets:pet-photo-detail', kwargs={'pet_id': pet_id, 'photo_id': photo_id})

    def test_unauthenticated_requests_rejected(self):
        pet = Pet.objects.create(owner=self.owner1, name='Buddy')
        self.assertEqual(self.client.get(self.list_url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post(self.list_url, {'name': 'Max'}).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(self._detail_url(pet.id)).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(self._photos_url(pet.id)).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_multiple_pets_with_all_fields_and_photos(self):
        self.client.force_authenticate(user=self.owner1)

        payload_1 = {
            'name': 'Bella',
            'species': Pet.Species.DOG,
            'breed': 'Golden Retriever',
            'gender': Pet.Gender.FEMALE,
            'is_spayed_neutered': True,
            'birth_date': (date.today() - timedelta(days=400)).isoformat(),
            'approximate_age': '',
            'weight_kg': '28.50',
            'size_category': Pet.SizeCategory.L,
            'microchip_id': '985112003456789',
            'license_tag_id': 'RAB-2026-8841',
            'medical_alerts': 'Severe chicken allergy',
            'medications_required': 'Daily allergy chewables (Apoquel 16mg)',
            'behavioral_warnings': 'Friendly, jumps when excited',
            'veterinarian_details': 'Dr. Sarah Lee - Oakwood Vet Clinic, 450 Main St',
            'clinic_emergency_phone': '+1-555-234-5678',
            'profile_photo': create_test_image('bella.png', 'gold'),
            'uploaded_gallery_photos': [
                create_test_image('bella_side.jpg', 'orange', fmt='JPEG', content_type='image/jpeg'),
            ],
            'owner': str(self.owner2.id),  # Should be ignored in favor of request.user
        }

        res1 = self.client.post(self.list_url, payload_1, format='multipart')
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res1.data['name'], 'Bella')
        self.assertEqual(res1.data['owner'], self.owner1.id)
        self.assertEqual(res1.data['species'], Pet.Species.DOG)
        self.assertEqual(res1.data['size_category'], Pet.SizeCategory.L)
        self.assertTrue(res1.data['is_spayed_neutered'])
        self.assertEqual(Decimal(res1.data['weight_kg']), Decimal('28.50'))
        self.assertEqual(res1.data['microchip_id'], '985112003456789')
        self.assertEqual(res1.data['license_tag_id'], 'RAB-2026-8841')
        self.assertEqual(res1.data['medical_alerts'], 'Severe chicken allergy')
        self.assertEqual(res1.data['medications_required'], 'Daily allergy chewables (Apoquel 16mg)')
        self.assertEqual(res1.data['behavioral_warnings'], 'Friendly, jumps when excited')
        self.assertEqual(res1.data['veterinarian_details'], 'Dr. Sarah Lee - Oakwood Vet Clinic, 450 Main St')
        self.assertEqual(res1.data['clinic_emergency_phone'], '+1-555-234-5678')
        self.assertTrue(res1.data['profile_photo'])
        self.assertTrue(res1.data['display_age'])
        self.assertEqual(len(res1.data['gallery_photos']), 1)

        # Verify uploaded gallery photo file was actually written to storage
        saved_pet = Pet.objects.get(id=res1.data['id'])
        gallery_photo = saved_pet.gallery_photos.first()
        self.assertIsNotNone(gallery_photo)
        self.assertTrue(os.path.exists(gallery_photo.image.path))

        payload_2 = {
            'name': 'Milo',
            'species': Pet.Species.CAT,
            'breed': 'Siamese',
            'gender': Pet.Gender.MALE,
            'is_spayed_neutered': True,
            'approximate_age': '3 years',
            'size_category': Pet.SizeCategory.S,
        }
        res2 = self.client.post(self.list_url, payload_2, format='json')
        self.assertEqual(res2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res2.data['display_age'], '3 years')

        list_res = self.client.get(self.list_url)
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data['count'], 2)
        self.assertEqual(len(list_res.data['results']), 2)

    def test_owner_isolation_across_crud_and_photos(self):
        pet1 = Pet.objects.create(owner=self.owner1, name='Luna', species=Pet.Species.CAT)
        pet2 = Pet.objects.create(owner=self.owner2, name='Rocky', species=Pet.Species.DOG)
        photo2 = PetPhoto.objects.create(pet=pet2, image=create_test_image('rocky.png'))

        self.client.force_authenticate(user=self.owner1)

        # List only returns owner1's pet
        list_res = self.client.get(self.list_url)
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data['count'], 1)
        self.assertEqual(len(list_res.data['results']), 1)
        self.assertEqual(list_res.data['results'][0]['id'], str(pet1.id))

        # Cannot retrieve, update, or delete owner2's pet
        self.assertEqual(self.client.get(self._detail_url(pet2.id)).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.patch(self._detail_url(pet2.id), {'name': 'Hacked'}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(self.client.delete(self._detail_url(pet2.id)).status_code, status.HTTP_404_NOT_FOUND)

        # Cannot list, upload, or delete owner2's gallery photos
        self.assertEqual(self.client.get(self._photos_url(pet2.id)).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.post(
                self._photos_url(pet2.id),
                {'image': create_test_image('x.png')},
                format='multipart',
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.delete(self._photo_detail_url(pet2.id, photo2.id)).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertTrue(Pet.objects.filter(id=pet2.id).exists())
        self.assertTrue(PetPhoto.objects.filter(id=photo2.id).exists())

    def test_update_replace_remove_photo_and_delete_pet(self):
        self.client.force_authenticate(user=self.owner1)
        pet = Pet.objects.create(
            owner=self.owner1,
            name='Charlie',
            species=Pet.Species.DOG,
            profile_photo=create_test_image('charlie.png'),
        )
        original_photo_name = pet.profile_photo.name

        # Replace profile photo
        replace_res = self.client.patch(
            self._detail_url(pet.id),
            {'profile_photo': create_test_image('charlie_new.png', color='green')},
            format='multipart',
        )
        self.assertEqual(replace_res.status_code, status.HTTP_200_OK)
        self.assertTrue(replace_res.data['profile_photo'])
        pet.refresh_from_db()
        self.assertNotEqual(pet.profile_photo.name, original_photo_name)

        # Update fields and remove profile photo
        patch_res = self.client.patch(
            self._detail_url(pet.id),
            {
                'name': 'Charlie Jr.',
                'weight_kg': '14.25',
                'size_category': Pet.SizeCategory.M,
                'remove_profile_photo': 'true',
                'birth_date': '',
            },
            format='multipart',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['name'], 'Charlie Jr.')
        self.assertEqual(Decimal(patch_res.data['weight_kg']), Decimal('14.25'))
        self.assertIsNone(patch_res.data['profile_photo'])

        # Delete pet
        del_res = self.client.delete(self._detail_url(pet.id))
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Pet.objects.filter(id=pet.id).exists())

    def test_gallery_photo_upload_and_delete(self):
        self.client.force_authenticate(user=self.owner1)
        pet = Pet.objects.create(owner=self.owner1, name='Coco', species=Pet.Species.BIRD)

        # Upload multiple gallery photos
        upload_res = self.client.post(
            self._photos_url(pet.id),
            {
                'images': [
                    create_test_image('g1.png', 'red'),
                    create_test_image('g2.png', 'green'),
                ],
                'caption': 'Park day',
            },
            format='multipart',
        )
        self.assertEqual(upload_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(upload_res.data), 2)
        first_photo_id = upload_res.data[0]['id']

        # List gallery photos
        list_res = self.client.get(self._photos_url(pet.id))
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 2)

        # Delete one gallery photo
        del_res = self.client.delete(self._photo_detail_url(pet.id, first_photo_id))
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(pet.gallery_photos.count(), 1)

    def test_validation_errors(self):
        self.client.force_authenticate(user=self.owner1)

        # Blank name
        res_blank = self.client.post(self.list_url, {'name': '   '}, format='json')
        self.assertEqual(res_blank.status_code, status.HTTP_400_BAD_REQUEST)

        # Future birth_date
        future_date = (date.today() + timedelta(days=10)).isoformat()
        res_future = self.client.post(
            self.list_url,
            {'name': 'Rex', 'birth_date': future_date},
            format='json',
        )
        self.assertEqual(res_future.status_code, status.HTTP_400_BAD_REQUEST)

        # Non-positive weight
        res_weight = self.client.post(
            self.list_url,
            {'name': 'Rex', 'weight_kg': '-2.5'},
            format='json',
        )
        self.assertEqual(res_weight.status_code, status.HTTP_400_BAD_REQUEST)

    def test_photo_type_and_size_validation(self):
        self.client.force_authenticate(user=self.owner1)
        pet = Pet.objects.create(owner=self.owner1, name='Rex', species=Pet.Species.DOG)

        # Reject non-image file
        text_file = SimpleUploadedFile('notes.txt', b'not an image', content_type='text/plain')
        res_txt = self.client.post(
            self.list_url,
            {'name': 'Rex', 'profile_photo': text_file},
            format='multipart',
        )
        self.assertEqual(res_txt.status_code, status.HTTP_400_BAD_REQUEST)

        # Reject unsupported image format (BMP)
        bmp_file = create_test_image('bad.bmp', fmt='BMP', content_type='image/bmp')
        res_bmp = self.client.post(
            self._photos_url(pet.id),
            {'image': bmp_file},
            format='multipart',
        )
        self.assertEqual(res_bmp.status_code, status.HTTP_400_BAD_REQUEST)

        # Accept valid image larger than Django's 2.5 MB in-memory threshold (TemporaryUploadedFile)
        valid_png_bytes = create_test_image('valid_large.png').read()
        large_valid_png = SimpleUploadedFile(
            'valid_large.png',
            valid_png_bytes + (b'\x00' * (3 * 1024 * 1024)),
            content_type='image/png',
        )
        res_large_ok = self.client.post(
            self.list_url,
            {'name': 'Rex Large', 'profile_photo': large_valid_png},
            format='multipart',
        )
        self.assertEqual(res_large_ok.status_code, status.HTTP_201_CREATED)

        # Reject oversized valid PNG (> 5 MB)
        oversized = SimpleUploadedFile(
            'huge.png',
            valid_png_bytes + (b'\x00' * (5 * 1024 * 1024 + 10)),
            content_type='image/png',
        )
        res_size = self.client.post(
            self.list_url,
            {'name': 'Rex', 'profile_photo': oversized},
            format='multipart',
        )
        self.assertEqual(res_size.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('5 MB', str(res_size.data['profile_photo'][0]))

    def test_search_and_filter_pets_with_owner_isolation(self):
        Pet.objects.create(
            owner=self.owner1,
            name='Bella',
            species=Pet.Species.DOG,
            breed='Golden Retriever',
            gender=Pet.Gender.FEMALE,
            size_category=Pet.SizeCategory.L,
        )
        Pet.objects.create(
            owner=self.owner1,
            name='Bellamy',
            species=Pet.Species.CAT,
            breed='Siamese',
            gender=Pet.Gender.MALE,
            size_category=Pet.SizeCategory.S,
        )
        Pet.objects.create(
            owner=self.owner1,
            name='Max',
            species=Pet.Species.DOG,
            breed='Labrador Retriever',
            gender=Pet.Gender.MALE,
            size_category=Pet.SizeCategory.L,
        )
        # Other owner's pet with matching name/species must never appear
        Pet.objects.create(
            owner=self.owner2,
            name='Bella Shadow',
            species=Pet.Species.DOG,
            breed='Golden Retriever',
            gender=Pet.Gender.FEMALE,
            size_category=Pet.SizeCategory.L,
        )

        self.client.force_authenticate(user=self.owner1)

        # Case-insensitive name search
        search_res = self.client.get(self.list_url, {'search': 'bella'})
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertEqual(search_res.data['count'], 2)
        names = {item['name'] for item in search_res.data['results']}
        self.assertEqual(names, {'Bella', 'Bellamy'})

        # Filter by species
        species_res = self.client.get(self.list_url, {'species': 'DOG'})
        self.assertEqual(species_res.status_code, status.HTTP_200_OK)
        self.assertEqual(species_res.data['count'], 2)

        # Filter by gender and breed
        combo_res = self.client.get(
            self.list_url,
            {'species': 'DOG', 'gender': 'MALE', 'breed': 'retriever', 'size_category': 'L'},
        )
        self.assertEqual(combo_res.status_code, status.HTTP_200_OK)
        self.assertEqual(combo_res.data['count'], 1)
        self.assertEqual(combo_res.data['results'][0]['name'], 'Max')

        # Combined search + filter
        search_filter_res = self.client.get(self.list_url, {'search': 'BELLA', 'species': 'CAT'})
        self.assertEqual(search_filter_res.status_code, status.HTTP_200_OK)
        self.assertEqual(search_filter_res.data['count'], 1)
        self.assertEqual(search_filter_res.data['results'][0]['name'], 'Bellamy')

        # No matches returns empty paginated response
        empty_res = self.client.get(self.list_url, {'search': 'NonExistentPet'})
        self.assertEqual(empty_res.status_code, status.HTTP_200_OK)
        self.assertEqual(empty_res.data['count'], 0)
        self.assertEqual(empty_res.data['results'], [])

        # Invalid choice filter returns empty results
        invalid_res = self.client.get(self.list_url, {'species': 'DRAGON'})
        self.assertEqual(invalid_res.status_code, status.HTTP_200_OK)
        self.assertEqual(invalid_res.data['count'], 0)

    def test_pagination_across_pages_and_mutations(self):
        self.client.force_authenticate(user=self.owner1)

        created_pets = []
        for idx in range(8):
            created_pets.append(
                Pet.objects.create(
                    owner=self.owner1,
                    name=f'Pet {idx + 1}',
                    species=Pet.Species.DOG,
                )
            )

        # Default page size is 6 -> page 1 has 6, page 2 has 2
        page1 = self.client.get(self.list_url)
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 8)
        self.assertEqual(page1.data['total_pages'], 2)
        self.assertEqual(page1.data['current_page'], 1)
        self.assertIsNotNone(page1.data['next'])
        self.assertIsNone(page1.data['previous'])
        self.assertEqual(len(page1.data['results']), 6)

        page2 = self.client.get(self.list_url, {'page': 2})
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(page2.data['current_page'], 2)
        self.assertIsNone(page2.data['next'])
        self.assertIsNotNone(page2.data['previous'])
        self.assertEqual(len(page2.data['results']), 2)

        # Custom page_size=1 (used by dashboard summary)
        summary = self.client.get(self.list_url, {'page': 1, 'page_size': 1})
        self.assertEqual(summary.status_code, status.HTTP_200_OK)
        self.assertEqual(summary.data['count'], 8)
        self.assertEqual(len(summary.data['results']), 1)

        # Adding a pet updates total count
        create_res = self.client.post(self.list_url, {'name': 'Newest Pet'}, format='json')
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        after_add = self.client.get(self.list_url)
        self.assertEqual(after_add.data['count'], 9)
        self.assertEqual(after_add.data['results'][0]['name'], 'Newest Pet')

        # Deleting a pet updates count and page count
        for pet in created_pets[:3]:
            del_res = self.client.delete(self._detail_url(pet.id))
            self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)

        after_delete = self.client.get(self.list_url)
        self.assertEqual(after_delete.data['count'], 6)
        self.assertEqual(after_delete.data['total_pages'], 1)
        self.assertIsNone(after_delete.data['next'])
