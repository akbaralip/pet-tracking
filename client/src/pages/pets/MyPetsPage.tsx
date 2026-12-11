import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Heart,
  Loader2,
  PawPrint,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { petApi } from '../../api/petApi';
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
import { PetCard } from '../../components/pets/PetCard';
import { PetFormModal } from '../../components/pets/PetFormModal';
import { PetDetailModal } from '../../components/pets/PetDetailModal';
import { DeletePetModal } from '../../components/pets/DeletePetModal';
import { extractApiErrorMessage } from '../../components/pets/petHelpers';

const PAGE_SIZE = 6;
const SEARCH_DEBOUNCE_MS = 300;

export const MyPetsPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Search, filter, and pagination state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [breedInput, setBreedInput] = useState('');
  const [debouncedBreed, setDebouncedBreed] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState<PetSpecies | ''>('');
  const [genderFilter, setGenderFilter] = useState<PetGender | ''>('');
  const [sizeFilter, setSizeFilter] = useState<PetSizeCategory | ''>('');
  const [page, setPage] = useState(1);

  // Modal and mutation feedback state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPetId, setEditingPetId] = useState<string | null>(null);
  const [viewingPetId, setViewingPetId] = useState<string | null>(null);
  const [deletingPetId, setDeletingPetId] = useState<string | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Debounce search input without resetting page when value did not actually change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = searchInput.trim();
      if (normalized !== debouncedSearch) {
        setDebouncedSearch(normalized);
        setPage(1);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  // Debounce breed filter input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = breedInput.trim();
      if (normalized !== debouncedBreed) {
        setDebouncedBreed(normalized);
        setPage(1);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [breedInput, debouncedBreed]);

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      'pets',
      {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch,
        species: speciesFilter,
        gender: genderFilter,
        size_category: sizeFilter,
        breed: debouncedBreed,
      },
    ],
    queryFn: () =>
      petApi.getPets({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch,
        species: speciesFilter,
        gender: genderFilter,
        size_category: sizeFilter,
        breed: debouncedBreed,
      }),
    placeholderData: keepPreviousData,
  });

  const pets = data?.results ?? [];
  const totalCount = data?.count ?? 0;
  const totalPages = Math.max(data?.total_pages ?? 1, 1);
  const currentPage = Math.min(data?.current_page ?? page, totalPages);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      debouncedSearch ||
      breedInput.trim() ||
      debouncedBreed ||
      speciesFilter ||
      genderFilter ||
      sizeFilter
  );

  const editingPet = editingPetId ? pets.find((p) => p.id === editingPetId) ?? null : null;
  const viewingPet = viewingPetId ? pets.find((p) => p.id === viewingPetId) ?? null : null;
  const deletingPet = deletingPetId ? pets.find((p) => p.id === deletingPetId) ?? null : null;

  const invalidatePets = () => queryClient.invalidateQueries({ queryKey: ['pets'] });

  const createMutation = useMutation({
    mutationFn: (payload: PetFormPayload) => petApi.createPet(payload),
    onSuccess: async () => {
      setPage(1);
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
      if (pets.length <= 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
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

  const handleSpeciesChange = (value: string) => {
    setSpeciesFilter(value as PetSpecies | '');
    setPage(1);
  };

  const handleGenderChange = (value: string) => {
    setGenderFilter(value as PetGender | '');
    setPage(1);
  };

  const handleSizeChange = (value: string) => {
    setSizeFilter(value as PetSizeCategory | '');
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setBreedInput('');
    setDebouncedBreed('');
    setSpeciesFilter('');
    setGenderFilter('');
    setSizeFilter('');
    setPage(1);
  };

  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * PAGE_SIZE, totalCount);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">My Pets</h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              {totalCount}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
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

      {/* Search & Filter Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Search by name */}
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search pets by name..."
              aria-label="Search pets by name"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Attribute Filters */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={speciesFilter}
              onChange={(e) => handleSpeciesChange(e.target.value)}
              aria-label="Filter by species"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Species</option>
              {SPECIES_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={genderFilter}
              onChange={(e) => handleGenderChange(e.target.value)}
              aria-label="Filter by gender"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Genders</option>
              {GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={sizeFilter}
              onChange={(e) => handleSizeChange(e.target.value)}
              aria-label="Filter by size"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Sizes</option>
              {SIZE_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="relative">
              <SlidersHorizontal className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={breedInput}
                onChange={(e) => setBreedInput(e.target.value)}
                placeholder="Filter by breed..."
                aria-label="Filter by breed"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Active filter bar & background fetch indicator */}
        {(hasActiveFilters || (isFetching && !isLoading)) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-2 text-slate-500">
              {isFetching && !isLoading && (
                <span className="inline-flex items-center gap-1.5 text-indigo-600 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Updating results...
                </span>
              )}
              {!isFetching && hasActiveFilters && (
                <span>
                  Showing filtered results ({totalCount} {totalCount === 1 ? 'match' : 'matches'})
                </span>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content States */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center text-slate-500 gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Loading your pet profiles...</p>
        </div>
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-rose-200 p-8 flex flex-col items-center justify-center text-center gap-3">
          <AlertCircle className="w-8 h-8 text-rose-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Unable to load pets</h2>
            <p className="text-xs text-slate-500 mt-1">
              Please check your connection and try again.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : pets.length === 0 ? (
        hasActiveFilters ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center flex flex-col items-center justify-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
              <Search className="w-8 h-8" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-bold text-slate-900">No matching pets found</h2>
              <p className="text-sm text-slate-500">
                No pets match your current search or filter criteria. Try adjusting your search term
                or resetting the filters.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Clear Search & Filters
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center flex flex-col items-center justify-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <PawPrint className="w-8 h-8" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-bold text-slate-900">No pets registered yet</h2>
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
        )
      ) : (
        <>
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

          {/* Pagination Controls */}
          <div className="bg-white rounded-2xl border border-slate-200/80 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
            <p className="text-xs sm:text-sm text-slate-500">
              Showing <span className="font-semibold text-slate-800">{startItem}</span>–
              <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
              <span className="font-semibold text-slate-800">{totalCount}</span>{' '}
              {totalCount === 1 ? 'pet' : 'pets'}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage <= 1 || isFetching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              <span className="text-xs sm:text-sm font-medium text-slate-600 px-2">
                Page <span className="font-bold text-slate-900">{currentPage}</span> of{' '}
                <span className="font-bold text-slate-900">{totalPages}</span>
              </span>

              <button
                type="button"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage >= totalPages || isFetching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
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
    </div>
  );
};
