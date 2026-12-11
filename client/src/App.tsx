import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute, GuestRoute } from './components/common/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { MyPetsPage } from './pages/pets/MyPetsPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { ShopPage } from './pages/shop/ShopPage';
import { ProductCustomizerPage } from './pages/shop/ProductCustomizerPage';
import { CartPage } from './pages/shop/CartPage';
import { useAuthStore } from './stores/authStore';
import { useCartStore } from './stores/cartStore';
import { authApi } from './api/authApi';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  const { isAuthenticated, updateUser } = useAuthStore();

  // Validate session, sync user profile, and restore cart on startup/login
  useEffect(() => {
    if (isAuthenticated) {
      authApi.getMe().then(updateUser).catch(() => {
        // Handled silently by axios interceptor
      });
      void useCartStore.getState().fetchCart();
    }
  }, [isAuthenticated, updateUser]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Guest routes (redirect to dashboard if already authenticated) */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/pets" element={<MyPetsPage />} />
              <Route path="/my-pets" element={<Navigate to="/pets" replace />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/shop/:slug" element={<ProductCustomizerPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
