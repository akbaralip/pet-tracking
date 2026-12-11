import { apiClient } from './axios';
import type { AddToCartPayload, Cart } from '../types/cart';

export const cartApi = {
  getCart: async (): Promise<Cart> => {
    const response = await apiClient.get<Cart>('/api/v1/cart/');
    return response.data;
  },

  addItem: async (payload: AddToCartPayload): Promise<Cart> => {
    const response = await apiClient.post<Cart>('/api/v1/cart/items/', payload);
    return response.data;
  },

  updateItemQuantity: async (itemId: string, quantity: number): Promise<Cart> => {
    const response = await apiClient.patch<Cart>(`/api/v1/cart/items/${itemId}/`, {
      quantity,
    });
    return response.data;
  },

  removeItem: async (itemId: string): Promise<Cart> => {
    const response = await apiClient.delete<Cart>(`/api/v1/cart/items/${itemId}/`);
    return response.data;
  },

  clearCart: async (): Promise<Cart> => {
    const response = await apiClient.delete<Cart>('/api/v1/cart/');
    return response.data;
  },
};
