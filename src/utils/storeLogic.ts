import type {
  CartItem,
  CategoryId,
  CheckoutInput,
  OrderRecord,
  PopularityFilter,
  Product,
  SortOption,
  StoreBackdropStyle,
  StoreSettings,
} from '../types/store';
import { extractWhatsAppPhone } from './support';

export const FREE_SHIPPING_THRESHOLD = 499;
export const STANDARD_SHIPPING_FEE = 49;
export const MAX_PRODUCT_PRICE_INR = 1_000_000;

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const hasPaise = Math.abs(rounded - Math.round(rounded)) > 0.001;
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  })}`;
}

export interface DiscountInfo {
  hasDiscount: boolean;
  discountPercent: number;
  savingsAmount: number;
}

export function calculateDiscount(
  originalPrice?: number | null,
  sellingPrice?: number | null
): DiscountInfo {
  if (
    typeof originalPrice !== 'number' ||
    typeof sellingPrice !== 'number' ||
    !Number.isFinite(originalPrice) ||
    !Number.isFinite(sellingPrice) ||
    sellingPrice <= 0 ||
    originalPrice <= sellingPrice
  ) {
    return { hasDiscount: false, discountPercent: 0, savingsAmount: 0 };
  }
  const savingsAmount = Math.round((originalPrice - sellingPrice) * 100) / 100;
  const discountPercent = Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);
  return {
    hasDiscount: savingsAmount > 0,
    discountPercent,
    savingsAmount,
  };
}

export const PACK_MULTIPLIERS: Record<string, { factor: number; discount: number }> = {
  Standard: { factor: 1, discount: 1 },
  'Value Pack (×2)': { factor: 2, discount: 0.94 },
  'Bulk Case (×4)': { factor: 4, discount: 0.88 },
};

export function computePackPrice(basePrice: number, packOption: string): number {
  const rule = PACK_MULTIPLIERS[packOption] ?? PACK_MULTIPLIERS.Standard;
  return Math.round(basePrice * rule.factor * rule.discount * 100) / 100;
}

export function calculateCartSummary(
  items: CartItem[],
  shippingConfig?: {
    freeShippingThreshold?: number;
    standardShippingFee?: number;
  }
): {
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  remainingForFreeShipping: number;
} {
  const threshold =
    typeof shippingConfig?.freeShippingThreshold === 'number' &&
    Number.isFinite(shippingConfig.freeShippingThreshold) &&
    shippingConfig.freeShippingThreshold >= 0
      ? shippingConfig.freeShippingThreshold
      : FREE_SHIPPING_THRESHOLD;
  const standardFee =
    typeof shippingConfig?.standardShippingFee === 'number' &&
    Number.isFinite(shippingConfig.standardShippingFee) &&
    shippingConfig.standardShippingFee >= 0
      ? shippingConfig.standardShippingFee
      : STANDARD_SHIPPING_FEE;

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const rawSubtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const subtotal = Math.round(rawSubtotal * 100) / 100;
  const shippingFee = subtotal === 0 || subtotal >= threshold ? 0 : standardFee;
  const total = Math.round((subtotal + shippingFee) * 100) / 100;
  const remainingForFreeShipping =
    subtotal >= threshold ? 0 : Math.round((threshold - subtotal) * 100) / 100;

  return {
    itemCount,
    subtotal,
    shippingFee,
    total,
    remainingForFreeShipping,
  };
}

export function addCartItem(
  items: CartItem[],
  incoming: CartItem,
  maxStock = Number.POSITIVE_INFINITY
): CartItem[] {
  if (incoming.quantity <= 0 || maxStock <= 0) return items;
  const idx = items.findIndex(
    (item) =>
      item.productId === incoming.productId && item.packOption === incoming.packOption
  );
  if (idx >= 0) {
    const next = [...items];
    const nextQty = Math.min(maxStock, next[idx].quantity + incoming.quantity);
    next[idx] = { ...next[idx], quantity: nextQty };
    return next;
  }
  return [
    ...items,
    { ...incoming, quantity: Math.min(maxStock, incoming.quantity) },
  ];
}

export function updateCartItemQty(
  items: CartItem[],
  productId: string,
  packOption: string,
  delta: number,
  maxStock = Number.POSITIVE_INFINITY
): CartItem[] {
  return items
    .map((item) => {
      if (item.productId !== productId || item.packOption !== packOption) return item;
      const nextQty = Math.min(maxStock, item.quantity + delta);
      return { ...item, quantity: nextQty };
    })
    .filter((item) => item.quantity > 0);
}

export function removeCartItem(
  items: CartItem[],
  productId: string,
  packOption: string
): CartItem[] {
  return items.filter(
    (item) => !(item.productId === productId && item.packOption === packOption)
  );
}

export function removeProductFromCart(items: CartItem[], productId: string): CartItem[] {
  return items.filter((item) => item.productId !== productId);
}

export function createBuyNowItem(
  product: Product,
  packOption?: string,
  quantity = 1
): CartItem | null {
  if (!product.isActive || product.stock <= 0) return null;
  const resolvedPack = packOption || product.packOptions[0] || product.unitLabel || 'Standard';
  const clampedQty = Math.max(1, Math.min(product.stock, Math.round(quantity)));
  return {
    productId: product.id,
    sku: product.sku,
    name: product.name,
    categoryId: product.categoryId,
    unitPrice: computePackPrice(product.price, resolvedPack),
    packOption: resolvedPack,
    quantity: clampedQty,
  };
}

export function buildProductHash(productId: string): string {
  return `#/product/${encodeURIComponent(productId)}`;
}

export function parseProductHash(hash: string): string | null {
  const match = /^#\/product\/([^/?#]+)/i.exec((hash || '').trim());
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function getRelatedProducts(
  products: Product[],
  currentProduct: Product,
  maxItems = 4
): Product[] {
  const activeOthers = products.filter((p) => p.isActive && p.id !== currentProduct.id);
  const sameCategory = activeOthers.filter((p) => p.categoryId === currentProduct.categoryId);
  const otherCategories = activeOthers.filter((p) => p.categoryId !== currentProduct.categoryId);
  return [...sameCategory, ...otherCategories].slice(0, maxItems);
}

export function getCatalogPriceBounds(products: Product[]): { min: number; max: number } {
  const active = products.filter((p) => p.isActive);
  if (active.length === 0) return { min: 0, max: 5000 };
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  for (const p of active) {
    if (p.price < min) min = p.price;
    if (p.price > max) max = p.price;
  }
  return {
    min: Math.floor(min),
    max: Math.ceil(max),
  };
}

const CATEGORY_SEARCH_LABELS: Record<CategoryId, string> = {
  'health-personal-care': 'health personal care hygiene self-care',
  'food-beverages': 'food beverages drink pantry coffee snacks',
  'home-kitchen': 'home kitchen cookware storage',
  'beauty-grooming': 'beauty grooming serum cosmetics skincare',
  'baby-kids': 'baby kids toddler feeding nutrition',
  'stationery-office': 'stationery office notebook pen desk',
  'electronic-accessories': 'electronic accessories tech gear charger cable power bank',
  'fashion-accessories': 'fashion accessories apparel sunglasses watch leather',
  'sports-fitness': 'sports fitness yoga gym mat bottle dumbbell',
  'pet-care': 'pet care dog cat kibble bowl',
};

export function matchesPopularityFilter(
  product: Product,
  popularityFilter: PopularityFilter = 'all'
): boolean {
  switch (popularityFilter) {
    case 'trending':
      return Boolean(product.featured) || (product.popularity ?? 0) >= 750;
    case 'featured':
      return Boolean(product.featured);
    case 'deals':
      return calculateDiscount(product.originalPrice, product.price).hasDiscount;
    case 'all':
    default:
      return true;
  }
}

export function filterAndSortProducts(
  products: Product[],
  options: {
    categoryId: CategoryId | 'all';
    searchQuery: string;
    sortBy: SortOption;
    minPrice?: number;
    maxPrice?: number;
    inStockOnly?: boolean;
    includeInactive?: boolean;
    onlyIds?: string[];
    popularityFilter?: PopularityFilter;
  }
): Product[] {
  const normalizedQuery = options.searchQuery.trim().toLowerCase();
  const hasMin = typeof options.minPrice === 'number' && Number.isFinite(options.minPrice);
  const hasMax = typeof options.maxPrice === 'number' && Number.isFinite(options.maxPrice);
  const idFilter = options.onlyIds ? new Set(options.onlyIds) : null;
  const popFilter = options.popularityFilter ?? 'all';

  const filtered = products.filter((product) => {
    if (!options.includeInactive && !product.isActive) return false;
    if (idFilter && !idFilter.has(product.id)) return false;
    if (options.categoryId !== 'all' && product.categoryId !== options.categoryId) return false;
    if (!matchesPopularityFilter(product, popFilter)) return false;
    if (options.inStockOnly && product.stock <= 0) return false;
    if (hasMin && product.price < (options.minPrice as number)) return false;
    if (hasMax && product.price > (options.maxPrice as number)) return false;
    if (!normalizedQuery) return true;
    const deptTerms = CATEGORY_SEARCH_LABELS[product.categoryId] || product.categoryId;
    return (
      product.name.toLowerCase().includes(normalizedQuery) ||
      product.description.toLowerCase().includes(normalizedQuery) ||
      product.sku.toLowerCase().includes(normalizedQuery) ||
      product.unitLabel.toLowerCase().includes(normalizedQuery) ||
      product.packOptions.some((opt) => opt.toLowerCase().includes(normalizedQuery)) ||
      deptTerms.includes(normalizedQuery)
    );
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'popular':
      sorted.sort(
        (a, b) =>
          (b.popularity ?? 0) - (a.popularity ?? 0) ||
          Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
          a.name.localeCompare(b.name)
      );
      break;
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
      break;
    case 'name-asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'featured':
    default: {
      const byDept = new Map<CategoryId, Product[]>();
      for (const item of sorted) {
        const list = byDept.get(item.categoryId) ?? [];
        list.push(item);
        byDept.set(item.categoryId, list);
      }
      for (const list of byDept.values()) {
        list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
      }
      const interleaved: Product[] = [];
      let round = 0;
      let added = true;
      while (added) {
        added = false;
        for (const list of byDept.values()) {
          if (round < list.length) {
            interleaved.push(list[round]);
            added = true;
          }
        }
        round++;
      }
      return interleaved;
    }
  }

  return sorted;
}

export interface CheckoutValidationErrors {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  postalCode?: string;
  acceptedFinalSale?: string;
  ageConsentAccepted?: string;
}

export function validateCheckoutInput(input: CheckoutInput): CheckoutValidationErrors {
  const errors: CheckoutValidationErrors = {};
  const name = input.customerName.trim();
  const email = input.customerEmail.trim();
  const phone = input.customerPhone.trim();
  const address = input.shippingAddress.trim();
  const postal = input.postalCode.trim();

  if (name.length < 2 || name.length > 100) {
    errors.customerName = 'Enter your full name (2–100 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    errors.customerEmail = 'Enter a valid email address for order confirmation.';
  }
  if (phone.length < 7 || phone.length > 24 || !/^[0-9+\-\s()]+$/.test(phone)) {
    errors.customerPhone = 'Enter a valid delivery phone number.';
  }
  if (address.length < 5 || address.length > 240) {
    errors.shippingAddress = 'Enter a complete street delivery address.';
  }
  if (postal.length < 3 || postal.length > 16) {
    errors.postalCode = 'Enter a valid postal or ZIP code.';
  }
  if (!input.acceptedFinalSale) {
    errors.acceptedFinalSale = 'Please acknowledge the non-returnable final sale policy.';
  }
  if (!input.ageConsentAccepted) {
    errors.ageConsentAccepted =
      'Please confirm you are 18+ or placing this order with parent/guardian consent.';
  }

  return errors;
}

export function isSafeImageUrl(rawUrl: string | undefined | null): boolean {
  const url = (rawUrl || '').trim();
  if (!url) return false;
  if (url.length > 120000) return false;
  if (url.includes('..') || /[\u0000-\u001F\u007F]/.test(url)) return false;
  const isHttps =
    url.length <= 2048 &&
    /^https:\/\/[^\s<>"']+$/.test(url) &&
    !/^https:\/\/(?:localhost|127\.|10\.|169\.254\.|192\.168\.|0\.0\.0\.0|\[::1\])/i.test(url);
  const isLocalAsset = /^\/(?:src\/)?assets\/[a-zA-Z0-9._\-/]+\.(?:png|jpe?g|webp)$/i.test(url);
  const isSafeDataImage = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
  return isHttps || isLocalAsset || isSafeDataImage;
}

export const MAX_PRODUCT_IMAGES = 5;

export function getProductGalleryImages(product: Pick<Product, 'image' | 'images'>): string[] {
  const fromArray = Array.isArray(product.images)
    ? product.images.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean)
    : [];
  const merged: string[] = [];
  for (const url of fromArray) {
    if (!merged.includes(url)) merged.push(url);
    if (merged.length >= MAX_PRODUCT_IMAGES) break;
  }
  const cover = product.image?.trim();
  if (merged.length === 0 && cover) {
    merged.push(cover);
  } else if (cover && !merged.includes(cover) && merged.length < MAX_PRODUCT_IMAGES) {
    merged.unshift(cover);
  }
  return merged;
}

export function validateProductMutation(input: {
  sku: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  images?: string[];
  packOptions?: string[];
}): string | null {
  const sku = input.sku.trim().toUpperCase();
  if (!/^[A-Z0-9\-]+$/.test(sku) || sku.length < 3 || sku.length > 32) {
    return 'SKU must be 3–32 uppercase letters, numbers, or hyphens.';
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120) {
    return 'Product name must be 2–120 characters.';
  }
  const desc = input.description.trim();
  if (desc.length < 4 || desc.length > 500) {
    return 'Description must be 4–500 characters.';
  }
  if (!Number.isFinite(input.price) || input.price <= 0 || input.price > MAX_PRODUCT_PRICE_INR) {
    return 'After-discount selling price must be greater than ₹0 and at most ₹10,00,000.';
  }
  if (input.originalPrice !== undefined) {
    if (
      !Number.isFinite(input.originalPrice) ||
      input.originalPrice <= 0 ||
      input.originalPrice > MAX_PRODUCT_PRICE_INR
    ) {
      return 'Before-discount price (MRP) must be a valid INR amount up to ₹10,00,000.';
    }
    if (input.originalPrice < input.price) {
      return 'Before-discount price (MRP) must be greater than or equal to the after-discount price.';
    }
  }
  if (!Number.isInteger(input.stock) || input.stock < 0 || input.stock > 100000) {
    return 'Stock must be a whole number between 0 and 100,000.';
  }
  if (input.packOptions !== undefined) {
    if (input.packOptions.length < 1 || input.packOptions.length > 10) {
      return 'Select between 1 and 10 size options from the size chart.';
    }
    const invalidSize = input.packOptions.some(
      (s) => typeof s !== 'string' || s.trim().length < 1 || s.trim().length > 40
    );
    if (invalidSize) {
      return 'Each size option must be 1–40 characters.';
    }
  }
  const url = input.imageUrl?.trim();
  if (url) {
    if (url.length > 120000) {
      return 'Uploaded image is too large (max 120 KB after compression).';
    }
    if (!isSafeImageUrl(url)) {
      return 'Product image must be an uploaded JPG/PNG/WebP photo or a valid https:// URL.';
    }
  }
  if (input.images !== undefined) {
    if (input.images.length > MAX_PRODUCT_IMAGES) {
      return `Upload up to ${MAX_PRODUCT_IMAGES} product images.`;
    }
    for (const imgUrl of input.images) {
      const clean = (imgUrl || '').trim();
      if (!clean) continue;
      if (clean.length > 120000) {
        return 'Each uploaded image must be under 120 KB after compression.';
      }
      if (!isSafeImageUrl(clean)) {
        return 'All product images must be uploaded JPG/PNG/WebP photos or valid https:// URLs.';
      }
    }
  }
  return null;
}

export interface GmailAuthValidationErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  ageConsent?: string;
}

export function validateGmailAuthInput(input: {
  mode: 'signin' | 'signup';
  fullName?: string;
  email: string;
  password: string;
  confirmPassword?: string;
  ageConsentAccepted?: boolean;
}): GmailAuthValidationErrors {
  const errors: GmailAuthValidationErrors = {};
  const email = input.email.trim().toLowerCase();

  if (input.mode === 'signup') {
    const name = (input.fullName || '').trim();
    if (name.length < 2 || name.length > 100) {
      errors.fullName = 'Enter your name (2–100 characters).';
    }
    if (input.ageConsentAccepted === false) {
      errors.ageConsent =
        'Confirm you are 18+ or have parent/guardian permission to create an account.';
    }
  }

  if (!/^[a-z0-9._%+\-]+@gmail\.com$/i.test(email) || email.length > 160) {
    errors.email = 'Enter a valid Gmail address (ending in @gmail.com).';
  }

  if (input.password.length < 6 || input.password.length > 128) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (input.mode === 'signup' && input.password !== (input.confirmPassword || '')) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function extractSavedAddress(input: CheckoutInput) {
  return {
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim(),
    customerPhone: input.customerPhone.trim(),
    shippingAddress: input.shippingAddress.trim(),
    postalCode: input.postalCode.trim(),
    paymentMethod: input.paymentMethod,
  };
}

export function isSellerAccount(
  email: string | null | undefined,
  emailVerified: boolean | null | undefined,
  sellerEmail: string
): boolean {
  if (!email) return false;
  return Boolean(emailVerified) && email.trim().toLowerCase() === sellerEmail.trim().toLowerCase();
}

export function generateOrderNumber(seed = Date.now()): string {
  const suffix = String(Math.abs(seed) % 900000 + 100000);
  return `KD-${suffix}`;
}

export function buildOrderItemSummaries(items: CartItem[]): string[] {
  return items.slice(0, 30).map((item) => {
    const line = `${item.quantity}x ${item.name} (${item.packOption}) — ${formatInr(
      item.unitPrice * item.quantity
    )}`;
    return line.slice(0, 160);
  });
}

export function computeSellerMetrics(products: Product[], orders: OrderRecord[]) {
  const activeCount = products.filter((p) => p.isActive).length;
  const lowStockCount = products.filter((p) => p.isActive && p.stock <= 25).length;
  const totalInventoryUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const grossRevenue =
    Math.round(
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.total, 0) * 100
    ) / 100;

  return {
    totalSkus: products.length,
    activeCount,
    lowStockCount,
    totalInventoryUnits,
    orderCount: orders.length,
    grossRevenue,
  };
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'KOVA Direct',
  storeTagline: 'Everyday Essentials',
  heroEyebrow: 'Curated Online Store',
  heroHeadline: 'Simple. Quality. Everyday.',
  heroSubheadline: 'Shop 10 curated categories with interactive 3D previews and fast doorstep delivery.',
  heroCtaLabel: 'Shop Now',
  primaryColor: '#18181B',
  secondaryColor: '#2F4F44',
  showAnnouncement: false,
  announcementText: 'Free delivery on orders ₹499+ · Pay at your doorstep',
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  standardShippingFee: STANDARD_SHIPPING_FEE,
  supportContact: '48-hour damage replacement',
  footerTagline: 'Everyday Essentials, Direct',
  backdropStyle: 'minimal',
  show3DShowroom: true,
};

export interface StoreThemePreset {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  backdropStyle: StoreBackdropStyle;
}

export const STORE_THEME_PRESETS: StoreThemePreset[] = [
  {
    id: 'terracotta-atelier',
    name: 'Terracotta Atelier',
    primaryColor: '#C2412D',
    secondaryColor: '#2F4F44',
    backdropStyle: 'blueprint',
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    primaryColor: '#3730A3',
    secondaryColor: '#0F766E',
    backdropStyle: 'blueprint',
  },
  {
    id: 'emerald-house',
    name: 'Emerald House',
    primaryColor: '#047857',
    secondaryColor: '#B45309',
    backdropStyle: 'glow',
  },
  {
    id: 'crimson-bazaar',
    name: 'Crimson Bazaar',
    primaryColor: '#BE123C',
    secondaryColor: '#1E3A8A',
    backdropStyle: 'glow',
  },
  {
    id: 'saffron-craft',
    name: 'Saffron Craft',
    primaryColor: '#C2590A',
    secondaryColor: '#1D4ED8',
    backdropStyle: 'blueprint',
  },
  {
    id: 'obsidian-noir',
    name: 'Obsidian Minimal',
    primaryColor: '#1F2937',
    secondaryColor: '#047857',
    backdropStyle: 'minimal',
  },
];

export function isValidHexColor(value: string | undefined | null): boolean {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function darkenHexColor(hex: string, amount = 0.16): string {
  if (!isValidHexColor(hex)) return '#A13221';
  const clean = hex.trim().slice(1);
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function sanitizeStoreSettings(
  partial: Partial<StoreSettings> | null | undefined
): StoreSettings {
  if (!partial || typeof partial !== 'object') {
    return { ...DEFAULT_STORE_SETTINGS };
  }
  const backdrop: StoreBackdropStyle =
    partial.backdropStyle === 'blueprint' ||
    partial.backdropStyle === 'glow' ||
    partial.backdropStyle === 'minimal'
      ? partial.backdropStyle
      : DEFAULT_STORE_SETTINGS.backdropStyle;

  const threshold =
    typeof partial.freeShippingThreshold === 'number' &&
    Number.isFinite(partial.freeShippingThreshold) &&
    partial.freeShippingThreshold >= 0 &&
    partial.freeShippingThreshold <= 100000
      ? Math.round(partial.freeShippingThreshold)
      : DEFAULT_STORE_SETTINGS.freeShippingThreshold;

  const fee =
    typeof partial.standardShippingFee === 'number' &&
    Number.isFinite(partial.standardShippingFee) &&
    partial.standardShippingFee >= 0 &&
    partial.standardShippingFee <= 5000
      ? Math.round(partial.standardShippingFee)
      : DEFAULT_STORE_SETTINGS.standardShippingFee;

  const cleanLogo =
    typeof partial.logoUrl === 'string' && isSafeImageUrl(partial.logoUrl)
      ? partial.logoUrl.trim()
      : undefined;

  return {
    storeName:
      typeof partial.storeName === 'string' && partial.storeName.trim().length >= 2
        ? partial.storeName.trim().slice(0, 48)
        : DEFAULT_STORE_SETTINGS.storeName,
    storeTagline:
      typeof partial.storeTagline === 'string' && partial.storeTagline.trim().length >= 2
        ? partial.storeTagline.trim().slice(0, 100)
        : DEFAULT_STORE_SETTINGS.storeTagline,
    heroEyebrow:
      typeof partial.heroEyebrow === 'string' && partial.heroEyebrow.trim().length >= 2
        ? partial.heroEyebrow.trim().slice(0, 80)
        : DEFAULT_STORE_SETTINGS.heroEyebrow,
    heroHeadline:
      typeof partial.heroHeadline === 'string' && partial.heroHeadline.trim().length >= 4
        ? partial.heroHeadline.trim().slice(0, 120)
        : DEFAULT_STORE_SETTINGS.heroHeadline,
    heroSubheadline:
      typeof partial.heroSubheadline === 'string' && partial.heroSubheadline.trim().length >= 8
        ? partial.heroSubheadline.trim().slice(0, 280)
        : DEFAULT_STORE_SETTINGS.heroSubheadline,
    heroCtaLabel:
      typeof partial.heroCtaLabel === 'string' && partial.heroCtaLabel.trim().length >= 2
        ? partial.heroCtaLabel.trim().slice(0, 40)
        : DEFAULT_STORE_SETTINGS.heroCtaLabel,
    primaryColor: isValidHexColor(partial.primaryColor)
      ? (partial.primaryColor as string).trim().toUpperCase()
      : DEFAULT_STORE_SETTINGS.primaryColor,
    secondaryColor: isValidHexColor(partial.secondaryColor)
      ? (partial.secondaryColor as string).trim().toUpperCase()
      : DEFAULT_STORE_SETTINGS.secondaryColor,
    showAnnouncement:
      typeof partial.showAnnouncement === 'boolean'
        ? partial.showAnnouncement
        : DEFAULT_STORE_SETTINGS.showAnnouncement,
    announcementText:
      typeof partial.announcementText === 'string'
        ? partial.announcementText.trim().slice(0, 160)
        : DEFAULT_STORE_SETTINGS.announcementText,
    freeShippingThreshold: threshold,
    standardShippingFee: fee,
    supportContact:
      typeof partial.supportContact === 'string'
        ? partial.supportContact.trim().slice(0, 100)
        : DEFAULT_STORE_SETTINGS.supportContact,
    footerTagline:
      typeof partial.footerTagline === 'string' && partial.footerTagline.trim().length >= 2
        ? partial.footerTagline.trim().slice(0, 140)
        : DEFAULT_STORE_SETTINGS.footerTagline,
    backdropStyle: backdrop,
    show3DShowroom:
      typeof partial.show3DShowroom === 'boolean'
        ? partial.show3DShowroom
        : DEFAULT_STORE_SETTINGS.show3DShowroom,
    ...(cleanLogo ? { logoUrl: cleanLogo } : {}),
  };
}

export function validateStoreSettings(input: StoreSettings): string | null {
  const name = input.storeName.trim();
  if (name.length < 2 || name.length > 48) {
    return 'Store name must be 2–48 characters.';
  }
  const tagline = input.storeTagline.trim();
  if (tagline.length < 2 || tagline.length > 100) {
    return 'Store tagline must be 2–100 characters.';
  }
  const eyebrow = input.heroEyebrow.trim();
  if (eyebrow.length < 2 || eyebrow.length > 80) {
    return 'Hero eyebrow label must be 2–80 characters.';
  }
  const headline = input.heroHeadline.trim();
  if (headline.length < 4 || headline.length > 120) {
    return 'Store headline must be 4–120 characters.';
  }
  const subheadline = input.heroSubheadline.trim();
  if (subheadline.length < 8 || subheadline.length > 280) {
    return 'Hero subheadline must be 8–280 characters.';
  }
  const cta = input.heroCtaLabel.trim();
  if (cta.length < 2 || cta.length > 40) {
    return 'Primary CTA button label must be 2–40 characters.';
  }
  if (!isValidHexColor(input.primaryColor)) {
    return 'Primary brand color must be a valid 6-digit hex code (e.g. #C2412D).';
  }
  if (!isValidHexColor(input.secondaryColor)) {
    return 'Secondary accent color must be a valid 6-digit hex code (e.g. #2F4F44).';
  }
  if (input.announcementText.trim().length > 160) {
    return 'Announcement banner text must be at most 160 characters.';
  }
  if (input.showAnnouncement && input.announcementText.trim().length < 3) {
    return 'Enter announcement banner text (at least 3 characters) when banner is enabled.';
  }
  if (
    !Number.isFinite(input.freeShippingThreshold) ||
    input.freeShippingThreshold < 0 ||
    input.freeShippingThreshold > 100000
  ) {
    return 'Free shipping threshold must be between ₹0 and ₹1,00,000.';
  }
  if (
    !Number.isFinite(input.standardShippingFee) ||
    input.standardShippingFee < 0 ||
    input.standardShippingFee > 5000
  ) {
    return 'Standard shipping fee must be between ₹0 and ₹5,000.';
  }
  if (input.supportContact.trim().length > 100) {
    return 'Support info must be at most 100 characters.';
  }
  const footer = input.footerTagline.trim();
  if (footer.length < 2 || footer.length > 140) {
    return 'Footer tagline must be 2–140 characters.';
  }
  if (
    input.backdropStyle !== 'blueprint' &&
    input.backdropStyle !== 'glow' &&
    input.backdropStyle !== 'minimal'
  ) {
    return 'Invalid backdrop style selected.';
  }
  if (input.logoUrl && input.logoUrl.trim().length > 0 && !isSafeImageUrl(input.logoUrl)) {
    return 'Store logo must be an uploaded JPG/PNG/WebP image or a valid https:// URL.';
  }
  return null;
}

export function extractFriendlyErrorMessage(err: unknown, fallback = 'Action failed. Please try again.'): string {
  if (!err) return fallback;
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
    if (parsed.error) {
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Permission denied by database rules. Make sure you are signed in with the verified store owner account.';
      }
      return `Cloud sync failed (${parsed.operationType || 'write'}): ${parsed.error}`;
    }
  } catch {
    // Plain error message
  }
  return raw || fallback;
}

// ===========================================================================
// FREE STORE TOOLKIT: PINCODE ESTIMATOR, INVOICE HTML, CSV, WHATSAPP SHARE
// ===========================================================================

export interface PincodeEstimate {
  valid: boolean;
  pincode: string;
  regionLabel: string;
  etaDays: string;
  codAvailable: boolean;
  freeShippingEligible: boolean;
  shippingNote: string;
  error?: string;
}

const PINCODE_ZONES: Record<string, { label: string; metroPrefixes: string[]; metroEta: string; regionalEta: string }> = {
  '1': { label: 'Delhi NCR & North India', metroPrefixes: ['110', '122', '201'], metroEta: '2–3 business days', regionalEta: '3–5 business days' },
  '2': { label: 'Uttar Pradesh & Uttarakhand', metroPrefixes: ['201', '226'], metroEta: '2–4 business days', regionalEta: '4–6 business days' },
  '3': { label: 'Gujarat & Rajasthan', metroPrefixes: ['380', '302', '395'], metroEta: '2–4 business days', regionalEta: '4–5 business days' },
  '4': { label: 'Maharashtra, Goa & MP', metroPrefixes: ['400', '411', '452'], metroEta: '2–3 business days', regionalEta: '3–5 business days' },
  '5': { label: 'Karnataka, Telangana & AP', metroPrefixes: ['560', '500'], metroEta: '2–3 business days', regionalEta: '3–5 business days' },
  '6': { label: 'Tamil Nadu, Kerala & Puducherry', metroPrefixes: ['600', '682', '641'], metroEta: '2–4 business days', regionalEta: '4–6 business days' },
  '7': { label: 'West Bengal, Odisha & East', metroPrefixes: ['700', '751', '781'], metroEta: '3–4 business days', regionalEta: '4–6 business days' },
  '8': { label: 'Bihar & Jharkhand', metroPrefixes: ['800', '834'], metroEta: '3–5 business days', regionalEta: '5–7 business days' },
  '9': { label: 'Army Postal Service (APS)', metroPrefixes: [], metroEta: '5–8 business days', regionalEta: '5–8 business days' },
};

export function estimateDeliveryByPincode(
  rawPincode: string,
  orderAmount: number,
  freeShippingThreshold = FREE_SHIPPING_THRESHOLD,
  standardShippingFee = STANDARD_SHIPPING_FEE
): PincodeEstimate {
  const pincode = (rawPincode || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    return {
      valid: false,
      pincode,
      regionLabel: '',
      etaDays: '',
      codAvailable: false,
      freeShippingEligible: false,
      shippingNote: '',
      error: 'Enter a valid 6-digit Indian PIN code (e.g. 560038 or 400001).',
    };
  }

  const zone = PINCODE_ZONES[pincode[0]] || PINCODE_ZONES['4'];
  const prefix3 = pincode.slice(0, 3);
  const isMetro = zone.metroPrefixes.includes(prefix3);
  const etaDays = isMetro ? zone.metroEta : zone.regionalEta;
  const freeShippingEligible =
    freeShippingThreshold <= 0 || orderAmount >= freeShippingThreshold;
  const shippingNote = freeShippingEligible
    ? 'Eligible for Free Standard Delivery (no hidden fees)'
    : `Standard delivery ${formatInr(standardShippingFee)} (Free over ${formatInr(freeShippingThreshold)})`;

  return {
    valid: true,
    pincode,
    regionLabel: `${zone.label}${isMetro ? ' · Metro Delivery' : ''}`,
    etaDays,
    codAvailable: true,
    freeShippingEligible,
    shippingNote,
  };
}

export function buildWhatsAppProductMessage(
  product: Pick<Product, 'name' | 'price' | 'originalPrice' | 'unitLabel'>,
  storeName: string,
  productUrl: string
): string {
  const discount = calculateDiscount(product.originalPrice, product.price);
  const discountText = discount.hasDiscount ? ` (${discount.discountPercent}% OFF)` : '';
  return `Hi ${storeName}, I would like to inquire about ${product.name} (${product.unitLabel}) — ${formatInr(product.price)}${discountText}. Product link: ${productUrl}`;
}

export function buildWhatsAppProductShareUrl(
  product: Pick<Product, 'name' | 'price' | 'originalPrice' | 'unitLabel'>,
  storeName: string,
  productUrl: string,
  supportContact?: string
): string {
  const message = buildWhatsAppProductMessage(product, storeName, productUrl);
  const phone = extractWhatsAppPhone(supportContact);
  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderInvoiceHtml(
  order: OrderRecord,
  storeName: string,
  supportContact?: string
): string {
  const safeStore = escapeHtml(storeName || 'KOVA Direct');
  const safeOrderNum = escapeHtml(order.orderNumber);
  const safeCustomer = escapeHtml(order.customerName);
  const safeEmail = escapeHtml(order.customerEmail);
  const safePhone = escapeHtml(order.customerPhone);
  const safeAddress = escapeHtml(`${order.shippingAddress}, ${order.postalCode}`);
  const safeSupport = escapeHtml(supportContact || '48-hour transit damage replacement');
  const formattedDate = new Date(order.createdAtIso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const paymentLabel =
    order.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : 'Pay Online at Your Doorstep';
  const rows = order.itemSummaries
    .map(
      (line, idx) =>
        `<tr><td style="padding:10px 12px;border-bottom:1px solid #e5ddd0;">${idx + 1}</td><td style="padding:10px 12px;border-bottom:1px solid #e5ddd0;font-family:monospace;">${escapeHtml(line)}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>Invoice ${safeOrderNum} — ${safeStore}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;color:#181411;background:#faf7f1;margin:0;padding:32px;">
  <div style="max-width:720px;margin:0 auto;background:#ffffff;border:1px solid #ddd6ca;border-radius:16px;padding:32px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #181411;padding-bottom:16px;">
      <div>
        <h1 style="margin:0;font-size:24px;">${safeStore}</h1>
        <p style="margin:4px 0 0;color:#615850;font-size:12px;">Direct Retail Order Receipt &amp; Tax Summary</p>
      </div>
      <div style="text-align:right;font-size:12px;">
        <div style="font-family:monospace;font-weight:700;font-size:15px;">${safeOrderNum}</div>
        <div style="color:#615850;margin-top:4px;">${escapeHtml(formattedDate)}</div>
        <div style="color:#2f4f44;font-weight:700;margin-top:2px;">Status: ${escapeHtml(order.status.toUpperCase())}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:24px;margin-top:20px;font-size:13px;">
      <div>
        <div style="font-size:11px;text-transform:uppercase;color:#615850;font-weight:700;">Deliver To</div>
        <div style="font-weight:700;margin-top:4px;">${safeCustomer}</div>
        <div style="color:#46403b;margin-top:2px;">${safeAddress}</div>
        <div style="color:#615850;margin-top:2px;">${safePhone} · ${safeEmail}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;text-transform:uppercase;color:#615850;font-weight:700;">Payment Mode</div>
        <div style="font-weight:700;margin-top:4px;">${paymentLabel}</div>
        <div style="color:#615850;margin-top:2px;">${order.itemCount} unit(s) · INR Inclusive of Taxes</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-top:24px;font-size:13px;">
      <thead>
        <tr style="background:#f5f1e9;text-align:left;font-size:11px;text-transform:uppercase;color:#615850;">
          <th style="padding:10px 12px;width:48px;">#</th>
          <th style="padding:10px 12px;">Item Summary</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:20px;margin-left:auto;max-width:260px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;padding:4px 0;color:#615850;">
        <span>Subtotal</span><span style="font-family:monospace;">${escapeHtml(formatInr(order.subtotal))}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;color:#615850;">
        <span>Shipping</span><span style="font-family:monospace;">${order.shippingFee === 0 ? 'Free' : escapeHtml(formatInr(order.shippingFee))}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding:10px 0 0;margin-top:6px;border-top:2px solid #181411;font-weight:700;font-size:16px;">
        <span>Total Paid / Due</span><span style="font-family:monospace;">${escapeHtml(formatInr(order.total))}</span>
      </div>
    </div>
    <p style="margin-top:28px;padding-top:16px;border-top:1px solid #eae2d6;font-size:11px;color:#5c534b;">
      Sealed direct goods (non-returnable final sale; ${safeSupport}). Prices shown in INR are inclusive of applicable taxes with zero hidden fees. To opt out of promotional emails or request data deletion, open the store footer links (#/legal/unsubscribe or #/legal/delete-data).
    </p>
  </div>
</body>
</html>`;
}

export function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportProductsCsv(products: Product[]): string {
  const header = [
    'CategoryId',
    'SKU',
    'Name',
    'Description',
    'BeforeDiscountMRP_INR',
    'OfferPrice_INR',
    'Stock',
    'PrimarySize',
    'Sizes',
    'IsActive',
  ].join(',');
  const rows = products.map((p) =>
    [
      escapeCsvCell(p.categoryId),
      escapeCsvCell(p.sku),
      escapeCsvCell(p.name),
      escapeCsvCell(p.description),
      escapeCsvCell(p.originalPrice ?? ''),
      escapeCsvCell(p.price),
      escapeCsvCell(p.stock),
      escapeCsvCell(p.unitLabel),
      escapeCsvCell(p.packOptions.join(' | ')),
      escapeCsvCell(p.isActive ? 'true' : 'false'),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function exportOrdersCsv(orders: OrderRecord[]): string {
  const header = [
    'OrderNumber',
    'DateISO',
    'CustomerName',
    'Email',
    'Phone',
    'ShippingAddress',
    'PinCode',
    'PaymentMethod',
    'ItemCount',
    'Items',
    'SubtotalINR',
    'ShippingINR',
    'TotalINR',
    'Status',
  ].join(',');
  const rows = orders.map((o) =>
    [
      escapeCsvCell(o.orderNumber),
      escapeCsvCell(o.createdAtIso),
      escapeCsvCell(o.customerName),
      escapeCsvCell(o.customerEmail),
      escapeCsvCell(o.customerPhone),
      escapeCsvCell(o.shippingAddress),
      escapeCsvCell(o.postalCode),
      escapeCsvCell(o.paymentMethod),
      escapeCsvCell(o.itemCount),
      escapeCsvCell(o.itemSummaries.join(' ; ')),
      escapeCsvCell(o.subtotal),
      escapeCsvCell(o.shippingFee),
      escapeCsvCell(o.total),
      escapeCsvCell(o.status),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildProductTemplateCsv(): string {
  const header = [
    'CategoryId',
    'SKU',
    'Name',
    'Description',
    'BeforeDiscountMRP_INR',
    'OfferPrice_INR',
    'Stock',
    'PrimarySize',
    'Sizes',
    'IsActive',
  ].join(',');
  const sample1 = [
    'pet-care',
    '',
    'Himalayan Salmon Dog Kibble',
    'High-protein cold-pressed adult dog nutrition sealed in moisture-lock pack.',
    '899',
    '649',
    '40',
    '2 kg',
    '1 kg | 2 kg | 5 kg',
    'true',
  ]
    .map(escapeCsvCell)
    .join(',');
  const sample2 = [
    'electronic-accessories',
    '',
    '65W Dual-Port GaN Fast Charger',
    'Compact USB-C PD charger with surge protection for laptops and phones.',
    '2499',
    '1799',
    '25',
    '1 Unit',
    '1 Unit | Pack of 2',
    'true',
  ]
    .map(escapeCsvCell)
    .join(',');
  return [header, sample1, sample2].join('\n');
}

const VALID_CATEGORY_SET = new Set<CategoryId>([
  'health-personal-care',
  'food-beverages',
  'home-kitchen',
  'beauty-grooming',
  'baby-kids',
  'stationery-office',
  'electronic-accessories',
  'fashion-accessories',
  'sports-fitness',
  'pet-care',
]);

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((v) => v.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((v) => v.trim().length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function parseProductsCsv(
  csvText: string,
  existingProducts: Product[],
  suggestSku: (cat: CategoryId, current: Product[]) => string
): { products: Product[]; errors: string[] } {
  const rows = parseCsvRows((csvText || '').trim());
  if (rows.length < 2) {
    return {
      products: [],
      errors: ['CSV must include a header row and at least 1 product row.'],
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idxOf = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => h === n.toLowerCase()));

  const catIdx = idxOf(['categoryid', 'category']);
  const skuIdx = idxOf(['sku']);
  const nameIdx = idxOf(['name', 'productname']);
  const descIdx = idxOf(['description', 'desc']);
  const mrpIdx = idxOf(['beforediscountmrp_inr', 'originalprice', 'mrp']);
  const priceIdx = idxOf(['offerprice_inr', 'price', 'sellingprice']);
  const stockIdx = idxOf(['stock', 'quantity']);
  const unitIdx = idxOf(['primarysize', 'unitlabel', 'size']);
  const sizesIdx = idxOf(['sizes', 'packoptions']);
  const activeIdx = idxOf(['isactive', 'active']);

  if (catIdx < 0 || nameIdx < 0 || descIdx < 0 || priceIdx < 0 || stockIdx < 0) {
    return {
      products: [],
      errors: [
        'Missing required CSV columns: CategoryId, Name, Description, OfferPrice_INR, Stock.',
      ],
    };
  }

  const created: Product[] = [];
  const errors: string[] = [];
  const workingList = [...existingProducts];

  for (let r = 1; r < rows.length && created.length < 50; r += 1) {
    const cols = rows[r];
    const rowLabel = `Row ${r + 1}`;
    const rawCat = (cols[catIdx] || '').trim().toLowerCase() as CategoryId;
    if (!VALID_CATEGORY_SET.has(rawCat)) {
      errors.push(`${rowLabel}: Unknown category "${cols[catIdx] || ''}".`);
      continue;
    }

    const rawName = (cols[nameIdx] || '').trim();
    const rawDesc = (cols[descIdx] || '').trim();
    const price = Number((cols[priceIdx] || '').trim());
    const stock = Number((cols[stockIdx] || '').trim());
    const rawMrp = mrpIdx >= 0 ? (cols[mrpIdx] || '').trim() : '';
    const originalPrice = rawMrp ? Number(rawMrp) : undefined;
    const rawSizes = sizesIdx >= 0 ? (cols[sizesIdx] || '').trim() : '';
    const packOptions = rawSizes
      ? rawSizes
          .split(/[|;]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10)
      : [(unitIdx >= 0 && cols[unitIdx]?.trim()) || 'Standard'];
    const unitLabel =
      (unitIdx >= 0 && cols[unitIdx]?.trim()) || packOptions[0] || 'Standard';

    let sku = skuIdx >= 0 ? (cols[skuIdx] || '').trim().toUpperCase() : '';
    const duplicateSku =
      !sku || workingList.some((p) => p.sku.toUpperCase() === sku);
    if (duplicateSku) {
      sku = suggestSku(rawCat, workingList);
    }

    const validationErr = validateProductMutation({
      sku,
      name: rawName,
      description: rawDesc,
      price,
      originalPrice,
      stock,
      packOptions,
    });
    if (validationErr) {
      errors.push(`${rowLabel} (${rawName || sku}): ${validationErr}`);
      continue;
    }

    const isActiveRaw = activeIdx >= 0 ? (cols[activeIdx] || '').trim().toLowerCase() : 'true';
    const isActive = isActiveRaw !== 'false' && isActiveRaw !== '0' && isActiveRaw !== 'hidden';
    const id = `${sku.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}-${Date.now().toString(36)}-${r}`;

    const prod: Product = {
      id,
      sku,
      name: rawName,
      categoryId: rawCat,
      description: rawDesc,
      price: Math.round(price * 100) / 100,
      ...(originalPrice && originalPrice > price
        ? { originalPrice: Math.round(originalPrice * 100) / 100 }
        : {}),
      stock: Math.round(stock),
      packOptions,
      unitLabel,
      isActive,
      nonReturnable: true,
      featured: false,
      popularity: 100,
    };
    created.push(prod);
    workingList.push(prod);
  }

  return { products: created, errors };
}

export interface DetailedSellerAnalytics {
  totalInventoryValue: number;
  averageOrderValue: number;
  onlineDoorstepOrderCount: number;
  codOrderCount: number;
  lowStockProducts: Product[];
  outOfStockProducts: Product[];
  categoryBreakdown: { categoryId: CategoryId; count: number; totalStock: number }[];
}

export function computeDetailedSellerAnalytics(
  products: Product[],
  orders: OrderRecord[]
): DetailedSellerAnalytics {
  const totalInventoryValue = Math.round(
    products.reduce((sum, p) => sum + p.price * Math.max(0, p.stock), 0)
  );
  const nonCancelled = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = nonCancelled.reduce((sum, o) => sum + o.total, 0);
  const averageOrderValue =
    nonCancelled.length > 0 ? Math.round(totalRevenue / nonCancelled.length) : 0;
  const onlineDoorstepOrderCount = nonCancelled.filter(
    (o) => o.paymentMethod === 'online_doorstep'
  ).length;
  const codOrderCount = nonCancelled.filter((o) => o.paymentMethod === 'cod').length;
  const outOfStockProducts = products.filter((p) => p.stock <= 0);
  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= 10);

  const catMap = new Map<CategoryId, { count: number; totalStock: number }>();
  for (const p of products) {
    const cur = catMap.get(p.categoryId) || { count: 0, totalStock: 0 };
    cur.count += 1;
    cur.totalStock += Math.max(0, p.stock);
    catMap.set(p.categoryId, cur);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([categoryId, data]) => ({ categoryId, ...data }))
    .sort((a, b) => b.count - a.count);

  return {
    totalInventoryValue,
    averageOrderValue,
    onlineDoorstepOrderCount,
    codOrderCount,
    lowStockProducts,
    outOfStockProducts,
    categoryBreakdown,
  };
}

