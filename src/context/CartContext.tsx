import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import type { CartSummary, SelectedCustomization } from '../types/index.ts';
import { useAuth } from './AuthContext.tsx';

interface CartContextValue {
  cart: CartSummary;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  isLoading: boolean;
  cartError: string | null;
  refreshCart: () => Promise<void>;
  addToCart: (params: {
    foodItemId: number;
    quantity?: number;
    selectedCustomizations?: SelectedCustomization[];
    specialInstructions?: string;
  }) => Promise<boolean>;
  updateQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeItem: (cartItemId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<{ ok: boolean; error?: string }>;
  totalItemsCount: number;
}

const EMPTY_CART: CartSummary = {
  cartId: null,
  items: [],
  subtotalInr: 0,
  discountInr: 0,
  taxInr: 0,
  taxPercent: 5,
  appliedCoupon: null,
  hasUnavailableItems: false,
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser } = useAuth();
  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  const refreshCart = useCallback(async () => {
    try {
      const res = await api.get<CartSummary>('/cart');
      setCart(res.data);
      setCartError(null);
    } catch (err) {
      console.error('Error refreshing cart:', err);
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [firebaseUser, refreshCart]);

  const addToCart = useCallback(
    async (params: {
      foodItemId: number;
      quantity?: number;
      selectedCustomizations?: SelectedCustomization[];
      specialInstructions?: string;
    }) => {
      setIsLoading(true);
      setCartError(null);
      try {
        const res = await api.post<CartSummary>('/cart/items', params);
        setCart(res.data);
        setDrawerOpen(true);
        return true;
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data
            ?.error || 'Could not add dish to cart.';
        setCartError(msg);
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const updateQuantity = useCallback(async (cartItemId: number, quantity: number) => {
    setIsLoading(true);
    try {
      const res = await api.patch<CartSummary>(`/cart/items/${cartItemId}`, {
        quantity,
      });
      setCart(res.data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const removeItem = useCallback(async (cartItemId: number) => {
    setIsLoading(true);
    try {
      const res = await api.delete<CartSummary>(`/cart/items/${cartItemId}`);
      setCart(res.data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const applyCoupon = useCallback(async (code: string) => {
    setIsLoading(true);
    try {
      const res = await api.post<CartSummary>('/cart/coupon', { code });
      setCart(res.data);
      return { ok: true };
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Invalid coupon code.';
      return { ok: false, error: msg };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const totalItemsCount = cart.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        isDrawerOpen,
        setDrawerOpen,
        isLoading,
        cartError,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        applyCoupon,
        totalItemsCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
