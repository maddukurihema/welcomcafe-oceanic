import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag, Tag } from 'lucide-react';
import { useCart } from '../context/CartContext.tsx';
import { DishImage } from './DishImage.tsx';

export function CartDrawer() {
  const navigate = useNavigate();
  const {
    cart,
    isDrawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    applyCoupon,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  if (!isDrawerOpen) return null;

  const estimatedTotal = Math.max(
    0,
    cart.subtotalInr - cart.discountInr + cart.taxInr
  );

  const handleApplyCoupon = async () => {
    setCouponMsg(null);
    const res = await applyCoupon(couponInput.trim());
    if (!res.ok) {
      setCouponMsg(res.error || 'Could not apply coupon.');
    } else if (couponInput.trim()) {
      setCouponInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      onClick={() => setDrawerOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#124E78]" />
            <h2 className="font-display text-2xl font-semibold text-[#0B1D33]">
              Your Order Bag
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close cart drawer"
            className="p-2 text-slate-500 hover:text-[#0B1D33] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-slate-300 mb-3" />
              <p className="font-display text-xl text-[#0B1D33]">
                Your bag is empty
              </p>
              <p className="mt-1 text-sm text-slate-500 max-w-xs">
                Explore WelcomCafe Oceanic dishes to begin your delivery or takeaway order.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/menu');
                }}
                className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#0B1D33] rounded-lg hover:bg-[#124E78] cursor-pointer"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <>
              {cart.hasUnavailableItems && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  One or more items in your bag are currently unavailable. Remove them to proceed to checkout.
                </div>
              )}

              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3.5 pb-4 border-b border-slate-100"
                >
                  <DishImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-20 h-20 rounded-lg object-cover shrink-0 bg-slate-100"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-[#0B1D33] truncate">
                          {item.name}
                        </h4>
                        {!item.isAvailable && (
                          <span className="text-xs text-rose-600 font-medium">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {item.selectedCustomizations?.length > 0 && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.selectedCustomizations
                          .map((c) => `${c.groupName}: ${c.optionName}`)
                          .join(' · ')}
                      </p>
                    )}
                    {item.specialInstructions && (
                      <p className="text-xs text-slate-400 italic mt-0.5">
                        Note: {item.specialInstructions}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          aria-label="Decrease"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 font-mono text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          aria-label="Increase"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#0B1D33] tabular-nums">
                        ₹{item.lineTotalInr}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Coupon Box */}
              <div className="pt-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#C59B38]" />
                  <span>Promo Code</span>
                </label>
                {cart.appliedCoupon ? (
                  <div className="flex items-center justify-between px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                    <div>
                      <span className="font-mono font-semibold text-emerald-800">
                        {cart.appliedCoupon.code}
                      </span>
                      <span className="text-emerald-700 ml-2">
                        (-₹{cart.discountInr})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyCoupon('')}
                      className="text-emerald-800 underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Try OCEAN10"
                      className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="px-4 py-2 text-xs font-semibold text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
                {couponMsg && (
                  <p className="text-xs text-rose-600 mt-1">{couponMsg}</p>
                )}
              </div>
            </>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">₹{cart.subtotalInr}</span>
              </div>
              {cart.discountInr > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-₹{cart.discountInr}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Taxes (GST {cart.taxPercent}%)</span>
                <span className="font-mono tabular-nums">₹{cart.taxInr}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#0B1D33] pt-2 border-t border-slate-200 text-base">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">₹{estimatedTotal}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={cart.hasUnavailableItems}
              onClick={() => {
                setDrawerOpen(false);
                navigate('/checkout');
              }}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
