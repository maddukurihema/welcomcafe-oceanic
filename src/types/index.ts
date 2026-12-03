export interface OpeningHoursRow {
  day: string;
  open: string;
  close: string;
  isClosed: boolean;
}

export interface RestaurantSettings {
  id: number;
  name: string;
  hotelName: string;
  address: string;
  phone: string;
  rating: number;
  reviewCount: number;
  description: string;
  openingHoursJson: OpeningHoursRow[];
  taxPercent: number;
  baseDeliveryFeeInr: number;
  freeDeliveryAboveInr: number;
  acceptingOnlineOrders: boolean;
  menuVerifiedByAdmin: boolean;
}

export interface FoodCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface FoodCustomization {
  id: number;
  foodItemId: number;
  groupName: string;
  optionName: string;
  priceDeltaInr: number;
  isDefault: boolean;
}

export interface FoodItem {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  description: string;
  priceInr: number;
  isVeg: boolean;
  isAvailable: boolean;
  isPopular: boolean;
  isFeatured: boolean;
  isSampleData: boolean;
  prepTimeMinutes: number;
  imageUrl: string;
  imageSourceNote: string;
  customizations: FoodCustomization[];
}

export interface SelectedCustomization {
  groupName: string;
  optionName: string;
  priceDeltaInr: number;
}

export interface CartItem {
  id: number;
  foodItemId: number;
  quantity: number;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions: string;
  name: string;
  priceInr: number;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  prepTimeMinutes: number;
  customizationDeltaInr: number;
  unitTotalInr: number;
  lineTotalInr: number;
}

export interface CartSummary {
  cartId: number | null;
  items: CartItem[];
  subtotalInr: number;
  discountInr: number;
  taxInr: number;
  taxPercent: number;
  appliedCoupon: { code: string; description: string } | null;
  hasUnavailableItems: boolean;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  isActive: boolean;
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string;
  role: 'customer' | 'admin' | 'staff' | 'delivery_partner';
  isActive: boolean;
  orderCount?: number;
  totalSpentInr?: number;
}

export interface CustomerAddress {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  landmark: string;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
}

export interface OrderItemRecord {
  id: number;
  foodItemId: number | null;
  itemName: string;
  unitPriceInr: number;
  quantity: number;
  customizationsText: string;
  customizationDeltaInr: number;
  lineTotalInr: number;
  isVeg: boolean;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number;
  orderType: 'delivery' | 'takeaway';
  status: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  deliveryLat: number | null;
  deliveryLng: number | null;
  deliveryDistanceKm: number | null;
  deliveryInstructions: string;
  preferredTime: string;
  subtotalInr: number;
  taxInr: number;
  deliveryFeeInr: number;
  discountInr: number;
  totalInr: number;
  couponCode: string | null;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
  deliveryAssignment?: {
    id: number;
    partnerId?: number;
    status: string;
    partnerName: string;
    partnerPhone: string;
    vehicleNumber?: string;
    currentLat?: number | null;
    currentLng?: number | null;
  } | null;
  review?: {
    id: number;
    rating: number;
    comment: string;
    status: string;
  } | null;
}

export interface DeliveryPartner {
  id: number;
  userId: number | null;
  name: string;
  phone: string;
  vehicleType: string;
  vehicleNumber: string;
  isAvailable: boolean;
  currentLat: number | null;
  currentLng: number | null;
}

export interface DeliveryAssignmentDetail {
  id: number;
  orderId: number;
  partnerId: number;
  status: 'assigned' | 'accepted' | 'rejected' | 'picked_up' | 'delivered';
  assignedAt: string;
  acceptedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  rejectionReason: string | null;
  partner: DeliveryPartner;
  order: OrderRecord;
}

export interface ReviewsSummary {
  suppliedReference: {
    rating: number;
    reviewCount: number;
    sourceLabel: string;
    themes: string[];
    reviewSearchTags: string[];
  };
  platformReviews: {
    id: number;
    rating: number;
    comment: string;
    tags: string[];
    createdAt: string;
    customerName: string;
  }[];
}
