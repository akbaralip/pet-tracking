import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Loader2,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { resolveMediaUrl } from '../../api/shopApi';
import { useCartStore } from '../../stores/cartStore';

const formatUsd = (amount: string | number): string => {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(amount);
  if (Number.isNaN(num)) return `$${amount}`;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(num);
};

export const CartPage: React.FC = () => {
  const {
    items,
    totalItems,
    subtotal,
    isLoading,
    isMutating,
    error,
    fetchCart,
    updateQuantity,
    removeItem,
    clearCartOnServer,
    clearError,
  } = useCartStore();

  useEffect(() => {
    void fetchCart();
  }, [fetchCart]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Continue Shopping
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Shopping Cart</h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              {totalItems} {totalItems === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              void clearCartOnServer();
            }}
            disabled={isMutating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-semibold text-slate-600 transition-colors cursor-pointer self-start sm:self-auto disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Cart
          </button>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-800">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Cart Content */}
      {isLoading && items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Loading your saved cart...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-stone-100 text-slate-500 flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Your shopping cart is empty</h2>
            <p className="text-sm text-slate-500">
              Explore our custom pet chains, collars, engraved lockets, and smart QR accessories to
              create a personalized piece for your dog.
            </p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            Browse Boutique Shop
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cart Items Column */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => {
              const productImg = resolveMediaUrl(item.product_image);
              const tryOnImg = resolveMediaUrl(item.try_on_preview_image);

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm flex flex-col sm:flex-row gap-5"
                >
                  {/* Visual Column: Product Photo + Saved Try-On Preview */}
                  <div className="flex sm:flex-col gap-3 shrink-0">
                    <Link
                      to={`/shop/${item.product_slug}`}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-stone-100 border border-slate-200/70 overflow-hidden flex items-center justify-center shrink-0"
                    >
                      {productImg ? (
                        <img
                          src={productImg}
                          alt={item.product_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBag className="w-8 h-8 text-slate-300" />
                      )}
                    </Link>

                    {tryOnImg && (
                      <div className="w-24 sm:w-28 rounded-xl border border-amber-200 bg-amber-50/40 overflow-hidden">
                        <img
                          src={tryOnImg}
                          alt={`Virtual Try-On preview for ${item.product_name}`}
                          className="w-full h-16 object-cover"
                        />
                        <span className="flex items-center justify-center gap-1 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Camera className="w-2.5 h-2.5" />
                          Try-On
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Configuration & Controls */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/shop/${item.product_slug}`}
                            className="text-base font-bold text-slate-900 hover:text-indigo-700 transition-colors"
                          >
                            {item.product_name}
                          </Link>
                          {item.is_qr_enabled && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
                              <QrCode className="w-3 h-3" />
                              QR Ready
                            </span>
                          )}
                        </div>
                        {item.sku && (
                          <p className="text-[11px] font-mono text-slate-400">SKU: {item.sku}</p>
                        )}
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-xs text-slate-400 block">
                          {formatUsd(item.unit_price)} each
                        </span>
                        <span className="text-lg font-extrabold text-slate-900">
                          {formatUsd(item.line_total)}
                        </span>
                      </div>
                    </div>

                    {/* Selected Customization Options */}
                    <div className="flex flex-wrap gap-2 text-xs">
                      {item.color && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 font-medium">
                          <span
                            className="w-3 h-3 rounded-full border border-slate-300"
                            style={{ backgroundColor: item.color.hex_code }}
                          />
                          {item.color.name}
                        </span>
                      )}
                      {item.chain_model && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 font-medium">
                          Chain: {item.chain_model.name}
                        </span>
                      )}
                      {item.locket_design && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 font-medium">
                          Locket: {item.locket_design.name}
                        </span>
                      )}
                      {item.material && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 font-medium">
                          {item.material.name}
                        </span>
                      )}
                      {item.size && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 font-medium">
                          Size: {item.size.code}
                        </span>
                      )}
                    </div>

                    {/* Engraving Display */}
                    {(item.engraving_pet_name || item.engraving_text) && (
                      <div className="rounded-xl bg-amber-50/60 border border-amber-200/70 px-3 py-2 text-xs text-amber-950">
                        <span className="font-semibold">Engraving:</span>{' '}
                        {item.engraving_pet_name && (
                          <span className="font-bold">{item.engraving_pet_name}</span>
                        )}
                        {item.engraving_pet_name && item.engraving_text && ' · '}
                        {item.engraving_text && <span className="italic">{item.engraving_text}</span>}
                      </div>
                    )}

                    {/* Stock Warning */}
                    {!item.in_stock && (
                      <p className="text-xs font-semibold text-rose-600">
                        This configuration is currently out of stock or exceeds available units.
                      </p>
                    )}

                    {/* Bottom Controls */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.quantity > 1) {
                              void updateQuantity(item.id, item.quantity - 1);
                            }
                          }}
                          disabled={item.quantity <= 1 || isMutating}
                          aria-label={`Decrease quantity for ${item.product_name}`}
                          className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3.5 text-sm font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void updateQuantity(item.id, item.quantity + 1);
                          }}
                          disabled={
                            isMutating ||
                            item.quantity >= 50 ||
                            (item.available_stock > 0 && item.quantity >= item.available_stock)
                          }
                          aria-label={`Increase quantity for ${item.product_name}`}
                          className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <Link
                          to={`/shop/${item.product_slug}`}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                        >
                          Customize Another
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            void removeItem(item.id);
                          }}
                          disabled={isMutating}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Summary Sidebar */}
          <aside className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5 sticky top-20">
            <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
              Order Summary
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Items ({totalItems})</span>
                <span className="font-semibold text-slate-900">{formatUsd(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Shipping &amp; Tax</span>
                <span>Calculated at checkout</span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
                Subtotal
              </span>
              <span className="text-2xl font-extrabold">{formatUsd(subtotal)}</span>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled
                title="Checkout and Stripe payments will be enabled in Stage 6"
                className="w-full py-3.5 px-5 rounded-xl bg-slate-200 text-slate-500 text-sm font-semibold cursor-not-allowed"
              >
                Proceed to Checkout (Stage 6)
              </button>
              <Link
                to="/shop"
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
