import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Clock,
  Heart,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../services/api.ts';
import type {
  FoodCategory,
  FoodItem,
  RestaurantSettings,
} from '../types/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { DishImage } from '../components/DishImage.tsx';
import { DishModal } from '../components/DishModal.tsx';

export function MenuPage({
  restaurant,
}: {
  restaurant: RestaurantSettings | null;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { dbUser, signInWithGoogle } = useAuth();
  const { addToCart } = useCart();

  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDish, setSelectedDish] = useState<FoodItem | null>(null);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [vegFilter, setVegFilter] = useState<'all' | 'true' | 'false'>('all');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sort, setSort] = useState('popular');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const loadMenu = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      if (vegFilter !== 'all') params.set('vegOnly', vegFilter);
      if (maxPrice) params.set('maxPrice', maxPrice);
      params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', '12');

      const res = await api.get<{
        items: FoodItem[];
        pagination: { total: number; totalPages: number };
      }>(`/menu?${params.toString()}`);

      setItems(res.data.items);
      setTotalPages(res.data.pagination.totalPages);
      setTotalCount(res.data.pagination.total);
    } catch (err) {
      console.error('Error loading menu:', err);
    } finally {
      setLoading(false);
    }
  }, [category, search, vegFilter, maxPrice, sort, page]);

  useEffect(() => {
    api
      .get<FoodCategory[]>('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useRealtime((msg) => {
    if (msg.type === 'menu:updated') {
      loadMenu();
    }
  });

  useEffect(() => {
    if (!dbUser) {
      setWishlistIds([]);
      return;
    }
    api
      .get<{ foodItemId: number }[]>('/me/wishlist')
      .then((res) => setWishlistIds(res.data.map((w) => w.foodItemId)))
      .catch(() => {});
  }, [dbUser]);

  const toggleWishlist = async (foodItemId: number) => {
    if (!dbUser) {
      await signInWithGoogle();
      return;
    }
    const res = await api.post<{ wishlisted: boolean }>('/me/wishlist/toggle', {
      foodItemId,
    });
    setWishlistIds((prev) =>
      res.data.wishlisted
        ? [...prev, foodItemId]
        : prev.filter((id) => id !== foodItemId)
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
            Digital Food Menu
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#0B1D33] mt-1">
            WelcomCafe Oceanic Culinary Catalogue
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Showing <span className="font-mono tabular-nums">{totalCount}</span>{' '}
            dishes · Prices in Indian Rupees (INR)
          </p>
        </div>

        {!restaurant?.menuVerifiedByAdmin && (
          <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 max-w-md">
            Development Preview: Dish prices and prep times are sample entries pending official admin verification.
          </div>
        )}
      </div>

      {/* Search, Dietary, Price & Sort Toolbar */}
      <div className="py-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search dishes (e.g., Mutton Biryani, Thali, Fish)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: 'All' },
              { id: 'true', label: 'Veg' },
              { id: 'false', label: 'Non-Veg' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setVegFilter(opt.id as 'all' | 'true' | 'false');
                  setPage(1);
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  vegFilter === opt.id
                    ? 'bg-white text-[#0B1D33] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1D33]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="md:col-span-2 relative">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              className="w-full pl-8 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
            >
              <option value="">Any Price</option>
              <option value="250">Under ₹250</option>
              <option value="400">Under ₹400</option>
              <option value="550">Under ₹550</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
            >
              <option value="popular">Popular First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="prep_time">Fastest Prep</option>
              <option value="name">Alphabetical</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearchParams({});
              setPage(1);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              category === 'all'
                ? 'bg-[#0B1D33] text-white border-[#0B1D33]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                setSearchParams({ category: cat.slug });
                setPage(1);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === cat.slug
                  ? 'bg-[#0B1D33] text-white border-[#0B1D33]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 py-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-96 rounded-xl bg-slate-200/70 animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-slate-200">
          <p className="font-display text-2xl text-[#0B1D33]">
            No dishes match these filters
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Try clearing your search query or switching categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearch('');
              setVegFilter('all');
              setMaxPrice('');
              setPage(1);
            }}
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0B1D33] rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((dish) => {
            const wished = wishlistIds.includes(dish.id);
            return (
              <article
                key={dish.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden group">
                  <button
                    type="button"
                    onClick={() => setSelectedDish(dish)}
                    className="w-full h-full block text-left cursor-pointer"
                  >
                    <DishImage
                      src={dish.imageUrl}
                      alt={dish.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(dish.id)}
                    aria-label="Toggle wishlist"
                    className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white shadow-xs cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        wished ? 'fill-rose-600 text-rose-600' : 'text-slate-700'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                      <span
                        className={`inline-block w-2 h-2 rounded-xs ${
                          dish.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      />
                      <span>{dish.isVeg ? 'Veg' : 'Non-Veg'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dish.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {dish.prepTimeMinutes}m
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedDish(dish)}
                      className="text-left cursor-pointer"
                    >
                      <h2 className="font-sans text-lg font-semibold text-[#0B1D33] hover:text-[#124E78] transition-colors">
                        {dish.name}
                      </h2>
                    </button>

                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {dish.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-lg font-semibold text-[#0B1D33] tabular-nums">
                        ₹{dish.priceInr}
                      </span>
                      <div className="text-[11px] text-slate-500">
                        {!dish.isAvailable ? (
                          <span className="text-rose-600 font-medium">
                            Unavailable
                          </span>
                        ) : dish.isSampleData ? (
                          <span className="text-amber-700">Sample Price</span>
                        ) : (
                          <span className="text-emerald-700">Available</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDish(dish)}
                        className="px-3 py-2 text-xs font-medium text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Customize
                      </button>
                      <button
                        type="button"
                        disabled={!dish.isAvailable}
                        onClick={() =>
                          addToCart({ foodItemId: dish.id, quantity: 1 })
                        }
                        className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="px-3 font-mono text-xs text-slate-600 tabular-nums">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}

      <DishModal
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
        isWishlisted={selectedDish ? wishlistIds.includes(selectedDish.id) : false}
        onToggleWishlist={toggleWishlist}
      />
    </div>
  );
}
