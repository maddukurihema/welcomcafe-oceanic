import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Store, Truck, ShieldCheck } from 'lucide-react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import type { CustomerAddress, OrderRecord } from '../types/index.ts';
import { AddressAutocomplete } from '../components/AddressAutocomplete.tsx';
import { RestaurantMap } from '../components/RestaurantMap.tsx';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal.tsx';

export function CheckoutPage() {
  const navigate = useNavigate();
  const { dbUser, signInWithGoogle } = useAuth();
  const { cart, refreshCart } = useCart();

  const [orderType, setOrderType] = useState<'delivery' | 'takeaway'>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCoords, setDeliveryCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [preferredTime, setPreferredTime] = useState('ASAP');
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [saveNewAddress, setSaveNewAddress] = useState(false);

  const [deliveryQuote, setDeliveryQuote] = useState<{
    distanceKm: number;
    estimatedMinutes: number;
    deliveryFeeInr: number;
    withinServiceArea: boolean;
  }>({
    distanceKm: 0,
    estimatedMinutes: 25,
    deliveryFeeInr: 45,
    withinServiceArea: true,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  useEffect(() => {
    if (dbUser) {
      setCustomerName((prev) => prev || dbUser.name);
      setCustomerPhone((prev) => prev || dbUser.phone || '');
      setCustomerEmail((prev) => prev || dbUser.email);

      api
        .get<CustomerAddress[]>('/me/addresses')
        .then((res) => {
          setSavedAddresses(res.data);
          const def = res.data.find((a) => a.isDefault) || res.data[0];
          if (def && !deliveryAddress) {
            setDeliveryAddress(
              `${def.addressLine}${def.landmark ? `, ${def.landmark}` : ''}, ${def.city} ${def.pincode}`
            );
            if (def.lat && def.lng) {
              setDeliveryCoords({ lat: def.lat, lng: def.lng });
            }
          }
        })
        .catch(() => {});
    }
  }, [dbUser]);

  useEffect(() => {
    if (orderType === 'takeaway') {
      setDeliveryQuote({
        distanceKm: 0,
        estimatedMinutes: 20,
        deliveryFeeInr: 0,
        withinServiceArea: true,
      });
      return;
    }

    api
      .post('/delivery/estimate', {
        lat: deliveryCoords?.lat,
        lng: deliveryCoords?.lng,
        subtotalInr: cart.subtotalInr,
      })
      .then((res) => setDeliveryQuote(res.data))
      .catch(() => {});
  }, [orderType, deliveryCoords, cart.subtotalInr]);

  const finalDeliveryFee = orderType === 'delivery' ? deliveryQuote.deliveryFeeInr : 0;
  const finalTotal = Math.max(
    0,
    cart.subtotalInr - cart.discountInr + cart.taxInr + finalDeliveryFee
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!dbUser) {
      await signInWithGoogle();
      return;
    }
    if (cart.items.length === 0) {
      setError('Your bag is empty.');
      return;
    }
    if (orderType === 'delivery' && !deliveryQuote.withinServiceArea) {
      setError('Delivery location is outside our 25 km radius from Beach Road.');
      return;
    }

    setSubmitting(true);
    try {
      if (saveNewAddress && orderType === 'delivery' && deliveryAddress.trim()) {
        await api
          .post('/me/addresses', {
            label: 'Saved Checkout',
            recipientName: customerName,
            phone: customerPhone,
            addressLine: deliveryAddress,
            lat: deliveryCoords?.lat,
            lng: deliveryCoords?.lng,
            isDefault: savedAddresses.length === 0,
          })
          .catch(() => {});
      }

      const res = await api.post<OrderRecord>('/orders', {
        orderType,
        customerName,
        customerPhone,
        customerEmail,
        deliveryAddress,
        deliveryLat: deliveryCoords?.lat,
        deliveryLng: deliveryCoords?.lng,
        deliveryInstructions,
        preferredTime,
      });

      setCreatedOrder(res.data);
      await refreshCart();
      setPaymentModalOpen(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to create order. Please verify your details.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0 && !createdOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
          Your Checkout Bag is Empty
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Add dishes from our digital menu before proceeding to checkout.
        </p>
        <Link
          to="/menu"
          className="inline-block mt-6 px-6 py-3 text-sm font-semibold text-white bg-[#0B1D33] rounded-lg hover:bg-[#124E78]"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-4xl font-semibold text-[#0B1D33] mb-8">
        Checkout & Payment
      </h1>

      {!dbUser && (
        <div className="mb-8 p-5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0B1D33]">
              Sign in with Google to Complete Your Order
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Your cart items are preserved and will stay attached to your account for live order tracking and PDF tax invoices.
            </p>
          </div>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#124E78] hover:bg-[#0B1D33] rounded-lg shrink-0 cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      )}

      <form
        onSubmit={handlePlaceOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Fulfillment Mode */}
          <div className="bg-white p-6 rounded-xl border border-slate-200">
            <h2 className="text-base font-semibold text-[#0B1D33] mb-4">
              1. Service Mode
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOrderType('delivery')}
                className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  orderType === 'delivery'
                    ? 'border-[#0B1D33] bg-[#0B1D33]/5'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Truck className="w-5 h-5 text-[#124E78]" />
                <div>
                  <p className="text-sm font-semibold text-[#0B1D33]">
                    Home Delivery
                  </p>
                  <p className="text-xs text-slate-500">
                    Visakhapatnam Beach Road radius
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  orderType === 'takeaway'
                    ? 'border-[#0B1D33] bg-[#0B1D33]/5'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Store className="w-5 h-5 text-[#C59B38]" />
                <div>
                  <p className="text-sm font-semibold text-[#0B1D33]">
                    Takeaway Pickup
                  </p>
                  <p className="text-xs text-slate-500">
                    Collect at WelcomHotel Devee Grand Bay
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Customer Contact Details */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-[#0B1D33]">
              2. Contact Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98480 XXXXX"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Email for Invoice & Updates
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
              />
            </div>
          </div>

          {/* Delivery Location & Google Maps Distance */}
          {orderType === 'delivery' && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#0B1D33]">
                  3. Delivery Address & Route Estimate
                </h2>
                {deliveryQuote.distanceKm > 0 && (
                  <span className="font-mono text-xs text-[#124E78] tabular-nums">
                    {deliveryQuote.distanceKm} km · ~{deliveryQuote.estimatedMinutes} mins
                  </span>
                )}
              </div>

              {savedAddresses.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setDeliveryAddress(
                          `${addr.addressLine}, ${addr.city} ${addr.pincode}`
                        );
                        if (addr.lat && addr.lng) {
                          setDeliveryCoords({ lat: addr.lat, lng: addr.lng });
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 hover:border-[#124E78] rounded-lg cursor-pointer"
                    >
                      <MapPin className="w-3 h-3 inline mr-1 text-[#124E78]" />
                      {addr.label}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Search Address with Google Places *
                </label>
                <AddressAutocomplete
                  value={deliveryAddress}
                  onChangeText={setDeliveryAddress}
                  onSelectLocation={(place) => {
                    setDeliveryAddress(place.formattedAddress);
                    setDeliveryCoords({ lat: place.lat, lng: place.lng });
                  }}
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                />
                <span>Save this address to my account</span>
              </label>

              <RestaurantMap
                destination={
                  deliveryCoords
                    ? { ...deliveryCoords, label: 'Your Delivery Location' }
                    : null
                }
                heightClass="h-64"
                onRouteComputed={(info) => {
                  setDeliveryQuote((prev) => ({
                    ...prev,
                    distanceKm: info.distanceKm,
                    estimatedMinutes: info.durationMinutes + 20,
                  }));
                }}
              />
            </div>
          )}

          {/* Timing & Instructions */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-[#0B1D33]">
              {orderType === 'delivery' ? '4.' : '3.'} Timing & Instructions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Preferred {orderType === 'delivery' ? 'Delivery' : 'Pickup'} Time
                </label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
                >
                  <option value="ASAP">As Soon As Possible</option>
                  <option value="Lunch (12:30 PM - 1:30 PM)">
                    Lunch (12:30 PM – 1:30 PM)
                  </option>
                  <option value="Evening (5:30 PM - 6:30 PM)">
                    Evening (5:30 PM – 6:30 PM)
                  </option>
                  <option value="Dinner (7:30 PM - 9:00 PM)">
                    Dinner (7:30 PM – 9:00 PM)
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Delivery / Packing Instructions
                </label>
                <input
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Gate code, call upon arrival, etc."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-5 bg-white p-6 sm:p-7 rounded-xl border border-slate-200 sticky top-24 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#0B1D33]">
            Order Summary
          </h2>

          <ul className="divide-y divide-slate-100 text-sm">
            {cart.items.map((item) => (
              <li key={item.id} className="py-3 flex justify-between gap-3">
                <div>
                  <p className="font-medium text-[#0B1D33]">
                    {item.name} × {item.quantity}
                  </p>
                  {item.selectedCustomizations?.length > 0 && (
                    <p className="text-xs text-slate-500">
                      {item.selectedCustomizations
                        .map((c) => c.optionName)
                        .join(', ')}
                    </p>
                  )}
                </div>
                <span className="font-mono tabular-nums text-[#0B1D33]">
                  ₹{item.lineTotalInr}
                </span>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">₹{cart.subtotalInr}</span>
            </div>
            {cart.discountInr > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Promo Discount ({cart.appliedCoupon?.code})</span>
                <span className="font-mono tabular-nums">-₹{cart.discountInr}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Taxes (GST {cart.taxPercent}%)</span>
              <span className="font-mono tabular-nums">₹{cart.taxInr}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-mono tabular-nums">
                {finalDeliveryFee === 0 ? 'Free' : `₹${finalDeliveryFee}`}
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#0B1D33] pt-3 border-t border-slate-200">
              <span>Payable Total</span>
              <span className="font-mono tabular-nums text-lg">
                ₹{finalTotal}
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || cart.hasUnavailableItems}
            className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] disabled:bg-slate-300 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
            <span>
              {submitting
                ? 'Creating Order...'
                : `Place Order & Pay ₹${finalTotal}`}
            </span>
          </button>
        </aside>
      </form>

      {createdOrder && (
        <RazorpayCheckoutModal
          open={paymentModalOpen}
          orderId={createdOrder.id}
          orderNumber={createdOrder.orderNumber}
          amountInr={createdOrder.totalInr}
          customerName={createdOrder.customerName}
          customerEmail={createdOrder.customerEmail}
          customerPhone={createdOrder.customerPhone}
          onSuccess={() => {
            setPaymentModalOpen(false);
            navigate('/orders');
          }}
          onFailure={(reason) => {
            setPaymentModalOpen(false);
            setError(reason);
            navigate('/orders');
          }}
          onClose={() => {
            setPaymentModalOpen(false);
            navigate('/orders');
          }}
        />
      )}
    </div>
  );
}
