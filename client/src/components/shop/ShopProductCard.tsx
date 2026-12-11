import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  QrCode,
  ShoppingBag,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { resolveMediaUrl } from '../../api/shopApi';
import type { ProductListItem } from '../../types/shop';

interface ShopProductCardProps {
  product: ProductListItem;
}

const formatPrice = (value: string): string => {
  const numeric = Number.parseFloat(value);
  if (Number.isNaN(numeric)) return `$${value}`;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(numeric);
};

export const ShopProductCard: React.FC<ShopProductCardProps> = ({ product }) => {
  const imageUrl = resolveMediaUrl(product.primary_image);

  return (
    <article className="group bg-white rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-xl hover:shadow-slate-200/60 hover:-translate-y-0.5 transition-all duration-300 flex flex-col overflow-hidden">
      {/* Studio Image Stage */}
      <Link
        to={`/shop/${product.slug}`}
        className="relative h-56 bg-gradient-to-br from-stone-100 via-slate-50 to-amber-50/40 overflow-hidden block"
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
            <ShoppingBag className="w-12 h-12" />
            <span className="text-xs font-medium text-slate-400 mt-2">Boutique Product</span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-2 pointer-events-none">
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/95 text-slate-700 border border-slate-200/80 shadow-xs backdrop-blur-sm">
            {product.category.name}
          </span>

          <div className="flex flex-wrap justify-end gap-1.5">
            {product.is_qr_enabled && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-600/95 text-white shadow-xs backdrop-blur-sm">
                <QrCode className="w-3 h-3" />
                QR Ready
              </span>
            )}
            {product.supports_virtual_try_on && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50/95 text-amber-800 border border-amber-200/80 shadow-xs backdrop-blur-sm">
                <Camera className="w-3 h-3" />
                Try-On
              </span>
            )}
          </div>
        </div>

        {/* Availability Pill */}
        <div className="absolute bottom-3 left-3.5 pointer-events-none">
          {product.in_stock ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50/95 text-emerald-700 border border-emerald-200/80 backdrop-blur-sm">
              <CheckCircle2 className="w-3 h-3" />
              In Stock
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-50/95 text-rose-700 border border-rose-200/80 backdrop-blur-sm">
              <XCircle className="w-3 h-3" />
              Out of Stock
            </span>
          )}
        </div>
      </Link>

      {/* Product Details */}
      <div className="p-5 flex-1 flex flex-col space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {product.product_type_display}
            </span>
            {product.is_customizable ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                <Sparkles className="w-3 h-3" />
                Customizable
              </span>
            ) : (
              <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                Ready-to-Wear
              </span>
            )}
          </div>

          <Link to={`/shop/${product.slug}`} className="block">
            <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors leading-snug">
              {product.name}
            </h3>
          </Link>

          <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
            {product.short_description}
          </p>
        </div>

        {/* Visual Color Swatches */}
        {product.available_colors.length > 0 && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-slate-400">Finishes</span>
            <div className="flex items-center gap-1.5" aria-label="Available finishes">
              {product.available_colors.map((color) => (
                <span
                  key={color.id}
                  title={color.name}
                  className="w-5 h-5 rounded-full border border-slate-300/90 shadow-inner ring-1 ring-white"
                  style={{
                    background: color.secondary_hex_code
                      ? `linear-gradient(135deg, ${color.hex_code} 0%, ${color.secondary_hex_code} 100%)`
                      : color.hex_code,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Pricing & CTA */}
        <div className="pt-4 border-t border-slate-100 mt-auto flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-slate-400 block leading-none">
              Starting at
            </span>
            <span className="text-lg font-extrabold text-slate-900 tracking-tight">
              {formatPrice(product.starting_price)}
            </span>
          </div>

          <Link
            to={`/shop/${product.slug}`}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold shadow-sm transition-colors shrink-0"
          >
            {product.is_customizable ? 'View Details / Customize' : 'View Details'}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
