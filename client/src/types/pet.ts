export type PetSpecies = 'DOG' | 'CAT' | 'BIRD' | 'RABBIT' | 'OTHER';

export type PetGender = 'MALE' | 'FEMALE' | 'UNKNOWN';

export type PetSizeCategory = 'XS' | 'S' | 'M' | 'L' | 'XL';

export interface PetPhoto {
  id: string;
  image: string;
  caption: string;
  created_at: string;
}

export interface Pet {
  id: string;
  owner: string;
  name: string;
  species: PetSpecies;
  species_display: string;
  breed: string;
  gender: PetGender;
  gender_display: string;
  is_spayed_neutered: boolean;
  birth_date: string | null;
  approximate_age: string;
  display_age: string;
  weight_kg: string | null;
  size_category: PetSizeCategory;
  size_category_display: string;
  microchip_id: string;
  license_tag_id: string;
  medical_alerts: string;
  medications_required: string;
  behavioral_warnings: string;
  veterinarian_details: string;
  clinic_emergency_phone: string;
  profile_photo: string | null;
  gallery_photos: PetPhoto[];
  created_at: string;
  updated_at: string;
}

export interface PetFormPayload {
  name: string;
  species: PetSpecies;
  breed?: string;
  gender: PetGender;
  is_spayed_neutered: boolean;
  birth_date?: string | null;
  approximate_age?: string;
  weight_kg?: string | number | null;
  size_category: PetSizeCategory;
  microchip_id?: string;
  license_tag_id?: string;
  medical_alerts?: string;
  medications_required?: string;
  behavioral_warnings?: string;
  veterinarian_details?: string;
  clinic_emergency_phone?: string;
  profile_photo?: File | null;
  remove_profile_photo?: boolean;
  uploaded_gallery_photos?: File[];
}

export interface PetQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  species?: PetSpecies | '';
  gender?: PetGender | '';
  size_category?: PetSizeCategory | '';
  breed?: string;
}

export interface PaginatedPetsResponse {
  count: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
  results: Pet[];
}

export const SPECIES_OPTIONS: Array<{ value: PetSpecies; label: string }> = [
  { value: 'DOG', label: 'Dog' },
  { value: 'CAT', label: 'Cat' },
  { value: 'BIRD', label: 'Bird' },
  { value: 'RABBIT', label: 'Rabbit' },
  { value: 'OTHER', label: 'Other' },
];

export const GENDER_OPTIONS: Array<{ value: PetGender; label: string }> = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'UNKNOWN', label: 'Unknown' },
];

export const SIZE_CATEGORY_OPTIONS: Array<{ value: PetSizeCategory; label: string }> = [
  { value: 'XS', label: 'XS — Extra Small' },
  { value: 'S', label: 'S — Small' },
  { value: 'M', label: 'M — Medium' },
  { value: 'L', label: 'L — Large' },
  { value: 'XL', label: 'XL — Extra Large' },
];
