import React from 'react';
import { Check, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { ShopFiltersMeta } from '../../types/shop';

export interface ShopFilterValues {
  category: string;
  color: string;
  material: string;
  size: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
  customizableOnly: boolean;
  qrOnly: boolean;
}

interface ShopFiltersSidebarProps {
  filtersMeta?: ShopFiltersMeta;
  isLoadingMeta: boolean;
  values: ShopFilterValues;
  hasActiveFilters: boolean;
  onChange: (patch: Partial<ShopFilterValues>) => void;
  onResetAll: () => void;
}

export const ShopFiltersSidebar: React.FC<ShopFiltersSidebarProps> = ({
  filtersMeta,
  isLoadingMeta,
  values,
  hasActiveFilters,
  onChange,
  onResetAll,
}) => {
  const categories = filtersMeta?.categories ?? [];
  const colors = filtersMeta?.colors ?? [];
  const materials = filtersMeta?.materials ?? [];
  const sizes = filtersMeta?.sizes ?? [];
  const priceBounds = filtersMeta?.price_range;

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Filter Boutique</h2>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      {isLoadingMeta ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-4 w-24 bg-slate-200 rounded" />
          <div className="h-24 bg-slate-100 rounded-2xl" />
          <div className="h-4 w-24 bg-slate-200 rounded" />
          <div className="h-16 bg-slate-100 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* Category Filter */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Category</h3>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onChange({ category: '' })}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  values.category === ''
                    ? 'bg-indigo-50 text-indigo-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>All Categories</span>
              </button>
              {categories.map((cat) => {
                const active = values.category === cat.slug;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onChange({ category: active ? '' : cat.slug })}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-50 text-indigo-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate text-left">{cat.name}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {cat.product_count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chain Color Filter */}
          {colors.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Chain Color
              </h3>
              <div className="flex flex-wrap gap-2">
                {colors.map((color) => {
                  const active = values.color === color.slug;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => onChange({ color: active ? '' : color.slug })}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center shrink-0"
                        style={{
                          background: color.secondary_hex_code
                            ? `linear-gradient(135deg, ${color.hex_code} 0%, ${color.secondary_hex_code} 100%)`
                            : color.hex_code,
                        }}
                      >
                        {active && (
                          <Check className="w-2.5 h-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                        )}
                      </span>
                      <span>{color.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Material Filter */}
          {materials.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Material
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {materials.map((mat) => {
                  const active = values.material === mat.slug;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => onChange({ material: active ? '' : mat.slug })}
                      aria-pressed={active}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {mat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pet Size Filter */}
          {sizes.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pet Size
              </h3>
              <div className="grid grid-cols-5 gap-1.5">
                {sizes.map((sz) => {
                  const active = values.size === sz.code;
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      title={
                        sz.neck_min_cm && sz.neck_max_cm
                          ? `${sz.label} (${sz.neck_min_cm}-${sz.neck_max_cm} cm neck)`
                          : sz.label
                      }
                      onClick={() => onChange({ size: active ? '' : sz.code })}
                      aria-pressed={active}
                      className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {sz.code}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Price Range */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Price Range ($)
              </h3>
              {priceBounds && (
                <span className="text-[11px] text-slate-400">
                  ${priceBounds.min} – ${priceBounds.max}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                step="1"
                value={values.minPrice}
                onChange={(e) => onChange({ minPrice: e.target.value })}
                placeholder="Min $"
                aria-label="Minimum price"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <input
                type="number"
                min="0"
                step="1"
                value={values.maxPrice}
                onChange={(e) => onChange({ maxPrice: e.target.value })}
                placeholder="Max $"
                aria-label="Maximum price"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Toggle Options */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Availability & Features
            </h3>

            <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer text-xs text-slate-700">
              <span className="font-medium">In Stock Only</span>
              <input
                type="checkbox"
                checked={values.inStockOnly}
                onChange={(e) => onChange({ inStockOnly: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer text-xs text-slate-700">
              <span className="font-medium inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                Customizable Only
              </span>
              <input
                type="checkbox"
                checked={values.customizableOnly}
                onChange={(e) => onChange({ customizableOnly: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer text-xs text-slate-700">
              <span className="font-medium">QR-Enabled Products</span>
              <input
                type="checkbox"
                checked={values.qrOnly}
                onChange={(e) => onChange({ qrOnly: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </label>
          </div>
        </>
      )}
    </div>
  );
};
