import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull().default('Guest'),
  phone: text('phone').default(''),
  role: text('role').notNull().default('customer'), // 'customer' | 'admin' | 'staff' | 'delivery_partner'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    label: text('label').notNull().default('Home'),
    recipientName: text('recipient_name').notNull(),
    phone: text('phone').notNull(),
    addressLine: text('address_line').notNull(),
    landmark: text('landmark').default(''),
    city: text('city').notNull().default('Visakhapatnam'),
    pincode: text('pincode').notNull().default('530002'),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_customer_addresses_user_id').on(table.userId)]
);

export const foodCategories = pgTable('food_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const foodItems = pgTable(
  'food_items',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id')
      .references(() => foodCategories.id, { onDelete: 'restrict' })
      .notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    priceInr: integer('price_inr').notNull(),
    isVeg: boolean('is_veg').notNull().default(true),
    isAvailable: boolean('is_available').notNull().default(true),
    isPopular: boolean('is_popular').notNull().default(false),
    isFeatured: boolean('is_featured').notNull().default(false),
    isSampleData: boolean('is_sample_data').notNull().default(true),
    prepTimeMinutes: integer('prep_time_minutes').notNull().default(20),
    imageUrl: text('image_url').notNull(),
    imageSourceNote: text('image_source_note').default('Supplied Reference Photo'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_food_items_category_id').on(table.categoryId)]
);

export const foodCustomizations = pgTable(
  'food_customizations',
  {
    id: serial('id').primaryKey(),
    foodItemId: integer('food_item_id')
      .references(() => foodItems.id, { onDelete: 'cascade' })
      .notNull(),
    groupName: text('group_name').notNull(), // e.g., 'Spice Level', 'Portion Size', 'Add-ons'
    optionName: text('option_name').notNull(),
    priceDeltaInr: integer('price_delta_inr').notNull().default(0),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_food_customizations_item_id').on(table.foodItemId)]
);

export const carts = pgTable(
  'carts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
    sessionKey: text('session_key').unique(),
    couponCode: text('coupon_code'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_carts_user_id').on(table.userId)]
);

export interface SelectedCustomization {
  groupName: string;
  optionName: string;
  priceDeltaInr: number;
}

export const cartItems = pgTable(
  'cart_items',
  {
    id: serial('id').primaryKey(),
    cartId: integer('cart_id')
      .references(() => carts.id, { onDelete: 'cascade' })
      .notNull(),
    foodItemId: integer('food_item_id')
      .references(() => foodItems.id, { onDelete: 'cascade' })
      .notNull(),
    quantity: integer('quantity').notNull().default(1),
    selectedCustomizations: jsonb('selected_customizations')
      .$type<SelectedCustomization[]>()
      .notNull()
      .default([]),
    specialInstructions: text('special_instructions').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_cart_items_cart_id').on(table.cartId)]
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'restrict' })
      .notNull(),
    orderType: text('order_type').notNull().default('delivery'), // 'delivery' | 'takeaway'
    status: text('status').notNull().default('Order Placed'),
    // Allowed: 'Order Placed' | 'Payment Confirmed' | 'Restaurant Accepted' | 'Preparing Food' | 'Ready for Pickup' | 'Out for Delivery' | 'Delivered' | 'Cancelled'
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    customerEmail: text('customer_email').notNull(),
    deliveryAddress: text('delivery_address').notNull(),
    deliveryLat: doublePrecision('delivery_lat'),
    deliveryLng: doublePrecision('delivery_lng'),
    deliveryDistanceKm: doublePrecision('delivery_distance_km'),
    deliveryInstructions: text('delivery_instructions').default(''),
    preferredTime: text('preferred_time').default('ASAP'),
    subtotalInr: integer('subtotal_inr').notNull(),
    taxInr: integer('tax_inr').notNull(),
    deliveryFeeInr: integer('delivery_fee_inr').notNull().default(0),
    discountInr: integer('discount_inr').notNull().default(0),
    totalInr: integer('total_inr').notNull(),
    couponCode: text('coupon_code'),
    paymentMethod: text('payment_method').notNull().default('razorpay'),
    paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid' | 'failed' | 'refunded'
    cancellationReason: text('cancellation_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_orders_user_id').on(table.userId),
    index('idx_orders_status').on(table.status),
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    foodItemId: integer('food_item_id').references(() => foodItems.id, {
      onDelete: 'set null',
    }),
    itemName: text('item_name').notNull(),
    unitPriceInr: integer('unit_price_inr').notNull(),
    quantity: integer('quantity').notNull(),
    customizationsText: text('customizations_text').default(''),
    customizationDeltaInr: integer('customization_delta_inr').notNull().default(0),
    lineTotalInr: integer('line_total_inr').notNull(),
    isVeg: boolean('is_veg').notNull().default(true),
  },
  (table) => [index('idx_order_items_order_id').on(table.orderId)]
);

export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    gateway: text('gateway').notNull().default('razorpay'),
    razorpayOrderId: text('razorpay_order_id').notNull().unique(),
    razorpayPaymentId: text('razorpay_payment_id').unique(),
    razorpaySignature: text('razorpay_signature'),
    amountInr: integer('amount_inr').notNull(),
    currency: text('currency').notNull().default('INR'),
    method: text('method').default('upi'),
    status: text('status').notNull().default('created'), // 'created' | 'captured' | 'failed' | 'refunded'
    idempotencyKey: text('idempotency_key').unique(),
    rawResponse: jsonb('raw_response').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_payments_order_id').on(table.orderId)]
);

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull().default('percent'), // 'percent' | 'flat'
  discountValue: integer('discount_value').notNull(),
  minOrderInr: integer('min_order_inr').notNull().default(0),
  maxDiscountInr: integer('max_discount_inr').notNull().default(500),
  isActive: boolean('is_active').notNull().default(true),
  validUntil: timestamp('valid_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const deliveryPartners = pgTable('delivery_partners', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .unique(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  vehicleType: text('vehicle_type').notNull().default('Two-Wheeler'),
  vehicleNumber: text('vehicle_number').notNull(),
  isAvailable: boolean('is_available').notNull().default(true),
  currentLat: doublePrecision('current_lat').default(17.7120052),
  currentLng: doublePrecision('current_lng').default(83.3153077),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const deliveryAssignments = pgTable(
  'delivery_assignments',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    partnerId: integer('partner_id')
      .references(() => deliveryPartners.id, { onDelete: 'restrict' })
      .notNull(),
    status: text('status').notNull().default('assigned'), // 'assigned' | 'accepted' | 'rejected' | 'picked_up' | 'delivered'
    assignedAt: timestamp('assigned_at').defaultNow().notNull(),
    acceptedAt: timestamp('accepted_at'),
    pickedUpAt: timestamp('picked_up_at'),
    deliveredAt: timestamp('delivered_at'),
    rejectionReason: text('rejection_reason'),
  },
  (table) => [index('idx_delivery_assignments_partner_id').on(table.partnerId)]
);

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    adminNotes: text('admin_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_reviews_user_id').on(table.userId)]
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('order'),
    orderId: integer('order_id').references(() => orders.id, {
      onDelete: 'set null',
    }),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_user_id').on(table.userId)]
);

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    foodItemId: integer('food_item_id')
      .references(() => foodItems.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('idx_wishlists_user_item').on(table.userId, table.foodItemId),
  ]
);

export interface OpeningHoursRow {
  day: string;
  open: string;
  close: string;
  isClosed: boolean;
}

export const restaurantSettings = pgTable('restaurant_settings', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  hotelName: text('hotel_name').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  rating: doublePrecision('rating').notNull().default(4.7),
  reviewCount: integer('review_count').notNull().default(1617),
  description: text('description').notNull(),
  openingHoursJson: jsonb('opening_hours_json')
    .$type<OpeningHoursRow[]>()
    .notNull()
    .default([]),
  taxPercent: doublePrecision('tax_percent').notNull().default(5),
  baseDeliveryFeeInr: integer('base_delivery_fee_inr').notNull().default(40),
  freeDeliveryAboveInr: integer('free_delivery_above_inr').notNull().default(999),
  acceptingOnlineOrders: boolean('accepting_online_orders').notNull().default(true),
  menuVerifiedByAdmin: boolean('menu_verified_by_admin').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many, one }) => ({
  addresses: many(customerAddresses),
  orders: many(orders),
  reviews: many(reviews),
  notifications: many(notifications),
  wishlists: many(wishlists),
  deliveryPartnerProfile: one(deliveryPartners),
}));

export const foodCategoriesRelations = relations(foodCategories, ({ many }) => ({
  items: many(foodItems),
}));

export const foodItemsRelations = relations(foodItems, ({ one, many }) => ({
  category: one(foodCategories, {
    fields: [foodItems.categoryId],
    references: [foodCategories.id],
  }),
  customizations: many(foodCustomizations),
}));

export const foodCustomizationsRelations = relations(foodCustomizations, ({ one }) => ({
  foodItem: one(foodItems, {
    fields: [foodCustomizations.foodItemId],
    references: [foodItems.id],
  }),
}));

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, { fields: [carts.userId], references: [users.id] }),
  items: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  foodItem: one(foodItems, {
    fields: [cartItems.foodItemId],
    references: [foodItems.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  payments: many(payments),
  deliveryAssignment: one(deliveryAssignments),
  review: one(reviews),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  foodItem: one(foodItems, {
    fields: [orderItems.foodItemId],
    references: [foodItems.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}));

export const deliveryPartnersRelations = relations(deliveryPartners, ({ one, many }) => ({
  user: one(users, { fields: [deliveryPartners.userId], references: [users.id] }),
  assignments: many(deliveryAssignments),
}));

export const deliveryAssignmentsRelations = relations(deliveryAssignments, ({ one }) => ({
  order: one(orders, {
    fields: [deliveryAssignments.orderId],
    references: [orders.id],
  }),
  partner: one(deliveryPartners, {
    fields: [deliveryAssignments.partnerId],
    references: [deliveryPartners.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  order: one(orders, { fields: [reviews.orderId], references: [orders.id] }),
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
}));
