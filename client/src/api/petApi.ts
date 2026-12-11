import { apiClient } from './axios';
import type {
  PaginatedPetsResponse,
  Pet,
  PetFormPayload,
  PetPhoto,
  PetQueryParams,
} from '../types/pet';

const buildPetFormData = (payload: PetFormPayload): FormData => {
  const formData = new FormData();

  formData.append('name', payload.name);
  formData.append('species', payload.species);
  formData.append('breed', payload.breed ?? '');
  formData.append('gender', payload.gender);
  formData.append('is_spayed_neutered', String(payload.is_spayed_neutered));
  formData.append('birth_date', payload.birth_date ?? '');
  formData.append('approximate_age', payload.approximate_age ?? '');
  formData.append(
    'weight_kg',
    payload.weight_kg !== null && payload.weight_kg !== undefined ? String(payload.weight_kg) : ''
  );
  formData.append('size_category', payload.size_category);
  formData.append('microchip_id', payload.microchip_id ?? '');
  formData.append('license_tag_id', payload.license_tag_id ?? '');
  formData.append('medical_alerts', payload.medical_alerts ?? '');
  formData.append('medications_required', payload.medications_required ?? '');
  formData.append('behavioral_warnings', payload.behavioral_warnings ?? '');
  formData.append('veterinarian_details', payload.veterinarian_details ?? '');
  formData.append('clinic_emergency_phone', payload.clinic_emergency_phone ?? '');

  if (payload.profile_photo instanceof File) {
    formData.append('profile_photo', payload.profile_photo);
  }

  if (payload.remove_profile_photo) {
    formData.append('remove_profile_photo', 'true');
  }

  if (payload.uploaded_gallery_photos && payload.uploaded_gallery_photos.length > 0) {
    payload.uploaded_gallery_photos.forEach((file) => {
      formData.append('uploaded_gallery_photos', file);
    });
  }

  return formData;
};

export const petApi = {
  getPets: async (params?: PetQueryParams): Promise<PaginatedPetsResponse> => {
    const queryParams: Record<string, string | number> = {};
    if (params?.page) queryParams.page = params.page;
    if (params?.page_size) queryParams.page_size = params.page_size;
    if (params?.search?.trim()) queryParams.search = params.search.trim();
    if (params?.species) queryParams.species = params.species;
    if (params?.gender) queryParams.gender = params.gender;
    if (params?.size_category) queryParams.size_category = params.size_category;
    if (params?.breed?.trim()) queryParams.breed = params.breed.trim();

    const response = await apiClient.get<PaginatedPetsResponse>('/api/v1/pets/', {
      params: queryParams,
    });
    return response.data;
  },

  getPet: async (id: string): Promise<Pet> => {
    const response = await apiClient.get<Pet>(`/api/v1/pets/${id}/`);
    return response.data;
  },

  createPet: async (payload: PetFormPayload): Promise<Pet> => {
    const formData = buildPetFormData(payload);
    const response = await apiClient.post<Pet>('/api/v1/pets/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  updatePet: async (id: string, payload: PetFormPayload): Promise<Pet> => {
    const formData = buildPetFormData(payload);
    const response = await apiClient.patch<Pet>(`/api/v1/pets/${id}/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  deletePet: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/v1/pets/${id}/`);
  },

  uploadGalleryPhotos: async (
    petId: string,
    files: File[],
    caption = ''
  ): Promise<PetPhoto[]> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('images', file);
    });
    if (caption) {
      formData.append('caption', caption);
    }
    const response = await apiClient.post<PetPhoto[]>(
      `/api/v1/pets/${petId}/photos/`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return response.data;
  },

  deleteGalleryPhoto: async (petId: string, photoId: string): Promise<void> => {
    await apiClient.delete(`/api/v1/pets/${petId}/photos/${photoId}/`);
  },
};
