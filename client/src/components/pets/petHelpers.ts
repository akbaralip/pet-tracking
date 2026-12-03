import axios from 'axios';
import type { PetSpecies } from '../../types/pet';

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif)$/i;

export const validateImageFile = (file: File): string | null => {
  const hasValidMime = file.type ? ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) : false;
  const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.test(file.name);

  if (!hasValidMime && !hasValidExt) {
    return `"${file.name}" is not a supported image format. Use JPG, PNG, WEBP, or GIF.`;
  }
  if (file.type && !ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return `"${file.name}" is not a supported image format. Use JPG, PNG, WEBP, or GIF.`;
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return `"${file.name}" exceeds the 5 MB file size limit.`;
  }
  return null;
};

export const SPECIES_BADGE_STYLES: Record<PetSpecies, string> = {
  DOG: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  CAT: 'bg-purple-50 text-purple-700 border-purple-100',
  BIRD: 'bg-sky-50 text-sky-700 border-sky-100',
  RABBIT: 'bg-pink-50 text-pink-700 border-pink-100',
  OTHER: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const extractApiErrorMessage = (error: unknown, fallback: string): string => {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }
  const data = error.response?.data;
  if (!data) {
    return fallback;
  }
  if (typeof data === 'string') {
    return data;
  }
  if (typeof data.detail === 'string') {
    return data.detail;
  }
  if (typeof data === 'object') {
    const messages: string[] = [];
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (Array.isArray(value) && value.length > 0) {
        messages.push(`${key}: ${String(value[0])}`);
      } else if (typeof value === 'string') {
        messages.push(`${key}: ${value}`);
      }
    }
    if (messages.length > 0) {
      return messages.join(' ');
    }
  }
  return fallback;
};
