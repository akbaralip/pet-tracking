import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Info,
  Palette,
  QrCode,
  Ruler,
  Shield,
  Sparkles,
  Type,
} from 'lucide-react';
import { resolveMediaUrl, shopApi } from '../../api/shopApi';
import { useCartStore } from '../../stores/cartStore';
import { extractApiErrorMessage } from '../../components/pets/petHelpers';
import { LiveCustomizationPreview } from '../../components/shop/customizer/LiveCustomizationPreview';
import { PriceBreakdownCard } from '../../components/shop/customizer/PriceBreakdownCard';
import { SizeGuideModal } from '../../components/shop/customizer/SizeGuideModal';
import { VirtualTryOnModal } from '../../components/shop/tryon/VirtualTryOnModal';
import type {
  LocketDesign,
  ProductCustomization,
  ProductDetail,
  SaveCustomizationPayload,
  TryOnTransformState,
} from '../../types/shop';

const formatDelta = (price: string): string => {
  const num = Number.parseFloat(price);
  if (Number.isNaN(num) || num <= 0) return 'Included';
  return `+$${num.toFixed(2)}`;
};

interface CustomizerWorkspaceProps {
  product: ProductDetail;
}

const CustomizerWorkspace: React.FC<CustomizerWorkspaceProps> = ({ product }) => {
  const [colorId, setColorId] = useState<string>(product.available_colors[0]?.id ?? '');
  const [chainModelId, setChainModelId] = useState<string>(
    product.available_chain_models[0]?.id ?? ''
  );
  const [locketDesignId, setLocketDesignId] = useState<string>(
    product.available_lockets[0]?.id ?? ''
  );
  const [materialId, setMaterialId] = useState<string>(product.available_materials[0]?.id ?? '');
  // Never auto-select or assume dog size from breed
  const [sizeId, setSizeId] = useState<string>('');
  const [isSizeConfirmed, setIsSizeConfirmed] = useState<boolean>(false);
  const [engravingPetName, setEngravingPetName] = useState<string>('');
  const [engravingText, setEngravingText] = useState<string>('');
  const [debouncedEngravingPetName, setDebouncedEngravingPetName] = useState<string>('');
  const [debouncedEngravingText, setDebouncedEngravingText] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState<boolean>(false);
  const [isTryOnOpen, setIsTryOnOpen] = useState<boolean>(false);
  const [savedCustomization, setSavedCustomization] = useState<ProductCustomization | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [tryOnSaveError, setTryOnSaveError] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const [addedToCartSuccess, setAddedToCartSuccess] = useState<boolean>(false);

  const { addToCart, isMutating: isAddingToCart } = useCartStore();

  // Debounce engraving inputs before invoking server price calculation
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedEngravingPetName(engravingPetName);
      setDebouncedEngravingText(engravingText);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [engravingPetName, engravingText]);

  const selectedColor = useMemo(
    () => product.available_colors.find((c) => c.id === colorId) ?? null,
    [product, colorId]
  );
  const selectedChainModel = useMemo(
    () => product.available_chain_models.find((m) => m.id === chainModelId) ?? null,
    [product, chainModelId]
  );
  const selectedLocket = useMemo(
    () => product.available_lockets.find((l) => l.id === locketDesignId) ?? null,
    [product, locketDesignId]
  );
  const selectedMaterial = useMemo(
    () => product.available_materials.find((m) => m.id === materialId) ?? null,
    [product, materialId]
  );
  const selectedSize = useMemo(
    () => product.available_sizes.find((s) => s.id === sizeId) ?? null,
    [product, sizeId]
  );

  const handleSelectLocket = (locket: LocketDesign) => {
    setLocketDesignId(locket.id);
    if (!locket.supports_engraving) {
      setEngravingPetName('');
      setEngravingText('');
      setDebouncedEngravingPetName('');
      setDebouncedEngravingText('');
    }
  };

  const handleSelectSize = (nextSizeId: string) => {
    if (nextSizeId !== sizeId) {
      setSizeId(nextSizeId);
      setIsSizeConfirmed(false);
    }
  };

  const priceRequestPayload = useMemo(
    () => ({
      color_id: colorId || null,
      chain_model_id: chainModelId || null,
      locket_design_id: locketDesignId || null,
      material_id: materialId || null,
      size_id: sizeId || null,
      engraving_pet_name: debouncedEngravingPetName,
      engraving_text: debouncedEngravingText,
      quantity,
    }),
    [
      colorId,
      chainModelId,
      locketDesignId,
      materialId,
      sizeId,
      debouncedEngravingPetName,
      debouncedEngravingText,
      quantity,
    ]
  );

  const {
    data: pricing,
    isFetching: isCalculating,
    error: priceQueryError,
  } = useQuery({
    queryKey: ['shop', 'calculate-price', product.slug, priceRequestPayload],
    queryFn: () => shopApi.calculatePrice(product.slug, priceRequestPayload),
    retry: false,
  });

  const pricingErrorMessage = priceQueryError
    ? extractApiErrorMessage(priceQueryError, 'Invalid customization combination selected.')
    : null;

  const saveMutation = useMutation({
    mutationFn: async (payload: SaveCustomizationPayload) => {
      if (savedCustomization) {
        return shopApi.updateCustomization(savedCustomization.id, payload);
      }
      return shopApi.saveCustomization(payload);
    },
    onSuccess: (saved) => {
      setSavedCustomization(saved);
      setSaveError(null);
    },
    onError: (err) => {
      setSaveError(extractApiErrorMessage(err, 'Unable to save configuration. Please try again.'));
    },
  });

  const handleSaveConfiguration = () => {
    if (product.available_sizes.length > 0 && (!selectedSize || !isSizeConfirmed)) {
      setSaveError('Please select and confirm your dog’s measured neck size before saving.');
      return;
    }
    setSaveError(null);
    saveMutation.mutate({
      product_id: product.id,
      variant_id: pricing?.variant_id ?? null,
      color_id: colorId || null,
      chain_model_id: chainModelId || null,
      locket_design_id: locketDesignId || null,
      material_id: materialId || null,
      size_id: sizeId || null,
      engraving_pet_name: engravingPetName.trim(),
      engraving_text: engravingText.trim(),
    });
  };

  const handleSaveTryOnPreview = async ({
    previewFile,
    sourceFile,
    transform,
  }: {
    previewFile: File;
    sourceFile: File | null;
    transform: TryOnTransformState;
  }) => {
    setTryOnSaveError(null);
    const payload: SaveCustomizationPayload = {
      product_id: product.id,
      variant_id: pricing?.variant_id ?? null,
      color_id: colorId || null,
      chain_model_id: chainModelId || null,
      locket_design_id: locketDesignId || null,
      material_id: materialId || null,
      size_id: sizeId || null,
      engraving_pet_name: engravingPetName.trim(),
      engraving_text: engravingText.trim(),
      try_on_preview_image: previewFile,
      try_on_source_image: sourceFile,
      try_on_transform: transform,
    };

    try {
      const saved = savedCustomization
        ? await shopApi.updateCustomization(savedCustomization.id, payload)
        : await shopApi.saveCustomization(payload);
      setSavedCustomization(saved);
      setIsTryOnOpen(false);
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Unable to save Virtual Try-On preview.');
      setTryOnSaveError(msg);
      throw err;
    }
  };

  const handleAddToCart = async () => {
    if (product.available_sizes.length > 0 && (!selectedSize || !isSizeConfirmed)) {
      setCartError('Please select and confirm your dog’s measured neck size before adding to cart.');
      return;
    }
    setCartError(null);
    setAddedToCartSuccess(false);
    try {
      await addToCart({
        product_id: product.id,
        customization_id: savedCustomization?.id ?? null,
        variant_id: pricing?.variant_id ?? null,
        color_id: colorId || null,
        chain_model_id: chainModelId || null,
        locket_design_id: locketDesignId || null,
        material_id: materialId || null,
        size_id: sizeId || null,
        engraving_pet_name: engravingPetName.trim(),
        engraving_text: engravingText.trim(),
        quantity,
      });
      setAddedToCartSuccess(true);
    } catch (err) {
      setCartError(extractApiErrorMessage(err, 'Unable to add item to shopping cart.'));
    }
  };

  const maxEngravingChars = selectedLocket?.max_engraving_chars ?? 24;
  const engravingAllowed = !selectedLocket || selectedLocket.supports_engraving;
  const effectiveQrEnabled = Boolean(
    pricing?.is_qr_enabled ?? (product.is_qr_enabled || selectedLocket?.is_qr_enabled)
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Boutique Shop
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {product.name}
            </h1>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-slate-700 border border-stone-200">
              {product.category.name}
            </span>
          </div>
          <p className="text-sm text-slate-500 max-w-2xl">{product.short_description}</p>
        </div>
      </div>

      {/* Main Customizer Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live Visual Stage + Interactive Controls */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <LiveCustomizationPreview
            product={product}
            selectedColor={selectedColor}
            selectedChainModel={selectedChainModel}
            selectedLocket={selectedLocket}
            selectedMaterial={selectedMaterial}
            selectedSize={selectedSize}
            engravingPetName={engravingPetName}
            engravingText={engravingText}
            isQrEnabled={effectiveQrEnabled}
            qrAvailableCount={pricing?.qr_available_count ?? null}
          />

          {/* A. Chain Color / Finish */}
          {product.available_colors.length > 0 && (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">1. Choose Chain Color</h2>
                </div>
                {selectedColor && (
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
                    {selectedColor.name} ({formatDelta(selectedColor.additional_price)})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {product.available_colors.map((color) => {
                  const active = color.id === colorId;
                  const swatchImg = resolveMediaUrl(color.swatch_image);
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => setColorId(color.id)}
                      aria-pressed={active}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <span
                        className="w-9 h-9 rounded-full border border-slate-300 shrink-0 flex items-center justify-center shadow-inner overflow-hidden"
                        style={
                          swatchImg
                            ? undefined
                            : {
                                background: color.secondary_hex_code
                                  ? `linear-gradient(135deg, ${color.hex_code} 0%, ${color.secondary_hex_code} 100%)`
                                  : color.hex_code,
                              }
                        }
                      >
                        {swatchImg ? (
                          <img
                            src={swatchImg}
                            alt={color.name}
                            className="w-full h-full object-cover"
                          />
                        ) : active ? (
                          <Check className="w-4 h-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                        ) : null}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 block truncate">
                          {color.name}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatDelta(color.additional_price)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* B. Chain Model Selection */}
          {product.available_chain_models.length > 0 && (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">2. Select Chain Model</h2>
                </div>
                {selectedChainModel && (
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
                    {selectedChainModel.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {product.available_chain_models.map((model) => {
                  const active = model.id === chainModelId;
                  const imgUrl = resolveMediaUrl(model.preview_image ?? model.overlay_image);
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => setChainModelId(model.id)}
                      aria-pressed={active}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-2.5 ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="h-20 rounded-xl bg-stone-50 border border-stone-100 flex items-center justify-center overflow-hidden p-2">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={model.name}
                            className="max-h-full w-auto object-contain"
                          />
                        ) : (
                          <Sparkles className="w-6 h-6 text-slate-300" />
                        )}
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{model.name}</span>
                        <span className="text-[11px] font-semibold text-indigo-700 shrink-0">
                          {formatDelta(model.additional_price)}
                        </span>
                      </div>
                      {model.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                          {model.description}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* C. Locket Design & Personalization */}
          {product.available_lockets.length > 0 && (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    3. Choose Locket &amp; Engraving
                  </h2>
                </div>
                {selectedLocket && (
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
                    {selectedLocket.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {product.available_lockets.map((locket) => {
                  const active = locket.id === locketDesignId;
                  const imgUrl = resolveMediaUrl(locket.preview_image ?? locket.overlay_image);
                  return (
                    <button
                      key={locket.id}
                      type="button"
                      onClick={() => handleSelectLocket(locket)}
                      aria-pressed={active}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-2.5 relative ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      {locket.is_qr_enabled && (
                        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                          <QrCode className="w-2.5 h-2.5" />
                          QR
                        </span>
                      )}

                      <div className="h-20 rounded-xl bg-stone-50 border border-stone-100 flex items-center justify-center overflow-hidden p-2">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={locket.name}
                            className="max-h-full w-auto object-contain"
                          />
                        ) : (
                          <QrCode className="w-6 h-6 text-slate-300" />
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{locket.name}</span>
                        <span className="text-[11px] font-semibold text-indigo-700 shrink-0">
                          {formatDelta(locket.additional_price)}
                        </span>
                      </div>
                      {locket.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                          {locket.description}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Engraving Inputs */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Type className="w-4 h-4 text-amber-600" />
                    <h3 className="text-sm font-bold text-slate-900">Personalization Engraving</h3>
                  </div>
                  {selectedLocket && selectedLocket.engraving_price && (
                    <span className="text-xs font-medium text-slate-500">
                      {Number.parseFloat(selectedLocket.engraving_price) > 0
                        ? `+$${Number.parseFloat(selectedLocket.engraving_price).toFixed(2)} when engraved`
                        : 'Complimentary'}
                    </span>
                  )}
                </div>

                {engravingAllowed ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="engraving-pet-name"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Pet Name (Optional)
                        </label>
                        <span className="text-[11px] text-slate-400">
                          {engravingPetName.length}/{maxEngravingChars}
                        </span>
                      </div>
                      <input
                        id="engraving-pet-name"
                        type="text"
                        maxLength={maxEngravingChars}
                        value={engravingPetName}
                        onChange={(e) => setEngravingPetName(e.target.value)}
                        placeholder="e.g. Bella"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="engraving-custom-text"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Optional Engraving Text
                        </label>
                        <span className="text-[11px] text-slate-400">
                          {engravingText.length}/60
                        </span>
                      </div>
                      <input
                        id="engraving-custom-text"
                        type="text"
                        maxLength={60}
                        value={engravingText}
                        onChange={(e) => setEngravingText(e.target.value)}
                        placeholder="e.g. Call Mom · Rewards"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    The selected locket design does not support custom engraving.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* D. Material Selection */}
          {product.available_materials.length > 0 && (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">4. Select Material</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {product.available_materials.map((mat) => {
                  const active = mat.id === materialId;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => setMaterialId(mat.id)}
                      aria-pressed={active}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{mat.name}</span>
                        <span className="text-[11px] font-semibold text-indigo-700">
                          {formatDelta(mat.additional_price)}
                        </span>
                      </div>
                      {mat.description && (
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          {mat.description}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* E. Pet Size & Neck Measurement Guide */}
          {product.available_sizes.length > 0 && (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    5. Measured Neck Size
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  Neck Measurement Size Guide
                </button>
              </div>

              <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 flex items-start gap-2.5 text-xs text-slate-600">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <p>
                  Measure around the base of your dog&apos;s neck with two fingers of breathing room.
                  Size is never auto-selected from breed—please select and confirm your measured fit.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {product.available_sizes.map((sz) => {
                  const active = sz.id === sizeId;
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => handleSelectSize(sz.id)}
                      aria-pressed={active}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-extrabold">{sz.code}</span>
                        <span
                          className={`text-[11px] font-semibold ${
                            active ? 'text-indigo-100' : 'text-indigo-600'
                          }`}
                        >
                          {formatDelta(sz.additional_price)}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] block ${
                          active ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {sz.neck_min_cm && sz.neck_max_cm
                          ? `${sz.neck_min_cm}–${sz.neck_max_cm} cm`
                          : sz.label}
                      </span>
                      {sz.chain_length_cm && (
                        <span
                          className={`text-[10px] block ${
                            active ? 'text-indigo-200' : 'text-slate-400'
                          }`}
                        >
                          Chain {sz.chain_length_cm} cm
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedSize?.fit_guidance && (
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-800">{selectedSize.label}:</strong>{' '}
                  {selectedSize.fit_guidance}
                </p>
              )}
            </section>
          )}

          {/* Product Description */}
          {product.description && (
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Craftsmanship &amp; Details
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
            </section>
          )}
        </div>

        {/* Right: Dynamic Server Price Breakdown & Save */}
        <div className="lg:col-span-5 xl:col-span-4">
          <PriceBreakdownCard
            product={product}
            pricing={pricing}
            isCalculating={isCalculating}
            pricingError={pricingErrorMessage}
            selectedSize={selectedSize}
            isSizeConfirmed={isSizeConfirmed}
            onToggleSizeConfirmed={setIsSizeConfirmed}
            quantity={quantity}
            onChangeQuantity={setQuantity}
            onSaveConfiguration={handleSaveConfiguration}
            onAddToCart={() => {
              void handleAddToCart();
            }}
            onOpenTryOn={() => {
              setTryOnSaveError(null);
              setIsTryOnOpen(true);
            }}
            isSaving={saveMutation.isPending}
            isAddingToCart={isAddingToCart}
            saveError={saveError}
            cartError={cartError}
            addedToCartSuccess={addedToCartSuccess}
            savedCustomization={savedCustomization}
          />
        </div>
      </div>

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        sizes={product.available_sizes}
        selectedSizeId={sizeId}
        onSelectSize={handleSelectSize}
        onClose={() => setIsSizeGuideOpen(false)}
      />

      {/* Virtual Try-On Studio Modal */}
      {product.supports_virtual_try_on && (
        <VirtualTryOnModal
          isOpen={isTryOnOpen}
          productName={product.name}
          selectedColor={selectedColor}
          selectedChainModel={selectedChainModel}
          selectedLocket={selectedLocket}
          engravingPetName={engravingPetName}
          initialTransform={
            (savedCustomization?.try_on_transform as TryOnTransformState | undefined) ?? null
          }
          isSaving={saveMutation.isPending}
          saveError={tryOnSaveError}
          onSavePreview={handleSaveTryOnPreview}
          onClose={() => setIsTryOnOpen(false)}
        />
      )}
    </div>
  );
};

export const ProductCustomizerPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['shop', 'product', slug],
    queryFn: () => shopApi.getProductDetail(slug),
    enabled: Boolean(slug),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-6 w-48 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="h-96 bg-slate-200 rounded-3xl" />
            <div className="h-44 bg-slate-100 rounded-3xl" />
          </div>
          <div className="lg:col-span-5">
            <div className="h-[460px] bg-slate-200 rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-4 shadow-sm">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-slate-900">Unable to load product customizer</h1>
          <p className="text-sm text-slate-500">
            {extractApiErrorMessage(
              error,
              'This product could not be found or is no longer available.'
            )}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Boutique
          </Link>
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return <CustomizerWorkspace key={product.slug} product={product} />;
};
