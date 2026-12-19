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
import { ChristmasAtelierSection } from './components/ChristmasAtelierSection';
import { LegalHubView } from './components/LegalHubView';
import { CookieConsentBanner } from './components/CookieConsentBanner';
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
const CHRISTMAS_MODE_KEY = 'kova_christmas_mode_v1';

function getInitialChristmasMode(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(CHRISTMAS_MODE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
  } catch {
    // ignore storage restrictions
  }
  return true;
}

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
  const legalSec = parseLegalHash(window.location.hash);
  if (legalSec) return { view: 'legal', productId: null, legalSection: legalSec };
  const pid = parseProductHash(window.location.hash);
  if (pid) return { view: 'product', productId: pid, legalSection: 'privacy' };
  return { view: 'storefront', productId: null, legalSection: 'privacy' };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [christmasMode, setChristmasMode] = useState<boolean>(getInitialChristmasMode);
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

  const toggleChristmasMode = useCallback(() => {
    setChristmasMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(CHRISTMAS_MODE_KEY, String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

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
        cur === 'seller' || cur === 'product' || cur === 'catalog' || cur === 'legal'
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

  const navigateStoreView = (next: 'storefront' | 'catalog' | 'orders') => {
    setActiveProductId(null);
    setView(next);
    if (next === 'catalog') {
      if (window.location.hash !== '#/catalog') {
        window.location.hash = '#/catalog';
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
    const orderItems = directBuyItem ? [directBuyItem] : cart;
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
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === order.id ? { ...o, status } : o));
      saveLocalJson(STORAGE_KEYS.ORDERS, next);
      return next;
    });
    if (order.source === 'cloud' && user) {
      await updateCloudOrderStatus(order.id, status);
    }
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
        christmasMode={christmasMode}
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

      {/* Crisp 3-Zone Editorial Top Bar (GPU-promoted solid surface, zero backdrop-blur jank) */}
      <header className="sticky top-0 z-40 transform-gpu border-b border-[#DDD6CA] bg-[#F7F2E8]/96 dark:border-[#2C2823] dark:bg-[#13110F]/96">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Zone 1: Editorial Wordmark + Optional Custom Logo */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateStoreView('storefront');
            }}
            data-testid="store-brand-name"
            className="inline-flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold tracking-tight text-[#181411] sm:text-xl md:flex-none md:shrink-0 dark:text-[#F4EFE6]"
          >
            {storeSettings.logoUrl && (
              <img
                src={storeSettings.logoUrl}
                alt={`${storeSettings.storeName} logo`}
                className="h-8 w-8 shrink-0 rounded-lg border border-[#DDD6CA] object-cover dark:border-[#342F2A]"
              />
            )}
            <span className="truncate md:max-w-[260px]">
              {storeSettings.storeName}
            </span>
          </a>

          {/* Zone 2: Desktop Navigation (Seller Portal link visible ONLY to verified store owner) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#615850] md:flex dark:text-[#ABA196]"
          >
            <button
              type="button"
              onClick={() => navigateStoreView('storefront')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'storefront'
                  ? 'border-[var(--brand-primary)] text-[#181411] dark:text-[#F4EFE6]'
                  : 'border-transparent hover:text-[#181411] dark:hover:text-[#F4EFE6]'
              }`}
            >
              Showroom
            </button>
            <button
              type="button"
              onClick={() => navigateStoreView('catalog')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'catalog' || view === 'product'
                  ? 'border-[var(--brand-primary)] text-[#181411] dark:text-[#F4EFE6]'
                  : 'border-transparent hover:text-[#181411] dark:hover:text-[#F4EFE6]'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => navigateStoreView('orders')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'orders'
                  ? 'border-[var(--brand-primary)] text-[#181411] dark:text-[#F4EFE6]'
                  : 'border-transparent hover:text-[#181411] dark:hover:text-[#F4EFE6]'
              }`}
            >
              Orders
            </button>
            {isAdmin && (
              <button
                type="button"
                data-testid="nav-seller-panel"
                onClick={() => openSellerPortal(undefined)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F4F44]/35 bg-[#2F4F44]/10 px-2.5 py-1 text-xs font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white whitespace-nowrap shrink-0 dark:border-[#5D9B84]/40 dark:bg-[#2F4F44]/30 dark:text-[#9FD3BF] dark:hover:bg-[#2F4F44] dark:hover:text-white"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Seller Console</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Day/Dark Toggle + Account + Shopping Bag Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-2.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] whitespace-nowrap sm:px-3 dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-[#E5A93C]" />
                  <span className="hidden sm:inline">Day</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#524A43]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`Signed in as ${user.email}. Click to sign out.`}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] whitespace-nowrap dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
              >
                <span className="hidden max-w-[105px] truncate sm:inline">
                  {user.displayName || user.email?.split('@')[0]}
                </span>
                <LogOut className="h-3.5 w-3.5 text-[#615850] dark:text-[#ABA196]" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="header-signin-btn"
                onClick={() => setAuthOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] whitespace-nowrap sm:px-3.5 dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDirectBuyItem(null);
                setCartOpen(true);
              }}
              aria-label={`Open shopping bag with ${cartSummary.itemCount} items, total ${formatInr(cartSummary.total)}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#181411] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary)] whitespace-nowrap shrink-0 sm:px-4 dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>
                Bag (<span className="font-mono tabular-nums">{cartSummary.itemCount}</span>)
                {cartSummary.itemCount > 0 && (
                  <span className="ml-1.5 hidden font-mono opacity-85 tabular-nums sm:inline">
                    · {formatInr(cartSummary.total)}
                  </span>
                )}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {view === 'storefront' && (
          <>
            {/* Section 1: Bespoke Editorial Hero + Optional Interactive 3D Department Stage */}
            <section className="mx-auto max-w-[1280px] px-4 pb-10 pt-6 sm:px-6 sm:pb-14 sm:pt-10 lg:pt-12">
              <div
                className={
                  storeSettings.show3DShowroom
                    ? 'grid grid-cols-1 items-stretch gap-7 lg:grid-cols-12 lg:gap-10'
                    : 'mx-auto max-w-3xl text-center'
                }
              >
                {/* Editorial Column */}
                <div
                  className={
                    storeSettings.show3DShowroom
                      ? 'flex flex-col justify-between lg:col-span-5'
                      : 'flex flex-col items-center'
                  }
                >
                  <div>
                    <p
                      data-testid="store-hero-eyebrow"
                      className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-primary)]"
                    >
                      {storeSettings.heroEyebrow}
                    </p>
                    <h1
                      data-testid="store-hero-headline"
                      className="mt-3 text-[clamp(2.15rem,4.4vw,3.5rem)] font-bold leading-[1.04] tracking-tight text-[#181411] dark:text-[#F4EFE6]"
                    >
                      {storeSettings.heroHeadline}
                    </h1>
                    <p
                      data-testid="store-hero-subheadline"
                      className={`mt-4 text-sm leading-relaxed text-[#524A43] sm:text-[15px] dark:text-[#BEB5AA] ${
                        storeSettings.show3DShowroom ? 'max-w-md' : 'mx-auto max-w-2xl'
                      }`}
                    >
                      {storeSettings.heroSubheadline}
                    </p>

                    <div
                      className={`mt-6 flex flex-wrap items-center gap-3 ${
                        storeSettings.show3DShowroom ? '' : 'justify-center'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          categoriesSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
                      >
                        <span>{storeSettings.heroCtaLabel}</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>

                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => openSellerPortal(undefined)}
                          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#2F4F44] bg-[#2F4F44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#233C33] whitespace-nowrap"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Open Seller Console</span>
                        </button>
                      ) : !user ? (
                        <button
                          type="button"
                          onClick={() => setAuthOpen(true)}
                          className="inline-flex h-11 items-center rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-5 text-sm font-semibold text-[#181411] transition-colors hover:border-[#181411] whitespace-nowrap dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
                        >
                          Gmail Sign In
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Interactive 10-Category 3D Stage Selector */}
                  {storeSettings.show3DShowroom && (
                    <div className="mt-7 border-t border-[#DDD6CA] pt-5 dark:border-[#2C2823]">
                      <div className="flex items-center justify-between text-xs text-[#615850] dark:text-[#ABA196]">
                        <span className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                          Preview Category in 3D
                        </span>
                        <span className="max-w-[190px] truncate font-medium text-[var(--brand-primary)]">
                          {activeShowroomDept.name}
                        </span>
                      </div>
                      <div
                        className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid-cols-2"
                        role="group"
                        aria-label="3D showcase categories"
                      >
                        {DEPARTMENTS.map((dept) => {
                          const active = showcaseCategory === dept.id;
                          return (
                            <button
                              key={dept.id}
                              type="button"
                              onClick={() => handleSelectShowcaseCategory(dept.id)}
                              className={`flex h-10 items-center justify-between rounded-xl border px-3 text-left text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                                  : 'border-[#DDD6CA] bg-[#FFFEFA]/95 text-[#46403B] hover:border-[#181411]/40 hover:text-[#181411] dark:border-[#2F2B26] dark:bg-[#191714]/90 dark:text-[#BEB5AA] dark:hover:border-[#5D544B] dark:hover:text-[#F4EFE6]'
                              }`}
                            >
                              <span className="truncate">{dept.shortName}</span>
                              <span
                                className={`ml-1.5 font-mono text-[10px] tabular-nums ${
                                  active
                                    ? 'text-white/75 dark:text-[#181411]/70'
                                    : 'text-[#5C534B] dark:text-[#B8AFA4]'
                                }`}
                              >
                                {String(dept.index).padStart(2, '0')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Interactive 3D Showroom Right Column */}
                {storeSettings.show3DShowroom && (
                  <div className="lg:col-span-7">
                    <ProductShowroom3D
                      activeCategory={showcaseCategory}
                      onSelectCategory={handleSelectShowcaseCategory}
                      onShopDepartment={handleOpenCategory}
                      christmasMode={christmasMode}
                      theme={theme}
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Unique Christmas Atelier: Live Countdown, Interactive Gift Unwrap & Snow Toggle */}
            <ChristmasAtelierSection
              storeName={storeSettings.storeName}
              christmasMode={christmasMode}
              onToggleChristmasMode={toggleChristmasMode}
              onExploreGifts={() => {
                categoriesSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            {/* Section 2: 10 Curated Categories Editorial Gallery */}
            <section
              ref={categoriesSectionRef}
              id="categories"
              className="kova-defer-section mx-auto max-w-[1280px] scroll-mt-20 border-t border-[#DDD6CA]/90 px-4 py-12 sm:px-6 sm:py-16 dark:border-[#2C2823]"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
                    Department Directory
                  </p>
                  <h2 className="mt-1.5 text-3xl font-bold tracking-tight text-[#181411] sm:text-4xl dark:text-[#F4EFE6]">
                    10 Signature Categories
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#615850] dark:text-[#ABA196]">
                    Select any category to inspect products, filter by price, or preview its 3D display on the studio turntable.
                  </p>
                </div>

                <div className="flex items-center gap-2 font-mono text-xs text-[#615850] dark:text-[#ABA196]">
                  <span>10 Categories</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                    {products.filter((p) => p.isActive).length} Live Products
                  </span>
                </div>
              </div>

              <div
                data-testid="category-grid"
                className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
              >
                {DEPARTMENTS.map((dept) => {
                  const count = countForCategory(dept.id);
                  return (
                    <article
                      key={dept.id}
                      data-testid={`category-card-${dept.id}`}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#181411]/35 hover:shadow-md dark:border-[#2F2B26] dark:bg-[#191714] dark:hover:border-[#524A42]"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenCategory(dept.id)}
                        className="relative block w-full text-left"
                        aria-label={`Open ${dept.name} category`}
                      >
                        <ProductVisual
                          name={dept.name}
                          sku={`CAT-${String(dept.index).padStart(2, '0')}`}
                          categoryId={dept.id}
                          image={dept.heroImage}
                          unitLabel={
                            count === 0
                              ? 'Category Ready'
                              : `${count} ${count === 1 ? 'Product' : 'Products'}`
                          }
                        />
                        <span
                          className="absolute left-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-[11px] font-bold text-white shadow-xs"
                          style={{ backgroundColor: dept.accentHex }}
                        >
                          {String(dept.index).padStart(2, '0')}
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <h3 className="text-base font-bold leading-snug text-[#181411] dark:text-[#F4EFE6]">
                            {dept.name}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#615850] dark:text-[#ABA196]">
                            {dept.tagline}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-col gap-2 border-t border-[#EFE9DD] pt-3 dark:border-[#2C2823]">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenCategory(dept.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#181411] transition-colors hover:text-[var(--brand-primary)] dark:text-[#F4EFE6] dark:hover:text-[var(--brand-primary)]"
                            >
                              <span>{count > 0 ? `Shop (${count})` : 'Open Category'}</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>

                            {storeSettings.show3DShowroom && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectShowcaseCategory(dept.id);
                                  window.scrollTo({ top: 0, behavior: 'auto' });
                                }}
                                className="rounded-lg bg-[#EFE9DD] px-2.5 py-1 text-[11px] font-semibold text-[#46403B] transition-colors hover:bg-[#181411] hover:text-white dark:bg-[#26221E] dark:text-[#C4BBB0] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411]"
                              >
                                3D View
                              </button>
                            )}
                          </div>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleSellerQuickAdd(dept.id)}
                              className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-xl border border-[#2F4F44]/30 bg-[#F2F6F4] text-xs font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white dark:border-[#4A7D6B]/40 dark:bg-[#1E2B26] dark:text-[#9FD3BF] dark:hover:bg-[#2F4F44] dark:hover:text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add Product</span>
                            </button>
                          )}
                        </div>
                      </div>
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

            {/* Section 4: Direct Storefront Promise */}
            <section className="kova-defer-section mx-auto max-w-[1280px] border-t border-[#DDD6CA]/90 px-4 py-12 sm:px-6 sm:py-16 dark:border-[#2C2823]">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-6 dark:border-[#2F2B26] dark:bg-[#191714]/95">
                  <ShieldCheck className="h-5 w-5 text-[var(--brand-primary)]" />
                  <h3 className="mt-3 text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Factory-Sealed Direct
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5C534B] dark:text-[#B8AFA4]">
                    Sealed essentials shipped with upfront INR pricing, zero hidden fees, and 48-hour transit damage replacement eligibility (with unboxing photo proof).
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-6 dark:border-[#2F2B26] dark:bg-[#191714]/95">
                  <Sparkles className="h-5 w-5 text-[#2F4F44] dark:text-[#7BB8A2]" />
                  <h3 className="mt-3 text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                    One-Time Address Entry
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#615850] dark:text-[#ABA196]">
                    Enter your delivery details on your first order and {storeSettings.storeName} remembers them automatically for every repeat checkout.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-6 dark:border-[#2F2B26] dark:bg-[#191714]/95">
                  <Box className="h-5 w-5 text-[#181411] dark:text-[#F4EFE6]" />
                  <h3 className="mt-3 text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Interactive 3D Studio
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#615850] dark:text-[#ABA196]">
                    Rotate, explode, and light every department set right on your phone or desktop in Day or Dark studio lighting.
                  </p>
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
      </main>

      {/* Clean Editorial Footer with Legal & Privacy Links */}
      <footer className="border-t border-[#DDD6CA] bg-[#FFFEFA]/95 dark:border-[#2C2823] dark:bg-[#141210]/95">
        <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-8 text-xs text-[#5C534B] sm:px-6 dark:text-[#B8AFA4]">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              {storeSettings.logoUrl && (
                <img
                  src={storeSettings.logoUrl}
                  alt={`${storeSettings.storeName} logo`}
                  className="h-6 w-6 rounded-md border border-[#DDD6CA] object-cover dark:border-[#342F2A]"
                />
              )}
              <span className="font-display text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                {storeSettings.storeName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{storeSettings.footerTagline}</span>
              {storeSettings.supportContact && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[11px]">{storeSettings.supportContact}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => navigateStoreView('storefront')}
                className="hover:text-[#181411] dark:hover:text-[#F4EFE6]"
              >
                3D Showroom
              </button>
              <button
                type="button"
                onClick={() => navigateStoreView('catalog')}
                className="hover:text-[#181411] dark:hover:text-[#F4EFE6]"
              >
                Categories
              </button>
              <button
                type="button"
                onClick={() => navigateStoreView('orders')}
                className="hover:text-[#181411] dark:hover:text-[#F4EFE6]"
              >
                Orders
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openSellerPortal(undefined)}
                  className="font-semibold text-[#2F4F44] hover:text-[#181411] dark:text-[#9FD3BF] dark:hover:text-[#F4EFE6]"
                >
                  Seller Console
                </button>
              )}
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="font-semibold text-[#181411] hover:underline dark:text-[#F4EFE6]"
                >
                  Sign out ({user.email})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="font-semibold text-[#181411] hover:underline dark:text-[#F4EFE6]"
                >
                  Sign in with Gmail
                </button>
              )}
            </div>
          </div>

          <nav
            aria-label="Legal and user rights"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#EAE2D6] pt-4 text-[11px] font-medium dark:border-[#2C2823]"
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
