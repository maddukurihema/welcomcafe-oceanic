import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  MapPin,
  Navigation,
  Phone,
  Truck,
  X,
} from 'lucide-react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import type { DeliveryAssignmentDetail, DeliveryPartner } from '../types/index.ts';
import { RestaurantMap } from '../components/RestaurantMap.tsx';

export function DeliveryDashboardPage() {
  const { dbUser, signInWithGoogle } = useAuth();
  const [partner, setPartner] = useState<DeliveryPartner | null>(null);
  const [assignments, setAssignments] = useState<DeliveryAssignmentDetail[]>([]);
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [loading, setLoading] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [selectedAssignment, setSelectedAssignment] =
    useState<DeliveryAssignmentDetail | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!dbUser || !['delivery_partner', 'admin'].includes(dbUser.role)) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<{
        partner: DeliveryPartner | null;
        assignments: DeliveryAssignmentDetail[];
      }>('/delivery/dashboard');
      setPartner(res.data.partner);
      setAssignments(res.data.assignments);
      if (res.data.assignments.length > 0 && !selectedAssignment) {
        setSelectedAssignment(res.data.assignments[0]);
      }
    } catch (err) {
      console.error('Delivery dashboard error:', err);
    } finally {
      setLoading(false);
    }
  }, [dbUser, selectedAssignment]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useRealtime((msg) => {
    if (msg.type === 'delivery:updated' || msg.type === 'order:updated') {
      loadDashboard();
    }
  });

  const handleRespond = async (id: number, action: 'accept' | 'reject') => {
    await api.post(`/delivery/assignments/${id}/respond`, { action });
    loadDashboard();
  };

  const handleStatusUpdate = async (
    id: number,
    status: 'picked_up' | 'delivered'
  ) => {
    await api.post(`/delivery/assignments/${id}/status`, { status });
    loadDashboard();
  };

  const shareDeviceGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation is unavailable.');
      return;
    }
    setGpsStatus('Reading device GPS...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await api.post('/delivery/location', {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            partnerId: partner?.id,
          });
          setGpsStatus(
            `Updated device coordinates (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
          );
          loadDashboard();
        } catch {
          setGpsStatus('Unable to save GPS coordinates.');
        }
      },
      (err) => {
        setGpsStatus(`Location permission error: ${err.message}`);
      }
    );
  };

  if (!dbUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
          Delivery Partner Portal
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with your authorized delivery partner Google account.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-5 px-6 py-3 text-sm font-semibold text-white bg-[#0B1D33] rounded-lg cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (!['delivery_partner', 'admin'].includes(dbUser.role)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
          Delivery Partner Access Required
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Your account ({dbUser.email}) currently has role "{dbUser.role}". Ask the restaurant administrator to assign the Delivery Partner role.
        </p>
      </div>
    );
  }

  const activeList = assignments.filter(
    (a) => !['delivered', 'rejected'].includes(a.status)
  );
  const historyList = assignments.filter((a) =>
    ['delivered', 'rejected'].includes(a.status)
  );
  const shown = tab === 'active' ? activeList : historyList;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
            Dispatch & Navigation
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#0B1D33] mt-1">
            Delivery Partner Workspace
          </h1>
          {partner && (
            <p className="text-xs text-slate-600 mt-1">
              Partner: <span className="font-semibold">{partner.name}</span> ·{' '}
              {partner.vehicleType} ({partner.vehicleNumber})
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={shareDeviceGps}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#124E78]" />
            <span>Update Real Device GPS</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'active'
                  ? 'bg-white text-[#0B1D33] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Active ({activeList.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'history'
                  ? 'bg-white text-[#0B1D33] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              History ({historyList.length})
            </button>
          </div>
        </div>
      </div>

      {gpsStatus && (
        <div className="p-3 rounded-lg bg-slate-100 text-xs text-slate-700">
          {gpsStatus}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-4">
          {loading ? (
            <div className="h-48 rounded-xl bg-slate-200 animate-pulse" />
          ) : shown.length === 0 ? (
            <div className="bg-white p-10 rounded-xl border border-slate-200 text-center">
              <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#0B1D33]">
                No {tab} delivery assignments
              </p>
            </div>
          ) : (
            shown.map((a) => (
              <div
                key={a.id}
                onClick={() => setSelectedAssignment(a)}
                className={`bg-white p-5 rounded-xl border transition-colors cursor-pointer space-y-3 ${
                  selectedAssignment?.id === a.id
                    ? 'border-[#0B1D33] shadow-sm'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-[#0B1D33]">
                    #{a.order.orderNumber}
                  </span>
                  <span className="text-xs font-semibold uppercase text-[#124E78]">
                    {a.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <span className="font-semibold text-[#0B1D33]">
                      Pickup:
                    </span>{' '}
                    WelcomCafe Oceanic, WelcomHotel Devee Grand Bay
                  </p>
                  <p>
                    <span className="font-semibold text-[#0B1D33]">
                      Customer:
                    </span>{' '}
                    {a.order.customerName} ·{' '}
                    <a
                      href={`tel:${a.order.customerPhone}`}
                      className="text-[#124E78] underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Phone className="w-3 h-3 inline mr-0.5" />
                      {a.order.customerPhone}
                    </a>
                  </p>
                  <p>
                    <span className="font-semibold text-[#0B1D33]">
                      Drop-off:
                    </span>{' '}
                    {a.order.deliveryAddress}
                  </p>
                </div>

                <div
                  className="pt-3 border-t border-slate-100 flex flex-wrap gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {a.status === 'assigned' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRespond(a.id, 'accept')}
                        className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept Delivery</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(a.id, 'reject')}
                        className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-rose-700 border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {a.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(a.id, 'picked_up')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#124E78] hover:bg-[#0B1D33] rounded-lg cursor-pointer"
                    >
                      Mark Picked Up (Out for Delivery)
                    </button>
                  )}

                  {a.status === 'picked_up' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(a.id, 'delivered')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                    >
                      Mark Delivered
                    </button>
                  )}

                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=17.7120052,83.3153077&destination=${
                      a.order.deliveryLat && a.order.deliveryLng
                        ? `${a.order.deliveryLat},${a.order.deliveryLng}`
                        : encodeURIComponent(a.order.deliveryAddress)
                    }`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#0B1D33] border border-slate-300 rounded-lg hover:border-[#0B1D33]"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#124E78]" />
                    <span>Navigate</span>
                  </a>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-6 sticky top-24">
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B1D33]">
              Route & Delivery Map
            </h2>
            <RestaurantMap
              destination={
                selectedAssignment?.order.deliveryLat &&
                selectedAssignment?.order.deliveryLng
                  ? {
                      lat: selectedAssignment.order.deliveryLat,
                      lng: selectedAssignment.order.deliveryLng,
                      label: selectedAssignment.order.customerName,
                    }
                  : null
              }
              partnerLocation={
                partner?.currentLat && partner?.currentLng
                  ? {
                      lat: partner.currentLat,
                      lng: partner.currentLng,
                      label: partner.name,
                    }
                  : null
              }
              heightClass="h-[440px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
