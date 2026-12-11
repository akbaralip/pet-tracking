from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.pets.models import Pet
from .models import QRCodeTag
from .serializers import QRActivateSerializer, QRCodeTagSerializer
from .services import QRInventoryError, activate_qr_tag


class MyQRCodeTagsView(generics.ListAPIView):
    """List QR tags owned by or activated on the authenticated user's pets."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = QRCodeTagSerializer

    def get_queryset(self):
        return (
            QRCodeTag.objects.filter(pet__owner=self.request.user)
            .select_related('pet')
            .order_by('-activated_at', '-created_at')
        )


class ActivateQRCodeView(APIView):
    """Activate an assigned QR tag and link it to one of the user's pets."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary='Activate a QR tag for a pet',
        request=QRActivateSerializer,
        responses={200: QRCodeTagSerializer},
    )
    def post(self, request):
        serializer = QRActivateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        pet = get_object_or_404(
            Pet,
            id=serializer.validated_data['pet_id'],
            owner=request.user,
        )
        try:
            tag = activate_qr_tag(
                user=request.user,
                pet=pet,
                activation_code=serializer.validated_data['activation_code'],
            )
        except QRInventoryError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(QRCodeTagSerializer(tag).data, status=status.HTTP_200_OK)


class QRPoolStatusView(APIView):
    """Admin/staff summary of QR tag inventory pool."""

    permission_classes = [permissions.IsAdminUser]

    @extend_schema(summary='Get QR inventory pool counts')
    def get(self, request):
        return Response(
            {
                'available': QRCodeTag.objects.filter(
                    status__in=[QRCodeTag.Status.PRINTED, QRCodeTag.Status.GENERATED],
                    allocated_order_item_id__isnull=True,
                    reservation_reference__isnull=True,
                    pet__isnull=True,
                ).count(),
                'reserved': QRCodeTag.objects.filter(status=QRCodeTag.Status.RESERVED).count(),
                'assigned': QRCodeTag.objects.filter(status=QRCodeTag.Status.ASSIGNED).count(),
                'activated': QRCodeTag.objects.filter(status=QRCodeTag.Status.ACTIVATED).count(),
                'deactivated': QRCodeTag.objects.filter(status=QRCodeTag.Status.DEACTIVATED).count(),
            }
        )
