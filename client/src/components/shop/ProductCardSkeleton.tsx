import React from 'react';

interface ProductCardSkeletonProps {
  count?: number;
}

export const ProductCardSkeleton: React.FC<ProductCardSkeletonProps> = ({ count = 6 }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6" aria-label="Loading products">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm animate-pulse flex flex-col"
        >
          <div className="h-56 bg-slate-100" />
          <div className="p-5 space-y-4 flex-1 flex flex-col">
            <div className="space-y-2">
              <div className="h-3 w-24 bg-slate-100 rounded-full" />
              <div className="h-5 w-3/4 bg-slate-200 rounded-lg" />
              <div className="h-3.5 w-full bg-slate-100 rounded-lg" />
              <div className="h-3.5 w-2/3 bg-slate-100 rounded-lg" />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <div className="w-5 h-5 rounded-full bg-slate-200" />
              <div className="w-5 h-5 rounded-full bg-slate-200" />
              <div className="w-5 h-5 rounded-full bg-slate-200" />
            </div>
            <div className="pt-4 mt-auto border-t border-slate-100 flex items-center justify-between">
              <div className="h-6 w-20 bg-slate-200 rounded-lg" />
              <div className="h-9 w-36 bg-slate-200 rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
