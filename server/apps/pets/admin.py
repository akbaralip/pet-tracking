from django.contrib import admin
from .models import Pet, PetPhoto


class PetPhotoInline(admin.TabularInline):
    model = PetPhoto
    extra = 0
    readonly_fields = ['created_at']


@admin.register(Pet)
class PetAdmin(admin.ModelAdmin):
    list_display = ['name', 'species', 'breed', 'size_category', 'owner', 'created_at']
    list_filter = ['species', 'gender', 'size_category', 'is_spayed_neutered']
    search_fields = ['name', 'breed', 'microchip_id', 'license_tag_id', 'owner__email']
    inlines = [PetPhotoInline]


@admin.register(PetPhoto)
class PetPhotoAdmin(admin.ModelAdmin):
    list_display = ['pet', 'caption', 'created_at']
    search_fields = ['pet__name', 'caption']
