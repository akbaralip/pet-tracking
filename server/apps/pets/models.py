from datetime import date
from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from ..common.models import TimeStampedUUIDModel


class Pet(TimeStampedUUIDModel):
    """Pet profile owned by an authenticated user."""

    class Species(models.TextChoices):
        DOG = 'DOG', 'Dog'
        CAT = 'CAT', 'Cat'
        BIRD = 'BIRD', 'Bird'
        RABBIT = 'RABBIT', 'Rabbit'
        OTHER = 'OTHER', 'Other'

    class Gender(models.TextChoices):
        MALE = 'MALE', 'Male'
        FEMALE = 'FEMALE', 'Female'
        UNKNOWN = 'UNKNOWN', 'Unknown'

    class SizeCategory(models.TextChoices):
        XS = 'XS', 'Extra Small (XS)'
        S = 'S', 'Small (S)'
        M = 'M', 'Medium (M)'
        L = 'L', 'Large (L)'
        XL = 'XL', 'Extra Large (XL)'

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='pets',
    )
    name = models.CharField(max_length=120)
    species = models.CharField(
        max_length=20,
        choices=Species.choices,
        default=Species.DOG,
        db_index=True,
    )
    breed = models.CharField(max_length=120, blank=True, default='')
    gender = models.CharField(
        max_length=15,
        choices=Gender.choices,
        default=Gender.UNKNOWN,
    )
    is_spayed_neutered = models.BooleanField(default=False)
    birth_date = models.DateField(null=True, blank=True)
    approximate_age = models.CharField(max_length=60, blank=True, default='')
    weight_kg = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    size_category = models.CharField(
        max_length=5,
        choices=SizeCategory.choices,
        default=SizeCategory.M,
    )
    microchip_id = models.CharField(max_length=100, blank=True, default='')
    license_tag_id = models.CharField(max_length=100, blank=True, default='')
    medications_required = models.TextField(blank=True, default='')
    medical_alerts = models.TextField(blank=True, default='')
    behavioral_warnings = models.TextField(blank=True, default='')
    veterinarian_details = models.TextField(blank=True, default='')
    clinic_emergency_phone = models.CharField(max_length=30, blank=True, default='')
    profile_photo = models.ImageField(
        upload_to='pets/profiles/',
        null=True,
        blank=True,
    )

    class Meta:
        verbose_name = 'Pet'
        verbose_name_plural = 'Pets'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} ({self.get_species_display()})"

    @property
    def display_age(self) -> str:
        """Return formatted age from birth_date if available, else approximate_age."""
        if not self.birth_date:
            return self.approximate_age

        today = date.today()
        if self.birth_date > today:
            return self.approximate_age

        years = today.year - self.birth_date.year
        months = today.month - self.birth_date.month
        if today.day < self.birth_date.day:
            months -= 1
        if months < 0:
            years -= 1
            months += 12

        if years >= 1:
            yr_label = f"{years} yr" if years == 1 else f"{years} yrs"
            if months > 0:
                mo_label = f"{months} mo" if months == 1 else f"{months} mos"
                return f"{yr_label} {mo_label}"
            return yr_label

        if months >= 1:
            return f"{months} mo" if months == 1 else f"{months} mos"

        days = max((today - self.birth_date).days, 0)
        return f"{days} day" if days == 1 else f"{days} days"


class PetPhoto(TimeStampedUUIDModel):
    """Additional gallery photo belonging to a Pet."""

    pet = models.ForeignKey(
        Pet,
        on_delete=models.CASCADE,
        related_name='gallery_photos',
    )
    image = models.ImageField(upload_to='pets/gallery/')
    caption = models.CharField(max_length=200, blank=True, default='')

    class Meta:
        verbose_name = 'Pet Photo'
        verbose_name_plural = 'Pet Photos'
        ordering = ['created_at']

    def __str__(self):
        return f"Photo for {self.pet.name}"
