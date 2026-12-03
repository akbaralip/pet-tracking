import React from 'react';
import {
  AlertTriangle,
  Cat,
  Dog,
  Eye,
  HeartPulse,
  Image as ImageIcon,
  PawPrint,
  Pencil,
  Phone,
  Scale,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { Pet, PetSpecies } from '../../types/pet';
import { SPECIES_BADGE_STYLES } from './petHelpers';

interface PetCardProps {
  pet: Pet;
  onView: (pet: Pet) => void;
  onEdit: (pet: Pet) => void;
  onDelete: (pet: Pet) => void;
}

const SpeciesIcon: React.FC<{ species: PetSpecies; className?: string }> = ({
  species,
  className = 'w-8 h-8',
}) => {
  if (species === 'DOG') return <Dog className={className} />;
  if (species === 'CAT') return <Cat className={className} />;
  return <PawPrint className={className} />;
};

export const PetCard: React.FC<PetCardProps> = ({ pet, onView, onEdit, onDelete }) => {
  const hasMedicalAlert = Boolean(pet.medical_alerts.trim());
  const hasMedications = Boolean(pet.medications_required.trim());
  const hasBehaviorWarning = Boolean(pet.behavioral_warnings.trim());
  const galleryCount = pet.gallery_photos.length;

  return (
    <article className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden">
      {/* Photo & Top Badges */}
      <div className="relative h-48 bg-gradient-to-br from-indigo-50 via-slate-50 to-purple-50 overflow-hidden">
        {pet.profile_photo ? (
          <img
            src={pet.profile_photo}
            alt={pet.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-indigo-300">
            <SpeciesIcon species={pet.species} className="w-14 h-14" />
            <span className="text-xs font-medium text-slate-400 mt-2">No profile photo</span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full border backdrop-blur-sm ${
              SPECIES_BADGE_STYLES[pet.species]
            }`}
          >
            {pet.species_display}
          </span>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/90 text-slate-700 border border-slate-200/80 backdrop-blur-sm">
            Size {pet.size_category}
          </span>
        </div>

        {galleryCount > 0 && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-xs font-medium backdrop-blur-sm">
            <ImageIcon className="w-3.5 h-3.5" />
            +{galleryCount} {galleryCount === 1 ? 'photo' : 'photos'}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col space-y-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-900 leading-tight">{pet.name}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {pet.breed ? pet.breed : 'Mixed / Unspecified breed'}
              </p>
            </div>
            <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
              {pet.gender_display}
            </span>
          </div>

          {/* Quick Stats Row */}
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
            {pet.display_age && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-100 font-medium">
                Age: {pet.display_age}
              </span>
            )}
            {pet.weight_kg && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-100 font-medium">
                <Scale className="w-3.5 h-3.5 text-slate-400" />
                {pet.weight_kg} kg
              </span>
            )}
            <span
              className={`px-2.5 py-1 rounded-lg border font-medium ${
                pet.is_spayed_neutered
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                  : 'bg-slate-50 text-slate-500 border-slate-100'
              }`}
            >
              {pet.is_spayed_neutered ? 'Spayed / Neutered' : 'Intact'}
            </span>
          </div>
        </div>

        {/* Alerts & Warnings */}
        {(hasMedicalAlert || hasMedications || hasBehaviorWarning) && (
          <div className="space-y-2">
            {hasMedicalAlert && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex items-start gap-2">
                <HeartPulse className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="line-clamp-2">
                  <span className="font-semibold">Medical Alert: </span>
                  {pet.medical_alerts}
                </p>
              </div>
            )}
            {hasMedications && (
              <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-100 text-purple-800 text-xs flex items-start gap-2">
                <HeartPulse className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                <p className="line-clamp-2">
                  <span className="font-semibold">Medications: </span>
                  {pet.medications_required}
                </p>
              </div>
            )}
            {hasBehaviorWarning && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100 text-amber-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="line-clamp-2">
                  <span className="font-semibold">Behaviour: </span>
                  {pet.behavioral_warnings}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Identification & Vet Snippet */}
        <div className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-100 mt-auto">
          {pet.microchip_id && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Microchip ID</span>
              <span className="font-mono font-medium text-slate-700 truncate">
                {pet.microchip_id}
              </span>
            </div>
          )}
          {pet.license_tag_id && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">License / Rabies Tag</span>
              <span className="font-mono font-medium text-slate-700 truncate">
                {pet.license_tag_id}
              </span>
            </div>
          )}
          {pet.clinic_emergency_phone && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-500" />
                Vet Emergency
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Phone className="w-3 h-3 text-slate-400" />
                {pet.clinic_emergency_phone}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onView(pet)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            View
          </button>
          <button
            type="button"
            onClick={() => onEdit(pet)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(pet)}
            aria-label={`Delete ${pet.name}`}
            className="inline-flex items-center justify-center p-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
