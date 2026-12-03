import { Link } from 'react-router-dom';
import { MapPin, Phone, ExternalLink } from 'lucide-react';
import type { RestaurantSettings } from '../types/index.ts';

export function Footer({ restaurant }: { restaurant: RestaurantSettings | null }) {
  return (
    <footer className="bg-[#0B1D33] text-slate-300 border-t border-slate-800 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <h3 className="font-display text-2xl font-semibold text-white">
            {restaurant?.name || 'WelcomCafe Oceanic Restaurant'}
          </h3>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            {restaurant?.description ||
              'A premium multicuisine family restaurant located inside WelcomHotel Devee Grand Bay, featuring an ocean-view ambience, diverse food varieties, buffet dining, and attentive hospitality.'}
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#C59B38] tracking-wide mb-3">
            Location & Reservations
          </h4>
          <p className="text-sm text-slate-300 flex items-start gap-2.5 leading-relaxed">
            <MapPin className="w-4 h-4 text-[#C59B38] shrink-0 mt-1" />
            <span>
              {restaurant?.hotelName || 'WelcomHotel Devee Grand Bay'},{' '}
              {restaurant?.address ||
                'Beach Road, Krishna Nagar, Maharani Peta, Visakhapatnam, Andhra Pradesh 530002, India'}
            </span>
          </p>
          <p className="mt-3 text-sm text-slate-300 flex items-center gap-2.5 tabular-nums">
            <Phone className="w-4 h-4 text-[#C59B38] shrink-0" />
            <a href={`tel:${restaurant?.phone || '08916600101'}`} className="hover:text-white">
              {restaurant?.phone || '0891 660 0101'}
            </a>
          </p>
          <a
            href="https://www.google.com/maps/place/WelcomCafe+Oceanic+Restaurant/@17.7120052,83.3153077"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#C59B38] hover:underline"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#C59B38] tracking-wide mb-3">
            Explore Platform
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/" className="hover:text-white transition-colors">
                Restaurant Showcase
              </Link>
            </li>
            <li>
              <Link to="/menu" className="hover:text-white transition-colors">
                Digital Food Menu
              </Link>
            </li>
            <li>
              <Link to="/checkout" className="hover:text-white transition-colors">
                Checkout & Delivery
              </Link>
            </li>
            <li>
              <Link to="/orders" className="hover:text-white transition-colors">
                Order Tracking & Invoices
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800/80 py-5 px-4 text-center text-xs text-slate-400">
        WelcomCafe Oceanic Restaurant · WelcomHotel Devee Grand Bay, Visakhapatnam
      </div>
    </footer>
  );
}
