import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Camera,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { resolveMediaUrl } from '../../../api/shopApi';
import type {
  PriceCalculationResponse,
  ProductCustomization,
  ProductDetail,
  SizeOption,
} from '../../../types/shop';

interface PriceBreakdownCardProps {
  product: ProductDetail;
  pricing?: PriceCalculationResponse;
  isCalculating: boolean;
  pricingError: string | null;
  selectedSize: SizeOption | null;
  isSizeConfirmed: boolean;
  onToggleSizeConfirmed: (checked: boolean) => void;
  quantity: number;
  onChangeQuantity: (next: number) => void;
  onSaveConfiguration: () => void;
  onAddToCart: () => void;
  onOpenTryOn: () => void;
  isSaving: boolean;
  isAddingToCart: boolean;
  saveError: string | null;
  cartError: string | null;
  addedToCartSuccess: boolean;
  savedCustomization: ProductCustomization | null;
}

const formatUsd = (amount: string | number): string => {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(amount);
  if (Number.isNaN(num)) return `$${amount}`;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(num);
};

export const PriceBreakdownCard: React.FC<PriceBreakdownCardProps> = ({
  product,
  pricing,
  isCalculating,
  pricingError,
  selectedSize,
  isSizeConfirmed,
  onToggleSizeConfirmed,
  quantity,
  onChangeQuantity,
  onSaveConfiguration,
  onAddToCart,
  onOpenTryOn,
  isSaving,
  isAddingToCart,
  saveError,
  cartError,
  addedToCartSuccess,
  savedCustomization,
}) => {
  const requiresSize = product.available_sizes.length > 0;
  const sizeReady = !requiresSize || (Boolean(selectedSize) && isSizeConfirmed);
  const stockReady = Boolean(pricing?.in_stock);
  const canSave = Boolean(pricing && !pricingError && stockReady && sizeReady && !isSaving);
  const canAddToCart = Boolean(pricing && !pricingError && stockReady && sizeReady && !isAddingToCart);
  const savedTryOnPreviewUrl = resolveMediaUrl(savedCustomization?.try_on_preview_image);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5 sticky top-20">
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900">Customization Summary</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {pricing?.sku ? `SKU: ${pricing.sku}` : 'Server-verified pricing & availability'}
          </p>
        </div>

        {isCalculating ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Calculating
          </span>
        ) : pricing ? (
          pricing.in_stock ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <CheckCircle2 className="w-3.5 h-3.5" />
              In Stock ({pricing.available_stock})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80">
              <AlertTriangle className="w-3.5 h-3.5" />
              Unavailable
            </span>
          )
        ) : null}
      </div>

      {/* Pricing Error or Unavailable Combination Warning */}
      {pricingError ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{pricingError}</span>
        </div>
      ) : pricing && !pricing.in_stock && pricing.unavailable_reason ? (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{pricing.unavailable_reason}</span>
        </div>
      ) : null}

      {/* Line-Item Price Breakdown */}
      {pricing && (
        <div className="space-y-2.5 text-sm">
          {pricing.breakdown.line_items.map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-3">
              <span className="text-slate-600 text-xs sm:text-sm">{item.label}</span>
              <span className="font-semibold text-slate-900">
                {item.key === 'base' ? formatUsd(item.amount) : `+${formatUsd(item.amount)}`}
              </span>
            </div>
          ))}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Unit Price
            </span>
            <span className="text-base font-bold text-slate-900">
              {formatUsd(pricing.unit_price)}
            </span>
          </div>
        </div>
      )}

      {/* Quantity Selector */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Quantity</span>
        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
            className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="px-4 text-sm font-bold text-slate-900">{quantity}</span>
          <button
            type="button"
            onClick={() => onChangeQuantity(Math.min(10, quantity + 1))}
            disabled={quantity >= 10}
            aria-label="Increase quantity"
            className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Total Price */}
      <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
            Server-Verified Total
          </span>
          <span className="text-xs text-slate-300">
            {quantity} {quantity === 1 ? 'item' : 'items'}
          </span>
        </div>
        <span className="text-2xl font-extrabold tracking-tight">
          {pricing ? formatUsd(pricing.total_price) : formatUsd(product.base_price)}
        </span>
      </div>

      {/* Explicit Neck Size Confirmation */}
      {requiresSize && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
            <input
              type="checkbox"
              checked={isSizeConfirmed}
              onChange={(e) => onToggleSizeConfirmed(e.target.checked)}
              disabled={!selectedSize}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer disabled:opacity-40"
            />
            <span>
              {selectedSize ? (
                <>
                  I have measured my dog&apos;s neck and confirmed size{' '}
                  <strong>{selectedSize.label}</strong>
                  {selectedSize.neck_min_cm && selectedSize.neck_max_cm
                    ? ` (${selectedSize.neck_min_cm}–${selectedSize.neck_max_cm} cm)`
                    : ''}
                  .
                </>
              ) : (
                'Please select a measured neck size above before confirming.'
              )}
            </span>
          </label>
        </div>
      )}

      {/* Save / Cart Error & Success Feedback */}
      {(saveError || cartError) && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
          {cartError || saveError}
        </div>
      )}

      {addedToCartSuccess && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-3.5 text-xs text-indigo-950 flex items-center justify-between gap-2">
          <span className="font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
            Added to shopping cart!
          </span>
          <Link
            to="/cart"
            className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline shrink-0"
          >
            View Cart <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {savedCustomization && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900 space-y-2">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Configuration Saved to Your Account
          </div>
          <p className="text-emerald-800/90">
            Design ID: <span className="font-mono">{savedCustomization.id.slice(0, 8)}</span> ·
            Price locked at {formatUsd(savedCustomization.calculated_price)}
          </p>
          {savedTryOnPreviewUrl && (
            <div className="pt-2 border-t border-emerald-200/70 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-900">Saved Try-On Preview</span>
                <button
                  type="button"
                  onClick={onOpenTryOn}
                  className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  Edit Try-On
                </button>
              </div>
              <img
                src={savedTryOnPreviewUrl}
                alt="Saved Virtual Try-On preview"
                className="w-full h-36 object-cover rounded-xl border border-emerald-200"
              />
              <p className="text-[10px] text-emerald-800/80">
                Visualization only — actual physical appearance may vary.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Primary Actions: Add to Cart + Save + Virtual Try-On */}
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={onAddToCart}
          disabled={!canAddToCart}
          className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold shadow-md shadow-indigo-200/70 disabled:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          {isAddingToCart ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Adding to Cart...
            </>
          ) : (
            <>
              <ShoppingBag className="w-4 h-4" />
              Add to Cart
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          {product.supports_virtual_try_on && (
            <button
              type="button"
              onClick={onOpenTryOn}
              className="py-2.5 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-amber-700" />
              {savedTryOnPreviewUrl ? 'Edit Try-On' : 'Try It On'}
            </button>
          )}
          <button
            type="button"
            onClick={onSaveConfiguration}
            disabled={!canSave}
            className={`py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:bg-slate-50 disabled:text-slate-400 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed ${
              product.supports_virtual_try_on ? '' : 'col-span-2'
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <BookmarkCheck className="w-3.5 h-3.5 text-indigo-600" />
                {savedCustomization ? 'Update Saved' : 'Save Design'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
