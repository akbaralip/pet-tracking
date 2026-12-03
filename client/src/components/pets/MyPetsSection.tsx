import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Heart, Loader2, PawPrint, Plus } from 'lucide-react';
import { petApi } from '../../api/petApi';
import type { Pet, PetFormPayload } from '../../types/pet';
import { PetCard } from './PetCard';
import { PetFormModal } from './PetFormModal';
import { PetDetailModal } from './PetDetailModal';
import { DeletePetModal } from './DeletePetModal';
import { extractApiErrorMessage } from './petHelpers';

interface MyPetsSectionProps {
  pets: Pet[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export const MyPetsSection: React.FC<MyPetsSectionProps> = ({
  pets,
  isLoading,
  isError,
  onRetry,
}) => {
  const queryClient = useQueryClient();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPetId, setEditingPetId] = useState<string | null>(null);
  const [viewingPetId, setViewingPetId] = useState<string | null>(null);
  const [deletingPetId, setDeletingPetId] = useState<string | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const editingPet = editingPetId ? pets.find((p) => p.id === editingPetId) ?? null : null;
  const viewingPet = viewingPetId ? pets.find((p) => p.id === viewingPetId) ?? null : null;
  const deletingPet = deletingPetId ? pets.find((p) => p.id === deletingPetId) ?? null : null;

  const invalidatePets = () => queryClient.invalidateQueries({ queryKey: ['pets'] });

  const createMutation = useMutation({
    mutationFn: (payload: PetFormPayload) => petApi.createPet(payload),
    onSuccess: async () => {
      await invalidatePets();
      setIsFormOpen(false);
      setEditingPetId(null);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(extractApiErrorMessage(err, 'Failed to create pet profile.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PetFormPayload }) =>
      petApi.updatePet(id, payload),
    onSuccess: async () => {
      await invalidatePets();
      setIsFormOpen(false);
      setEditingPetId(null);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(extractApiErrorMessage(err, 'Failed to update pet profile.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => petApi.deletePet(id),
    onSuccess: async () => {
      await invalidatePets();
      setDeletingPetId(null);
      setViewingPetId(null);
      setDeleteError(null);
    },
    onError: (err) => {
      setDeleteError(extractApiErrorMessage(err, 'Failed to delete pet profile.'));
    },
  });

  const uploadPhotosMutation = useMutation({
    mutationFn: ({ petId, files }: { petId: string; files: File[] }) =>
      petApi.uploadGalleryPhotos(petId, files),
    onSuccess: async () => {
      setDetailError(null);
      await invalidatePets();
    },
    onError: (err) => {
      setDetailError(extractApiErrorMessage(err, 'Failed to upload gallery photos.'));
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: ({ petId, photoId }: { petId: string; photoId: string }) =>
      petApi.deleteGalleryPhoto(petId, photoId),
    onSuccess: async () => {
      setDetailError(null);
      await invalidatePets();
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err, 'Failed to remove gallery photo.');
      setDetailError(msg);
      setFormError(msg);
    },
    onSettled: () => {
      setDeletingPhotoId(null);
    },
  });

  const handleOpenAdd = () => {
    setEditingPetId(null);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (pet: Pet) => {
    setViewingPetId(null);
    setEditingPetId(pet.id);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleOpenDelete = (pet: Pet) => {
    setDeleteError(null);
    setDeletingPetId(pet.id);
  };

  const handleFormSubmit = async (payload: PetFormPayload) => {
    setFormError(null);
    try {
      if (editingPet) {
        await updateMutation.mutateAsync({ id: editingPet.id, payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
    } catch {
      // Handled by mutation onError
    }
  };

  const handleUploadGalleryPhotos = async (petId: string, files: File[]) => {
    setDetailError(null);
    try {
      await uploadPhotosMutation.mutateAsync({ petId, files });
    } catch {
      // Handled by mutation onError
    }
  };

  const handleDeleteGalleryPhoto = async (petId: string, photoId: string) => {
    setDeletingPhotoId(photoId);
    try {
      await deletePhotoMutation.mutateAsync({ petId, photoId });
    } catch {
      // Handled by mutation onError
    }
  };

  return (
    <section id="my-pets" className="space-y-6 scroll-mt-24">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">My Pets</h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              {pets.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage your pets' identification IDs, photos, medical alerts, and emergency vet contacts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md shadow-indigo-200 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Pet
        </button>
      </div>

      {/* States */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center text-slate-500 gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Loading your pet profiles...</p>
        </div>
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-rose-200 p-8 flex flex-col items-center justify-center text-center gap-3">
          <AlertCircle className="w-8 h-8 text-rose-500" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">Unable to load pets</h3>
            <p className="text-xs text-slate-500 mt-1">
              Please check your connection and try again.
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : pets.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <PawPrint className="w-8 h-8" />
          </div>
          <div className="max-w-md space-y-1">
            <h3 className="text-base font-bold text-slate-900">No pets registered yet</h3>
            <p className="text-sm text-slate-500">
              Create your first pet profile with photos, microchip details, medical alerts, and
              emergency veterinary contacts.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md shadow-indigo-200 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Your First Pet
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {pets.map((pet) => (
            <PetCard
              key={pet.id}
              pet={pet}
              onView={(p) => {
                setDetailError(null);
                setViewingPetId(p.id);
              }}
              onEdit={handleOpenEdit}
              onDelete={handleOpenDelete}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {isFormOpen && (
        <PetFormModal
          key={editingPetId ?? 'new'}
          pet={editingPet}
          isSaving={createMutation.isPending || updateMutation.isPending}
          errorMessage={formError}
          onClose={() => {
            setIsFormOpen(false);
            setEditingPetId(null);
            setFormError(null);
          }}
          onSubmit={handleFormSubmit}
          onDeleteExistingGalleryPhoto={handleDeleteGalleryPhoto}
          deletingPhotoId={deletingPhotoId}
        />
      )}

      <PetDetailModal
        pet={viewingPet}
        onClose={() => {
          setViewingPetId(null);
          setDetailError(null);
        }}
        onEdit={handleOpenEdit}
        onDelete={handleOpenDelete}
        onUploadGalleryPhotos={handleUploadGalleryPhotos}
        onDeleteGalleryPhoto={handleDeleteGalleryPhoto}
        isUploadingPhotos={uploadPhotosMutation.isPending}
        deletingPhotoId={deletingPhotoId}
        errorMessage={detailError}
      />

      <DeletePetModal
        pet={deletingPet}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        onClose={() => {
          setDeletingPetId(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deletingPet) {
            deleteMutation.mutate(deletingPet.id);
          }
        }}
      />
    </section>
  );
};
