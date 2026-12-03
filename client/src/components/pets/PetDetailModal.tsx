import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  HeartPulse,
  ImagePlus,
  Loader2,
  PawPrint,
  Pencil,
  Phone,
  Pill,
  Scale,
  Shield,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import type { Pet } from '../../types/pet';
import { SPECIES_BADGE_STYLES, validateImageFile } from './petHelpers';

interface PetDetailModalProps {
  pet: Pet | null;
  onClose: () => void;
  onEdit: (pet: Pet) => void;
  onDelete: (pet: Pet) => void;
  onUploadGalleryPhotos: (petId: string, files: File[]) => Promise<void>;
  onDeleteGalleryPhoto: (petId: string, photoId: string) => Promise<void>;
  isUploadingPhotos?: boolean;
  deletingPhotoId?: string | null;
  errorMessage?: string | null;
}

export const PetDetailModal: React.FC<PetDetailModalProps> = ({
  pet,
  onClose,
  onEdit,
  onDelete,
  onUploadGalleryPhotos,
  onDeleteGalleryPhoto,
  isUploadingPhotos = false,
  deletingPhotoId = null,
  errorMessage = null,
}) => {
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [localPhotoError, setLocalPhotoError] = useState<string | null>(null);

  if (!pet) return null;

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalPhotoError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    for (const file of files) {
      const error = validateImageFile(file);
      if (error) {
        setLocalPhotoError(error);
        return;
      }
    }

    await onUploadGalleryPhotos(pet.id, files);
  };

  const photoError = localPhotoError || errorMessage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pet-detail-title"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
          <div className="flex items-center gap-2.5">
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                SPECIES_BADGE_STYLES[pet.species]
              }`}
            >
              {pet.species_display}
            </span>
            <h2 id="pet-detail-title" className="text-lg font-bold text-slate-900">
              {pet.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Hero Summary */}
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <div className="w-full sm:w-44 h-44 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 flex items-center justify-center">
              {pet.profile_photo ? (
                <img
                  src={pet.profile_photo}
                  alt={pet.name}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={() => setLightboxImage(pet.profile_photo)}
                />
              ) : (
                <div className="text-slate-300 flex flex-col items-center">
                  <PawPrint className="w-12 h-12" />
                  <span className="text-xs text-slate-400 mt-1">No photo</span>
                </div>
              )}
            </div>

            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-3 w-full text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block">Breed</span>
                <span className="font-semibold text-slate-800">{pet.breed || 'Not specified'}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block">Gender</span>
                <span className="font-semibold text-slate-800">{pet.gender_display}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block">Spayed / Neutered</span>
                <span className="font-semibold text-slate-800">
                  {pet.is_spayed_neutered ? 'Yes' : 'No'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Age / DOB
                </span>
                <span className="font-semibold text-slate-800">
                  {pet.display_age || 'Not set'}
                </span>
                {pet.birth_date && (
                  <span className="block text-[11px] text-slate-400">{pet.birth_date}</span>
                )}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Scale className="w-3 h-3" /> Weight
                </span>
                <span className="font-semibold text-slate-800">
                  {pet.weight_kg ? `${pet.weight_kg} kg` : 'Not set'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block">Size Category</span>
                <span className="font-semibold text-slate-800">{pet.size_category_display}</span>
              </div>
            </div>
          </div>

          {/* Identification & Emergency Vet */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-indigo-600" /> Identification IDs
              </h3>
              <div>
                <span className="text-xs text-slate-400 block">Microchip ID</span>
                <span className="font-mono font-semibold text-slate-800">
                  {pet.microchip_id || 'Not registered'}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">License / Rabies Tag ID</span>
                <span className="font-mono font-semibold text-slate-800">
                  {pet.license_tag_id || 'Not registered'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-emerald-600" /> Veterinary Care
              </h3>
              <div>
                <span className="text-xs text-slate-400 block">Veterinarian Details</span>
                <span className="font-medium text-slate-800 whitespace-pre-line">
                  {pet.veterinarian_details || 'No veterinarian listed'}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Emergency Clinic Phone</span>
                {pet.clinic_emergency_phone ? (
                  <a
                    href={`tel:${pet.clinic_emergency_phone}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {pet.clinic_emergency_phone}
                  </a>
                ) : (
                  <span className="font-medium text-slate-500">Not set</span>
                )}
              </div>
            </div>
          </div>

          {/* Medical & Behavioral Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-rose-600" /> Medical Alerts
              </h3>
              <p className="text-rose-900 whitespace-pre-line text-sm">
                {pet.medical_alerts || 'No medical alerts recorded.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-purple-600" /> Medications Required
              </h3>
              <p className="text-purple-900 whitespace-pre-line text-sm">
                {pet.medications_required || 'No medications recorded.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" /> Behavioral Warnings
              </h3>
              <p className="text-amber-900 whitespace-pre-line text-sm">
                {pet.behavioral_warnings || 'No behavioral warnings recorded.'}
              </p>
            </div>
          </div>

          {/* Gallery Photos */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Additional Gallery Photos</h3>
                <p className="text-xs text-slate-500">
                  Full-body shots or distinguishing markings to help identify {pet.name}.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer">
                {isUploadingPhotos ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-4 h-4" /> Add Photos
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={isUploadingPhotos}
                  onChange={handleGalleryFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {photoError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}

            {pet.gallery_photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {pet.gallery_photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={photo.image}
                      alt={photo.caption || `${pet.name} gallery`}
                      className="w-full h-full object-cover cursor-pointer"
                      onClick={() => setLightboxImage(photo.image)}
                    />
                    <button
                      type="button"
                      disabled={deletingPhotoId === photo.id}
                      onClick={() => onDeleteGalleryPhoto(pet.id, photo.id)}
                      aria-label="Delete gallery photo"
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/70 hover:bg-rose-600 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
                    >
                      {deletingPhotoId === photo.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                No additional gallery photos uploaded yet.
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onDelete(pet)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-100/70 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> Delete Pet
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onEdit(pet)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Pet
            </button>
          </div>
        </div>
      </div>

      {/* Simple Lightbox Preview */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close image preview"
            className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxImage}
            alt={pet.name}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
