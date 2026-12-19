export type CategoryId =
  | 'health-personal-care'
  | 'food-beverages'
  | 'home-kitchen'
  | 'beauty-grooming'
  | 'baby-kids'
  | 'stationery-office'
  | 'electronic-accessories'
  | 'fashion-accessories'
  | 'sports-fitness'
  | 'pet-care';

export interface Department {
  id: CategoryId;
  index: number;
  name: string;
  shortName: string;
  tagline: string;
  accentHex: string;
  surfaceTint: string;
  heroImage?: string;
  featured3DLabel: string;
  featured3DSpec: string;
}

export interface SizeGuideRow {
  size: string;
  fit: string;
  detail: string;
}

export interface CategorySizeChart {
  title: string;
  unitHint: string;
  columnHeaders: [string, string, string];
  presetSizes: string[];
  defaultSelected: string[];
  guideRows: SizeGuideRow[];
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: CategoryId;
  description: string;
  price: number;
  originalPrice?: number;
  stock: number;
  packOptions: string[];
  unitLabel: string;
  isActive: boolean;
  nonReturnable: true;
  featured?: boolean;
  popularity?: number;
  image?: string;
  images?: string[];
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  categoryId: CategoryId;
  unitPrice: number;
  packOption: string;
  quantity: number;
}

export type PaymentMethod = 'online_doorstep' | 'cod';
export type OrderStatus = 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface CheckoutInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  acceptedFinalSale: boolean;
  ageConsentAccepted?: boolean;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  acceptedFinalSale: true;
  itemSummaries: string[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  createdAtIso: string;
  source: 'cloud' | 'local';
}

export interface SavedCustomerAddress {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod?: PaymentMethod;
}

export type StoreBackdropStyle = 'blueprint' | 'glow' | 'minimal';

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaLabel: string;
  primaryColor: string;
  secondaryColor: string;
  showAnnouncement: boolean;
  announcementText: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  supportContact: string;
  footerTagline: string;
  backdropStyle: StoreBackdropStyle;
  show3DShowroom: boolean;
  logoUrl?: string;
}

export type StoreView = 'storefront' | 'catalog' | 'product' | 'orders' | 'seller' | 'legal' | 'support';
export type SortOption = 'featured' | 'popular' | 'price-asc' | 'price-desc' | 'name-asc';
export type PopularityFilter = 'all' | 'trending' | 'featured' | 'deals';

export type LegalSectionId =
  | 'privacy'
  | 'terms'
  | 'refunds'
  | 'cookies'
  | 'business'
  | 'licenses'
  | 'unsubscribe'
  | 'delete-data';

export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  personalization: boolean;
  decided: boolean;
  updatedAtIso?: string;
}

export interface EmailPreferenceState {
  email: string;
  marketingOptOut: boolean;
  reason?: string;
  updatedAtIso: string;
}

export type DataDeletionScope = 'local-only' | 'account-and-local' | 'order-history';

export interface DataDeletionRequestRecord {
  requestId: string;
  email: string;
  scope: DataDeletionScope;
  reason: string;
  submittedAtIso: string;
  status: 'recorded-locally';
}
