import { useEffect, useState } from 'react';
import { X, Plus, Minus, Heart, Clock } from 'lucide-react';
import type { FoodItem, SelectedCustomization } from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';
import { DishImage } from './DishImage.tsx';

interface DishModalProps {
  dish: FoodItem | null;
  onClose: () => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (foodItemId: number) => void;
}

export function DishModal({
  dish,
  onClose,
  isWishlisted = false,
  onToggleWishlist,
}: DishModalProps) {
  const { addToCart, isLoading } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [selectedByGroup, setSelectedByGroup] = useState<
    Record<string, SelectedCustomization>
  >({});
  const [instructions, setInstructions] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dish) return;
    setQuantity(1);
    setInstructions('');
    setError(null);
    const defaults: Record<string, SelectedCustomization> = {};
    for (const c of dish.customizations || []) {
      if (c.isDefault || !defaults[c.groupName]) {
        if (c.isDefault) {
          defaults[c.groupName] = {
            groupName: c.groupName,
            optionName: c.optionName,
            priceDeltaInr: c.priceDeltaInr,
          };
        }
      }
    }
    setSelectedByGroup(defaults);
  }, [dish]);

  if (!dish) return null;

  const grouped: Record<string, typeof dish.customizations> = {};
  for (const c of dish.customizations || []) {
    if (!grouped[c.groupName]) grouped[c.groupName] = [];
    grouped[c.groupName].push(c);
  }

  const chosenList = Object.values(selectedByGroup);
  const deltaSum = chosenList.reduce((s, c) => s + c.priceDeltaInr, 0);
  const unitPrice = dish.priceInr + deltaSum;
  const totalPrice = unitPrice * quantity;

  const handleAdd = async () => {
    setError(null);
    const ok = await addToCart({
      foodItemId: dish.id,
      quantity,
      selectedCustomizations: chosenList,
      specialInstructions: instructions,
    });
    if (ok) {
      onClose();
    } else {
      setError('Unable to add item to bag. Please verify availability.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-64 sm:h-72 bg-slate-100">
          <DishImage
            src={dish.imageUrl}
            alt={dish.name}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/90 text-[#0B1D33] hover:bg-white shadow-sm cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(dish.id)}
              aria-label="Toggle wishlist"
              className="absolute top-4 left-4 p-2 rounded-full bg-white/90 text-[#0B1D33] hover:bg-white shadow-sm cursor-pointer"
            >
              <Heart
                className={`w-5 h-5 ${
                  isWishlisted ? 'fill-rose-600 text-rose-600' : 'text-slate-700'
                }`}
              />
            </button>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-xs border ${
                  dish.isVeg
                    ? 'border-emerald-700 bg-emerald-600'
                    : 'border-rose-700 bg-rose-600'
                }`}
              />
              <span>{dish.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}</span>
              <span aria-hidden="true">·</span>
              <span>{dish.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                ~{dish.prepTimeMinutes} mins
              </span>
              {dish.isSampleData && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-medium">Sample Price</span>
                </>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-3xl font-semibold text-[#0B1D33]">
                {dish.name}
              </h2>
              <span className="font-mono text-xl font-semibold text-[#0B1D33] tabular-nums shrink-0">
                ₹{dish.priceInr}
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {dish.description}
            </p>
            {dish.imageSourceNote && (
              <p className="mt-2 text-xs text-slate-400">
                Photo source: {dish.imageSourceNote}
              </p>
            )}
          </div>

          {/* Customization Groups */}
          {Object.entries(grouped).map(([groupName, options]) => (
            <div key={groupName} className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-[#0B1D33] mb-3">
                {groupName}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {options.map((opt) => {
                  const isSelected =
                    selectedByGroup[groupName]?.optionName === opt.optionName;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSelectedByGroup((prev) => ({
                          ...prev,
                          [groupName]: {
                            groupName,
                            optionName: opt.optionName,
                            priceDeltaInr: opt.priceDeltaInr,
                          },
                        }))
                      }
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#0B1D33] bg-[#0B1D33]/5 text-[#0B1D33] font-medium'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span>{opt.optionName}</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        {opt.priceDeltaInr > 0 ? `+₹${opt.priceDeltaInr}` : 'Included'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Special Cooking Instructions */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-sm font-semibold text-[#0B1D33] mb-2">
              Kitchen Notes (Optional)
            </label>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., Less oil, extra chutney, mild spice"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
            />
          </div>

          {error && <p className="text-sm text-rose-600">{error}</p>}

          {/* Footer Action */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <div className="inline-flex items-center border border-slate-300 rounded-lg">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 font-mono text-sm font-semibold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="p-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!dish.isAvailable || isLoading}
              onClick={handleAdd}
              className="flex-1 py-3 px-6 text-sm font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer tabular-nums"
            >
              {!dish.isAvailable
                ? 'Currently Unavailable'
                : `Add to Bag — ₹${totalPrice}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
