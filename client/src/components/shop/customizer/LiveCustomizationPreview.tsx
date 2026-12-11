import React, { useState } from 'react';
import { QrCode, ShieldCheck, Sparkles, Type } from 'lucide-react';
import { resolveMediaUrl } from '../../../api/shopApi';
import type {
  ChainColor,
  ChainModel,
  LocketDesign,
  Material,
  ProductDetail,
  SizeOption,
} from '../../../types/shop';

interface LiveCustomizationPreviewProps {
  product: ProductDetail;
  selectedColor: ChainColor | null;
  selectedChainModel: ChainModel | null;
  selectedLocket: LocketDesign | null;
  selectedMaterial: Material | null;
  selectedSize: SizeOption | null;
  engravingPetName: string;
  engravingText: string;
  isQrEnabled: boolean;
  qrAvailableCount: number | null;
}

export const LiveCustomizationPreview: React.FC<LiveCustomizationPreviewProps> = ({
  product,
  selectedColor,
  selectedChainModel,
  selectedLocket,
  selectedMaterial,
  selectedSize,
  engravingPetName,
  engravingText,
  isQrEnabled,
  qrAvailableCount,
}) => {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const images = product.images ?? [];
  const activeImageUrl = resolveMediaUrl(
    images[activeImageIndex]?.image ?? product.primary_image
  );
  const chainPreviewUrl = resolveMediaUrl(
    selectedChainModel?.overlay_image ?? selectedChainModel?.preview_image
  );
  const locketPreviewUrl = resolveMediaUrl(
    selectedLocket?.overlay_image ?? selectedLocket?.preview_image
  );

  const finishGradient = selectedColor
    ? selectedColor.secondary_hex_code
      ? `linear-gradient(135deg, ${selectedColor.hex_code} 0%, ${selectedColor.secondary_hex_code} 100%)`
      : selectedColor.hex_code
    : 'linear-gradient(135deg, #CBD5E1 0%, #F8FAFC 100%)';

  return (
    <div className="space-y-4">
      {/* Studio Composition Stage */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="relative bg-gradient-to-br from-stone-100 via-slate-50 to-amber-50/40 p-6 sm:p-8 min-h-[340px] flex flex-col justify-between">
          {/* Top Metadata Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 z-10">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-white/95 text-slate-700 border border-slate-200/80 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              Live Configuration Preview
            </span>

            {isQrEnabled && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-indigo-600 text-white shadow-xs">
                <QrCode className="w-3.5 h-3.5" />
                PetTrace QR Provisioned
              </span>
            )}
          </div>

          {/* Visual Layer Stack: Chain + Locket + Finish Indicator */}
          {product.is_customizable && (chainPreviewUrl || locketPreviewUrl) ? (
            <div className="my-6 flex flex-col items-center justify-center space-y-3">
              {/* Finish Backdrop Aura */}
              <div className="relative w-full max-w-sm rounded-3xl bg-white/80 backdrop-blur-xs border border-white/90 shadow-inner p-6 flex flex-col items-center justify-center min-h-[210px]">
                {selectedColor && (
                  <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200/80 text-[11px] font-semibold text-slate-700 shadow-xs">
                    <span
                      className="w-3 h-3 rounded-full border border-slate-300"
                      style={{ background: finishGradient }}
                    />
                    {selectedColor.name}
                  </div>
                )}

                {chainPreviewUrl && (
                  <img
                    src={chainPreviewUrl}
                    alt={selectedChainModel?.name ?? 'Selected chain model'}
                    className="w-64 h-28 object-contain drop-shadow-sm transition-all duration-300"
                  />
                )}

                {locketPreviewUrl && (
                  <div className="-mt-7 relative flex flex-col items-center">
                    <img
                      src={locketPreviewUrl}
                      alt={selectedLocket?.name ?? 'Selected locket'}
                      className="w-28 h-28 object-contain drop-shadow-md transition-all duration-300"
                    />
                  </div>
                )}

                {/* Live Engraving Preview Pill */}
                {(engravingPetName.trim() || engravingText.trim()) && (
                  <div className="mt-2 px-4 py-2 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-stone-50 to-amber-50/70 text-center shadow-xs max-w-full">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                      <Type className="w-3 h-3" />
                      Engraving Preview
                    </span>
                    {engravingPetName.trim() && (
                      <p className="text-sm font-extrabold tracking-wide text-slate-900 uppercase">
                        {engravingPetName.trim()}
                      </p>
                    )}
                    {engravingText.trim() && (
                      <p className="text-xs font-medium text-slate-600 italic break-words">
                        &ldquo;{engravingText.trim()}&rdquo;
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : activeImageUrl ? (
            <div className="my-4 flex items-center justify-center">
              <img
                src={activeImageUrl}
                alt={product.name}
                className="max-h-64 w-auto object-contain rounded-2xl"
              />
            </div>
          ) : null}

          {/* Selected Attributes Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 z-10">
            <div className="rounded-xl bg-white/90 border border-slate-200/70 px-3 py-2">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">
                Finish
              </span>
              <span className="text-xs font-bold text-slate-800 truncate block">
                {selectedColor?.name || 'Standard'}
              </span>
            </div>
            <div className="rounded-xl bg-white/90 border border-slate-200/70 px-3 py-2">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">
                Chain Link
              </span>
              <span className="text-xs font-bold text-slate-800 truncate block">
                {selectedChainModel?.name || 'Not applicable'}
              </span>
            </div>
            <div className="rounded-xl bg-white/90 border border-slate-200/70 px-3 py-2">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">
                Locket
              </span>
              <span className="text-xs font-bold text-slate-800 truncate block">
                {selectedLocket?.name || 'None'}
              </span>
            </div>
            <div className="rounded-xl bg-white/90 border border-slate-200/70 px-3 py-2">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">
                Material &amp; Size
              </span>
              <span className="text-xs font-bold text-slate-800 truncate block">
                {selectedMaterial?.name || 'Standard'}
                {selectedSize ? ` · ${selectedSize.code}` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Product Gallery Thumbnails (if product has multiple photos) */}
        {images.length > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 flex items-center gap-2 overflow-x-auto bg-white">
            {images.map((img, idx) => {
              const thumbUrl = resolveMediaUrl(img.image);
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-14 h-14 rounded-xl border overflow-hidden shrink-0 cursor-pointer transition-all ${
                    idx === activeImageIndex
                      ? 'border-indigo-600 ring-2 ring-indigo-200'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  {thumbUrl && (
                    <img
                      src={thumbUrl}
                      alt={img.alt_text || product.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* PetTrace QR Integration Callout */}
      {isQrEnabled && (
        <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200/80 p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-indigo-950">
                Integrated with PetTrace QR Inventory
              </span>
              {qrAvailableCount !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    qrAvailableCount > 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {qrAvailableCount > 0
                    ? `${qrAvailableCount} QR tags ready in pool`
                    : 'QR pool depleted'}
                </span>
              )}
            </div>
            <p className="text-indigo-900/80 leading-relaxed">
              This configuration automatically reserves one unique QR token from the PetTrace tag
              pool at checkout. Once delivered, scan the activation code to bind it to any of your
              existing PetTrace pet profiles.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
