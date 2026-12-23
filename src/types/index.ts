export type UserRole = 'CUSTOMER' | 'STORE_OWNER' | 'ADMIN';

export type ReservationStatus = 
  | 'PENDING' 
  | 'APPROVED' 
  | 'READY_FOR_PICKUP' 
  | 'COMPLETED' 
  | 'CANCELLED'
  | 'EXPIRED';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  city?: string;
  avatarUrl?: string;
  savedStores?: string[];
}

export interface StoreMatchingProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  imageUrl: string;
}

export interface Store {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  address: string;
  city: string;
  district?: string | null;
  state?: string | null;
  zipCode: string;
  lat: number;
  lng: number;
  phone: string;
  rating: number;
  reviewCount: number;
  category: string;
  logoUrl: string;
  bannerUrl: string;
  isVerified: boolean;
  isActive: boolean;
  hours: string;
  distanceKm?: number | null;
  locationFallback?: boolean;
  activeProductsCount?: number;
  matchingProducts?: StoreMatchingProduct[];
}

export interface Product {
  id: string;
  storeId: string;
  storeName?: string;
  storeDistanceKm?: number | null;
  storeAddress?: string;
  storeCity?: string;
  storePhone?: string;
  name: string;
  description: string;
  category: string;
  price: number;
  sku: string;
  stock: number;
  imageUrl: string;
  tags: string[];
  isActive: boolean;
  featured?: boolean;
}

export interface Reservation {
  id: string;
  reservationNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  storeId: string;
  storeName: string;
  storeAddress: string;
  productId: string;
  productName: string;
  productImage: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  advancePaid?: number;
  remainingBalance?: number;
  durationDays?: number;
  expiresAt?: string | null;
  paymentStatus?: PaymentStatus;
  refundStatus?: string | null;
  refundAmount?: number;
  refundPolicy?: string | null;
  convertedOrderId?: string | null;
  status: ReservationStatus;
  pickupDate: string;
  pickupTime: string;
  notes?: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  reservationId?: string | null;
  userId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  storeId?: string | null;
  storeName?: string;
  storeAddress?: string;
  productId?: string | null;
  productName?: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  orderType: 'BUY_NOW' | 'RESERVATION_COMPLETION' | string;
  paymentStatus: PaymentStatus;
  paymentProvider: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  fulfillmentStatus: string;
  status: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  count: number;
  slug: string;
  image: string;
}

export interface SearchFilters {
  query: string;
  category: string;
  location: string;
  maxDistanceKm: number;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly: boolean;
  sortBy: 'distance' | 'price_asc' | 'price_desc' | 'rating';
}
