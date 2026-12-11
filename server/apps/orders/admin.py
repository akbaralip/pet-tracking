from django.contrib import admin
from .models import Cart, CartItem


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0
    readonly_fields = ['configuration_hash', 'created_at']


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'updated_at', 'created_at']
    search_fields = ['user__email']
    inlines = [CartItemInline]


@admin.register(CartItem)
class CartItemAdmin(admin.ModelAdmin):
    list_display = ['id', 'cart', 'product', 'color', 'chain_model', 'locket_design', 'size', 'quantity']
    search_fields = ['cart__user__email', 'product__name', 'engraving_pet_name']
    readonly_fields = ['configuration_hash', 'created_at', 'updated_at']
