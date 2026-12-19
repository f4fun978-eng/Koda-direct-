import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Grid2x2,
  Lock,
  LogOut,
  Moon,
  Package,
  Plus,
  Shield,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import {
  DEPARTMENTS,
  INITIAL_PRODUCTS,
  SAMPLE_CATALOG_PRODUCTS,
  getDepartmentById,
} from './data/catalog';
import type {
  CartItem,
  CategoryId,
  CheckoutInput,
  CookiePreferences,
  LegalSectionId,
  OrderRecord,
  OrderStatus,
  PopularityFilter,
  Product,
  SavedCustomerAddress,
  SortOption,
  StoreSettings,
  StoreView,
} from './types/store';
import {
  DEFAULT_STORE_SETTINGS,
  addCartItem,
  buildOrderItemSummaries,
  buildProductHash,
  calculateCartSummary,
  computePackPrice,
  createBuyNowItem,
  darkenHexColor,
  extractSavedAddress,
  filterAndSortProducts,
  formatInr,
  generateOrderNumber,
  getCatalogPriceBounds,
  isSellerAccount,
  parseProductHash,
  removeCartItem,
  removeProductFromCart,
  sanitizeStoreSettings,
  updateCartItemQty,
} from './utils/storeLogic';
import {
  ADMIN_EMAIL,
  auth,
  formatAuthError,
  signInWithGoogle,
  signOutAccount,
} from './lib/firebase';
import {
  STORAGE_KEYS,
  createCloudOrder,
  deleteCloudOrder,
  deleteCloudProduct,
  ensureUserProfile,
  fetchCloudOrders,
  fetchCloudProducts,
  fetchCloudStoreSettings,
  loadLocalJson,
  saveCloudProduct,
  saveCloudStoreSettings,
  saveLocalJson,
  saveUserSavedAddress,
  updateCloudOrderStatus,
} from './lib/storeService';
import { ProductShowroom3D } from './components/ProductShowroom3D';
import { CatalogBrowser } from './components/CatalogBrowser';
import { ProductDetailPage } from './components/ProductDetailPage';
import { CartDrawer } from './components/CartDrawer';
import { OrdersView } from './components/OrdersView';
import { SellerStudioView } from './components/SellerStudioView';
import { AuthModal } from './components/AuthModal';
import { ProductVisual } from './components/ProductVisual';
import { StoreBackdrop } from './components/StoreBackdrop';
import { LegalHubView } from './components/LegalHubView';
import { SupportView } from './components/SupportView';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { isSupportHash } from './utils/support';
import {
  COOKIE_CONSENT_KEY,
  DEFAULT_COOKIE_PREFERENCES,
  DELETION_REQUEST_KEY,
  EMAIL_PREFS_KEY,
  buildLegalHash,
  parseLegalHash,
  sanitizeCookiePreferences,
} from './utils/compliance';

const PAGE_SIZE = 18;
const THEME_STORAGE_KEY = 'kova_direct_theme_v1';

function isSellerHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.toLowerCase().startsWith('#/seller');
}

function isCatalogHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.toLowerCase().startsWith('#/catalog');
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage restrictions
  }
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function mergeProducts(base: Product[], overrides: Product[]): Product[] {
  const map = new Map<string, Product>();
  base.forEach((p) => map.set(p.id, p));
  overrides.forEach((override) => {
    const existing = map.get(override.id);
    map.set(override.id, existing ? { ...existing, ...override } : override);
  });
  return Array.from(map.values());
}

function getInitialRoute(): {
  view: StoreView;
  productId: string | null;
  legalSection: LegalSectionId;
} {
  if (typeof window === 'undefined') {
    return { view: 'storefront', productId: null, legalSection: 'privacy' };
  }
  if (isSellerHash()) return { view: 'seller', productId: null, legalSection: 'privacy' };
  if (isCatalogHash()) return { view: 'catalog', productId: null, legalSection: 'privacy' };
  if (isSupportHash(window.location.hash)) {
    return { view: 'support', productId: null, legalSection: 'privacy' };
  }
  const legalSec = parseLegalHash(window.location.hash);
  if (legalSec) return { view: 'legal', productId: null, legalSection: legalSec };
  const pid = parseProductHash(window.location.hash);
  if (pid) return { view: 'product', productId: pid, legalSection: 'privacy' };
  return { view: 'storefront', productId: null, legalSection: 'privacy' };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [view, setView] = useState<StoreView>(initialRoute.view);
  const [legalSection, setLegalSection] = useState<LegalSectionId>(initialRoute.legalSection);
  const [previousView, setPreviousView] = useState<'storefront' | 'catalog'>('catalog');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sellerGateError, setSellerGateError] = useState<string | null>(null);
  const [sellerGateBusy, setSellerGateBusy] = useState(false);

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = loadLocalJson<Product[]>(STORAGE_KEYS.PRODUCTS, []);
    return mergeProducts(INITIAL_PRODUCTS, saved);
  });
  const [cart, setCart] = useState<CartItem[]>(() =>
    loadLocalJson<CartItem[]>(STORAGE_KEYS.CART, [])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadLocalJson<OrderRecord[]>(STORAGE_KEYS.ORDERS, [])
  );
  const [savedAddress, setSavedAddress] = useState<SavedCustomerAddress | null>(() =>
    loadLocalJson<SavedCustomerAddress | null>(STORAGE_KEYS.ADDRESS, null)
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    sanitizeStoreSettings(
      loadLocalJson<Partial<StoreSettings> | null>(STORAGE_KEYS.SETTINGS, null)
    )
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadLocalJson<string[]>(STORAGE_KEYS.WISHLIST, [])
  );
  const [savedPincode, setSavedPincode] = useState<string>(() =>
    loadLocalJson<string>(STORAGE_KEYS.PINCODE, '')
  );

  const [showcaseCategory, setShowcaseCategory] = useState<CategoryId>('electronic-accessories');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [sellerTargetCategory, setSellerTargetCategory] = useState<CategoryId | undefined>(
    undefined
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [popularityFilter, setPopularityFilter] = useState<PopularityFilter>('all');
  const [minPrice, setMinPrice] = useState<number | undefined>(undefined);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const [activeProductId, setActiveProductId] = useState<string | null>(initialRoute.productId);
  const [directBuyItem, setDirectBuyItem] = useState<CartItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [addedToastId, setAddedToastId] = useState<string | null>(null);
  const [cookiePreferences, setCookiePreferences] = useState<CookiePreferences>(() =>
    sanitizeCookiePreferences(
      loadLocalJson<Partial<CookiePreferences> | null>(COOKIE_CONSENT_KEY, null)
    )
  );
  const [cookieBannerManualOpen, setCookieBannerManualOpen] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    try {
      await installPromptEvent.userChoice;
    } catch {
      // ignore dismissed choice errors
    }
    setInstallPromptEvent(null);
  };

  const categoriesSectionRef = useRef<HTMLElement | null>(null);

  const isAdmin = isSellerAccount(user?.email, user?.emailVerified, ADMIN_EMAIL);

  // Sync Day / Dark mode with <html class="dark"> and localStorage
  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage restrictions
    }
  }, [theme]);

  // Sync live brand palette variables, SEO meta tags, and Schema.org JSON-LD
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', storeSettings.primaryColor);
    root.style.setProperty('--brand-primary-hover', darkenHexColor(storeSettings.primaryColor, 0.16));
    root.style.setProperty('--brand-secondary', storeSettings.secondaryColor);

    const activeProd =
      view === 'product' && activeProductId
        ? products.find((p) => p.id === activeProductId)
        : undefined;

    const titleText = activeProd
      ? `${activeProd.name} (${formatInr(activeProd.price)}) — ${storeSettings.storeName}`
      : storeSettings.storeTagline
        ? `${storeSettings.storeName} — ${storeSettings.storeTagline}`
        : storeSettings.storeName;
    document.title = titleText;

    const descText = activeProd
      ? `${activeProd.description} Available at ${storeSettings.storeName} for ${formatInr(activeProd.price)}.`
      : storeSettings.heroSubheadline;

    const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
      const el = document.querySelector(`meta[${attr}="${key}"]`);
      if (el) el.setAttribute('content', value);
    };
    setMeta('name', 'description', descText);
    setMeta('property', 'og:title', titleText);
    setMeta('property', 'og:description', descText);

    const ldPayload = activeProd
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: activeProd.name,
          sku: activeProd.sku,
          description: activeProd.description,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: String(activeProd.price),
            availability:
              activeProd.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Store',
          name: storeSettings.storeName,
          description: storeSettings.heroSubheadline,
          currenciesAccepted: 'INR',
        };

    let ldScript = document.getElementById('kova-jsonld') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'kova-jsonld';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(ldPayload);
  }, [
    storeSettings.primaryColor,
    storeSettings.secondaryColor,
    storeSettings.storeName,
    storeSettings.storeTagline,
    storeSettings.heroSubheadline,
    view,
    activeProductId,
    products,
  ]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
      saveLocalJson(STORAGE_KEYS.WISHLIST, next);
      return next;
    });
  };

  const handleSavePincode = (pin: string) => {
    setSavedPincode(pin);
    saveLocalJson(STORAGE_KEYS.PINCODE, pin);
  };

  // Sync Seller Portal (#/seller), Catalog (#/catalog) & Product Page (#/product/<id>) with hash navigation
  useEffect(() => {
    const onHashChange = () => {
      setCartOpen(false);
      setDirectBuyItem(null);
      if (isSellerHash()) {
        setView('seller');
        return;
      }
      if (isCatalogHash()) {
        setActiveProductId(null);
        setView('catalog');
        return;
      }
      if (isSupportHash(window.location.hash)) {
        setActiveProductId(null);
        setView('support');
        return;
      }
      const nextLegal = parseLegalHash(window.location.hash);
      if (nextLegal) {
        setActiveProductId(null);
        setLegalSection(nextLegal);
        setView('legal');
        return;
      }
      const pid = parseProductHash(window.location.hash);
      if (pid) {
        setActiveProductId(pid);
        setView('product');
        return;
      }
      setActiveProductId(null);
      setView((cur) =>
        cur === 'seller' ||
        cur === 'product' ||
        cur === 'catalog' ||
        cur === 'legal' ||
        cur === 'support'
          ? 'storefront'
          : cur
      );
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const clearRouteHash = () => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleSelectShowcaseCategory = useCallback((id: CategoryId) => {
    startTransition(() => {
      setShowcaseCategory(id);
    });
  }, []);

  const navigateStoreView = (next: 'storefront' | 'catalog' | 'orders' | 'support') => {
    setActiveProductId(null);
    setView(next);
    if (next === 'catalog') {
      if (window.location.hash !== '#/catalog') {
        window.location.hash = '#/catalog';
      }
    } else if (next === 'support') {
      if (window.location.hash !== '#/support') {
        window.location.hash = '#/support';
      }
    } else {
      clearRouteHash();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openProductPage = (product: Product) => {
    if (view === 'storefront' || view === 'catalog') {
      setPreviousView(view);
    }
    setActiveProductId(product.id);
    startTransition(() => {
      setShowcaseCategory(product.categoryId);
    });
    setView('product');
    const nextHash = buildProductHash(product.id);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const returnFromProductPage = () => {
    setActiveProductId(null);
    setView(previousView);
    if (previousView === 'catalog') {
      if (window.location.hash !== '#/catalog') {
        window.location.hash = '#/catalog';
      }
    } else {
      clearRouteHash();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openSellerPortal = (categoryId?: CategoryId) => {
    setSellerTargetCategory(categoryId);
    setView('seller');
    if (window.location.hash !== '#/seller') {
      window.location.hash = '#/seller';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const returnToStorefront = () => {
    setActiveProductId(null);
    setView('storefront');
    clearRouteHash();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateLegalSection = (section: LegalSectionId) => {
    setActiveProductId(null);
    setLegalSection(section);
    setView('legal');
    const nextHash = buildLegalHash(section);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSaveCookiePreferences = (next: CookiePreferences) => {
    const clean = sanitizeCookiePreferences(next);
    setCookiePreferences(clean);
    saveLocalJson(COOKIE_CONSENT_KEY, clean);
    setCookieBannerManualOpen(false);
  };

  const handleClearAllLocalData = () => {
    setCart([]);
    setOrders([]);
    setSavedAddress(null);
    setWishlistIds([]);
    setSavedPincode('');
    setCookiePreferences({ ...DEFAULT_COOKIE_PREFERENCES });
    setCookieBannerManualOpen(false);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.CART);
      window.localStorage.removeItem(STORAGE_KEYS.ORDERS);
      window.localStorage.removeItem(STORAGE_KEYS.ADDRESS);
      window.localStorage.removeItem(STORAGE_KEYS.WISHLIST);
      window.localStorage.removeItem(STORAGE_KEYS.PINCODE);
      window.localStorage.removeItem(COOKIE_CONSENT_KEY);
      window.localStorage.removeItem(EMAIL_PREFS_KEY);
      window.localStorage.removeItem(DELETION_REQUEST_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const clearLocalPiiSession = () => {
    setOrders([]);
    setSavedAddress(null);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.ORDERS);
      window.localStorage.removeItem(STORAGE_KEYS.ADDRESS);
    } catch {
      // ignore storage errors
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    clearLocalPiiSession();
  };

  // Persist local cart
  useEffect(() => {
    saveLocalJson(STORAGE_KEYS.CART, cart);
  }, [cart]);

  // Auth readiness gate & profile / saved address hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setSellerGateError(null);
      if (nextUser) {
        void ensureUserProfile(nextUser)
          .then((cloudAddr) => {
            if (cloudAddr) {
              setSavedAddress(cloudAddr);
              saveLocalJson(STORAGE_KEYS.ADDRESS, cloudAddr);
            }
          })
          .catch(() => {});
      }
    });
    return unsub;
  }, []);

  // Load cloud store settings, products & orders once auth is ready
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    void fetchCloudStoreSettings()
      .then((cloudSettings) => {
        if (cancelled || !cloudSettings) return;
        setStoreSettings(cloudSettings);
        saveLocalJson(STORAGE_KEYS.SETTINGS, cloudSettings);
      })
      .catch(() => {
        // Fallback smoothly to local settings if offline
      });

    void fetchCloudProducts(isAdmin)
      .then((cloudProducts) => {
        if (cancelled) return;
        if (cloudProducts.length > 0 || isAdmin) {
          setProducts(cloudProducts);
          saveLocalJson(STORAGE_KEYS.PRODUCTS, cloudProducts);
        }
      })
      .catch(() => {
        // Fallback smoothly to local catalog if offline
      });

    if (user) {
      void fetchCloudOrders(user.uid, isAdmin)
        .then((cloudOrders) => {
          if (cancelled) return;
          setOrders((prev) => {
            const byId = new Map<string, OrderRecord>();
            prev.forEach((o) => byId.set(o.id, o));
            cloudOrders.forEach((o) => byId.set(o.id, o));
            return Array.from(byId.values()).sort((a, b) =>
              b.createdAtIso.localeCompare(a.createdAtIso)
            );
          });
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAdmin]);

  const shippingConfig = useMemo(
    () => ({
      freeShippingThreshold: storeSettings.freeShippingThreshold,
      standardShippingFee: storeSettings.standardShippingFee,
    }),
    [storeSettings.freeShippingThreshold, storeSettings.standardShippingFee]
  );

  const cartSummary = useMemo(
    () => calculateCartSummary(cart, shippingConfig),
    [cart, shippingConfig]
  );
  const priceBounds = useMemo(() => getCatalogPriceBounds(products), [products]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        categoryId: selectedCategory,
        searchQuery,
        sortBy,
        popularityFilter,
        minPrice,
        maxPrice,
        inStockOnly,
        onlyIds: savedOnly ? wishlistIds : undefined,
      }),
    [
      products,
      selectedCategory,
      searchQuery,
      sortBy,
      popularityFilter,
      minPrice,
      maxPrice,
      inStockOnly,
      savedOnly,
      wishlistIds,
    ]
  );

  const displayedProducts = filteredProducts.slice(0, visibleLimit);

  const countForCategory = (catId: CategoryId) =>
    products.filter((p) => p.isActive && p.categoryId === catId).length;

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setPopularityFilter('all');
    setMinPrice(undefined);
    setMaxPrice(undefined);
    setInStockOnly(false);
    setSavedOnly(false);
    setVisibleLimit(PAGE_SIZE);
  };

  const handleLoadSampleCatalog = () => {
    setProducts((prev) => {
      if (prev.length > 0) return prev;
      const next = [...SAMPLE_CATALOG_PRODUCTS];
      saveLocalJson(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });
  };

  const handleAddToCart = (product: Product, packOption?: string, quantity = 1) => {
    if (product.stock <= 0) return;
    const resolvedPack = packOption || product.packOptions[0] || product.unitLabel || 'Standard';
    const unitPrice = computePackPrice(product.price, resolvedPack);

    setCart((prev) =>
      addCartItem(
        prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          categoryId: product.categoryId,
          unitPrice,
          packOption: resolvedPack,
          quantity,
        },
        product.stock
      )
    );

    setAddedToastId(product.id);
    window.setTimeout(() => {
      setAddedToastId((cur) => (cur === product.id ? null : cur));
    }, 1100);
  };

  const handleUpdateQty = (productId: string, packOption: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    setCart((prev) =>
      updateCartItemQty(prev, productId, packOption, delta, prod?.stock ?? 999)
    );
  };

  const handleRemoveItem = (productId: string, packOption: string) => {
    setCart((prev) => removeCartItem(prev, productId, packOption));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleBuyNow = (product: Product, packOption?: string, quantity = 1) => {
    const item = createBuyNowItem(product, packOption, quantity);
    if (!item) return;
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setDirectBuyItem(item);
    setCartOpen(true);
  };

  const handleUpdateDirectBuyQty = (delta: number) => {
    setDirectBuyItem((prev) => {
      if (!prev) return null;
      const prod = products.find((p) => p.id === prev.productId);
      const maxStock = prod?.stock ?? 999;
      const nextQty = Math.max(1, Math.min(maxStock, prev.quantity + delta));
      return { ...prev, quantity: nextQty };
    });
  };

  const handleCloseCartDrawer = () => {
    setCartOpen(false);
    setDirectBuyItem(null);
  };

  const handlePlaceOrder = async (input: CheckoutInput): Promise<OrderRecord> => {
    if (!user) {
      setAuthOpen(true);
      throw new Error('Please sign in with your account before placing an order.');
    }

    const isDirect = Boolean(directBuyItem);
    const rawOrderItems = directBuyItem ? [directBuyItem] : cart;
    const orderItems = rawOrderItems.map((item) => {
      const liveProduct = products.find((p) => p.id === item.productId);
      if (!liveProduct) return item;
      const safeQty = Math.max(1, Math.min(Math.max(1, liveProduct.stock), Math.round(item.quantity)));
      const recomputedUnitPrice = computePackPrice(liveProduct.price, item.packOption);
      return {
        ...item,
        name: liveProduct.name,
        sku: liveProduct.sku,
        unitPrice: recomputedUnitPrice,
        quantity: safeQty,
      };
    });
    const summary = calculateCartSummary(orderItems, shippingConfig);
    const orderNumber = generateOrderNumber();
    const orderId = `${orderNumber.toLowerCase()}-${Date.now().toString(36)}`;
    const nextAddress = extractSavedAddress(input);

    // Remember customer delivery address for all future orders
    setSavedAddress(nextAddress);
    saveLocalJson(STORAGE_KEYS.ADDRESS, nextAddress);
    void saveUserSavedAddress(user, nextAddress).catch(() => {});

    const record: OrderRecord = {
      id: orderId,
      orderNumber,
      userId: user.uid,
      customerName: nextAddress.customerName,
      customerEmail: nextAddress.customerEmail,
      customerPhone: nextAddress.customerPhone,
      shippingAddress: nextAddress.shippingAddress,
      postalCode: nextAddress.postalCode,
      paymentMethod: input.paymentMethod,
      acceptedFinalSale: true,
      itemSummaries: buildOrderItemSummaries(orderItems),
      itemCount: summary.itemCount,
      subtotal: summary.subtotal,
      shippingFee: summary.shippingFee,
      total: summary.total,
      status: 'confirmed',
      createdAtIso: new Date().toISOString(),
      source: 'cloud',
    };

    try {
      await createCloudOrder(record);
    } catch {
      record.source = 'local';
    }

    // Deduct stock locally for immediate storefront feedback
    const purchasedCounts = new Map<string, number>();
    orderItems.forEach((item) => {
      purchasedCounts.set(
        item.productId,
        (purchasedCounts.get(item.productId) || 0) + item.quantity
      );
    });
    setProducts((prev) => {
      const next = prev.map((p) => {
        const bought = purchasedCounts.get(p.id);
        return bought ? { ...p, stock: Math.max(0, p.stock - bought) } : p;
      });
      saveLocalJson(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });

    setOrders((prev) => {
      const next = [record, ...prev];
      saveLocalJson(STORAGE_KEYS.ORDERS, next);
      return next;
    });
    // Only clear regular cart here; directBuyItem stays intact until the confirmation drawer closes
    if (!isDirect) {
      setCart([]);
    }
    return record;
  };

  const handleUpdateProduct = async (updated: Product) => {
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveLocalJson(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });
    if (isAdmin) {
      await saveCloudProduct(updated);
    }
  };

  const handleAddProduct = async (created: Product) => {
    setProducts((prev) => {
      const next = [created, ...prev];
      saveLocalJson(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });
    if (isAdmin) {
      await saveCloudProduct(created);
    }
  };

  const handleDeleteProduct = async (target: Product) => {
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== target.id);
      saveLocalJson(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });
    setCart((prev) => removeProductFromCart(prev, target.id));
    if (directBuyItem?.productId === target.id) {
      setDirectBuyItem(null);
      setCartOpen(false);
    }
    if (activeProductId === target.id) {
      setActiveProductId(null);
      setView(previousView);
      clearRouteHash();
    }
    if (isAdmin) {
      await deleteCloudProduct(target.id);
    }
  };

  const handleUpdateOrderStatus = async (order: OrderRecord, status: OrderStatus) => {
    if (order.source === 'cloud' && user) {
      await updateCloudOrderStatus(order.id, status);
    }
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === order.id ? { ...o, status } : o));
      saveLocalJson(STORAGE_KEYS.ORDERS, next);
      return next;
    });
  };

  const handleDeleteOrder = async (order: OrderRecord) => {
    if (order.source === 'cloud' && isAdmin) {
      await deleteCloudOrder(order.id);
    }
    setOrders((prev) => {
      const next = prev.filter((o) => o.id !== order.id);
      saveLocalJson(STORAGE_KEYS.ORDERS, next);
      return next;
    });
  };

  const handleSaveStoreSettings = async (next: StoreSettings) => {
    const clean = sanitizeStoreSettings(next);
    setStoreSettings(clean);
    saveLocalJson(STORAGE_KEYS.SETTINGS, clean);
    if (isAdmin) {
      await saveCloudStoreSettings(clean);
    }
  };

  const handleOpenCategory = useCallback((categoryId: CategoryId) => {
    setSelectedCategory(categoryId);
    startTransition(() => {
      setShowcaseCategory(categoryId);
    });
    setVisibleLimit(PAGE_SIZE);
    setActiveProductId(null);
    setView('catalog');
    if (window.location.hash !== '#/catalog') {
      window.location.hash = '#/catalog';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSellerQuickAdd = (categoryId: CategoryId) => {
    if (!isAdmin) return;
    openSellerPortal(categoryId);
  };

  const handleSellerGateGoogleSignIn = async () => {
    setSellerGateError(null);
    setSellerGateBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setSellerGateError(formatAuthError(err));
    } finally {
      setSellerGateBusy(false);
    }
  };

  // =========================================================================
  // SEPARATE STANDALONE SELLER PORTAL (#/seller)
  // Completely decoupled from customer storefront header, footer, bag & nav.
  // =========================================================================
  if (view === 'seller') {
    if (isAdmin) {
      return (
        <SellerStudioView
          products={products}
          orders={orders}
          storeSettings={storeSettings}
          user={user}
          isAdmin={isAdmin}
          theme={theme}
          initialCategory={sellerTargetCategory}
          onToggleTheme={toggleTheme}
          onBackToStore={returnToStorefront}
          onSignOut={async () => {
            await handleSignOut();
            returnToStorefront();
          }}
          onUpdateProduct={handleUpdateProduct}
          onAddProduct={handleAddProduct}
          onDeleteProduct={handleDeleteProduct}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onDeleteOrder={handleDeleteOrder}
          onSaveStoreSettings={handleSaveStoreSettings}
          onPreviewProduct={openProductPage}
        />
      );
    }

    // Standalone Private Seller Sign-In Gate when navigating directly to #/seller
    return (
      <div
        data-testid="seller-portal-gate"
        className="kova-seller-bg flex min-h-screen flex-col text-[#181411] transition-colors duration-200 dark:text-[#F4EFE6]"
      >
        <header className="border-b border-[#DDD6CA]/90 bg-[#F4F0E8]/96 dark:border-[#2C2823] dark:bg-[#11100E]/96">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#2F4F44] text-white">
                <Shield className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <p className="font-display text-base font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
                  {storeSettings.storeName} Seller Console
                </p>
                <p className="text-[11px] font-medium text-[#5C534B] dark:text-[#B8AFA4]">
                  Private Merchant Workspace
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="theme-toggle-btn"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#E5A93C]" />
                    <span className="hidden sm:inline">Day</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#524A43]" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={returnToStorefront}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Storefront</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-7 shadow-xl dark:border-[#2F2B26] dark:bg-[#191714]/95">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#2F4F44]/12 text-[#2F4F44] dark:bg-[#2F4F44]/30 dark:text-[#8CC6B0]">
              <Lock className="h-5 w-5" />
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
              Store Owner Sign-In
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#615850] dark:text-[#ABA196]">
              This standalone Seller Console is separate from the customer storefront. Sign in with the verified store owner Google account to manage products, auto-SKUs, uploads, and customer orders.
            </p>

            {user && !isAdmin && (
              <div className="mt-4 rounded-xl border border-[#E7C2B9] bg-[#FDF2EF] p-3.5 text-xs text-[#9E2A1B] dark:border-[#6A2E23] dark:bg-[#2E1915] dark:text-[#F3A192]">
                Signed in as <strong className="font-mono">{user.email}</strong>. Seller permissions are reserved for the verified store owner account.
              </div>
            )}

            {sellerGateError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#E7C2B9] bg-[#FDF2EF] p-3 text-xs text-[#9E2A1B] dark:border-[#6A2E23] dark:bg-[#2E1915] dark:text-[#F3A192]"
              >
                {sellerGateError}
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              {user && !isAdmin ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#181411] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#C2412D] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[#C2412D] dark:hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out & Switch Account</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={sellerGateBusy}
                    onClick={() => void handleSellerGateGoogleSignIn()}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2F4F44] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#233C33] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {sellerGateBusy ? 'Opening Google Sign-In...' : 'Continue with Store Owner Google'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
                  >
                    <UserIcon className="h-3.5 w-3.5" />
                    <span>Sign In with Gmail & Password</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={returnToStorefront}
                className="inline-flex h-10 w-full items-center justify-center text-xs font-medium text-[#615850] hover:text-[#181411] dark:text-[#ABA196] dark:hover:text-[#F4EFE6]"
              >
                Back to Customer Storefront
              </button>
            </div>
          </div>
        </main>

        <AuthModal
          open={authOpen}
          storeName={storeSettings.storeName}
          onClose={() => setAuthOpen(false)}
        />
      </div>
    );
  }

  const activeShowroomDept = getDepartmentById(showcaseCategory);
  const backdropPrimaryAccent =
    storeSettings.primaryColor !== DEFAULT_STORE_SETTINGS.primaryColor
      ? storeSettings.primaryColor
      : activeShowroomDept.accentHex;

  return (
    <div className="kova-canvas-bg flex min-h-screen flex-col pb-20 text-[#181411] md:pb-0 dark:text-[#F4EFE6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-[#181411] focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg dark:focus:bg-[#F4EFE6] dark:focus:text-[#181411]"
      >
        Skip to main content
      </a>
      <StoreBackdrop
        accentHex={backdropPrimaryAccent}
        secondaryHex={storeSettings.secondaryColor}
        backdropStyle={storeSettings.backdropStyle}
        theme={theme}
      />

      {/* Optional Seller-Controlled Announcement Banner */}
      {storeSettings.showAnnouncement && storeSettings.announcementText.trim() && (
        <div
          data-testid="store-announcement-bar"
          className="px-4 py-2 text-center text-xs font-semibold tracking-wide text-white"
          style={{ backgroundColor: storeSettings.secondaryColor }}
        >
          <p className="mx-auto max-w-[1280px] truncate sm:whitespace-normal">
            {storeSettings.announcementText}
          </p>
        </div>
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 transform-gpu border-b border-[#ECECEF] bg-white/95 dark:border-[#1E1E22] dark:bg-[#0B0B0D]/95">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateStoreView('storefront');
            }}
            data-testid="store-brand-name"
            className="inline-flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold tracking-tight text-[#111113] sm:text-xl md:flex-none md:shrink-0 dark:text-[#F4F4F6]"
          >
            {storeSettings.logoUrl && (
              <img
                src={storeSettings.logoUrl}
                alt={`${storeSettings.storeName} logo`}
                className="h-7 w-7 shrink-0 rounded-lg object-cover"
              />
            )}
            <span className="truncate whitespace-nowrap md:max-w-[240px]">
              {storeSettings.storeName}
            </span>
          </a>

          {/* Zone 2: Minimal Single-Word Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 text-sm font-medium text-[#64646E] md:flex dark:text-[#A1A1AA]"
          >
            <button
              type="button"
              onClick={() => navigateStoreView('storefront')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'storefront'
                  ? 'border-[#111113] text-[#111113] dark:border-[#F4F4F6] dark:text-[#F4F4F6]'
                  : 'border-transparent hover:text-[#111113] dark:hover:text-[#F4F4F6]'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigateStoreView('catalog')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'catalog' || view === 'product'
                  ? 'border-[#111113] text-[#111113] dark:border-[#F4F4F6] dark:text-[#F4F4F6]'
                  : 'border-transparent hover:text-[#111113] dark:hover:text-[#F4F4F6]'
              }`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => navigateStoreView('orders')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'orders'
                  ? 'border-[#111113] text-[#111113] dark:border-[#F4F4F6] dark:text-[#F4F4F6]'
                  : 'border-transparent hover:text-[#111113] dark:hover:text-[#F4F4F6]'
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              data-testid="nav-support-link"
              onClick={() => navigateStoreView('support')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'support'
                  ? 'border-[#111113] text-[#111113] dark:border-[#F4F4F6] dark:text-[#F4F4F6]'
                  : 'border-transparent hover:text-[#111113] dark:hover:text-[#F4F4F6]'
              }`}
            >
              Help
            </button>
            {isAdmin && (
              <button
                type="button"
                data-testid="nav-seller-panel"
                onClick={() => openSellerPortal(undefined)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2F4F44]/10 px-3 py-1 text-xs font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white whitespace-nowrap shrink-0 dark:bg-[#2F4F44]/30 dark:text-[#9FD3BF] dark:hover:bg-[#2F4F44] dark:hover:text-white"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Seller</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Theme Icon + Account + Shopping Bag */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#111113] transition-colors hover:border-[#111113] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#F4F4F6] dark:hover:border-[#F4F4F6]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#E5A93C]" />
              ) : (
                <Moon className="h-4 w-4 text-[#52525B]" />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`Signed in as ${user.email}. Click to sign out.`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#111113] transition-colors hover:border-[#111113] whitespace-nowrap dark:border-[#27272A] dark:bg-[#141417] dark:text-[#F4F4F6] dark:hover:border-[#F4F4F6]"
              >
                <span className="hidden max-w-[96px] truncate sm:inline">
                  {user.displayName || user.email?.split('@')[0]}
                </span>
                <LogOut className="h-3.5 w-3.5 text-[#71717A] dark:text-[#A1A1AA]" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="header-signin-btn"
                onClick={() => setAuthOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3.5 text-xs font-medium text-[#111113] transition-colors hover:border-[#111113] whitespace-nowrap dark:border-[#27272A] dark:bg-[#141417] dark:text-[#F4F4F6] dark:hover:border-[#F4F4F6]"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDirectBuyItem(null);
                setCartOpen(true);
              }}
              aria-label={`Open shopping bag with ${cartSummary.itemCount} items, total ${formatInr(cartSummary.total)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>
                Bag (<span className="font-mono tabular-nums">{cartSummary.itemCount}</span>)
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {view === 'storefront' && (
          <>
            {/* Section 1: Calm, Spacious Editorial Hero + Clean 3D Stage */}
            <section className="mx-auto max-w-[1280px] px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:pb-20 lg:pt-14">
              <div
                className={
                  storeSettings.show3DShowroom
                    ? 'grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12'
                    : 'mx-auto max-w-2xl py-10 text-center'
                }
              >
                {/* Clean Focal Copy — Zero Clutter */}
                <div
                  className={
                    storeSettings.show3DShowroom
                      ? 'flex flex-col items-start lg:col-span-5'
                      : 'flex flex-col items-center'
                  }
                >
                  <p
                    data-testid="store-hero-eyebrow"
                    className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]"
                  >
                    {storeSettings.heroEyebrow}
                  </p>
                  <h1
                    data-testid="store-hero-headline"
                    className="mt-3 text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[1.03] tracking-tight text-[#111113] dark:text-[#F4F4F6]"
                  >
                    {storeSettings.heroHeadline}
                  </h1>
                  <p
                    data-testid="store-hero-subheadline"
                    className={`mt-4 text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA] ${
                      storeSettings.show3DShowroom ? 'max-w-sm' : 'mx-auto max-w-lg'
                    }`}
                  >
                    {storeSettings.heroSubheadline}
                  </p>

                  <div
                    className={`mt-7 flex flex-wrap items-center gap-3 sm:mt-8 sm:gap-4 ${
                      storeSettings.show3DShowroom ? '' : 'justify-center'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        categoriesSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] sm:h-12 sm:px-7 whitespace-nowrap"
                    >
                      <span>{storeSettings.heroCtaLabel}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => openSellerPortal(undefined)}
                        className="inline-flex h-12 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[#2F4F44] transition-opacity hover:opacity-75 whitespace-nowrap dark:text-[#8CD6BC]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Seller Console</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateStoreView('catalog')}
                        className="inline-flex h-12 items-center px-2 text-sm font-medium text-[#52525B] underline decoration-[#D4D4D8] underline-offset-4 transition-colors hover:text-[#111113] hover:decoration-[#111113] whitespace-nowrap dark:text-[#A1A1AA] dark:hover:text-[#F4F4F6]"
                      >
                        View all products
                      </button>
                    )}
                  </div>
                </div>

                {/* Clean Interactive 3D Stage */}
                {storeSettings.show3DShowroom && (
                  <div className="lg:col-span-7">
                    <ProductShowroom3D
                      activeCategory={showcaseCategory}
                      onSelectCategory={handleSelectShowcaseCategory}
                      onShopDepartment={handleOpenCategory}
                      theme={theme}
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Section 2: Clean Photo-First 10 Categories Gallery */}
            <section
              ref={categoriesSectionRef}
              id="categories"
              className="kova-defer-section mx-auto max-w-[1280px] scroll-mt-20 border-t border-[#ECECEF] px-4 py-14 sm:px-6 sm:py-20 dark:border-[#1E1E22]"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-2xl font-bold tracking-tight text-[#111113] sm:text-3xl dark:text-[#F4F4F6]">
                  Shop by Category
                </h2>
                <button
                  type="button"
                  onClick={() => navigateStoreView('catalog')}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#52525B] transition-colors hover:text-[#111113] whitespace-nowrap dark:text-[#A1A1AA] dark:hover:text-[#F4F4F6]"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                data-testid="category-grid"
                className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-5 lg:gap-x-6 lg:gap-y-9"
              >
                {DEPARTMENTS.map((dept) => {
                  const count = countForCategory(dept.id);
                  return (
                    <article
                      key={dept.id}
                      data-testid={`category-card-${dept.id}`}
                      className="group flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenCategory(dept.id)}
                        className="block w-full text-left"
                        aria-label={`Open ${dept.name} category`}
                      >
                        <div className="overflow-hidden rounded-2xl bg-[#F2F2F5] dark:bg-[#1A1A1E]">
                          <ProductVisual
                            name={dept.name}
                            sku={`CAT-${String(dept.index).padStart(2, '0')}`}
                            categoryId={dept.id}
                            image={dept.heroImage}
                            unitLabel=""
                          />
                        </div>
                        <div className="mt-3 flex items-baseline justify-between gap-2">
                          <h3 className="truncate font-sans text-sm font-semibold text-[#111113] transition-colors group-hover:text-[var(--brand-primary)] dark:text-[#F4F4F6]">
                            {dept.shortName}
                          </h3>
                          {count > 0 && (
                            <span className="shrink-0 font-mono text-[11px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                              {count}
                            </span>
                          )}
                        </div>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleSellerQuickAdd(dept.id)}
                          className="mt-1.5 inline-flex w-fit items-center gap-1 text-[11px] font-medium text-[#2F4F44] hover:underline dark:text-[#8CD6BC]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add item</span>
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Live Catalog Preview (Appears Automatically Once Seller Adds Products) */}
            {products.filter((p) => p.isActive).length > 0 && (
              <section
                id="catalog"
                className="mx-auto max-w-[1280px] border-t border-[#DDD6CA]/90 px-4 py-12 sm:px-6 sm:py-16 dark:border-[#2C2823]"
              >
                <CatalogBrowser
                  products={products}
                  filteredProducts={filteredProducts}
                  displayedProducts={displayedProducts}
                  cart={cart}
                  selectedCategory={selectedCategory}
                  searchQuery={searchQuery}
                  sortBy={sortBy}
                  popularityFilter={popularityFilter}
                  minPrice={minPrice}
                  maxPrice={maxPrice}
                  priceBounds={priceBounds}
                  inStockOnly={inStockOnly}
                  wishlistIds={wishlistIds}
                  savedOnly={savedOnly}
                  addedToastId={addedToastId}
                  isAdmin={isAdmin}
                  freeShippingThreshold={storeSettings.freeShippingThreshold}
                  onQuickAddProduct={handleSellerQuickAdd}
                  onSelectCategory={(cat) => {
                    setSelectedCategory(cat);
                    if (cat !== 'all') setShowcaseCategory(cat);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  onSearchChange={(q) => {
                    setSearchQuery(q);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  onSortChange={setSortBy}
                  onPopularityFilterChange={(val) => {
                    setPopularityFilter(val);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  onPriceRangeChange={(min, max) => {
                    setMinPrice(min);
                    setMaxPrice(max);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  onInStockChange={(val) => {
                    setInStockOnly(val);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  onToggleSavedOnly={(val) => {
                    setSavedOnly(val);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  onToggleWishlist={toggleWishlist}
                  onResetFilters={handleResetFilters}
                  onInspectProduct={openProductPage}
                  onAddToCart={(product) => handleAddToCart(product)}
                  onBuyNow={(product) => handleBuyNow(product)}
                  onUpdateQty={handleUpdateQty}
                  onLoadMore={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                  onShowAll={() => setVisibleLimit(filteredProducts.length)}
                  onDeleteProduct={handleDeleteProduct}
                  onLoadSampleCatalog={handleLoadSampleCatalog}
                />
              </section>
            )}

            {/* Section 4: Simple Open Trust Strip */}
            <section className="kova-defer-section mx-auto max-w-[1280px] border-t border-[#ECECEF] px-4 py-12 sm:px-6 sm:py-14 dark:border-[#1E1E22]">
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#111113] dark:text-[#F4F4F6]" />
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-[#111113] dark:text-[#F4F4F6]">
                      Sealed &amp; Direct
                    </h3>
                    <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      48-hour damage replacement.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#111113] dark:text-[#F4F4F6]" />
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-[#111113] dark:text-[#F4F4F6]">
                      Pay at Doorstep
                    </h3>
                    <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      Cash or online when delivered.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Box className="mt-0.5 h-5 w-5 shrink-0 text-[#111113] dark:text-[#F4F4F6]" />
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-[#111113] dark:text-[#F4F4F6]">
                      Interactive 3D
                    </h3>
                    <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      Preview every category up close.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {view === 'catalog' && (
          <CatalogBrowser
            standalone
            products={products}
            filteredProducts={filteredProducts}
            displayedProducts={displayedProducts}
            cart={cart}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            sortBy={sortBy}
            popularityFilter={popularityFilter}
            minPrice={minPrice}
            maxPrice={maxPrice}
            priceBounds={priceBounds}
            inStockOnly={inStockOnly}
            wishlistIds={wishlistIds}
            savedOnly={savedOnly}
            addedToastId={addedToastId}
            isAdmin={isAdmin}
            freeShippingThreshold={storeSettings.freeShippingThreshold}
            onQuickAddProduct={handleSellerQuickAdd}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              if (cat !== 'all') setShowcaseCategory(cat);
              setVisibleLimit(PAGE_SIZE);
            }}
            onSearchChange={(q) => {
              setSearchQuery(q);
              setVisibleLimit(PAGE_SIZE);
            }}
            onSortChange={setSortBy}
            onPopularityFilterChange={(val) => {
              setPopularityFilter(val);
              setVisibleLimit(PAGE_SIZE);
            }}
            onPriceRangeChange={(min, max) => {
              setMinPrice(min);
              setMaxPrice(max);
              setVisibleLimit(PAGE_SIZE);
            }}
            onInStockChange={(val) => {
              setInStockOnly(val);
              setVisibleLimit(PAGE_SIZE);
            }}
            onToggleSavedOnly={(val) => {
              setSavedOnly(val);
              setVisibleLimit(PAGE_SIZE);
            }}
            onToggleWishlist={toggleWishlist}
            onResetFilters={handleResetFilters}
            onInspectProduct={openProductPage}
            onAddToCart={(product) => handleAddToCart(product)}
            onBuyNow={(product) => handleBuyNow(product)}
            onUpdateQty={handleUpdateQty}
            onLoadMore={() => setVisibleLimit((v) => v + PAGE_SIZE)}
            onShowAll={() => setVisibleLimit(filteredProducts.length)}
            onDeleteProduct={handleDeleteProduct}
            onLoadSampleCatalog={handleLoadSampleCatalog}
          />
        )}

        {view === 'product' && (() => {
          const currentProduct = activeProductId
            ? products.find((p) => p.id === activeProductId)
            : undefined;

          if (!currentProduct) {
            return (
              <section className="mx-auto max-w-lg px-4 py-20 text-center">
                <h1 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Product no longer available
                </h1>
                <p className="mt-2 text-sm text-[#615850] dark:text-[#ABA196]">
                  This item may have been removed by the seller or moved out of stock.
                </p>
                <button
                  type="button"
                  onClick={() => navigateStoreView('catalog')}
                  className="mt-6 h-11 rounded-xl bg-[#181411] px-6 text-sm font-semibold text-white hover:bg-[var(--brand-primary)] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
                >
                  Browse Categories
                </button>
              </section>
            );
          }

          return (
            <ProductDetailPage
              product={currentProduct}
              allProducts={products}
              savedAddress={savedAddress}
              theme={theme}
              isAdmin={isAdmin}
              isWishlisted={wishlistIds.includes(currentProduct.id)}
              savedPincode={savedPincode}
              storeName={storeSettings.storeName}
              freeShippingThreshold={storeSettings.freeShippingThreshold}
              standardShippingFee={storeSettings.standardShippingFee}
              supportContact={storeSettings.supportContact}
              onToggleWishlist={toggleWishlist}
              onSavePincode={handleSavePincode}
              onBack={returnFromProductPage}
              onSelectCategory={handleOpenCategory}
              onSelectProduct={openProductPage}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onDeleteProduct={handleDeleteProduct}
            />
          );
        })()}

        {view === 'orders' && (
          <OrdersView
            orders={orders}
            user={user}
            storeName={storeSettings.storeName}
            supportContact={storeSettings.supportContact}
            onOpenAuth={() => setAuthOpen(true)}
            onCancelOrder={(order) => handleUpdateOrderStatus(order, 'cancelled')}
            onBackToCatalog={() => navigateStoreView('catalog')}
          />
        )}

        {view === 'legal' && (
          <LegalHubView
            activeSection={legalSection}
            storeSettings={storeSettings}
            cookiePreferences={cookiePreferences}
            userEmail={user?.email || savedAddress?.customerEmail || ''}
            onSelectSection={navigateLegalSection}
            onSaveCookiePreferences={handleSaveCookiePreferences}
            onClearLocalData={handleClearAllLocalData}
            onBack={returnToStorefront}
          />
        )}

        {view === 'support' && (
          <SupportView
            storeSettings={storeSettings}
            defaultName={savedAddress?.customerName || user?.displayName || ''}
            defaultEmail={user?.email || savedAddress?.customerEmail || ''}
            onOpenOrders={() => navigateStoreView('orders')}
            onOpenLegal={navigateLegalSection}
            onBack={returnToStorefront}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#ECECEF] bg-white dark:border-[#1E1E22] dark:bg-[#0B0B0D]">
        <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-8 text-xs text-[#71717A] sm:px-6 dark:text-[#A1A1AA]">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              {storeSettings.logoUrl && (
                <img
                  src={storeSettings.logoUrl}
                  alt={`${storeSettings.storeName} logo`}
                  className="h-6 w-6 rounded-md object-cover"
                />
              )}
              <span className="font-display text-sm font-bold text-[#111113] dark:text-[#F4F4F6]">
                {storeSettings.storeName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{storeSettings.footerTagline}</span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => navigateStoreView('storefront')}
                className="hover:text-[#111113] dark:hover:text-[#F4F4F6]"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => navigateStoreView('catalog')}
                className="hover:text-[#111113] dark:hover:text-[#F4F4F6]"
              >
                Shop
              </button>
              <button
                type="button"
                onClick={() => navigateStoreView('orders')}
                className="hover:text-[#111113] dark:hover:text-[#F4F4F6]"
              >
                Orders
              </button>
              <button
                type="button"
                data-testid="footer-support-link"
                onClick={() => navigateStoreView('support')}
                className="hover:text-[#111113] dark:hover:text-[#F4F4F6]"
              >
                Help
              </button>
              {installPromptEvent && (
                <button
                  type="button"
                  data-testid="install-app-btn"
                  onClick={() => void handleInstallApp()}
                  className="rounded-full bg-[#111113] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#27272A] dark:bg-[#F4F4F6] dark:text-[#111113]"
                >
                  Install App
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openSellerPortal(undefined)}
                  className="font-semibold text-[#2F4F44] hover:text-[#111113] dark:text-[#9FD3BF] dark:hover:text-[#F4F4F6]"
                >
                  Seller
                </button>
              )}
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="font-medium text-[#111113] hover:underline dark:text-[#F4F4F6]"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="font-medium text-[#111113] hover:underline dark:text-[#F4F4F6]"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>

          <nav
            aria-label="Legal and user rights"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#F1F1F4] pt-4 text-[11px] dark:border-[#1E1E22]"
          >
            <button
              type="button"
              data-testid="footer-privacy-link"
              onClick={() => navigateLegalSection('privacy')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              data-testid="footer-terms-link"
              onClick={() => navigateLegalSection('terms')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              data-testid="footer-refunds-link"
              onClick={() => navigateLegalSection('refunds')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Refund Policy
            </button>
            <button
              type="button"
              data-testid="footer-cookies-link"
              onClick={() => navigateLegalSection('cookies')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Cookie Policy
            </button>
            <button
              type="button"
              data-testid="footer-cookie-settings-btn"
              onClick={() => setCookieBannerManualOpen(true)}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Cookie Settings
            </button>
            <button
              type="button"
              data-testid="footer-business-link"
              onClick={() => navigateLegalSection('business')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Business Details
            </button>
            <button
              type="button"
              data-testid="footer-licenses-link"
              onClick={() => navigateLegalSection('licenses')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Licenses
            </button>
            <button
              type="button"
              data-testid="footer-unsubscribe-link"
              onClick={() => navigateLegalSection('unsubscribe')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Unsubscribe
            </button>
            <button
              type="button"
              data-testid="footer-delete-data-link"
              onClick={() => navigateLegalSection('delete-data')}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Delete My Data
            </button>
          </nav>
        </div>
      </footer>

      {/* Mobile-First Thumb-Friendly Sticky Bottom Navigation (hidden on PDP so Flipkart/Meesho Buy Now bar owns the bottom) */}
      {view !== 'product' && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-40 transform-gpu border-t border-[#DDD6CA] bg-[#FFFEFA]/96 px-2 pb-[env(safe-area-inset-bottom)] md:hidden dark:border-[#2C2823] dark:bg-[#141210]/96"
        >
          <div className="grid h-16 grid-cols-4 items-center">
            <button
              type="button"
              onClick={() => navigateStoreView('storefront')}
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                view === 'storefront'
                  ? 'text-[var(--brand-primary)]'
                  : 'text-[#615850] dark:text-[#ABA196]'
              }`}
            >
              <Box className="h-5 w-5" />
              <span>Showroom</span>
            </button>

            <button
              type="button"
              onClick={() => navigateStoreView('catalog')}
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                view === 'catalog'
                  ? 'text-[var(--brand-primary)]'
                  : 'text-[#615850] dark:text-[#ABA196]'
              }`}
            >
              <Grid2x2 className="h-5 w-5" />
              <span>Categories</span>
            </button>

            <button
              type="button"
              onClick={() => navigateStoreView('orders')}
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                view === 'orders'
                  ? 'text-[var(--brand-primary)]'
                  : 'text-[#615850] dark:text-[#ABA196]'
              }`}
            >
              <Package className="h-5 w-5" />
              <span>Orders</span>
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => openSellerPortal(undefined)}
                className="flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold text-[#2F4F44] dark:text-[#9FD3BF]"
              >
                <SlidersHorizontal className="h-5 w-5" />
                <span>Seller</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (user) {
                    void handleSignOut();
                  } else {
                    setAuthOpen(true);
                  }
                }}
                className="flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold text-[#615850] dark:text-[#ABA196]"
              >
                {user ? <LogOut className="h-5 w-5" /> : <UserIcon className="h-5 w-5" />}
                <span>{user ? 'Sign Out' : 'Account'}</span>
              </button>
            )}
          </div>
        </nav>
      )}

      {/* Gmail + Password / Google Auth Modal */}
      <AuthModal
        open={authOpen}
        storeName={storeSettings.storeName}
        onClose={() => setAuthOpen(false)}
      />

      {/* Slide-Over Cart & Express Buy Now Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        directBuyItem={directBuyItem}
        products={products}
        defaultEmail={user?.email || ''}
        defaultName={user?.displayName || ''}
        savedAddress={savedAddress}
        storeName={storeSettings.storeName}
        supportContact={storeSettings.supportContact}
        freeShippingThreshold={storeSettings.freeShippingThreshold}
        standardShippingFee={storeSettings.standardShippingFee}
        isAuthenticated={Boolean(user)}
        onClose={handleCloseCartDrawer}
        onRequestSignIn={() => setAuthOpen(true)}
        onUpdateQty={handleUpdateQty}
        onUpdateDirectBuyQty={handleUpdateDirectBuyQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onPlaceOrder={handlePlaceOrder}
        onViewOrders={() => navigateStoreView('orders')}
      />

      {/* Equal-Weight Cookie & Local Storage Consent Banner */}
      <CookieConsentBanner
        open={!cookiePreferences.decided || cookieBannerManualOpen}
        preferences={cookiePreferences}
        storeName={storeSettings.storeName}
        onSave={handleSaveCookiePreferences}
        onOpenPolicy={navigateLegalSection}
        onDismissWithoutChange={() => setCookieBannerManualOpen(false)}
      />
    </div>
  );
}
