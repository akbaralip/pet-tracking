from rest_framework import serializers
from .models import QRCodeTag


class QRCodeTagSerializer(serializers.ModelSerializer):
    pet_name = serializers.CharField(source='pet.name', read_only=True, default=None)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = QRCodeTag
        fields = [
            'id',
            'public_token',
            'batch_number',
            'status',
            'status_display',
            'pet',
            'pet_name',
            'allocated_order_item_id',
            'assigned_at',
            'activated_at',
            'created_at',
        ]
        read_only_fields = fields


class QRActivateSerializer(serializers.Serializer):
    activation_code = serializers.CharField(max_length=32)
    pet_id = serializers.UUIDField()
