import React, { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { shopApi } from '../../api/shopApi';
import {
  SORT_OPTIONS,
  type ProductSortOption,
} from '../../types/shop';
import { extractApiErrorMessage } from '../../components/pets/petHelpers';
import { ProductCardSkeleton } from '../../components/shop/ProductCardSkeleton';
import {
  ShopFiltersSidebar,
  type ShopFilterValues,
} from '../../components/shop/ShopFiltersSidebar';
import { ShopProductCard } from '../../components/shop/ShopProductCard';

const PAGE_SIZE = 9;
const DEBOUNCE_MS = 300;

const INITIAL_FILTERS: ShopFilterValues = {
  category: '',
  color: '',
  material: '',
  size: '',
  minPrice: '',
  maxPrice: '',
  inStockOnly: false,
  customizableOnly: false,
  qrOnly: false,
};

export const ShopPage: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState<ShopFilterValues>(INITIAL_FILTERS);
  const [debouncedMinPrice, setDebouncedMinPrice] = useState('');
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');
  const [page, setPage] = useState(1);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Debounce search text
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = searchInput.trim();
      if (normalized !== debouncedSearch) {
        setDebouncedSearch(normalized);
        setPage(1);
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  // Debounce price inputs
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextMin = filters.minPrice.trim();
      const nextMax = filters.maxPrice.trim();
      if (nextMin !== debouncedMinPrice || nextMax !== debouncedMaxPrice) {
        setDebouncedMinPrice(nextMin);
        setDebouncedMaxPrice(nextMax);
        setPage(1);
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [filters.minPrice, filters.maxPrice, debouncedMinPrice, debouncedMaxPrice]);

  const {
    data: categoriesData,
    isLoading: isCategoriesLoading,
  } = useQuery({
    queryKey: ['shop', 'categories'],
    queryFn: shopApi.getCategories,
    staleTime: 60_000,
  });

  const {
    data: filtersMeta,
    isLoading: isMetaLoading,
  } = useQuery({
    queryKey: ['shop', 'filters'],
    queryFn: shopApi.getFiltersMeta,
    staleTime: 60_000,
  });

  const queryParams = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: debouncedSearch,
      category: filters.category,
      color: filters.color,
      material: filters.material,
      size: filters.size,
      min_price: debouncedMinPrice,
      max_price: debouncedMaxPrice,
      in_stock: filters.inStockOnly,
      customizable: filters.customizableOnly,
      qr_enabled: filters.qrOnly,
      sort: sortBy,
    }),
    [page, debouncedSearch, filters, debouncedMinPrice, debouncedMaxPrice, sortBy]
  );

  const {
    data: productsData,
    isLoading: isProductsLoading,
    isFetching: isProductsFetching,
    isError: isProductsError,
    error: productsError,
    refetch: refetchProducts,
  } = useQuery({
    queryKey: ['shop', 'products', queryParams],
    queryFn: () => shopApi.getProducts(queryParams),
    placeholderData: keepPreviousData,
  });

  const categories = categoriesData ?? filtersMeta?.categories ?? [];
  const products = productsData?.results ?? [];
  const totalCount = productsData?.count ?? 0;
  const totalPages = Math.max(productsData?.total_pages ?? 1, 1);
  const currentPage = Math.min(productsData?.current_page ?? page, totalPages);

  const handleFilterChange = (patch: Partial<ShopFilterValues>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    // Price inputs are debounced above; discrete filter selections reset page immediately
    if (patch.minPrice === undefined && patch.maxPrice === undefined) {
      setPage(1);
    }
  };

  const handleResetAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters(INITIAL_FILTERS);
    setDebouncedMinPrice('');
    setDebouncedMaxPrice('');
    setSortBy('newest');
    setPage(1);
  };

  const activeFilterCount = [
    filters.category,
    filters.color,
    filters.material,
    filters.size,
    debouncedMinPrice,
    debouncedMaxPrice,
    filters.inStockOnly ? 'in_stock' : '',
    filters.customizableOnly ? 'customizable' : '',
    filters.qrOnly ? 'qr' : '',
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(debouncedSearch || searchInput.trim() || activeFilterCount > 0);

  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * PAGE_SIZE, totalCount);

  return (
    <div className="space-y-8">
      {/* Boutique Header Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-slate-900 to-indigo-950 text-white p-6 sm:p-10 shadow-xl shadow-slate-200/70">
        <div className="absolute -right-12 -top-12 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute right-16 bottom-0 w-56 h-56 rounded-full bg-indigo-500/15 blur-2xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-xs font-semibold text-amber-200">
            <Sparkles className="w-3.5 h-3.5" />
            PetTrace Boutique Atelier
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Bespoke Pet Chains, Collars &amp; Smart QR Lockets
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Curated pet hardware crafted for everyday comfort and safety. Choose your chain link,
            locket silhouette, metal finish, and custom engraving—or preview it on your dog.
          </p>
        </div>
      </section>

      {/* Category Tabs Bar */}
      <section aria-label="Product categories" className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => handleFilterChange({ category: '' })}
          className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition-all cursor-pointer ${
            filters.category === ''
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          All Products
        </button>

        {isCategoriesLoading ? (
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-9 w-28 rounded-full bg-slate-200/70 animate-pulse shrink-0"
              />
            ))}
          </div>
        ) : (
          categories.map((cat) => {
            const active = filters.category === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleFilterChange({ category: active ? '' : cat.slug })}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {cat.product_count}
                </span>
              </button>
            );
          })
        )}
      </section>

      {/* Search, Sort & Mobile Filter Trigger */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by product name, type, chain design, or material..."
            aria-label="Search boutique products"
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            Filters
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2 flex-1 md:flex-initial">
            <label htmlFor="shop-sort" className="text-xs font-semibold text-slate-500 whitespace-nowrap hidden sm:inline">
              Sort by
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as ProductSortOption);
                setPage(1);
              }}
              className="w-full md:w-52 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Main Content Layout: Desktop Sidebar + Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Filters Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20">
          <ShopFiltersSidebar
            filtersMeta={filtersMeta}
            isLoadingMeta={isMetaLoading}
            values={filters}
            hasActiveFilters={hasActiveFilters}
            onChange={handleFilterChange}
            onResetAll={handleResetAll}
          />
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-5">
          {/* Status / Active Chips Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
              {isProductsFetching && !isProductsLoading ? (
                <span className="inline-flex items-center gap-1.5 text-indigo-600 font-medium">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Refreshing boutique catalog...
                </span>
              ) : (
                <span>
                  <span className="font-bold text-slate-900">{totalCount}</span>{' '}
                  {totalCount === 1 ? 'product' : 'products'} available
                </span>
              )}
            </div>

            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-1.5">
                {debouncedSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setDebouncedSearch('');
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium border border-indigo-100 hover:bg-indigo-100 cursor-pointer"
                  >
                    Search: &ldquo;{debouncedSearch}&rdquo; <X className="w-3 h-3" />
                  </button>
                )}
                {filters.color && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ color: '' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 cursor-pointer"
                  >
                    Color: {filters.color} <X className="w-3 h-3" />
                  </button>
                )}
                {filters.material && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ material: '' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 cursor-pointer"
                  >
                    Material: {filters.material} <X className="w-3 h-3" />
                  </button>
                )}
                {filters.size && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ size: '' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 cursor-pointer"
                  >
                    Size: {filters.size} <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Clear all
                </button>
              </div>
            )}
          </div>

          {/* Product Grid States */}
          {isProductsLoading ? (
            <ProductCardSkeleton count={6} />
          ) : isProductsError ? (
            <div className="bg-white rounded-3xl border border-rose-200 p-10 flex flex-col items-center justify-center text-center gap-3 shadow-sm">
              <AlertCircle className="w-9 h-9 text-rose-500" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Unable to load boutique catalog</h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md">
                  {extractApiErrorMessage(
                    productsError,
                    'Something went wrong while fetching products. Please check your connection and try again.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void refetchProducts();
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Retry Loading Products
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center flex flex-col items-center justify-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-stone-100 text-slate-500 flex items-center justify-center">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="text-base font-bold text-slate-900">No matching products found</h2>
                <p className="text-sm text-slate-500">
                  We couldn&apos;t find any chains, collars, or lockets matching your current search
                  or filter selections.
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Search &amp; Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ShopProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination Controls */}
              <div className="bg-white rounded-2xl border border-slate-200/80 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                <p className="text-xs sm:text-sm text-slate-500">
                  Showing <span className="font-semibold text-slate-800">{startItem}</span>–
                  <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                  <span className="font-semibold text-slate-800">{totalCount}</span>{' '}
                  {totalCount === 1 ? 'product' : 'products'}
                </p>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage <= 1 || isProductsFetching}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>

                  <span className="text-xs sm:text-sm font-semibold text-slate-600 px-2">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={currentPage >= totalPages || isProductsFetching}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Slide-Over Filters Drawer */}
      {isMobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Shop filters"
        >
          <div className="w-full max-w-sm bg-slate-50 h-full overflow-y-auto p-4 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-bold text-slate-900">Filter Products</span>
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ShopFiltersSidebar
              filtersMeta={filtersMeta}
              isLoadingMeta={isMetaLoading}
              values={filters}
              hasActiveFilters={hasActiveFilters}
              onChange={handleFilterChange}
              onResetAll={handleResetAll}
            />

            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen(false)}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              Show {totalCount} {totalCount === 1 ? 'Product' : 'Products'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
