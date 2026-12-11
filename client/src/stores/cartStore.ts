import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cartApi } from '../api/cartApi';
import type { AddToCartPayload, Cart, CartItem } from '../types/cart';
import { extractApiErrorMessage } from '../components/pets/petHelpers';

interface CartState {
  cartId: string | null;
  items: CartItem[];
  totalItems: number;
  subtotal: string;
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  setCartFromServer: (cart: Cart) => void;
  fetchCart: () => Promise<void>;
  addToCart: (payload: AddToCartPayload) => Promise<Cart>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCartOnServer: () => Promise<void>;
  resetLocalCart: () => void;
  clearError: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      cartId: null,
      items: [],
      totalItems: 0,
      subtotal: '0.00',
      isLoading: false,
      isMutating: false,
      error: null,

      setCartFromServer: (cart) =>
        set({
          cartId: cart.id,
          items: cart.items,
          totalItems: cart.total_items,
          subtotal: cart.subtotal,
          isLoading: false,
          isMutating: false,
          error: null,
        }),

      fetchCart: async () => {
        set({ isLoading: true, error: null });
        try {
          const cart = await cartApi.getCart();
          set({
            cartId: cart.id,
            items: cart.items,
            totalItems: cart.total_items,
            subtotal: cart.subtotal,
            isLoading: false,
          });
        } catch (err) {
          set({
            isLoading: false,
            error: extractApiErrorMessage(err, 'Failed to load shopping cart.'),
          });
        }
      },

      addToCart: async (payload) => {
        set({ isMutating: true, error: null });
        try {
          const cart = await cartApi.addItem(payload);
          set({
            cartId: cart.id,
            items: cart.items,
            totalItems: cart.total_items,
            subtotal: cart.subtotal,
            isMutating: false,
          });
          return cart;
        } catch (err) {
          const msg = extractApiErrorMessage(err, 'Unable to add item to cart.');
          set({ isMutating: false, error: msg });
          throw err;
        }
      },

      updateQuantity: async (itemId, quantity) => {
        set({ isMutating: true, error: null });
        try {
          const cart = await cartApi.updateItemQuantity(itemId, quantity);
          set({
            cartId: cart.id,
            items: cart.items,
            totalItems: cart.total_items,
            subtotal: cart.subtotal,
            isMutating: false,
          });
        } catch (err) {
          const msg = extractApiErrorMessage(err, 'Unable to update item quantity.');
          set({ isMutating: false, error: msg });
          throw err;
        }
      },

      removeItem: async (itemId) => {
        set({ isMutating: true, error: null });
        try {
          const cart = await cartApi.removeItem(itemId);
          set({
            cartId: cart.id,
            items: cart.items,
            totalItems: cart.total_items,
            subtotal: cart.subtotal,
            isMutating: false,
          });
        } catch (err) {
          const msg = extractApiErrorMessage(err, 'Unable to remove item from cart.');
          set({ isMutating: false, error: msg });
          throw err;
        }
      },

      clearCartOnServer: async () => {
        set({ isMutating: true, error: null });
        try {
          const cart = await cartApi.clearCart();
          set({
            cartId: cart.id,
            items: cart.items,
            totalItems: cart.total_items,
            subtotal: cart.subtotal,
            isMutating: false,
          });
        } catch (err) {
          const msg = extractApiErrorMessage(err, 'Unable to clear cart.');
          set({ isMutating: false, error: msg });
          throw err;
        }
      },

      resetLocalCart: () =>
        set({
          cartId: null,
          items: [],
          totalItems: 0,
          subtotal: '0.00',
          isLoading: false,
          isMutating: false,
          error: null,
        }),

      clearError: () => set({ error: null }),
    }),
    {
      name: 'pet_tracking_cart',
      partialize: (state) => ({
        cartId: state.cartId,
        items: state.items,
        totalItems: state.totalItems,
        subtotal: state.subtotal,
      }),
    }
  )
);
