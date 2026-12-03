import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { APIProvider } from '@vis.gl/react-google-maps';
import { api } from './services/api.ts';
import { AuthProvider } from './context/AuthContext.tsx';
import { CartProvider } from './context/CartContext.tsx';
import { RealtimeProvider } from './context/RealtimeContext.tsx';
import type { RestaurantSettings } from './types/index.ts';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { MenuPage } from './pages/MenuPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { DeliveryDashboardPage } from './pages/DeliveryDashboardPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';

function AppShell() {
  const [restaurant, setRestaurant] = useState<RestaurantSettings | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const loadRestaurant = useCallback(() => {
    api
      .get<RestaurantSettings | null>('/restaurant')
      .then((res) => setRestaurant(res.data))
      .catch((err) => console.error('Failed to load restaurant settings:', err));
  }, []);

  useEffect(() => {
    loadRestaurant();
  }, [loadRestaurant]);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAFB] text-[#0B1D33]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar />
      <CartDrawer />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage restaurant={restaurant} />} />
          <Route path="/menu" element={<MenuPage restaurant={restaurant} />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/delivery" element={<DeliveryDashboardPage />} />
          <Route
            path="/admin"
            element={
              <AdminDashboardPage
                restaurant={restaurant}
                onSettingsUpdated={loadRestaurant}
              />
            }
          />
        </Routes>
      </main>

      <Footer restaurant={restaurant} />
    </div>
  );
}

export default function App() {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language="en"
      region="IN"
      libraries={['places', 'routes', 'marker']}
    >
      <AuthProvider>
        <RealtimeProvider>
          <CartProvider>
            <BrowserRouter>
              <AppShell />
            </BrowserRouter>
          </CartProvider>
        </RealtimeProvider>
      </AuthProvider>
    </APIProvider>
  );
}
