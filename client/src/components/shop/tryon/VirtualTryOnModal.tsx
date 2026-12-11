import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Info,
  Loader2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { petApi } from '../../../api/petApi';
import { resolveMediaUrl } from '../../../api/shopApi';
import { extractApiErrorMessage, validateImageFile } from '../../pets/petHelpers';
import type {
  ChainColor,
  ChainModel,
  LocketDesign,
  TryOnLayerTransform,
  TryOnTransformState,
} from '../../../types/shop';
import {
  DEFAULT_TRY_ON_TRANSFORM,
  getFinishFilterCss,
  renderTryOnCompositeToFile,
} from './tryOnHelpers';

interface VirtualTryOnModalProps {
  isOpen: boolean;
  productName: string;
  selectedColor: ChainColor | null;
  selectedChainModel: ChainModel | null;
  selectedLocket: LocketDesign | null;
  engravingPetName: string;
  initialTransform?: TryOnTransformState | null;
  isSaving: boolean;
  saveError: string | null;
  onSavePreview: (payload: {
    previewFile: File;
    sourceFile: File | null;
    transform: TryOnTransformState;
  }) => Promise<void>;
  onClose: () => void;
}

type ActiveLayer = 'chain' | 'locket';
type PhotoSourceTab = 'pets' | 'upload';

interface PetPhotoChoice {
  id: string;
  petId: string;
  petName: string;
  label: string;
  url: string;
}

export const VirtualTryOnModal: React.FC<VirtualTryOnModalProps> = ({
  isOpen,
  productName,
  selectedColor,
  selectedChainModel,
  selectedLocket,
  engravingPetName,
  initialTransform,
  isSaving,
  saveError,
  onSavePreview,
  onClose,
}) => {
  const [photoTab, setPhotoTab] = useState<PhotoSourceTab>('pets');
  const [selectedPetPhoto, setSelectedPetPhoto] = useState<PetPhotoChoice | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedObjectUrl, setUploadedObjectUrl] = useState<string | null>(null);
  const [pendingUploadConfirmed, setPendingUploadConfirmed] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [activeLayer, setActiveLayer] = useState<ActiveLayer>('chain');

  const [transform, setTransform] = useState<TryOnTransformState>(() =>
    initialTransform?.chain && initialTransform?.locket
      ? initialTransform
      : DEFAULT_TRY_ON_TRANSFORM
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    layer: ActiveLayer;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Revoke temporary upload object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (uploadedObjectUrl) {
        URL.revokeObjectURL(uploadedObjectUrl);
      }
    };
  }, [uploadedObjectUrl]);

  const {
    data: petsData,
    isLoading: isPetsLoading,
    isError: isPetsError,
  } = useQuery({
    queryKey: ['pets', 'tryon-picker'],
    queryFn: () => petApi.getPets({ page: 1, page_size: 20 }),
    enabled: isOpen,
  });

  const petPhotos = useMemo<PetPhotoChoice[]>(() => {
    const choices: PetPhotoChoice[] = [];
    const pets = petsData?.results ?? [];
    for (const pet of pets) {
      if (pet.profile_photo) {
        const resolved = resolveMediaUrl(pet.profile_photo);
        if (resolved) {
          choices.push({
            id: `${pet.id}-profile`,
            petId: pet.id,
            petName: pet.name,
            label: `${pet.name} (Profile)`,
            url: resolved,
          });
        }
      }
      for (const photo of pet.gallery_photos ?? []) {
        const resolved = resolveMediaUrl(photo.image);
        if (resolved) {
          choices.push({
            id: photo.id,
            petId: pet.id,
            petName: pet.name,
            label: photo.caption || `${pet.name} (Gallery)`,
            url: resolved,
          });
        }
      }
    }
    return choices;
  }, [petsData]);

  const activeDogPhotoSrc = useMemo(() => {
    if (photoTab === 'upload' && uploadedObjectUrl && pendingUploadConfirmed) {
      return uploadedObjectUrl;
    }
    if (selectedPetPhoto) {
      return selectedPetPhoto.url;
    }
    if (initialTransform?.sourcePhotoUrl) {
      return initialTransform.sourcePhotoUrl;
    }
    return petPhotos[0]?.url ?? null;
  }, [photoTab, uploadedObjectUrl, pendingUploadConfirmed, selectedPetPhoto, initialTransform, petPhotos]);

  const chainOverlaySrc = resolveMediaUrl(
    selectedChainModel?.overlay_image ?? selectedChainModel?.preview_image
  );
  const locketOverlaySrc = resolveMediaUrl(
    selectedLocket?.overlay_image ?? selectedLocket?.preview_image
  );

  const finishFilter = getFinishFilterCss(selectedColor?.slug);

  if (!isOpen) return null;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationMsg = validateImageFile(file);
    if (validationMsg) {
      setUploadError(validationMsg);
      return;
    }

    if (uploadedObjectUrl) {
      URL.revokeObjectURL(uploadedObjectUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setUploadedFile(file);
    setUploadedObjectUrl(nextUrl);
    setPendingUploadConfirmed(false);
    setUploadError(null);
    setLocalError(null);
  };

  const updateLayer = (layer: ActiveLayer, patch: Partial<TryOnLayerTransform>) => {
    setTransform((prev) => ({
      ...prev,
      [layer]: {
        ...prev[layer],
        ...patch,
      },
    }));
  };

  const handlePointerDown = (layer: ActiveLayer, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveLayer(layer);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      layer,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: transform[layer].x,
      origY: transform[layer].y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;

    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    const nextX = Math.max(0.05, Math.min(0.95, drag.origX + dx));
    const nextY = Math.max(0.05, Math.min(0.95, drag.origY + dy));
    updateLayer(drag.layer, { x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
      dragStateRef.current = null;
    }
  };

  const handleResetPositions = () => {
    setTransform((prev) => ({
      ...DEFAULT_TRY_ON_TRANSFORM,
      sourcePetId: prev.sourcePetId,
      sourcePhotoUrl: prev.sourcePhotoUrl,
    }));
  };

  const handleSave = async () => {
    if (!activeDogPhotoSrc) {
      setLocalError('Please select a pet photo or upload and confirm a dog photo first.');
      return;
    }

    setLocalError(null);
    setIsExporting(true);
    try {
      const nextTransform: TryOnTransformState = {
        ...transform,
        sourcePetId:
          photoTab === 'pets'
            ? (selectedPetPhoto?.petId ?? petPhotos[0]?.petId ?? null)
            : null,
        sourcePhotoUrl: photoTab === 'pets' ? activeDogPhotoSrc : null,
      };

      const previewFile = await renderTryOnCompositeToFile({
        dogPhotoSrc: activeDogPhotoSrc,
        chainOverlaySrc,
        locketOverlaySrc,
        colorSlug: selectedColor?.slug,
        transform: nextTransform,
      });

      await onSavePreview({
        previewFile,
        sourceFile: photoTab === 'upload' && pendingUploadConfirmed ? uploadedFile : null,
        transform: nextTransform,
      });
    } catch (err) {
      setLocalError(
        extractApiErrorMessage(
          err,
          err instanceof Error ? err.message : 'Unable to save Virtual Try-On preview.'
        )
      );
    } finally {
      setIsExporting(false);
    }
  };

  const currentLayerState = transform[activeLayer];
  const isBusy = isExporting || isSaving;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Virtual Try-On Studio"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-6xl w-full max-h-[94vh] overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 sticky top-0 bg-white/95 backdrop-blur-md z-20 rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Virtual Try-On Studio — {productName}
              </h2>
              <p className="text-xs text-slate-500">
                Drag, resize, and rotate the chain &amp; locket on your dog&apos;s photo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Virtual Try-On"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Studio Body */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Photo Picker + Interactive Layered Stage */}
          <div className="lg:col-span-7 space-y-4">
            {/* Photo Source Tabs */}
            <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
                  <button
                    type="button"
                    onClick={() => setPhotoTab('pets')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      photoTab === 'pets'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    My Pet Photos
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoTab('upload')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      photoTab === 'upload'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Dog Photo
                  </button>
                </div>

                <span className="text-[11px] text-slate-500">
                  Original pet photos stay untouched
                </span>
              </div>

              {photoTab === 'pets' ? (
                isPetsLoading ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    Loading your PetTrace pet photos...
                  </div>
                ) : isPetsError ? (
                  <p className="text-xs text-rose-600">
                    Unable to load pet photos. You can upload a photo directly instead.
                  </p>
                ) : petPhotos.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No photos found in your PetTrace profiles yet. Switch to{' '}
                    <strong>Upload Dog Photo</strong> to upload one now.
                  </p>
                ) : (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {petPhotos.map((choice) => {
                      const isSelected = activeDogPhotoSrc === choice.url;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => setSelectedPetPhoto(choice)}
                          className={`flex items-center gap-2 p-1.5 pr-3 rounded-xl border shrink-0 transition-all cursor-pointer ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <img
                            src={choice.url}
                            alt={choice.label}
                            className="w-10 h-10 rounded-lg object-cover"
                          />
                          <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {choice.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleFileSelected}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:border-indigo-500 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-indigo-600" />
                      {uploadedFile ? 'Choose Different Photo' : 'Select Dog Photograph'}
                    </button>
                    <span className="text-[11px] text-slate-500">
                      JPG, PNG, WEBP, GIF · Max 5 MB
                    </span>
                  </div>

                  {uploadError && (
                    <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
                  )}

                  {/* Preview uploaded image before applying to stage */}
                  {uploadedObjectUrl && !pendingUploadConfirmed && (
                    <div className="bg-white rounded-2xl border border-indigo-200 p-3 flex flex-col sm:flex-row items-center gap-4">
                      <img
                        src={uploadedObjectUrl}
                        alt="Uploaded dog preview"
                        className="w-24 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 space-y-2 text-center sm:text-left">
                        <p className="text-xs font-bold text-slate-900">
                          Ready to use this photograph?
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Confirm your front-facing photo has clear neck visibility before editing.
                        </p>
                        <button
                          type="button"
                          onClick={() => setPendingUploadConfirmed(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Use Photo in Editor
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Layered Interactive Canvas Stage */}
            <div
              ref={stageRef}
              className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden border border-slate-200 bg-stone-100 select-none touch-none shadow-inner"
            >
              {activeDogPhotoSrc ? (
                <>
                  {/* Layer 0: Dog Photograph Background */}
                  <img
                    src={activeDogPhotoSrc}
                    alt="Dog background for virtual try-on"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none transition-transform duration-150"
                    style={{
                      transform: `scale(${transform.photoZoom})`,
                    }}
                  />

                  {/* Layer 1: Transparent Chain Overlay */}
                  {transform.chain.visible && chainOverlaySrc && (
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Chain overlay layer — drag to reposition"
                      onPointerDown={(e) => handlePointerDown('chain', e)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className={`absolute cursor-grab active:cursor-grabbing rounded-2xl transition-shadow ${
                        activeLayer === 'chain'
                          ? 'ring-2 ring-indigo-500/80 bg-indigo-500/5'
                          : 'hover:ring-1 hover:ring-white/70'
                      }`}
                      style={{
                        left: `${transform.chain.x * 100}%`,
                        top: `${transform.chain.y * 100}%`,
                        width: `${transform.chain.scale * 100}%`,
                        transform: `translate(-50%, -50%) rotate(${transform.chain.rotation}deg)`,
                      }}
                    >
                      <img
                        src={chainOverlaySrc}
                        alt={selectedChainModel?.name ?? 'Chain overlay'}
                        draggable={false}
                        className="w-full h-auto pointer-events-none drop-shadow-md"
                        style={{ filter: finishFilter }}
                      />
                    </div>
                  )}

                  {/* Layer 2: Transparent Locket Overlay */}
                  {transform.locket.visible && locketOverlaySrc && (
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Locket overlay layer — drag to reposition"
                      onPointerDown={(e) => handlePointerDown('locket', e)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className={`absolute cursor-grab active:cursor-grabbing rounded-2xl transition-shadow ${
                        activeLayer === 'locket'
                          ? 'ring-2 ring-amber-400/90 bg-amber-400/5'
                          : 'hover:ring-1 hover:ring-white/70'
                      }`}
                      style={{
                        left: `${transform.locket.x * 100}%`,
                        top: `${transform.locket.y * 100}%`,
                        width: `${transform.locket.scale * 100}%`,
                        transform: `translate(-50%, -50%) rotate(${transform.locket.rotation}deg)`,
                      }}
                    >
                      <img
                        src={locketOverlaySrc}
                        alt={selectedLocket?.name ?? 'Locket overlay'}
                        draggable={false}
                        className="w-full h-auto pointer-events-none drop-shadow-lg"
                        style={{ filter: finishFilter }}
                      />
                      {engravingPetName.trim() && (
                        <span className="block text-center text-[10px] font-extrabold text-slate-900 bg-white/85 rounded-full px-1.5 py-0.5 -mt-2 shadow-xs truncate">
                          {engravingPetName.trim()}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Active Drag Helper Pill */}
                  <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-medium flex items-center gap-1.5 backdrop-blur-xs pointer-events-none">
                    <Move className="w-3 h-3" />
                    Drag chain or locket directly on the photo
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-400">
                  <Camera className="w-10 h-10" />
                  <p className="text-sm font-semibold text-slate-600">
                    Select a pet photo or upload a dog photograph to start
                  </p>
                  <p className="text-xs text-slate-400 max-w-xs">
                    Best results use a straight-facing photo where your dog&apos;s neck is visible.
                  </p>
                </div>
              )}
            </div>

            {/* Photo Framing Guidance */}
            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 flex items-start gap-2.5 text-xs text-slate-600">
              <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <p>
                <strong>Photo Tips:</strong> Dog facing camera · Neck &amp; collar area clearly
                visible · Avoid heavy fur/leash obstruction · Good lighting.
              </p>
            </div>
          </div>

          {/* Right Column: Layer Controls & Save */}
          <div className="lg:col-span-5 space-y-4">
            {/* Layer Selector */}
            <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select Overlay Layer
                </span>
                <button
                  type="button"
                  onClick={handleResetPositions}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Position
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveLayer('chain')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    activeLayer === 'chain'
                      ? 'border-indigo-600 bg-white ring-2 ring-indigo-200'
                      : 'border-slate-200 bg-white/70 hover:bg-white'
                  }`}
                >
                  <span className="text-xs font-bold text-slate-900 block">Chain Layer</span>
                  <span className="text-[11px] text-slate-500 truncate block">
                    {selectedChainModel?.name ?? 'Chain'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveLayer('locket')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    activeLayer === 'locket'
                      ? 'border-amber-500 bg-white ring-2 ring-amber-200'
                      : 'border-slate-200 bg-white/70 hover:bg-white'
                  }`}
                >
                  <span className="text-xs font-bold text-slate-900 block">Locket Layer</span>
                  <span className="text-[11px] text-slate-500 truncate block">
                    {selectedLocket?.name ?? 'Locket'}
                  </span>
                </button>
              </div>

              {/* Scale Slider */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {activeLayer === 'chain' ? 'Chain Size' : 'Locket Size'}
                  </span>
                  <span className="font-mono text-slate-500">
                    {Math.round(currentLayerState.scale * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease overlay size"
                    onClick={() =>
                      updateLayer(activeLayer, {
                        scale: Math.max(0.12, +(currentLayerState.scale - 0.04).toFixed(2)),
                      })
                    }
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min="0.12"
                    max="1.4"
                    step="0.02"
                    value={currentLayerState.scale}
                    onChange={(e) =>
                      updateLayer(activeLayer, { scale: Number.parseFloat(e.target.value) })
                    }
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label="Increase overlay size"
                    onClick={() =>
                      updateLayer(activeLayer, {
                        scale: Math.min(1.4, +(currentLayerState.scale + 0.04).toFixed(2)),
                      })
                    }
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Rotation Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {activeLayer === 'chain' ? 'Chain Rotation' : 'Locket Rotation'}
                  </span>
                  <span className="font-mono text-slate-500">{currentLayerState.rotation}°</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Rotate left"
                    onClick={() =>
                      updateLayer(activeLayer, {
                        rotation: Math.max(-180, currentLayerState.rotation - 5),
                      })
                    }
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={currentLayerState.rotation}
                    onChange={(e) =>
                      updateLayer(activeLayer, { rotation: Number.parseInt(e.target.value, 10) })
                    }
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label="Rotate right"
                    onClick={() =>
                      updateLayer(activeLayer, {
                        rotation: Math.min(180, currentLayerState.rotation + 5),
                      })
                    }
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Photo Zoom Slider */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
                    <ZoomIn className="w-3.5 h-3.5 text-indigo-600" />
                    Dog Photo Zoom
                  </span>
                  <span className="font-mono text-slate-500">{transform.photoZoom.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="2.2"
                  step="0.1"
                  value={transform.photoZoom}
                  onChange={(e) =>
                    setTransform((prev) => ({
                      ...prev,
                      photoZoom: Number.parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              {/* Remove / Restore Layer Controls */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => updateLayer('chain', { visible: !transform.chain.visible })}
                  disabled={!chainOverlaySrc}
                  className="py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  {transform.chain.visible ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-rose-500" />
                      Remove Chain
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      Restore Chain
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => updateLayer('locket', { visible: !transform.locket.visible })}
                  disabled={!locketOverlaySrc}
                  className="py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  {transform.locket.visible ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-rose-500" />
                      Remove Locket
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      Restore Locket
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Visualization Disclaimer */}
            <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                <strong>Visualization Notice:</strong> This preview is a layered digital
                visualization to help judge styling and placement, not a guarantee of exact
                physical proportions or lighting.
              </p>
            </div>

            {(localError || saveError) && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{localError || saveError}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                Back to Customization
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleSave();
                }}
                disabled={!activeDogPhotoSrc || isBusy}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-200/70 disabled:shadow-none flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving Preview...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Preview
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
