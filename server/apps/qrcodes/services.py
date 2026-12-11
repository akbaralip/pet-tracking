import secrets
import string
from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from .models import QRCodeTag


TOKEN_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz'
ACTIVATION_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'


class QRInventoryError(Exception):
    """Base error for QR inventory reservation and allocation."""


class InsufficientQRInventoryError(QRInventoryError):
    """Raised when not enough unallocated QR tags exist in the pool."""


def _generate_code(length: int, alphabet: str) -> str:
    return ''.join(secrets.choice(alphabet) for _ in range(length))


def generate_qr_batch(
    batch_number: str,
    count: int,
    initial_status: str = QRCodeTag.Status.PRINTED,
) -> list[QRCodeTag]:
    """Create `count` unique QRCodeTag records in a single batch."""
    if count <= 0:
        raise ValueError('Batch count must be positive.')

    created: list[QRCodeTag] = []
    existing_tokens = set(QRCodeTag.objects.values_list('public_token', flat=True))
    existing_codes = set(QRCodeTag.objects.values_list('activation_code', flat=True))

    with transaction.atomic():
        for _ in range(count):
            token = _generate_code(10, TOKEN_ALPHABET)
            while token in existing_tokens:
                token = _generate_code(10, TOKEN_ALPHABET)
            existing_tokens.add(token)

            raw_code = _generate_code(8, ACTIVATION_ALPHABET)
            activation_code = f"{raw_code[:4]}-{raw_code[4:]}"
            while activation_code in existing_codes:
                raw_code = _generate_code(8, ACTIVATION_ALPHABET)
                activation_code = f"{raw_code[:4]}-{raw_code[4:]}"
            existing_codes.add(activation_code)

            created.append(
                QRCodeTag(
                    public_token=token,
                    activation_code=activation_code,
                    batch_number=batch_number,
                    status=initial_status,
                )
            )
        QRCodeTag.objects.bulk_create(created)
    return created


def release_expired_qr_reservations() -> int:
    """Release any QR reservations whose TTL has expired."""
    now = timezone.now()
    with transaction.atomic():
        expired = list(
            QRCodeTag.objects.select_for_update(skip_locked=True).filter(
                status=QRCodeTag.Status.RESERVED,
                reservation_expires_at__lte=now,
                allocated_order_item_id__isnull=True,
            )
        )
        for tag in expired:
            tag.status = QRCodeTag.Status.PRINTED
            tag.reserved_by = None
            tag.reservation_reference = None
            tag.reservation_expires_at = None
        if expired:
            QRCodeTag.objects.bulk_update(
                expired,
                ['status', 'reserved_by', 'reservation_reference', 'reservation_expires_at', 'updated_at'],
            )
        return len(expired)


def reserve_qr_tags(
    count: int,
    reference: str,
    user=None,
    ttl_minutes: int = 30,
) -> list[QRCodeTag]:
    """
    Atomically reserve `count` unallocated QR tags for a checkout session/order.
    Prevents double allocation using row-level locks (`select_for_update(skip_locked=True)`).
    """
    if count <= 0:
        return []
    if not reference:
        raise ValueError('A reservation reference is required.')

    release_expired_qr_reservations()
    expires_at = timezone.now() + timedelta(minutes=ttl_minutes)

    with transaction.atomic():
        tags = list(
            QRCodeTag.objects.select_for_update(skip_locked=True)
            .filter(
                status__in=[QRCodeTag.Status.PRINTED, QRCodeTag.Status.GENERATED],
                allocated_order_item_id__isnull=True,
                reservation_reference__isnull=True,
                pet__isnull=True,
            )
            .order_by('created_at', 'id')[:count]
        )
        if len(tags) < count:
            raise InsufficientQRInventoryError(
                f'Requested {count} QR tags, but only {len(tags)} available in inventory.'
            )

        for tag in tags:
            tag.status = QRCodeTag.Status.RESERVED
            tag.reserved_by = user
            tag.reservation_reference = reference
            tag.reservation_expires_at = expires_at

        QRCodeTag.objects.bulk_update(
            tags,
            ['status', 'reserved_by', 'reservation_reference', 'reservation_expires_at', 'updated_at'],
        )
        return tags


def confirm_qr_reservation(reference: str, order_item_ids: list) -> list[QRCodeTag]:
    """
    Permanently bind previously reserved QR tags to specific order_item UUIDs after payment.
    """
    if not reference:
        raise ValueError('Reservation reference is required.')

    with transaction.atomic():
        tags = list(
            QRCodeTag.objects.select_for_update()
            .filter(
                status=QRCodeTag.Status.RESERVED,
                reservation_reference=reference,
                allocated_order_item_id__isnull=True,
            )
            .order_by('created_at', 'id')
        )
        if len(tags) != len(order_item_ids):
            raise QRInventoryError(
                f'Reservation mismatch: {len(tags)} tags reserved for {reference}, '
                f'expected {len(order_item_ids)}.'
            )

        now = timezone.now()
        for tag, order_item_id in zip(tags, order_item_ids):
            tag.status = QRCodeTag.Status.ASSIGNED
            tag.allocated_order_item_id = order_item_id
            tag.assigned_at = now
            tag.reservation_reference = None
            tag.reservation_expires_at = None

        QRCodeTag.objects.bulk_update(
            tags,
            [
                'status',
                'allocated_order_item_id',
                'assigned_at',
                'reservation_reference',
                'reservation_expires_at',
                'updated_at',
            ],
        )
        return tags


def release_qr_reservation(reference: str) -> int:
    """Release reserved QR tags when an order is cancelled or payment fails."""
    if not reference:
        return 0
    with transaction.atomic():
        tags = list(
            QRCodeTag.objects.select_for_update().filter(
                status=QRCodeTag.Status.RESERVED,
                reservation_reference=reference,
                allocated_order_item_id__isnull=True,
            )
        )
        for tag in tags:
            tag.status = QRCodeTag.Status.PRINTED
            tag.reserved_by = None
            tag.reservation_reference = None
            tag.reservation_expires_at = None
        if tags:
            QRCodeTag.objects.bulk_update(
                tags,
                ['status', 'reserved_by', 'reservation_reference', 'reservation_expires_at', 'updated_at'],
            )
        return len(tags)


def activate_qr_tag(user, pet, activation_code: str) -> QRCodeTag:
    """Bind an assigned QR tag to an owner's pet using its secret activation code."""
    normalized = activation_code.strip().upper()
    with transaction.atomic():
        tag = QRCodeTag.objects.select_for_update().filter(activation_code=normalized).first()
        if not tag:
            raise QRInventoryError('Invalid QR activation code.')
        if tag.status == QRCodeTag.Status.DEACTIVATED:
            raise QRInventoryError('This QR tag has been deactivated.')
        if tag.status == QRCodeTag.Status.ACTIVATED or tag.pet_id is not None:
            raise QRInventoryError('This QR tag is already activated.')
        if tag.status not in (QRCodeTag.Status.ASSIGNED, QRCodeTag.Status.PRINTED):
            raise QRInventoryError('This QR tag is not ready for activation.')
        if tag.reserved_by_id and tag.reserved_by_id != user.id:
            raise QRInventoryError('This QR tag belongs to another customer order.')

        tag.pet = pet
        tag.status = QRCodeTag.Status.ACTIVATED
        tag.activated_at = timezone.now()
        tag.save(update_fields=['pet', 'status', 'activated_at', 'updated_at'])
        return tag
