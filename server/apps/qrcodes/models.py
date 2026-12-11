from django.conf import settings
from django.db import models
from django.db.models import Q
from ..common.models import TimeStampedUUIDModel


class QRCodeTag(TimeStampedUUIDModel):
    """
    Physical/digital QR tag inventory record.
    Tracks lifecycle from batch generation -> order reservation/allocation -> pet activation.
    """

    class Status(models.TextChoices):
        GENERATED = 'GENERATED', 'Generated'
        PRINTED = 'PRINTED', 'Printed & Ready'
        RESERVED = 'RESERVED', 'Reserved for Checkout'
        ASSIGNED = 'ASSIGNED', 'Assigned to Order'
        ACTIVATED = 'ACTIVATED', 'Activated on Pet'
        DEACTIVATED = 'DEACTIVATED', 'Deactivated'

    public_token = models.CharField(max_length=32, unique=True, db_index=True)
    activation_code = models.CharField(max_length=32, unique=True, db_index=True)
    batch_number = models.CharField(max_length=64, blank=True, default='', db_index=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.GENERATED,
        db_index=True,
    )
    pet = models.ForeignKey(
        'pets.Pet',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='qr_tags',
    )
    reserved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reserved_qr_tags',
    )
    reservation_reference = models.CharField(
        max_length=64,
        null=True,
        blank=True,
        db_index=True,
    )
    reservation_expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    allocated_order_item_id = models.UUIDField(null=True, blank=True, unique=True)
    assigned_at = models.DateTimeField(null=True, blank=True)
    activated_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True, default='')

    class Meta:
        verbose_name = 'QR Code Tag'
        verbose_name_plural = 'QR Code Tags'
        ordering = ['-created_at']
        constraints = [
            models.CheckConstraint(
                condition=Q(status='RESERVED') | Q(reservation_reference__isnull=True),
                name='qr_reservation_ref_only_when_reserved',
            ),
        ]

    def __str__(self):
        return f"{self.public_token} ({self.status})"
