# WelcomCafe Oceanic — Restaurant Management & Online Food Ordering Platform

Full-stack restaurant ordering, live order tracking, delivery partner dispatch, and administration platform built for **WelcomCafe Oceanic**, located at WelcomHotel Devee Grand Bay, Beach Road, Krishna Nagar, Maharani Peta, Visakhapatnam, Andhra Pradesh 530002, India.

## Architecture & Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router v7, Axios, Lucide React, `@vis.gl/react-google-maps`
- **Backend**: Node.js + Express (`server.ts`) with REST APIs (`/api/*`) and WebSocket real-time server (`/ws`)
- **Database**: PostgreSQL (Cloud SQL) managed via **Drizzle ORM** (`src/db/schema.ts`, `drizzle-kit`)
- **Authentication & RBAC**: Firebase Authentication (Google Sign-In) with server-side ID token verification (`firebase-admin`) and role-based access control (`customer`, `staff`, `delivery_partner`, `admin`)
- **Payments**: Razorpay Orders API + HMAC-SHA256 backend signature verification + idempotent webhook handling (`/api/payments/webhook`), with built-in Razorpay Test Mode checkout when live merchant keys are omitted
- **Maps & Routing**: Google Maps JavaScript API (`AdvancedMarkerElement`), Places API (New) autocomplete, and Routes API distance/ETA calculation
- **Invoices & Notifications**: Server-side PDF tax invoice generation (`pdfkit`), SMTP email notifications (`nodemailer`, graceful fallback when SMTP credentials are not configured), and live WebSocket + in-app notifications

## Project Structure

```text
├── server.ts                          # Express + Vite dev/prod server + WebSocket upgrade
├── drizzle.config.ts / src/db/        # PostgreSQL schema (17 tables), connection pool, idempotent seed
├── src/server/
│   ├── middleware/auth.ts             # Firebase ID token verification & role checks
│   ├── realtime.ts                    # WebSocket room broadcasts (user, role, order)
│   ├── services/                      # Razorpay, PDFKit invoice, Nodemailer, distance/ETA
│   └── routes/                        # Public, cart, customer, payment, order, delivery, admin APIs
├── src/components/                    # Navbar, Footer, CartDrawer, DishModal, Maps, Razorpay modal
├── src/context/                       # AuthContext, CartContext, RealtimeContext
├── src/pages/                         # HomePage, MenuPage, CheckoutPage, OrdersPage, Delivery, Admin
└── src/assets/images/                 # Generated ocean-view restaurant & dining photography
```

## Setup & Environment Variables

1. Copy `.env.example` to `.env` and populate secrets as needed (AI Studio automatically injects Cloud SQL, Firebase config, and Google Maps API keys when provisioned):
   - `DATABASE_URL` or `PGHOST` / `PGUSER` / `PGPASSWORD` / `PGDATABASE`
   - `VITE_GOOGLE_MAPS_API_KEY`
   - `ADMIN_EMAIL` (defaults to `maddukurihema5@gmail.com`)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` *(optional in development — Test Mode activates automatically)*
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` *(optional)*
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push schema & run server (seeds categories, 19 featured dishes, sample dishes pending admin verification, coupons, delivery partners, and restaurant settings on startup):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Menu & Pricing Policy

All 19 featured dishes use the exact supplied dish names and image URLs. Items without verified menu prices are flagged (`isSampleData: true`) and clearly labeled **"Sample Price — Admin Verification Pending"** on the customer storefront and menu until verified or updated in the Admin Dashboard (`/admin`).

## Key REST API Endpoints

### Public & Menu
- `GET /api/health` — Database & server health check
- `GET /api/restaurant` — Public restaurant settings, hours, and summary
- `GET /api/categories` — Active menu categories
- `GET /api/menu` — Search, category filter, dietary filter (`veg`/`non_veg`/`egg`), price range, sorting, pagination
- `GET /api/menu/:slugOrId` — Dish details & customization options
- `GET /api/reviews` — Approved customer reviews

### Cart & Customer
- `GET /api/cart` | `POST /api/cart/items` | `PATCH /api/cart/items/:itemId` | `DELETE /api/cart/items/:itemId`
- `POST /api/cart/apply-coupon` | `POST /api/cart/merge`
- `GET /api/customer/addresses` | `POST /api/customer/addresses` | `DELETE /api/customer/addresses/:id`
- `GET /api/customer/wishlist` | `POST /api/customer/wishlist/:foodItemId`
- `GET /api/customer/notifications` | `PATCH /api/customer/notifications/:id/read`

### Orders & Payments
- `POST /api/payments/create-order` — Creates pending order, validates stock/availability, calculates GST & delivery fee, and initializes Razorpay order (live or HMAC-verified test order)
- `POST /api/payments/verify` — Verifies HMAC-SHA256 Razorpay signature, prevents duplicate payments, updates order status to `Payment Confirmed`, clears cart, sends notifications
- `POST /api/payments/failure` — Records failed or cancelled payment attempt safely
- `POST /api/payments/webhook` — Verifies `x-razorpay-signature` webhook payload
- `GET /api/orders` | `GET /api/orders/:id` | `POST /api/orders/:id/cancel` | `POST /api/orders/:id/reorder`
- `GET /api/orders/:id/invoice.pdf` — Downloads itemized GST PDF invoice
- `POST /api/orders/:id/review` — Submits rating/review for delivered orders

### Delivery Partner (`/delivery`) & Admin (`/admin`)
- `GET /api/delivery/assignments` | `PATCH /api/delivery/assignments/:id/respond` | `PATCH /api/delivery/assignments/:id/status` | `PATCH /api/delivery/location`
- `GET /api/admin/analytics` | `GET /api/admin/export/orders.csv`
- `GET/POST/PATCH/DELETE /api/admin/menu`, `POST /api/admin/menu/verify-all`
- `GET/POST/PATCH/DELETE /api/admin/categories`
- `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`, `POST /api/admin/orders/:id/assign-delivery`
- `GET/PATCH /api/admin/users`, `GET/POST/PATCH /api/admin/coupons`, `GET/POST /api/admin/delivery-partners`
- `GET/PATCH /api/admin/reviews`, `GET/PATCH /api/admin/settings`

## Verification & Test Cases

1. **Menu & Customization**: Browse `/menu`, filter by category (`Biryani`, `South Indian`, etc.) or Veg/Non-Veg, open a dish modal, choose portion/spice level, and add to cart.
2. **Guest Cart Merge & Coupons**: Add items as a guest, apply `OCEAN10` or `BAYVIEW100` in the cart drawer, sign in via Google Auth, and confirm items persist.
3. **Checkout & Razorpay Verification**: Select `Delivery` (using Google Maps Places autocomplete + distance calculation) or `Takeaway`, place an order, test both simulated failed payment recovery and verified UPI/Card payment.
4. **Live Tracking & Invoice**: Open `/orders`, watch status transitions triggered from `/admin` arrive over WebSockets without refreshing, and download the PDF tax invoice.
5. **Delivery Dispatch**: Assign a delivery partner in `/admin`, switch to `/delivery`, accept assignment, update status to `Out for Delivery` / `Delivered`, and launch Google Maps navigation.
