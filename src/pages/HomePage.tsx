import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  Plus,
  Star,
} from 'lucide-react';
import { api } from '../services/api.ts';
import type {
  Coupon,
  FoodCategory,
  FoodItem,
  RestaurantSettings,
  ReviewsSummary,
} from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';
import { DishImage } from '../components/DishImage.tsx';
import { DishModal } from '../components/DishModal.tsx';
import { RestaurantMap } from '../components/RestaurantMap.tsx';

export function HomePage({
  restaurant,
}: {
  restaurant: RestaurantSettings | null;
}) {
  const { addToCart } = useCart();
  const [featuredDishes, setFeaturedDishes] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviewsData, setReviewsData] = useState<ReviewsSummary | null>(null);
  const [selectedDish, setSelectedDish] = useState<FoodItem | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<{ items: FoodItem[] }>('/menu?featuredOnly=true&limit=24'),
      api.get<FoodCategory[]>('/categories'),
      api.get<Coupon[]>('/coupons/active'),
      api.get<ReviewsSummary>('/reviews'),
    ])
      .then(([menuRes, catRes, couponRes, revRes]) => {
        setFeaturedDishes(menuRes.data.items);
        setCategories(catRes.data);
        setCoupons(couponRes.data);
        setReviewsData(revRes.data);
      })
      .catch((err) => console.error('Failed to load homepage data:', err));
  }, []);

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const offset = dir === 'left' ? -360 : 360;
    carouselRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <div className="bg-[#F9FAFB]">
      {/* Hero Section */}
      <section className="relative min-h-[540px] lg:min-h-[600px] flex items-center bg-[#0B1D33] overflow-hidden">
        <img
          src="/src/assets/images/hero_ocean_dining_1796301514637.jpg"
          alt="WelcomCafe Oceanic ocean-view dining room"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1D33]/92 via-[#0B1D33]/72 to-[#0B1D33]/25" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#E2C275] font-medium mb-4">
              <span>{restaurant?.hotelName || 'WelcomHotel Devee Grand Bay'}</span>
              <span aria-hidden="true">·</span>
              <span>Beach Road, Visakhapatnam</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#C59B38] text-[#C59B38]" />
                {restaurant?.rating ?? 4.7}/5 ({(restaurant?.reviewCount ?? 1617).toLocaleString()} reviews)
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-white leading-[1.08] tracking-tight">
              Oceanfront Multicuisine Dining, Crafted for Visakhapatnam
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              {restaurant?.description ||
                'A premium multicuisine family restaurant located inside WelcomHotel Devee Grand Bay, featuring an ocean-view ambience, diverse food varieties, buffet dining, and attentive hospitality.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0B1D33] bg-[#C59B38] hover:bg-[#d4aa44] rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Explore Menu & Order Online</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#location"
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-white border border-white/35 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-[#C59B38]" />
                <span>Directions & Hours</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Horizontal Food Carousel (All 19 Supplied Featured Dishes) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
              Curated Catalogue
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1D33] mt-1">
              Featured Dishes & House Specialties
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Reference dishes with sample development pricing pending admin verification.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              aria-label="Scroll featured dishes left"
              className="p-2.5 rounded-lg border border-slate-300 bg-white text-[#0B1D33] hover:border-[#0B1D33] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              aria-label="Scroll featured dishes right"
              className="p-2.5 rounded-lg border border-slate-300 bg-white text-[#0B1D33] hover:border-[#0B1D33] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-6 overflow-x-auto no-scrollbar pb-3 snap-x snap-mandatory"
        >
          {featuredDishes.map((dish) => (
            <article
              key={dish.id}
              className="w-72 sm:w-80 shrink-0 snap-start bg-white rounded-xl border border-slate-200 overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col"
            >
              <button
                type="button"
                onClick={() => setSelectedDish(dish)}
                className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left cursor-pointer group"
              >
                <DishImage
                  src={dish.imageUrl}
                  alt={dish.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                    <span
                      className={`inline-block w-2 h-2 rounded-xs ${
                        dish.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                      }`}
                    />
                    <span>{dish.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {dish.prepTimeMinutes}m
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#0B1D33] line-clamp-1">
                    {dish.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {dish.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-base font-semibold text-[#0B1D33] tabular-nums">
                      ₹{dish.priceInr}
                    </span>
                    {dish.isSampleData && (
                      <span className="block text-[11px] text-amber-700">
                        Sample Price
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDish(dish)}
                      className="px-3 py-1.5 text-xs font-medium text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg cursor-pointer"
                    >
                      Quick View
                    </button>
                    <button
                      type="button"
                      disabled={!dish.isAvailable}
                      onClick={() => addToCart({ foodItemId: dish.id, quantity: 1 })}
                      aria-label={`Add ${dish.name} to bag`}
                      className="p-2 text-white bg-[#0B1D33] hover:bg-[#124E78] disabled:bg-slate-300 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Category Quick Links & Active Coupons */}
        <div className="mt-12 pt-10 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-[#0B1D33] mb-3">
              Browse by Cuisine Category
            </h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/menu?category=${cat.slug}`}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1D33] bg-white border border-slate-200 hover:border-[#124E78] hover:text-[#124E78] rounded-lg transition-colors whitespace-nowrap"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#0B1D33] mb-3">
              Available Offers
            </h3>
            <div className="space-y-2.5">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#124E78]">
                      {c.code}
                    </span>
                    <p className="text-xs text-slate-600 mt-0.5">{c.description}</p>
                  </div>
                  <Link
                    to="/menu"
                    className="text-xs font-medium text-[#0B1D33] underline shrink-0"
                  >
                    Order
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* About & Oceanfront Dining Ambience */}
      <section className="bg-white border-y border-slate-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
          <div className="rounded-2xl overflow-hidden bg-slate-100 min-h-[340px]">
            <img
              src="/src/assets/images/about_buffet_dining_1796301514937.jpg"
              alt="WelcomCafe Oceanic buffet and dining hall"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center py-2">
            <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
              WelcomHotel Devee Grand Bay
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1D33] mt-2">
              Warm Coastal Hospitality & Multicuisine Buffet Craft
            </h2>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              Positioned along Visakhapatnam’s iconic Beach Road, WelcomCafe Oceanic blends Bay of Bengal vistas with an expansive culinary repertoire—from slow-cooked dum biryanis and South Indian morning classics to continental grills and hotel patisserie desserts.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 pt-6 border-t border-slate-200">
              <div>
                <p className="font-mono text-2xl font-semibold text-[#0B1D33] tabular-nums">
                  {restaurant?.rating ?? 4.7}/5
                </p>
                <p className="text-xs text-slate-500 mt-1">Supplied Rating</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-[#0B1D33] tabular-nums">
                  {(restaurant?.reviewCount ?? 1617).toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 mt-1">Guest Reviews</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-[#0B1D33] tabular-nums">
                  10+
                </p>
                <p className="text-xs text-slate-500 mt-1">Menu Categories</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Guest Feedback & Supplied Review Themes */}
      {reviewsData && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
                Guest Impressions
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1D33]">
                Rated {reviewsData.suppliedReference.rating}/5 Across{' '}
                {reviewsData.suppliedReference.reviewCount.toLocaleString()} Reviews
              </h2>
              <p className="text-xs text-slate-500">
                Summary based on {reviewsData.suppliedReference.sourceLabel}.
              </p>

              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[#0B1D33]">
                  Highlighted Guest Feedback Themes
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                  {reviewsData.suppliedReference.themes.map((theme) => (
                    <li key={theme} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C59B38] shrink-0" />
                      <span>{theme}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white p-6 rounded-xl border border-slate-200">
                <h3 className="text-sm font-semibold text-[#0B1D33]">
                  Frequently Mentioned Topics (Supplied Review Search Terms)
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Reference search terms associated with the restaurant listing:
                </p>
                <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                  {reviewsData.suppliedReference.reviewSearchTags.join('  ·  ')}
                </p>
              </div>

              {reviewsData.platformReviews.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {reviewsData.platformReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white p-5 rounded-xl border border-slate-200"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                        <span className="font-semibold text-[#0B1D33]">
                          {rev.customerName}
                        </span>
                        <span className="font-mono text-[#0B1D33] tabular-nums">
                          {rev.rating}/5 ★
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white p-6 rounded-xl border border-slate-200">
                  <p className="text-sm text-slate-600">
                    Verified platform reviews appear here after customers receive their delivered orders and submit feedback for admin moderation.
                  </p>
                  <Link
                    to="/orders"
                    className="inline-block mt-3 text-xs font-semibold text-[#124E78] hover:underline"
                  >
                    View your delivered orders to submit a review →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Interactive Location, Photos, Opening Hours & Contact */}
      <section id="location" className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <p className="text-xs font-semibold tracking-wider text-[#124E78] uppercase">
              Visit & Contact
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1D33] mt-1">
              WelcomCafe Oceanic on Beach Road
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <RestaurantMap heightClass="h-80 sm:h-96" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl overflow-hidden h-48 bg-slate-100">
                  <img
                    src="/src/assets/images/location_coastal_bay_1796301515097.jpg"
                    alt="Beach Road Visakhapatnam terrace view"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 rounded-xl border border-slate-200 bg-[#F9FAFB] flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0B1D33]">
                      Address & Direct Contact
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {restaurant?.hotelName || 'WelcomHotel Devee Grand Bay'},{' '}
                      {restaurant?.address ||
                        'Beach Road, Krishna Nagar, Maharani Peta, Visakhapatnam, Andhra Pradesh 530002'}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <a
                      href={`tel:${(restaurant?.phone || '08916600101').replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1D33] hover:bg-[#124E78] rounded-lg"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#C59B38]" />
                      <span>Call {restaurant?.phone || '0891 660 0101'}</span>
                    </a>
                    <a
                      href="https://www.google.com/maps/place/WelcomCafe+Oceanic+Restaurant/@17.7120052,83.3153077"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg"
                    >
                      <span>Directions</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#F9FAFB] border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#0B1D33]">
                  Opening Hours
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Managed live via Restaurant Administration Settings
                </p>

                <dl className="mt-6 divide-y divide-slate-200 text-sm">
                  {(restaurant?.openingHoursJson || []).map((row) => (
                    <div
                      key={row.day}
                      className="py-2.5 flex items-center justify-between"
                    >
                      <dt className="font-medium text-[#0B1D33]">{row.day}</dt>
                      <dd className="font-mono text-xs text-slate-600 tabular-nums">
                        {row.isClosed ? 'Closed' : `${row.open} – ${row.close}`}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600 space-y-1">
                <p>
                  Online Ordering:{' '}
                  <span className="font-semibold text-[#0B1D33]">
                    {restaurant?.acceptingOnlineOrders !== false
                      ? 'Open for Delivery & Takeaway'
                      : 'Temporarily Paused'}
                  </span>
                </p>
                <p>
                  Menu Status:{' '}
                  <span className="font-semibold text-[#0B1D33]">
                    {restaurant?.menuVerifiedByAdmin
                      ? 'Verified Official Menu'
                      : 'Sample Dev Catalogue (Admin Verification Pending)'}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DishModal dish={selectedDish} onClose={() => setSelectedDish(null)} />
    </div>
  );
}
