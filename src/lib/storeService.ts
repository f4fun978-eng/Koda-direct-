import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  OrderRecord,
  OrderStatus,
  Product,
  SavedCustomerAddress,
  StoreSettings,
} from '../types/store';
import { DEPARTMENT_IMAGES } from '../data/catalog';
import { sanitizeStoreSettings } from '../utils/storeLogic';

const LOCAL_CART_KEY = 'kova_direct_cart_v2';
const LOCAL_ORDERS_KEY = 'kova_direct_orders_v2';
const LOCAL_PRODUCTS_KEY = 'kova_direct_seller_products_v2';
const LOCAL_ADDRESS_KEY = 'kova_direct_saved_address_v2';
const LOCAL_SETTINGS_KEY = 'kova_direct_store_settings_v1';
const LOCAL_WISHLIST_KEY = 'kova_direct_wishlist_v1';
const LOCAL_PINCODE_KEY = 'kova_direct_pincode_v1';

export function loadLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveLocalJson<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export const STORAGE_KEYS = {
  CART: LOCAL_CART_KEY,
  ORDERS: LOCAL_ORDERS_KEY,
  PRODUCTS: LOCAL_PRODUCTS_KEY,
  ADDRESS: LOCAL_ADDRESS_KEY,
  SETTINGS: LOCAL_SETTINGS_KEY,
  WISHLIST: LOCAL_WISHLIST_KEY,
  PINCODE: LOCAL_PINCODE_KEY,
};

export async function ensureUserProfile(user: User): Promise<SavedCustomerAddress | null> {
  if (!user.email) return null;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: (user.displayName || user.email.split('@')[0] || 'Customer').slice(0, 100),
        email: user.email.slice(0, 160),
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return null;
    }
    const data = snap.data();
    if (data.defaultAddress && data.postalCode) {
      return {
        customerName: String(data.displayName || user.displayName || ''),
        customerEmail: String(data.email || user.email || ''),
        customerPhone: String(data.phone || ''),
        shippingAddress: String(data.defaultAddress || ''),
        postalCode: String(data.postalCode || ''),
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function saveUserSavedAddress(
  user: User,
  address: SavedCustomerAddress
): Promise<void> {
  if (!user.email) return;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: address.customerName.trim().slice(0, 100) || 'Customer',
        email: user.email.slice(0, 160),
        phone: address.customerPhone.trim().slice(0, 24),
        defaultAddress: address.shippingAddress.trim().slice(0, 240),
        postalCode: address.postalCode.trim().slice(0, 16),
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: address.customerName.trim().slice(0, 100) || 'Customer',
        phone: address.customerPhone.trim().slice(0, 24),
        defaultAddress: address.shippingAddress.trim().slice(0, 240),
        postalCode: address.postalCode.trim().slice(0, 16),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function fetchCloudProducts(isAdmin: boolean): Promise<Product[]> {
  const path = 'products';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('isActive', '==', true), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const customImage = typeof data.imageUrl === 'string' && data.imageUrl.trim() ? data.imageUrl.trim() : undefined;
      const customImages = Array.isArray(data.images)
        ? data.images
            .map((u) => (typeof u === 'string' ? u.trim() : ''))
            .filter((u) => u.length > 0 && u.length <= 120000)
            .slice(0, 5)
        : [];
      const primaryImage =
        customImages[0] ||
        customImage ||
        DEPARTMENT_IMAGES[data.categoryId as keyof typeof DEPARTMENT_IMAGES];
      const parsedPrice = Number(data.price);
      const parsedOriginal =
        typeof data.originalPrice === 'number' && Number.isFinite(data.originalPrice) && data.originalPrice >= parsedPrice
          ? data.originalPrice
          : undefined;
      const parsedPackOptions = Array.isArray(data.packOptions)
        ? data.packOptions
            .map((s) => String(s).trim())
            .filter((s) => s.length > 0 && s.length <= 40)
            .slice(0, 10)
        : [];
      const resolvedUnitLabel =
        typeof data.unitLabel === 'string' && data.unitLabel.trim()
          ? data.unitLabel
          : parsedPackOptions[0] || 'Standard Pack';
      return {
        id: d.id,
        sku: String(data.sku),
        name: String(data.name),
        categoryId: data.categoryId,
        description: String(data.description),
        price: parsedPrice,
        originalPrice: parsedOriginal,
        stock: Number(data.stock),
        unitLabel: resolvedUnitLabel,
        packOptions:
          parsedPackOptions.length > 0
            ? parsedPackOptions
            : ['Standard', 'Value Pack (×2)', 'Bulk Case (×4)'],
        isActive: Boolean(data.isActive),
        nonReturnable: true as const,
        featured: typeof data.featured === 'boolean' ? data.featured : undefined,
        popularity: typeof data.popularity === 'number' ? data.popularity : undefined,
        image: primaryImage,
        images: customImages.length > 0 ? customImages : primaryImage ? [primaryImage] : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudProduct(product: Product): Promise<void> {
  const docId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const ref = doc(db, 'products', docId);
  const cleanUnit = (product.unitLabel || 'Standard Pack').trim().slice(0, 60);
  const cleanImages = (Array.isArray(product.images) ? product.images : [])
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => u.length > 0 && u.length <= 120000)
    .slice(0, 5);
  const cleanImage = cleanImages[0] || product.image?.trim().slice(0, 120000);
  const cleanPrice = Number(product.price);
  const cleanOriginal =
    typeof product.originalPrice === 'number' &&
    Number.isFinite(product.originalPrice) &&
    product.originalPrice >= cleanPrice
      ? Number(product.originalPrice)
      : undefined;
  const cleanPackOptions = Array.from(
    new Set(
      (product.packOptions || [])
        .map((s) => String(s).trim().slice(0, 40))
        .filter((s) => s.length > 0)
    )
  ).slice(0, 10);
  const finalPackOptions =
    cleanPackOptions.length > 0 ? cleanPackOptions : [cleanUnit.slice(0, 40) || 'Standard'];
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const payload: Record<string, unknown> = {
        name: product.name.trim().slice(0, 120),
        categoryId: product.categoryId,
        description: product.description.trim().slice(0, 500),
        price: cleanPrice,
        originalPrice: cleanOriginal !== undefined ? cleanOriginal : deleteField(),
        stock: Math.round(Number(product.stock)),
        isActive: Boolean(product.isActive),
        unitLabel: cleanUnit,
        packOptions: finalPackOptions,
        updatedAt: serverTimestamp(),
      };
      if (cleanImage) payload.imageUrl = cleanImage;
      if (cleanImages.length > 0) payload.images = cleanImages;
      await updateDoc(ref, payload);
    } else {
      const payload: Record<string, unknown> = {
        sku: product.sku.trim().toUpperCase().slice(0, 32),
        name: product.name.trim().slice(0, 120),
        categoryId: product.categoryId,
        description: product.description.trim().slice(0, 500),
        price: cleanPrice,
        stock: Math.round(Number(product.stock)),
        isActive: Boolean(product.isActive),
        nonReturnable: true,
        unitLabel: cleanUnit,
        packOptions: finalPackOptions,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanOriginal !== undefined) payload.originalPrice = cleanOriginal;
      if (cleanImage) payload.imageUrl = cleanImage;
      if (cleanImages.length > 0) payload.images = cleanImages;
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${docId}`);
  }
}

export async function deleteCloudProduct(productId: string): Promise<void> {
  const docId = productId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const ref = doc(db, 'products', docId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${docId}`);
  }
}

export async function fetchCloudOrders(uid: string, isAdmin: boolean): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAtIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return {
        id: d.id,
        orderNumber: String(data.orderNumber),
        userId: String(data.userId),
        customerName: String(data.customerName),
        customerEmail: String(data.customerEmail),
        customerPhone: String(data.customerPhone),
        shippingAddress: String(data.shippingAddress),
        postalCode: String(data.postalCode),
        paymentMethod: data.paymentMethod === 'cod' ? 'cod' : 'online_doorstep',
        acceptedFinalSale: true as const,
        itemSummaries: Array.isArray(data.itemSummaries) ? data.itemSummaries.map(String) : [],
        itemCount: Number(data.itemCount),
        subtotal: Number(data.subtotal),
        shippingFee: Number(data.shippingFee),
        total: Number(data.total),
        status: data.status as OrderStatus,
        createdAtIso,
        source: 'cloud' as const,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudOrder(order: OrderRecord): Promise<void> {
  const docId = order.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const ref = doc(db, 'orders', docId);
  try {
    await setDoc(ref, {
      orderNumber: order.orderNumber.slice(0, 32),
      userId: order.userId.slice(0, 128),
      customerName: order.customerName.trim().slice(0, 100),
      customerEmail: order.customerEmail.trim().slice(0, 160),
      customerPhone: order.customerPhone.trim().slice(0, 24),
      shippingAddress: order.shippingAddress.trim().slice(0, 240),
      postalCode: order.postalCode.trim().slice(0, 16),
      paymentMethod: order.paymentMethod,
      acceptedFinalSale: true,
      itemSummaries: order.itemSummaries.slice(0, 30),
      itemCount: Math.max(1, Math.min(500, Math.round(order.itemCount))),
      subtotal: Number(order.subtotal),
      shippingFee: Number(order.shippingFee),
      total: Number(order.total),
      status: 'confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${docId}`);
  }
}

export async function updateCloudOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const docId = orderId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const ref = doc(db, 'orders', docId);
  try {
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${docId}`);
  }
}

export async function deleteCloudOrder(orderId: string): Promise<void> {
  const docId = orderId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const ref = doc(db, 'orders', docId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${docId}`);
  }
}

export async function fetchCloudStoreSettings(): Promise<StoreSettings | null> {
  const ref = doc(db, 'storeSettings', 'default');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeStoreSettings({
      storeName: data.storeName,
      storeTagline: data.storeTagline,
      heroEyebrow: data.heroEyebrow,
      heroHeadline: data.heroHeadline,
      heroSubheadline: data.heroSubheadline,
      heroCtaLabel: data.heroCtaLabel,
      primaryColor: data.primaryColor,
      secondaryColor: data.secondaryColor,
      showAnnouncement: data.showAnnouncement,
      announcementText: data.announcementText,
      freeShippingThreshold: data.freeShippingThreshold,
      standardShippingFee: data.standardShippingFee,
      supportContact: data.supportContact,
      footerTagline: data.footerTagline,
      backdropStyle: data.backdropStyle,
      show3DShowroom: data.show3DShowroom,
      logoUrl: data.logoUrl,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'storeSettings/default');
  }
}

export async function saveCloudStoreSettings(settings: StoreSettings): Promise<void> {
  const ref = doc(db, 'storeSettings', 'default');
  const clean = sanitizeStoreSettings(settings);
  try {
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      storeName: clean.storeName,
      storeTagline: clean.storeTagline,
      heroEyebrow: clean.heroEyebrow,
      heroHeadline: clean.heroHeadline,
      heroSubheadline: clean.heroSubheadline,
      heroCtaLabel: clean.heroCtaLabel,
      primaryColor: clean.primaryColor,
      secondaryColor: clean.secondaryColor,
      showAnnouncement: clean.showAnnouncement,
      announcementText: clean.announcementText,
      freeShippingThreshold: clean.freeShippingThreshold,
      standardShippingFee: clean.standardShippingFee,
      supportContact: clean.supportContact,
      footerTagline: clean.footerTagline,
      backdropStyle: clean.backdropStyle,
      show3DShowroom: clean.show3DShowroom,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      payload.logoUrl = clean.logoUrl ? clean.logoUrl : deleteField();
      await updateDoc(ref, payload);
    } else {
      if (clean.logoUrl) payload.logoUrl = clean.logoUrl;
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeSettings/default');
  }
}
