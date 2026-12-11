import { apiClient } from './axios';
import type {
  PaginatedProductsResponse,
  PriceCalculationPayload,
  PriceCalculationResponse,
  ProductCategory,
  ProductCustomization,
  ProductDetail,
  ProductQueryParams,
  SaveCustomizationPayload,
  ShopFiltersMeta,
} from '../types/shop';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export const resolveMediaUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${normalizedPath}`;
};

const buildCustomizationFormData = (payload: Partial<SaveCustomizationPayload>): FormData => {
  const formData = new FormData();
  if (payload.product_id) formData.append('product_id', payload.product_id);
  if (payload.variant_id) formData.append('variant_id', payload.variant_id);
  if (payload.color_id) formData.append('color_id', payload.color_id);
  if (payload.chain_model_id) formData.append('chain_model_id', payload.chain_model_id);
  if (payload.locket_design_id) formData.append('locket_design_id', payload.locket_design_id);
  if (payload.material_id) formData.append('material_id', payload.material_id);
  if (payload.size_id) formData.append('size_id', payload.size_id);
  if (payload.engraving_pet_name !== undefined) {
    formData.append('engraving_pet_name', payload.engraving_pet_name);
  }
  if (payload.engraving_text !== undefined) {
    formData.append('engraving_text', payload.engraving_text);
  }
  if (payload.try_on_source_image instanceof File) {
    formData.append('try_on_source_image', payload.try_on_source_image);
  }
  if (payload.try_on_preview_image instanceof File) {
    formData.append('try_on_preview_image', payload.try_on_preview_image);
  }
  if (payload.try_on_transform) {
    formData.append('try_on_transform', JSON.stringify(payload.try_on_transform));
  }
  return formData;
};

export const shopApi = {
  getCategories: async (): Promise<ProductCategory[]> => {
    const response = await apiClient.get<ProductCategory[]>('/api/v1/shop/categories/');
    return response.data;
  },

  getFiltersMeta: async (): Promise<ShopFiltersMeta> => {
    const response = await apiClient.get<ShopFiltersMeta>('/api/v1/shop/filters/');
    return response.data;
  },

  getProducts: async (params?: ProductQueryParams): Promise<PaginatedProductsResponse> => {
    const queryParams: Record<string, string | number | boolean> = {};

    if (params?.page) queryParams.page = params.page;
    if (params?.page_size) queryParams.page_size = params.page_size;
    if (params?.search?.trim()) queryParams.search = params.search.trim();
    if (params?.category) queryParams.category = params.category;
    if (params?.color) queryParams.color = params.color;
    if (params?.material) queryParams.material = params.material;
    if (params?.size) queryParams.size = params.size;
    if (params?.min_price?.trim()) queryParams.min_price = params.min_price.trim();
    if (params?.max_price?.trim()) queryParams.max_price = params.max_price.trim();
    if (params?.in_stock) queryParams.in_stock = true;
    if (params?.customizable) queryParams.customizable = true;
    if (params?.qr_enabled) queryParams.qr_enabled = true;
    if (params?.sort) queryParams.sort = params.sort;

    const response = await apiClient.get<PaginatedProductsResponse>('/api/v1/shop/products/', {
      params: queryParams,
    });
    return response.data;
  },

  getProductDetail: async (slug: string): Promise<ProductDetail> => {
    const response = await apiClient.get<ProductDetail>(`/api/v1/shop/products/${slug}/`);
    return response.data;
  },

  calculatePrice: async (
    slug: string,
    payload: PriceCalculationPayload
  ): Promise<PriceCalculationResponse> => {
    const response = await apiClient.post<PriceCalculationResponse>(
      `/api/v1/shop/products/${slug}/calculate-price/`,
      payload
    );
    return response.data;
  },

  saveCustomization: async (payload: SaveCustomizationPayload): Promise<ProductCustomization> => {
    const hasFiles =
      payload.try_on_source_image instanceof File ||
      payload.try_on_preview_image instanceof File;
    if (hasFiles) {
      const formData = buildCustomizationFormData(payload);
      const response = await apiClient.post<ProductCustomization>(
        '/api/v1/shop/customizations/',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return response.data;
    }
    const response = await apiClient.post<ProductCustomization>(
      '/api/v1/shop/customizations/',
      payload
    );
    return response.data;
  },

  updateCustomization: async (
    id: string,
    payload: Partial<SaveCustomizationPayload>
  ): Promise<ProductCustomization> => {
    const hasFiles =
      payload.try_on_source_image instanceof File ||
      payload.try_on_preview_image instanceof File;
    if (hasFiles) {
      const formData = buildCustomizationFormData(payload);
      const response = await apiClient.patch<ProductCustomization>(
        `/api/v1/shop/customizations/${id}/`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return response.data;
    }
    const response = await apiClient.patch<ProductCustomization>(
      `/api/v1/shop/customizations/${id}/`,
      payload
    );
    return response.data;
  },
};
