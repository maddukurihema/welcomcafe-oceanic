import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Download,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import type { OrderRecord } from '../types/index.ts';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal.tsx';
import { RestaurantMap } from '../components/RestaurantMap.tsx';

const ORDER_STEPS = [
  'Order Placed',
  'Payment Confirmed',
  'Restaurant Accepted',
  'Preparing Food',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
];

export function OrdersPage() {
  const navigate = useNavigate();
  const { dbUser, signInWithGoogle } = useAuth();
  const { refreshCart, setDrawerOpen } = useCart();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [notifications, setNotifications] = useState<
    { id: number; title: string; message: string; createdAt: string; isRead: boolean }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [payTarget, setPayTarget] = useState<OrderRecord | null>(null);
  const [reviewOrder, setReviewOrder] = useState<OrderRecord | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!dbUser) {
      setLoading(false);
      return;
    }
    try {
      const [ordRes, notifRes] = await Promise.all([
        api.get<OrderRecord[]>('/orders'),
        api.get('/me/notifications'),
      ]);
      setOrders(ordRes.data);
      setNotifications(notifRes.data);
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  }, [dbUser]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useRealtime((msg) => {
    if (
      msg.type === 'order:updated' ||
      msg.type === 'order:created' ||
      msg.type === 'delivery:updated' ||
      msg.type === 'notification:created'
    ) {
      fetchOrders();
    }
  });

  const handleDownloadInvoice = async (order: OrderRecord) => {
    try {
      const res = await api.get(`/orders/${order.id}/invoice.pdf`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `WelcomCafe-Oceanic-Invoice-${order.orderNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setActionMessage('Unable to download PDF invoice.');
    }
  };

  const handleCancelOrder = async (order: OrderRecord) => {
    try {
      await api.post(`/orders/${order.id}/cancel`, {
        reason: 'Cancelled by customer',
      });
      setActionMessage(`Order ${order.orderNumber} cancelled.`);
      fetchOrders();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to cancel order.';
      setActionMessage(msg);
    }
  };

  const handleReorder = async (order: OrderRecord) => {
    try {
      const res = await api.post<{ addedCount: number }>(
        `/orders/${order.id}/reorder`
      );
      await refreshCart();
      setDrawerOpen(true);
      setActionMessage(
        `Added ${res.data.addedCount} available item(s) to your bag.`
      );
    } catch {
      setActionMessage('Unable to reorder items.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    try {
      await api.post(`/orders/${reviewOrder.id}/review`, {
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewOrder(null);
      setReviewComment('');
      setActionMessage('Thank you! Your review was submitted for admin moderation.');
      fetchOrders();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to submit review.';
      setActionMessage(msg);
    }
  };

  if (!dbUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-[#0B1D33]">
          Order Tracking & Invoices
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with your Google account to view real-time kitchen progress, delivery details, and downloadable PDF tax invoices.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-6 px-6 py-3 text-sm font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] rounded-lg cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
            Live Order Hub
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#0B1D33] mt-1">
            Your Orders & Live Progress
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] rounded-lg self-start cursor-pointer"
        >
          Order More Dishes
        </button>
      </div>

      {actionMessage && (
        <div className="p-3.5 rounded-lg bg-[#0B1D33] text-white text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-[#C59B38] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {notifications.length > 0 && (
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-[#0B1D33] flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-[#C59B38]" />
              <span>Recent Updates</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {notifications.slice(0, 4).map((n) => (
              <div
                key={n.id}
                className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100"
              >
                <p className="font-semibold text-[#0B1D33]">{n.title}</p>
                <p className="text-slate-600 mt-0.5">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-48 rounded-xl bg-slate-200/70 animate-pulse" />
          <div className="h-48 rounded-xl bg-slate-200/70 animate-pulse" />
        </div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-slate-200">
          <p className="font-display text-2xl text-[#0B1D33]">No orders yet</p>
          <p className="text-sm text-slate-500 mt-1">
            Place your first order from the WelcomCafe Oceanic menu.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const currentStepIdx = ORDER_STEPS.indexOf(order.status);
            const isCancelled = order.status === 'Cancelled';
            const canPay =
              !isCancelled &&
              ['pending', 'failed'].includes(order.paymentStatus);
            const canCancel = [
              'Order Placed',
              'Payment Confirmed',
              'Restaurant Accepted',
            ].includes(order.status);

            return (
              <section
                key={order.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden"
              >
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-sm text-[#0B1D33]">
                        #{order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{order.orderType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(order.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Payment:{' '}
                      <span className="font-semibold uppercase text-[#0B1D33]">
                        {order.paymentStatus}
                      </span>{' '}
                      · Status:{' '}
                      <span className="font-semibold text-[#124E78]">
                        {order.status}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-lg font-semibold text-[#0B1D33] tabular-nums mr-2">
                      ₹{order.totalInr}
                    </span>

                    {canPay && (
                      <button
                        type="button"
                        onClick={() => setPayTarget(order)}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        Complete Payment
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadInvoice(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Invoice PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reorder</span>
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order)}
                        className="px-3 py-2 text-xs font-medium text-rose-700 border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Timeline */}
                <div className="p-6 space-y-6">
                  {isCancelled ? (
                    <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-3 text-sm text-rose-800">
                      <XCircle className="w-5 h-5 shrink-0" />
                      <div>
                        <p className="font-semibold">Order Cancelled</p>
                        <p className="text-xs mt-0.5">
                          {order.cancellationReason || 'Cancelled'}{' '}
                          {order.paymentStatus === 'refunded' &&
                            '· Payment Refund Initiated'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                      {ORDER_STEPS.map((step, idx) => {
                        const done = idx <= currentStepIdx;
                        const active = idx === currentStepIdx;
                        return (
                          <div
                            key={step}
                            className={`p-2.5 rounded-lg border text-xs ${
                              active
                                ? 'border-[#124E78] bg-[#124E78]/8 text-[#0B1D33] font-semibold'
                                : done
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                                : 'border-slate-100 bg-slate-50 text-slate-400'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1">
                              <CheckCircle2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  done ? 'text-emerald-600' : 'text-slate-300'
                                }`}
                              />
                              <span className="font-mono text-[10px]">
                                0{idx + 1}
                              </span>
                            </div>
                            <span className="leading-tight block">{step}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Items & Delivery Map */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 space-y-3">
                      <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Ordered Dishes
                      </h3>
                      <ul className="divide-y divide-slate-100 text-sm">
                        {order.items.map((item) => (
                          <li
                            key={item.id}
                            className="py-2 flex justify-between gap-4"
                          >
                            <div>
                              <span className="font-medium text-[#0B1D33]">
                                {item.itemName} × {item.quantity}
                              </span>
                              {item.customizationsText && (
                                <p className="text-xs text-slate-500">
                                  {item.customizationsText}
                                </p>
                              )}
                            </div>
                            <span className="font-mono tabular-nums text-[#0B1D33]">
                              ₹{item.lineTotalInr}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
                        <p>
                          <span className="font-semibold text-[#0B1D33]">
                            Destination:
                          </span>{' '}
                          {order.deliveryAddress}
                        </p>
                        {order.deliveryAssignment && (
                          <p className="mt-1">
                            <span className="font-semibold text-[#0B1D33]">
                              Assigned Delivery Partner:
                            </span>{' '}
                            {order.deliveryAssignment.partnerName} (
                            {order.deliveryAssignment.partnerPhone}) ·{' '}
                            {order.deliveryAssignment.status}
                          </p>
                        )}
                      </div>

                      {/* Eligible Review Prompt */}
                      {order.status === 'Delivered' && !order.review && (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => setReviewOrder(order)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1D33] bg-[#C59B38]/20 hover:bg-[#C59B38]/30 rounded-lg cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 text-[#C59B38]" />
                            <span>Rate & Review This Order</span>
                          </button>
                        </div>
                      )}
                      {order.review && (
                        <p className="text-xs text-slate-500 pt-1">
                          Your review: {order.review.rating}/5 ★ — "{order.review.comment}" ({order.review.status})
                        </p>
                      )}
                    </div>

                    {order.orderType === 'delivery' &&
                      order.deliveryLat &&
                      order.deliveryLng && (
                        <div className="lg:col-span-5">
                          <RestaurantMap
                            destination={{
                              lat: order.deliveryLat,
                              lng: order.deliveryLng,
                              label: 'Delivery Location',
                            }}
                            partnerLocation={
                              order.deliveryAssignment?.currentLat &&
                              order.deliveryAssignment?.currentLng
                                ? {
                                    lat: order.deliveryAssignment.currentLat,
                                    lng: order.deliveryAssignment.currentLng,
                                    label: order.deliveryAssignment.partnerName,
                                  }
                                : null
                            }
                            heightClass="h-52"
                          />
                        </div>
                      )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {payTarget && (
        <RazorpayCheckoutModal
          open={Boolean(payTarget)}
          orderId={payTarget.id}
          orderNumber={payTarget.orderNumber}
          amountInr={payTarget.totalInr}
          customerName={payTarget.customerName}
          customerEmail={payTarget.customerEmail}
          customerPhone={payTarget.customerPhone}
          onSuccess={() => {
            setPayTarget(null);
            fetchOrders();
          }}
          onFailure={(reason) => {
            setPayTarget(null);
            setActionMessage(reason);
            fetchOrders();
          }}
          onClose={() => setPayTarget(null)}
        />
      )}

      {reviewOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setReviewOrder(null)}
        >
          <form
            onSubmit={handleSubmitReview}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-xl"
          >
            <h3 className="font-display text-2xl font-semibold text-[#0B1D33]">
              Review Order #{reviewOrder.orderNumber}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Rating (1 to 5)
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className={`px-3 py-1.5 rounded-lg border text-sm font-mono cursor-pointer ${
                      reviewRating >= n
                        ? 'border-[#C59B38] bg-[#C59B38]/15 text-[#0B1D33]'
                        : 'border-slate-200 text-slate-400'
                    }`}
                  >
                    {n}★
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Your Experience
              </label>
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share feedback on food quality, packaging, and delivery..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1D33] rounded-lg cursor-pointer"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
