import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Camera,
  HeartPulse,
  ImagePlus,
  Loader2,
  PawPrint,
  Shield,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import {
  GENDER_OPTIONS,
  SIZE_CATEGORY_OPTIONS,
  SPECIES_OPTIONS,
  type Pet,
  type PetFormPayload,
  type PetGender,
  type PetSizeCategory,
  type PetSpecies,
} from '../../types/pet';
import { validateImageFile } from './petHelpers';

interface PetFormModalProps {
  pet: Pet | null;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: PetFormPayload) => Promise<void>;
  onDeleteExistingGalleryPhoto?: (petId: string, photoId: string) => Promise<void>;
  deletingPhotoId?: string | null;
}

interface FormFieldsState {
  name: string;
  species: PetSpecies;
  breed: string;
  gender: PetGender;
  is_spayed_neutered: boolean;
  birth_date: string;
  approximate_age: string;
  weight_kg: string;
  size_category: PetSizeCategory;
  microchip_id: string;
  license_tag_id: string;
  medical_alerts: string;
  medications_required: string;
  behavioral_warnings: string;
  veterinarian_details: string;
  clinic_emergency_phone: string;
}

const getInitialFields = (pet: Pet | null): FormFieldsState => ({
  name: pet?.name ?? '',
  species: pet?.species ?? 'DOG',
  breed: pet?.breed ?? '',
  gender: pet?.gender ?? 'UNKNOWN',
  is_spayed_neutered: pet?.is_spayed_neutered ?? false,
  birth_date: pet?.birth_date ?? '',
  approximate_age: pet?.approximate_age ?? '',
  weight_kg: pet?.weight_kg ?? '',
  size_category: pet?.size_category ?? 'M',
  microchip_id: pet?.microchip_id ?? '',
  license_tag_id: pet?.license_tag_id ?? '',
  medical_alerts: pet?.medical_alerts ?? '',
  medications_required: pet?.medications_required ?? '',
  behavioral_warnings: pet?.behavioral_warnings ?? '',
  veterinarian_details: pet?.veterinarian_details ?? '',
  clinic_emergency_phone: pet?.clinic_emergency_phone ?? '',
});

export const PetFormModal: React.FC<PetFormModalProps> = ({
  pet,
  isSaving,
  errorMessage,
  onClose,
  onSubmit,
  onDeleteExistingGalleryPhoto,
  deletingPhotoId = null,
}) => {
  const [fields, setFields] = useState<FormFieldsState>(() => getInitialFields(pet));
  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string | null>(
    pet?.profile_photo ?? null
  );
  const [removeProfilePhoto, setRemoveProfilePhoto] = useState(false);
  const [pendingGalleryFiles, setPendingGalleryFiles] = useState<File[]>([]);
  const [pendingGalleryPreviews, setPendingGalleryPreviews] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Clean up local object URLs on unmount or change
  useEffect(() => {
    return () => {
      if (profilePhotoPreview && profilePhotoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(profilePhotoPreview);
      }
    };
  }, [profilePhotoPreview]);

  useEffect(() => {
    return () => {
      pendingGalleryPreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [pendingGalleryPreviews]);

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFields((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFields((prev) => ({ ...prev, [name]: checked }));
  };

  const handleProfilePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const fileError = validateImageFile(file);
    if (fileError) {
      setValidationError(fileError);
      return;
    }

    setValidationError(null);
    if (profilePhotoPreview && profilePhotoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(profilePhotoPreview);
    }
    setProfilePhotoFile(file);
    setProfilePhotoPreview(URL.createObjectURL(file));
    setRemoveProfilePhoto(false);
  };

  const handleRemoveProfilePhoto = () => {
    if (profilePhotoPreview && profilePhotoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(profilePhotoPreview);
    }
    setProfilePhotoFile(null);
    setProfilePhotoPreview(null);
    setRemoveProfilePhoto(true);
  };

  const handleAddGalleryFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    for (const file of files) {
      const fileError = validateImageFile(file);
      if (fileError) {
        setValidationError(fileError);
        return;
      }
    }

    if (pendingGalleryFiles.length + files.length > 10) {
      setValidationError('You can upload up to 10 gallery photos at once.');
      return;
    }

    setValidationError(null);
    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setPendingGalleryFiles((prev) => [...prev, ...files]);
    setPendingGalleryPreviews((prev) => [...prev, ...newPreviews]);
  };

  const handleRemovePendingGalleryFile = (index: number) => {
    URL.revokeObjectURL(pendingGalleryPreviews[index]);
    setPendingGalleryFiles((prev) => prev.filter((_, idx) => idx !== index));
    setPendingGalleryPreviews((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!fields.name.trim()) {
      setValidationError('Pet name is required.');
      return;
    }

    if (fields.weight_kg && Number(fields.weight_kg) <= 0) {
      setValidationError('Weight must be greater than zero.');
      return;
    }

    if (fields.birth_date) {
      const todayStr = new Date().toISOString().split('T')[0];
      if (fields.birth_date > todayStr) {
        setValidationError('Date of birth cannot be in the future.');
        return;
      }
    }

    await onSubmit({
      ...fields,
      name: fields.name.trim(),
      birth_date: fields.birth_date || null,
      weight_kg: fields.weight_kg ? fields.weight_kg : null,
      profile_photo: profilePhotoFile,
      remove_profile_photo: removeProfilePhoto,
      uploaded_gallery_photos: pendingGalleryFiles,
    });
  };

  const combinedError = validationError || errorMessage;
  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white';
  const labelClass = 'block text-xs font-semibold uppercase text-slate-600 mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pet-form-title"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
          <div>
            <h2 id="pet-form-title" className="text-lg font-bold text-slate-900">
              {pet ? `Edit ${pet.name}` : 'Add New Pet'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Store identification, photos, medical alerts, and emergency vet contacts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close form"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {combinedError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-100 flex items-center gap-2.5 text-rose-800 text-sm">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{combinedError}</span>
            </div>
          )}

          {/* Section 1: Photos */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-indigo-600" /> Pet Photos
            </h3>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="w-24 h-24 rounded-2xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center shrink-0">
                {profilePhotoPreview ? (
                  <img
                    src={profilePhotoPreview}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PawPrint className="w-8 h-8 text-slate-300" />
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Primary Profile Photo</p>
                <p className="text-xs text-slate-500">
                  Clear front-facing photo used on your pet card (JPG, PNG, WEBP, or GIF up to 5 MB).
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    {profilePhotoPreview ? 'Replace Photo' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleProfilePhotoChange}
                      className="hidden"
                    />
                  </label>
                  {profilePhotoPreview && (
                    <button
                      type="button"
                      onClick={handleRemoveProfilePhoto}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Additional Gallery Photos */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700">Additional Gallery Photos</p>
                  <p className="text-xs text-slate-500">
                    Optional extra photos showing distinguishing markings or full body (up to 5 MB each).
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-xs font-semibold transition-colors cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" /> Add Gallery Photos
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={handleAddGalleryFiles}
                    className="hidden"
                  />
                </label>
              </div>

              {(Boolean(pet?.gallery_photos.length) || pendingGalleryPreviews.length > 0) && (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {pet?.gallery_photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white"
                    >
                      <img
                        src={photo.image}
                        alt={photo.caption || 'Pet gallery'}
                        className="w-full h-full object-cover"
                      />
                      {onDeleteExistingGalleryPhoto && (
                        <button
                          type="button"
                          disabled={deletingPhotoId === photo.id}
                          onClick={() => onDeleteExistingGalleryPhoto(pet.id, photo.id)}
                          aria-label="Remove existing gallery photo"
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-slate-900/75 hover:bg-rose-600 text-white cursor-pointer"
                        >
                          {deletingPhotoId === photo.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <X className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                  {pendingGalleryPreviews.map((url, idx) => (
                    <div
                      key={url}
                      className="relative aspect-square rounded-xl overflow-hidden border-2 border-indigo-300 bg-white"
                    >
                      <img src={url} alt="Pending upload" className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 left-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-600 text-white">
                        New
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePendingGalleryFile(idx)}
                        aria-label="Remove pending photo"
                        className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-slate-900/75 hover:bg-rose-600 text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Basic Info */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <PawPrint className="w-4 h-4 text-indigo-600" /> Basic Details & Physical Stats
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pet-name" className={labelClass}>
                  Pet Name *
                </label>
                <input
                  id="pet-name"
                  type="text"
                  name="name"
                  required
                  value={fields.name}
                  onChange={handleFieldChange}
                  placeholder="e.g. Bella"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-species" className={labelClass}>
                  Species *
                </label>
                <select
                  id="pet-species"
                  name="species"
                  value={fields.species}
                  onChange={handleFieldChange}
                  className={inputClass}
                >
                  {SPECIES_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pet-breed" className={labelClass}>
                  Breed
                </label>
                <input
                  id="pet-breed"
                  type="text"
                  name="breed"
                  value={fields.breed}
                  onChange={handleFieldChange}
                  placeholder="e.g. Golden Retriever"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-gender" className={labelClass}>
                  Gender
                </label>
                <select
                  id="pet-gender"
                  name="gender"
                  value={fields.gender}
                  onChange={handleFieldChange}
                  className={inputClass}
                >
                  {GENDER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pet-birth-date" className={labelClass}>
                  Date of Birth
                </label>
                <input
                  id="pet-birth-date"
                  type="date"
                  name="birth_date"
                  value={fields.birth_date}
                  onChange={handleFieldChange}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-approx-age" className={labelClass}>
                  Or Approximate Age
                </label>
                <input
                  id="pet-approx-age"
                  type="text"
                  name="approximate_age"
                  value={fields.approximate_age}
                  onChange={handleFieldChange}
                  placeholder="e.g. 2 years"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-weight" className={labelClass}>
                  Weight (kg)
                </label>
                <input
                  id="pet-weight"
                  type="number"
                  step="0.01"
                  min="0.01"
                  name="weight_kg"
                  value={fields.weight_kg}
                  onChange={handleFieldChange}
                  placeholder="e.g. 12.5"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-size" className={labelClass}>
                  Size Category
                </label>
                <select
                  id="pet-size"
                  name="size_category"
                  value={fields.size_category}
                  onChange={handleFieldChange}
                  className={inputClass}
                >
                  {SIZE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                name="is_spayed_neutered"
                checked={fields.is_spayed_neutered}
                onChange={handleCheckboxChange}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Spayed / Neutered
            </label>
          </div>

          {/* Section 3: Identification */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600" /> Official Identification
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pet-microchip" className={labelClass}>
                  Microchip ID
                </label>
                <input
                  id="pet-microchip"
                  type="text"
                  name="microchip_id"
                  value={fields.microchip_id}
                  onChange={handleFieldChange}
                  placeholder="e.g. 985112003456789"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-license" className={labelClass}>
                  License / Rabies Tag ID
                </label>
                <input
                  id="pet-license"
                  type="text"
                  name="license_tag_id"
                  value={fields.license_tag_id}
                  onChange={handleFieldChange}
                  placeholder="e.g. RAB-2026-8841"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Medical, Behavioural & Vet */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-rose-600" /> Medical Alerts, Behavior & Vet Care
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pet-medical-alerts" className={labelClass}>
                  Medical Alerts
                </label>
                <textarea
                  id="pet-medical-alerts"
                  name="medical_alerts"
                  rows={3}
                  value={fields.medical_alerts}
                  onChange={handleFieldChange}
                  placeholder="e.g. Diabetic, severe chicken allergy, heart murmur"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-medications" className={labelClass}>
                  Medications Required
                </label>
                <textarea
                  id="pet-medications"
                  name="medications_required"
                  rows={3}
                  value={fields.medications_required}
                  onChange={handleFieldChange}
                  placeholder="e.g. Daily insulin (twice daily), Apoquel 16mg"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pet-behavioral" className={labelClass}>
                  Behavioral Warnings
                </label>
                <textarea
                  id="pet-behavioral"
                  name="behavioral_warnings"
                  rows={2}
                  value={fields.behavioral_warnings}
                  onChange={handleFieldChange}
                  placeholder="e.g. Shy with strangers — do not chase"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-vet" className={labelClass}>
                  <span className="inline-flex items-center gap-1">
                    <Stethoscope className="w-3.5 h-3.5 text-slate-500" /> Veterinarian Details
                  </span>
                </label>
                <textarea
                  id="pet-vet"
                  name="veterinarian_details"
                  rows={2}
                  value={fields.veterinarian_details}
                  onChange={handleFieldChange}
                  placeholder="Dr. Sarah Lee, Oakwood Veterinary Clinic"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pet-clinic-phone" className={labelClass}>
                  Emergency Clinic Phone Number
                </label>
                <input
                  id="pet-clinic-phone"
                  type="tel"
                  name="clinic_emergency_phone"
                  value={fields.clinic_emergency_phone}
                  onChange={handleFieldChange}
                  placeholder="+1 (555) 234-5678"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Submit Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-indigo-200 transition-all disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {pet ? 'Saving Changes...' : 'Adding Pet...'}
                </>
              ) : pet ? (
                'Save Pet Changes'
              ) : (
                'Add Pet Profile'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
