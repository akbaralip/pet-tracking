from django.urls import path
from .views import ActivateQRCodeView, MyQRCodeTagsView, QRPoolStatusView

app_name = 'qrcodes'

urlpatterns = [
    path('my-tags/', MyQRCodeTagsView.as_view(), name='my-qr-tags'),
    path('activate/', ActivateQRCodeView.as_view(), name='activate-qr-tag'),
    path('pool-status/', QRPoolStatusView.as_view(), name='qr-pool-status'),
]
