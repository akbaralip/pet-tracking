import uuid
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.pets.models import Pet
from .models import QRCodeTag
from .services import (
    InsufficientQRInventoryError,
    confirm_qr_reservation,
    generate_qr_batch,
    release_expired_qr_reservations,
    release_qr_reservation,
    reserve_qr_tags,
)

User = get_user_model()


class QRInventoryAndActivationTests(APITestCase):
    def setUp(self):
        self.owner1 = User.objects.create_user(
            email='qr_owner1@example.com',
            password='Password123!',
            first_name='Alice',
            last_name='Owner',
        )
        self.owner2 = User.objects.create_user(
            email='qr_owner2@example.com',
            password='Password123!',
            first_name='Bob',
            last_name='Owner',
        )
        self.admin = User.objects.create_superuser(
            email='qr_admin@example.com',
            password='Password123!',
            first_name='Admin',
            last_name='User',
        )
        self.pet1 = Pet.objects.create(owner=self.owner1, name='Rex', species=Pet.Species.DOG)
        self.pet2 = Pet.objects.create(owner=self.owner2, name='Luna', species=Pet.Species.DOG)

    def test_qr_reservation_prevents_double_allocation(self):
        generate_qr_batch('BATCH-TEST-1', 3)

        first = reserve_qr_tags(2, reference='ORDER-A', user=self.owner1)
        second = reserve_qr_tags(1, reference='ORDER-B', user=self.owner2)

        self.assertEqual(len(first), 2)
        self.assertEqual(len(second), 1)
        self.assertTrue(set(t.id for t in first).isdisjoint(set(t.id for t in second)))

        with self.assertRaises(InsufficientQRInventoryError):
            reserve_qr_tags(1, reference='ORDER-C', user=self.owner1)

    def test_qr_confirm_and_activation_lifecycle(self):
        generate_qr_batch('BATCH-TEST-2', 2)
        reserved = reserve_qr_tags(1, reference='ORDER-100', user=self.owner1)
        order_item_uuid = uuid.uuid4()
        assigned = confirm_qr_reservation('ORDER-100', [order_item_uuid])

        self.assertEqual(assigned[0].id, reserved[0].id)
        self.assertEqual(assigned[0].status, QRCodeTag.Status.ASSIGNED)
        self.assertEqual(assigned[0].allocated_order_item_id, order_item_uuid)

        # Wrong owner cannot activate another user's assigned QR tag
        self.client.force_authenticate(user=self.owner2)
        res_wrong = self.client.post(
            reverse('qrcodes:activate-qr-tag'),
            {'activation_code': assigned[0].activation_code, 'pet_id': str(self.pet2.id)},
            format='json',
        )
        self.assertEqual(res_wrong.status_code, status.HTTP_400_BAD_REQUEST)

        # Correct owner activates QR tag on their pet
        self.client.force_authenticate(user=self.owner1)
        res_ok = self.client.post(
            reverse('qrcodes:activate-qr-tag'),
            {'activation_code': assigned[0].activation_code, 'pet_id': str(self.pet1.id)},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ok.data['status'], QRCodeTag.Status.ACTIVATED)
        self.assertEqual(str(res_ok.data['pet']), str(self.pet1.id))

        # Cannot re-activate already activated tag
        res_dup = self.client.post(
            reverse('qrcodes:activate-qr-tag'),
            {'activation_code': assigned[0].activation_code, 'pet_id': str(self.pet1.id)},
            format='json',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_qr_release_and_expiry(self):
        generate_qr_batch('BATCH-TEST-3', 2)
        reserved = reserve_qr_tags(2, reference='ORDER-EXP', user=self.owner1)

        # Expire one manually
        QRCodeTag.objects.filter(id=reserved[0].id).update(
            reservation_expires_at=timezone.now() - timedelta(minutes=5)
        )
        expired_count = release_expired_qr_reservations()
        self.assertEqual(expired_count, 1)

        released_count = release_qr_reservation('ORDER-EXP')
        self.assertEqual(released_count, 1)

        self.client.force_authenticate(user=self.admin)
        pool = self.client.get(reverse('qrcodes:qr-pool-status'))
        self.assertEqual(pool.status_code, status.HTTP_200_OK)
        self.assertEqual(pool.data['available'], 2)
