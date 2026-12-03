import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, LogOut, Menu, X, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';

export function Navbar() {
  const location = useLocation();
  const { dbUser, signInWithGoogle, signOut } = useAuth();
  const { totalItemsCount, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isPrivilegedAdmin = dbUser?.role === 'admin' || dbUser?.role === 'staff';
  const isDeliveryPartner = dbUser?.role === 'delivery_partner' || dbUser?.role === 'admin';

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/menu', label: 'Menu' },
    { to: '/orders', label: 'Orders' },
    ...(isDeliveryPartner ? [{ to: '/delivery', label: 'Delivery' }] : []),
    ...(isPrivilegedAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0B1D33] whitespace-nowrap shrink-0"
        >
          WelcomCafe Oceanic
        </Link>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navLinks.map((link) => {
            const active =
              link.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'text-[#0B1D33] border-[#C59B38]'
                    : 'border-transparent hover:text-[#0B1D33] hover:border-slate-300'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action & Account */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B1D33] hover:bg-[#124E78] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-[#C59B38]" />
            <span>Bag</span>
            <span className="font-mono tabular-nums text-xs text-slate-200">
              ({totalItemsCount})
            </span>
          </button>

          {dbUser ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/orders"
                title={dbUser.email}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0B1D33] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-4 h-4 text-[#124E78]" />
                <span className="max-w-[110px] truncate">{dbUser.name}</span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                title="Sign out"
                className="p-2 text-slate-500 hover:text-[#0B1D33] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="hidden sm:inline-flex items-center px-3.5 py-2 text-sm font-medium text-[#0B1D33] border border-slate-300 hover:border-[#0B1D33] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
            className="md:hidden p-2 text-[#0B1D33] hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-3 text-sm font-medium text-[#0B1D33] hover:bg-slate-50 rounded-lg"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-100">
            {dbUser ? (
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-sm text-slate-700 truncate">{dbUser.email}</span>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setMobileOpen(false);
                  }}
                  className="text-sm font-medium text-red-600"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  signInWithGoogle();
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 text-sm font-medium text-white bg-[#124E78] rounded-lg"
              >
                Sign In with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
