from django.contrib import admin
from .models import QRCodeTag


@admin.register(QRCodeTag)
class QRCodeTagAdmin(admin.ModelAdmin):
    list_display = [
        'public_token',
        'batch_number',
        'status',
        'pet',
        'allocated_order_item_id',
        'assigned_at',
        'activated_at',
        'created_at',
    ]
    list_filter = ['status', 'batch_number']
    search_fields = ['public_token', 'activation_code', 'batch_number', 'pet__name']
    readonly_fields = [
        'id',
        'public_token',
        'activation_code',
        'allocated_order_item_id',
        'assigned_at',
        'activated_at',
        'created_at',
        'updated_at',
    ]
