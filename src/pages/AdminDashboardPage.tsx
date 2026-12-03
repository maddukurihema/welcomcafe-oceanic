import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle,
  Download,
  MessageSquare,
  Package,
  Plus,
  Settings,
  Tag,
  Trash2,
  Truck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import type {
  Coupon,
  DbUser,
  DeliveryPartner,
  FoodCategory,
  FoodItem,
  OrderRecord,
  RestaurantSettings,
} from '../types/index.ts';

type AdminTab =
  | 'analytics'
  | 'menu'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'delivery'
  | 'reviews'
  | 'settings';

const ORDER_STATUSES = [
  'Order Placed',
  'Payment Confirmed',
  'Restaurant Accepted',
  'Preparing Food',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export function AdminDashboardPage({
  restaurant,
  onSettingsUpdated,
}: {
  restaurant: RestaurantSettings | null;
  onSettingsUpdated: () => void;
}) {
  const { dbUser, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [notice, setNotice] = useState<string | null>(null);

  // Data states
  const [analytics, setAnalytics] = useState<{
    totalRevenueInr: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    averageOrderValueInr: number;
    popularItems: { name: string; quantity: number; revenueInr: number }[];
    dailySales: { date: string; orders: number; revenueInr: number }[];
    monthlySales: { month: string; orders: number; revenueInr: number }[];
    paymentStats: {
      paid: number;
      pending: number;
      failed: number;
      refunded: number;
      totalTransactions: number;
    };
  } | null>(null);
  const [menuItems, setMenuItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<DbUser[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [adminReviews, setAdminReviews] = useState<
    {
      id: number;
      rating: number;
      comment: string;
      status: string;
      customerName: string;
      customerEmail: string;
    }[]
  >([]);

  // Forms
  const [newDish, setNewDish] = useState({
    name: '',
    categoryId: 1,
    description: '',
    priceInr: 299,
    prepTimeMinutes: 20,
    isVeg: true,
    isPopular: false,
    isFeatured: false,
    imageUrl: '',
  });
  const [editingDish, setEditingDish] = useState<FoodItem | null>(null);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: 15,
    minOrderInr: 500,
    maxDiscountInr: 250,
  });
  const [newPartner, setNewPartner] = useState({
    name: '',
    phone: '',
    vehicleType: 'Two-Wheeler',
    vehicleNumber: '',
  });
  const [settingsForm, setSettingsForm] = useState<Partial<RestaurantSettings>>({});

  const isAuthorized = dbUser && ['admin', 'staff'].includes(dbUser.role);

  const loadAll = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const [anRes, menuRes, catRes, ordRes, custRes, coupRes, partRes, revRes] =
        await Promise.all([
          api.get('/admin/analytics'),
          api.get('/admin/menu'),
          api.get('/categories'),
          api.get('/admin/orders'),
          api.get('/admin/customers'),
          api.get('/admin/coupons'),
          api.get('/admin/delivery-partners'),
          api.get('/admin/reviews'),
        ]);
      setAnalytics(anRes.data);
      setMenuItems(menuRes.data);
      setCategories(catRes.data);
      setOrders(ordRes.data);
      setCustomers(custRes.data);
      setCoupons(coupRes.data);
      setPartners(partRes.data);
      setAdminReviews(revRes.data);
      if (catRes.data[0]) {
        setNewDish((p) => ({ ...p, categoryId: p.categoryId || catRes.data[0].id }));
      }
    } catch (err) {
      console.error('Admin load error:', err);
    }
  }, [isAuthorized]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (restaurant) {
      setSettingsForm(restaurant);
    }
  }, [restaurant]);

  useRealtime((msg) => {
    if (msg.type === 'order:created' || msg.type === 'order:updated') {
      loadAll();
    }
  });

  const downloadReport = async (format: 'csv' | 'pdf') => {
    const res = await api.get(`/admin/reports/export?format=${format}`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WelcomCafe-Oceanic-Report.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!dbUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
          Restaurant Administration
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with an administrator account to manage menus, orders, coupons, delivery partners, and reports.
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

  if (!isAuthorized) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
          Admin Privileges Required
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Signed in as {dbUser.email} (Role: {dbUser.role}). Only Admin or Restaurant Staff accounts can access this console.
        </p>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'orders', label: 'Order Management', icon: Package },
    { id: 'menu', label: 'Food & Categories', icon: UtensilsCrossed },
    { id: 'customers', label: 'Customers & Roles', icon: Users },
    { id: 'coupons', label: 'Offers & Coupons', icon: Tag },
    { id: 'delivery', label: 'Delivery Fleet', icon: Truck },
    { id: 'reviews', label: 'Review Moderation', icon: MessageSquare },
    { id: 'settings', label: 'Restaurant & Hours', icon: Settings },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8">
      {/* Sidebar Navigation */}
      <aside className="lg:w-64 shrink-0 space-y-1">
        <div className="px-3 pb-4 mb-2 border-b border-slate-200">
          <p className="text-xs font-semibold text-[#124E78] uppercase tracking-wider">
            Management Console
          </p>
          <p className="font-display text-xl font-semibold text-[#0B1D33] mt-0.5">
            WelcomCafe Oceanic
          </p>
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B1D33] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#C59B38]' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 space-y-6">
        {notice && (
          <div className="p-3.5 rounded-lg bg-[#0B1D33] text-white text-xs flex items-center justify-between">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[#C59B38] underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
                Business Analytics & Reports
              </h1>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadReport('csv')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1D33] bg-white border border-slate-300 rounded-lg hover:border-[#0B1D33] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport('pdf')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1D33] rounded-lg hover:bg-[#124E78] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#C59B38]" />
                  <span>Download PDF Report</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Total Paid Revenue', val: `₹${analytics.totalRevenueInr.toLocaleString('en-IN')}` },
                { label: 'Total Orders', val: analytics.totalOrders },
                { label: 'Pending Orders', val: analytics.pendingOrders },
                { label: 'Completed Orders', val: analytics.completedOrders },
                { label: 'Avg Order Value', val: `₹${analytics.averageOrderValueInr}` },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white p-5 rounded-xl border border-slate-200"
                >
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <p className="font-mono text-2xl font-semibold text-[#0B1D33] tabular-nums mt-1.5">
                    {kpi.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl border border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1D33] mb-4">
                  Popular Food Items
                </h2>
                {analytics.popularItems.length === 0 ? (
                  <p className="text-xs text-slate-500">No orders recorded yet.</p>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-200">
                        <th className="py-2">Dish</th>
                        <th className="py-2 text-right">Qty</th>
                        <th className="py-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.popularItems.map((item) => (
                        <tr key={item.name}>
                          <td className="py-2.5 font-medium text-[#0B1D33]">
                            {item.name}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">
                            ₹{item.revenueInr}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
                <div>
                  <h2 className="text-sm font-semibold text-[#0B1D33] mb-3">
                    Payment Statistics
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                      <p className="text-emerald-700">Paid</p>
                      <p className="font-mono text-lg font-semibold text-emerald-900 tabular-nums">
                        {analytics.paymentStats.paid}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <p className="text-amber-700">Pending</p>
                      <p className="font-mono text-lg font-semibold text-amber-900 tabular-nums">
                        {analytics.paymentStats.pending}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                      <p className="text-rose-700">Failed</p>
                      <p className="font-mono text-lg font-semibold text-rose-900 tabular-nums">
                        {analytics.paymentStats.failed}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-slate-600">Refunded</p>
                      <p className="font-mono text-lg font-semibold text-[#0B1D33] tabular-nums">
                        {analytics.paymentStats.refunded}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#0B1D33] mb-2">
                    Daily & Monthly Sales
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {analytics.dailySales.slice(-5).map((d) => (
                      <div
                        key={d.date}
                        className="flex justify-between py-1 border-b border-slate-100"
                      >
                        <span className="font-mono text-slate-600">{d.date}</span>
                        <span className="font-mono tabular-nums text-[#0B1D33]">
                          {d.orders} orders · ₹{d.revenueInr}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
              Order Management
            </h1>
            <div className="space-y-4">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-sm font-semibold text-[#0B1D33]">
                        #{o.orderNumber}
                      </span>
                      <span className="text-xs text-slate-500 ml-2">
                        {o.customerName} ({o.customerPhone}) · {o.orderType} · ₹
                        {o.totalInr} ({o.paymentStatus})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={o.status}
                        onChange={async (e) => {
                          await api.patch(`/admin/orders/${o.id}/status`, {
                            status: e.target.value,
                          });
                          setNotice(`Order ${o.orderNumber} updated to ${e.target.value}.`);
                          loadAll();
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      {o.orderType === 'delivery' && (
                        <select
                          value={o.deliveryAssignment?.partnerId || ''}
                          onChange={async (e) => {
                            if (!e.target.value) return;
                            await api.post(`/admin/orders/${o.id}/assign-partner`, {
                              partnerId: Number(e.target.value),
                            });
                            setNotice(`Partner assigned to ${o.orderNumber}.`);
                            loadAll();
                          }}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="">Assign Partner...</option>
                          {partners.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.vehicleNumber})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">
                    Items: {o.items.map((i) => `${i.itemName}×${i.quantity}`).join(', ')} · Address: {o.deliveryAddress}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MENU MANAGEMENT TAB */}
        {tab === 'menu' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
                  Food Catalogue Management
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  Manage dish names, sample vs verified prices, descriptions, images, availability, and popular flags.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.post('/admin/menu/verify-all');
                  setNotice('All menu prices and items marked as verified by Admin.');
                  onSettingsUpdated();
                  loadAll();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>Verify Official Menu Prices</span>
              </button>
            </div>

            {/* Add / Edit Dish Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (editingDish) {
                  await api.patch(`/admin/menu/${editingDish.id}`, {
                    name: editingDish.name,
                    categoryId: editingDish.categoryId,
                    description: editingDish.description,
                    priceInr: editingDish.priceInr,
                    prepTimeMinutes: editingDish.prepTimeMinutes,
                    imageUrl: editingDish.imageUrl,
                    isVeg: editingDish.isVeg,
                    isPopular: editingDish.isPopular,
                    isFeatured: editingDish.isFeatured,
                    isSampleData: false,
                  });
                  setNotice(`Updated "${editingDish.name}".`);
                  setEditingDish(null);
                } else {
                  await api.post('/admin/menu', newDish);
                  setNotice(`Added "${newDish.name}" to menu.`);
                  setNewDish({
                    name: '',
                    categoryId: categories[0]?.id || 1,
                    description: '',
                    priceInr: 299,
                    prepTimeMinutes: 20,
                    isVeg: true,
                    isPopular: false,
                    isFeatured: false,
                    imageUrl: '',
                  });
                }
                loadAll();
              }}
              className="bg-white p-6 rounded-xl border border-slate-200 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0B1D33]">
                  {editingDish ? `Editing: ${editingDish.name}` : 'Add New Dish'}
                </h2>
                {editingDish && (
                  <button
                    type="button"
                    onClick={() => setEditingDish(null)}
                    className="text-xs text-slate-500 underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Dish Name"
                  value={editingDish ? editingDish.name : newDish.name}
                  onChange={(e) =>
                    editingDish
                      ? setEditingDish({ ...editingDish, name: e.target.value })
                      : setNewDish({ ...newDish, name: e.target.value })
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <select
                  value={editingDish ? editingDish.categoryId : newDish.categoryId}
                  onChange={(e) =>
                    editingDish
                      ? setEditingDish({
                          ...editingDish,
                          categoryId: Number(e.target.value),
                        })
                      : setNewDish({
                          ...newDish,
                          categoryId: Number(e.target.value),
                        })
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  placeholder="Price (INR)"
                  value={editingDish ? editingDish.priceInr : newDish.priceInr}
                  onChange={(e) =>
                    editingDish
                      ? setEditingDish({
                          ...editingDish,
                          priceInr: Number(e.target.value),
                        })
                      : setNewDish({
                          ...newDish,
                          priceInr: Number(e.target.value),
                        })
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  placeholder="Prep Time (mins)"
                  value={
                    editingDish
                      ? editingDish.prepTimeMinutes
                      : newDish.prepTimeMinutes
                  }
                  onChange={(e) =>
                    editingDish
                      ? setEditingDish({
                          ...editingDish,
                          prepTimeMinutes: Number(e.target.value),
                        })
                      : setNewDish({
                          ...newDish,
                          prepTimeMinutes: Number(e.target.value),
                        })
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Dish Description"
                  value={
                    editingDish ? editingDish.description : newDish.description
                  }
                  onChange={(e) =>
                    editingDish
                      ? setEditingDish({
                          ...editingDish,
                          description: e.target.value,
                        })
                      : setNewDish({ ...newDish, description: e.target.value })
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="url"
                  placeholder="Food Image URL (Cloudinary or HTTPS)"
                  value={editingDish ? editingDish.imageUrl : newDish.imageUrl}
                  onChange={(e) =>
                    editingDish
                      ? setEditingDish({
                          ...editingDish,
                          imageUrl: e.target.value,
                        })
                      : setNewDish({ ...newDish, imageUrl: e.target.value })
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingDish ? editingDish.isVeg : newDish.isVeg}
                      onChange={(e) =>
                        editingDish
                          ? setEditingDish({
                              ...editingDish,
                              isVeg: e.target.checked,
                            })
                          : setNewDish({ ...newDish, isVeg: e.target.checked })
                      }
                    />
                    <span>Vegetarian</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        editingDish ? editingDish.isPopular : newDish.isPopular
                      }
                      onChange={(e) =>
                        editingDish
                          ? setEditingDish({
                              ...editingDish,
                              isPopular: e.target.checked,
                            })
                          : setNewDish({
                              ...newDish,
                              isPopular: e.target.checked,
                            })
                      }
                    />
                    <span>Mark Popular</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        editingDish ? editingDish.isFeatured : newDish.isFeatured
                      }
                      onChange={(e) =>
                        editingDish
                          ? setEditingDish({
                              ...editingDish,
                              isFeatured: e.target.checked,
                            })
                          : setNewDish({
                              ...newDish,
                              isFeatured: e.target.checked,
                            })
                      }
                    />
                    <span>Featured Carousel</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingDish ? 'Save Dish Changes' : 'Add Dish'}</span>
                </button>
              </div>
            </form>

            {/* Menu Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                  <tr>
                    <th className="py-3 px-4">Dish</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4">Available</th>
                    <th className="py-3 px-4">Popular</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {menuItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-[#0B1D33]">
                        {item.name}
                        {item.isSampleData && (
                          <span className="ml-2 text-[10px] text-amber-700">
                            (Sample)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {item.categoryName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ₹{item.priceInr}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/admin/menu/${item.id}`, {
                              isAvailable: !item.isAvailable,
                            });
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                            item.isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {item.isAvailable ? 'In Stock' : 'Disabled'}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/admin/menu/${item.id}`, {
                              isPopular: !item.isPopular,
                            });
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                            item.isPopular
                              ? 'bg-[#C59B38]/20 text-[#0B1D33]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.isPopular ? 'Popular' : 'Standard'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingDish(item)}
                          className="text-[#124E78] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/admin/menu/${item.id}`);
                            setNotice(`Removed "${item.name}".`);
                            loadAll();
                          }}
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div className="space-y-5">
            <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
              Registered Customers & Access Roles
            </h1>
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4 text-right">Orders</th>
                    <th className="py-3 px-4 text-right">Paid Spend</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-medium text-[#0B1D33]">
                        {u.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{u.email}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {u.orderCount || 0}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ₹{u.totalSpentInr || 0}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={dbUser.role !== 'admin'}
                          value={u.role}
                          onChange={async (e) => {
                            await api.patch(`/admin/customers/${u.id}`, {
                              role: e.target.value,
                            });
                            loadAll();
                          }}
                          className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        >
                          <option value="customer">customer</option>
                          <option value="staff">staff</option>
                          <option value="delivery_partner">
                            delivery_partner
                          </option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={dbUser.role !== 'admin' || u.id === dbUser.id}
                          onClick={async () => {
                            await api.patch(`/admin/customers/${u.id}`, {
                              isActive: !u.isActive,
                            });
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Suspended'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* COUPONS TAB */}
        {tab === 'coupons' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
              Offers & Promo Coupons
            </h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/admin/coupons', newCoupon);
                setNewCoupon({
                  code: '',
                  description: '',
                  discountType: 'percent',
                  discountValue: 15,
                  minOrderInr: 500,
                  maxDiscountInr: 250,
                });
                loadAll();
              }}
              className="bg-white p-6 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Code
                </label>
                <input
                  type="text"
                  required
                  value={newCoupon.code}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
                  }
                  placeholder="VIZAG15"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  required
                  value={newCoupon.description}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, description: e.target.value })
                  }
                  placeholder="15% off on Coastal Seafood"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Type / Value
                </label>
                <div className="flex gap-1">
                  <select
                    value={newCoupon.discountType}
                    onChange={(e) =>
                      setNewCoupon({
                        ...newCoupon,
                        discountType: e.target.value as 'percent' | 'flat',
                      })
                    }
                    className="px-2 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="percent">%</option>
                    <option value="flat">₹</option>
                  </select>
                  <input
                    type="number"
                    required
                    value={newCoupon.discountValue}
                    onChange={(e) =>
                      setNewCoupon({
                        ...newCoupon,
                        discountValue: Number(e.target.value),
                      })
                    }
                    className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Min Order (₹)
                </label>
                <input
                  type="number"
                  value={newCoupon.minOrderInr}
                  onChange={(e) =>
                    setNewCoupon({
                      ...newCoupon,
                      minOrderInr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1D33] rounded-lg cursor-pointer"
              >
                Create Offer
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#0B1D33]">
                      {c.code}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {c.description}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Min ₹{c.minOrderInr} · Max Discount ₹{c.maxDiscountInr}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/admin/coupons/${c.id}`, {
                        isActive: !c.isActive,
                      });
                      loadAll();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      c.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DELIVERY FLEET TAB */}
        {tab === 'delivery' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
              Delivery Partners Management
            </h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/admin/delivery-partners', newPartner);
                setNewPartner({
                  name: '',
                  phone: '',
                  vehicleType: 'Two-Wheeler',
                  vehicleNumber: '',
                });
                loadAll();
              }}
              className="bg-white p-6 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
            >
              <input
                type="text"
                required
                placeholder="Partner Name"
                value={newPartner.name}
                onChange={(e) =>
                  setNewPartner({ ...newPartner, name: e.target.value })
                }
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="tel"
                required
                placeholder="Phone"
                value={newPartner.phone}
                onChange={(e) =>
                  setNewPartner({ ...newPartner, phone: e.target.value })
                }
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Vehicle Type"
                value={newPartner.vehicleType}
                onChange={(e) =>
                  setNewPartner({ ...newPartner, vehicleType: e.target.value })
                }
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Vehicle Number"
                value={newPartner.vehicleNumber}
                onChange={(e) =>
                  setNewPartner({
                    ...newPartner,
                    vehicleNumber: e.target.value,
                  })
                }
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1D33] rounded-lg cursor-pointer"
              >
                Add Partner
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {partners.map((p) => (
                <div
                  key={p.id}
                  className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0B1D33]">
                      {p.name}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {p.phone} · {p.vehicleType} ({p.vehicleNumber})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/admin/delivery-partners/${p.id}`, {
                        isAvailable: !p.isAvailable,
                      });
                      loadAll();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      p.isAvailable
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {p.isAvailable ? 'Available' : 'Off Duty'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REVIEWS MODERATION TAB */}
        {tab === 'reviews' && (
          <div className="space-y-5">
            <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
              Customer Review Moderation
            </h1>
            {adminReviews.length === 0 ? (
              <div className="bg-white p-8 rounded-xl border border-slate-200 text-sm text-slate-500">
                No customer order reviews submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {adminReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0B1D33]">
                        {rev.customerName} · {rev.rating}/5 ★
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        {rev.comment}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Status: {rev.status}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.patch(`/admin/reviews/${rev.id}`, {
                            status: 'approved',
                          });
                          loadAll();
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.patch(`/admin/reviews/${rev.id}`, {
                            status: 'rejected',
                          });
                          loadAll();
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SETTINGS & OPENING HOURS TAB */}
        {tab === 'settings' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.patch('/admin/settings', settingsForm);
              setNotice('Restaurant settings and opening hours saved.');
              onSettingsUpdated();
            }}
            className="bg-white p-6 rounded-xl border border-slate-200 space-y-6"
          >
            <h1 className="font-display text-3xl font-semibold text-[#0B1D33]">
              Restaurant Information & Opening Hours
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={settingsForm.phone || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tax Percent (GST %)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsForm.taxPercent ?? 5}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      taxPercent: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Base Delivery Fee (INR)
                </label>
                <input
                  type="number"
                  value={settingsForm.baseDeliveryFeeInr ?? 45}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      baseDeliveryFeeInr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Free Delivery Threshold (INR)
                </label>
                <input
                  type="number"
                  value={settingsForm.freeDeliveryAboveInr ?? 999}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      freeDeliveryAboveInr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.acceptingOnlineOrders ?? true}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      acceptingOnlineOrders: e.target.checked,
                    })
                  }
                />
                <span>Accepting Online Orders</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.menuVerifiedByAdmin ?? false}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      menuVerifiedByAdmin: e.target.checked,
                    })
                  }
                />
                <span>Official Menu & Pricing Verified</span>
              </label>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#0B1D33]">
                Weekly Opening Hours
              </h2>
              <div className="divide-y divide-slate-100">
                {(settingsForm.openingHoursJson || []).map((row, idx) => (
                  <div
                    key={row.day}
                    className="py-2 grid grid-cols-4 gap-3 items-center text-xs"
                  >
                    <span className="font-medium text-[#0B1D33]">
                      {row.day}
                    </span>
                    <input
                      type="text"
                      value={row.open}
                      onChange={(e) => {
                        const next = [...(settingsForm.openingHoursJson || [])];
                        next[idx] = { ...next[idx], open: e.target.value };
                        setSettingsForm({
                          ...settingsForm,
                          openingHoursJson: next,
                        });
                      }}
                      className="px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                    />
                    <input
                      type="text"
                      value={row.close}
                      onChange={(e) => {
                        const next = [...(settingsForm.openingHoursJson || [])];
                        next[idx] = { ...next[idx], close: e.target.value };
                        setSettingsForm({
                          ...settingsForm,
                          openingHoursJson: next,
                        });
                      }}
                      className="px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                    />
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.isClosed}
                        onChange={(e) => {
                          const next = [...(settingsForm.openingHoursJson || [])];
                          next[idx] = {
                            ...next[idx],
                            isClosed: e.target.checked,
                          };
                          setSettingsForm({
                            ...settingsForm,
                            openingHoursJson: next,
                          });
                        }}
                      />
                      <span>Closed</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={dbUser.role !== 'admin'}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] disabled:bg-slate-300 rounded-lg cursor-pointer"
            >
              Save Settings
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
