import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Check,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Zap,
} from 'lucide-react';
import type { CategoryId, Product, SavedCustomerAddress } from '../types/store';
import { getCategorySizeChart, getDepartmentById } from '../data/catalog';
import {
  STANDARD_SHIPPING_FEE,
  buildProductHash,
  buildWhatsAppProductMessage,
  buildWhatsAppProductShareUrl,
  calculateDiscount,
  computePackPrice,
  estimateDeliveryByPincode,
  formatInr,
  getProductGalleryImages,
  getRelatedProducts,
} from '../utils/storeLogic';
import { ProductShowroom3D } from './ProductShowroom3D';
import { ProductSwipeGallery } from './ProductSwipeGallery';
import { ProductVisual } from './ProductVisual';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  savedAddress: SavedCustomerAddress | null;
  storeName?: string;
  freeShippingThreshold?: number;
  standardShippingFee?: number;
  supportContact?: string;
  theme?: 'light' | 'dark';
  isAdmin?: boolean;
  isWishlisted?: boolean;
  savedPincode?: string;
  onToggleWishlist?: (productId: string) => void;
  onSavePincode?: (pincode: string) => void;
  onBack: () => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, packOption: string, quantity: number) => void;
  onBuyNow: (product: Product, packOption: string, quantity: number) => void;
  onDeleteProduct?: (product: Product) => Promise<void>;
}

export function ProductDetailPage({
  product,
  allProducts,
  savedAddress,
  storeName = 'KOVA Direct',
  freeShippingThreshold = 499,
  standardShippingFee = STANDARD_SHIPPING_FEE,
  supportContact = '48-hr damage replacement',
  theme = 'light',
  isAdmin = false,
  isWishlisted = false,
  savedPincode = '',
  onToggleWishlist,
  onSavePincode,
  onBack,
  onSelectCategory,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onDeleteProduct,
}: ProductDetailPageProps) {
  const [selectedPack, setSelectedPack] = useState(
    product.packOptions[0] || product.unitLabel || 'Standard'
  );
  const [quantity, setQuantity] = useState(1);
  const [mediaMode, setMediaMode] = useState<'photo' | '3d'>('photo');
  const [justAdded, setJustAdded] = useState(false);
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const initialPin = savedPincode || savedAddress?.postalCode || '';
  const [pinInput, setPinInput] = useState(initialPin);
  const [checkedPin, setCheckedPin] = useState(initialPin);

  useEffect(() => {
    setSelectedPack(product.packOptions[0] || product.unitLabel || 'Standard');
    setQuantity(1);
    setMediaMode('photo');
    setJustAdded(false);
    setShowSizeChart(false);
    setConfirmingDelete(false);
  }, [product.id]);

  const dept = getDepartmentById(product.categoryId);
  const sizeChart = getCategorySizeChart(product.categoryId);
  const unitPrice = computePackPrice(product.price, selectedPack);
  const unitOriginalPrice = product.originalPrice
    ? computePackPrice(product.originalPrice, selectedPack)
    : undefined;
  const discount = calculateDiscount(unitOriginalPrice, unitPrice);
  const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
  const outOfStock = product.stock <= 0;
  const relatedProducts = getRelatedProducts(allProducts, product, 4);
  const galleryImages = getProductGalleryImages(product);

  const handleAdd = () => {
    if (outOfStock) return;
    onAddToCart(product, selectedPack, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  const handleDirectBuy = () => {
    if (outOfStock) return;
    onBuyNow(product, selectedPack, quantity);
  };

  const handleShareLink = async () => {
    try {
      if (navigator.clipboard && window.location.href) {
        await navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1600);
      }
    } catch {
      // ignore clipboard permissions
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDeleteProduct) return;
    setDeleting(true);
    try {
      await onDeleteProduct(product);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <section
      data-testid="product-detail-page"
      className="mx-auto max-w-[1280px] px-4 pb-28 pt-5 sm:px-6 md:pb-16 md:pt-7"
    >
      {/* Top Navigation & Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6CA]/90 pb-4 dark:border-[#2C2823]">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3 font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <nav
            aria-label="Product breadcrumb"
            className="hidden items-center gap-1.5 text-[#615850] sm:flex dark:text-[#ABA196]"
          >
            <button
              type="button"
              onClick={onBack}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              Store
            </button>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            <button
              type="button"
              onClick={() => onSelectCategory(product.categoryId)}
              className="hover:text-[#181411] hover:underline dark:hover:text-[#F4EFE6]"
            >
              {dept.name}
            </button>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            <span className="max-w-[240px] truncate font-medium text-[#181411] dark:text-[#F4EFE6]">
              {product.name}
            </span>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleWishlist && (
            <button
              type="button"
              data-testid="pdp-wishlist-btn"
              aria-pressed={isWishlisted}
              onClick={() => onToggleWishlist(product.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                isWishlisted
                  ? 'border-[#C2412D] bg-[#C2412D] text-white'
                  : 'border-[#CEC5B6] bg-[#FFFEFA] text-[#181411] hover:border-[#C2412D] hover:text-[#C2412D] dark:border-[#342F2A] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:text-[#E86D57]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
              <span>{isWishlisted ? 'Saved' : 'Save'}</span>
            </button>
          )}

          <a
            href={buildWhatsAppProductShareUrl(
              { ...product, price: unitPrice, originalPrice: unitOriginalPrice, unitLabel: selectedPack },
              storeName,
              typeof window !== 'undefined'
                ? `${window.location.origin}${window.location.pathname}${buildProductHash(product.id)}`
                : buildProductHash(product.id),
              supportContact
            )}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="pdp-whatsapp-share"
            title="Inquire about this product on WhatsApp"
            onClick={() => {
              const url =
                typeof window !== 'undefined'
                  ? `${window.location.origin}${window.location.pathname}${buildProductHash(product.id)}`
                  : buildProductHash(product.id);
              const text = buildWhatsAppProductMessage(
                { ...product, price: unitPrice, originalPrice: unitOriginalPrice, unitLabel: selectedPack },
                storeName,
                url
              );
              try {
                void navigator.clipboard?.writeText(text);
              } catch {
                // ignore clipboard restrictions
              }
              setCopiedWhatsApp(true);
              window.setTimeout(() => setCopiedWhatsApp(false), 2200);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2F4F44]/35 bg-[#F2F6F4] px-3 text-xs font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white dark:border-[#5D9B84]/40 dark:bg-[#1A2A24] dark:text-[#84D5B8] dark:hover:bg-[#2F4F44] dark:hover:text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{copiedWhatsApp ? 'Opening · Copied' : 'WhatsApp'}</span>
          </a>

          <button
            type="button"
            onClick={() => void handleShareLink()}
            aria-label="Copy link to this product"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#2F4F44] dark:text-[#6EC1A4]" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          {isAdmin && onDeleteProduct && (
            confirmingDelete ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#C2412D] bg-[#FDF2F0] px-2.5 py-1 dark:border-[#E86D57] dark:bg-[#2B1B18]">
                <span className="text-[11px] font-semibold text-[#9E2A1B] dark:text-[#F3A192]">
                  Delete?
                </span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="rounded-lg bg-[#C2412D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#A13221] disabled:opacity-50"
                >
                  {deleting ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#615850] hover:text-[#181411] dark:text-[#C4BBB0] dark:hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label={`Delete ${product.name}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E7C2B9] bg-[#FDF2EF] px-3 text-xs font-semibold text-[#C2412D] transition-colors hover:bg-[#C2412D] hover:text-white dark:border-[#6A2E23] dark:bg-[#2E1915] dark:text-[#F3A192] dark:hover:bg-[#C2412D] dark:hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Product</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Flipkart / Meesho Inspired 2-Column Split */}
      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Sticky Product Gallery + Desktop Dual CTA Bar */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-4 shadow-xs dark:border-[#2F2B26] dark:bg-[#191714]">
            {/* Primary Media Stage: Pure Gesture Swipe Gallery (No Arrows / Buttons) */}
            {mediaMode === 'photo' ? (
              <ProductSwipeGallery
                images={galleryImages}
                productName={product.name}
                sku={product.sku}
                categoryId={product.categoryId}
                unitLabel={selectedPack}
              />
            ) : (
              <ProductShowroom3D
                activeCategory={product.categoryId}
                onSelectCategory={() => {}}
                onShopDepartment={() => {}}
                theme={theme}
                compact
              />
            )}

            {/* Thumbnail Switcher Strip (Photos + 3D Studio) */}
            <div
              className="mt-3 grid grid-cols-2 gap-2.5"
              role="tablist"
              aria-label="Product media views"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mediaMode === 'photo'}
                onClick={() => setMediaMode('photo')}
                className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                  mediaMode === 'photo'
                    ? 'border-[#181411] bg-[#F5F1E9] text-[#181411] dark:border-[#F4EFE6] dark:bg-[#24201C] dark:text-[#F4EFE6]'
                    : 'border-[#DDD6CA] bg-white text-[#615850] hover:border-[#181411]/40 dark:border-[#342F2A] dark:bg-[#151311] dark:text-[#ABA196]'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DDD6CA] bg-[#EFE9DD] dark:border-[#342F2A] dark:bg-[#221F1B]">
                  {galleryImages[0] ? (
                    <img
                      src={galleryImages[0]}
                      alt={`${product.name} — ${dept.name}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">
                    {galleryImages.length > 1 ? `Photos (${galleryImages.length})` : 'Product Photo'}
                  </span>
                  <span className="block truncate text-[11px] opacity-75">
                    {galleryImages.length > 1 ? 'Swipe to explore' : 'High-res view'}
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mediaMode === '3d'}
                onClick={() => setMediaMode('3d')}
                className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                  mediaMode === '3d'
                    ? 'border-[#181411] bg-[#F5F1E9] text-[#181411] dark:border-[#F4EFE6] dark:bg-[#24201C] dark:text-[#F4EFE6]'
                    : 'border-[#DDD6CA] bg-white text-[#615850] hover:border-[#181411]/40 dark:border-[#342F2A] dark:bg-[#151311] dark:text-[#ABA196]'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]">
                  <Box className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">3D Studio View</span>
                  <span className="block truncate text-[11px] opacity-75">Drag to rotate</span>
                </span>
              </button>
            </div>

            {/* Desktop Dual Action Bar (Flipkart & Meesho Signature) */}
            <div className="mt-4 hidden grid-cols-2 gap-3 md:grid">
              <button
                type="button"
                data-testid="pdp-add-to-bag-btn"
                disabled={outOfStock}
                onClick={handleAdd}
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  justAdded
                    ? 'border-[#2F4F44] bg-[#2F4F44] text-white'
                    : 'border-[#181411] bg-[#181411] text-white hover:bg-[#2E2722] dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[#E5DEC9]'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    <span>Add to Bag</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="pdp-buy-now-btn"
                disabled={outOfStock}
                onClick={handleDirectBuy}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:bg-[#C7BEB2] dark:disabled:bg-[#3A352F] dark:disabled:text-[#B8AFA4]"
              >
                <Zap className="h-4 w-4 fill-current" />
                <span>{outOfStock ? 'Out of Stock' : 'Buy Now'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Pricing, Sizes, Delivery, Specs */}
        <div className="space-y-5 lg:col-span-7">
          {/* Core Identity & INR Pricing Card */}
          <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-5 sm:p-6 dark:border-[#2F2B26] dark:bg-[#191714]/95">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSelectCategory(product.categoryId)}
                className="font-semibold uppercase tracking-[0.12em] text-[#C2412D] hover:underline dark:text-[#E06852]"
              >
                {dept.name}
              </button>
              <span className="font-mono text-[11px] text-[#615850] tabular-nums dark:text-[#ABA196]">
                SKU: {product.sku}
              </span>
            </div>

            <h1
              data-testid="pdp-product-title"
              className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[#181411] sm:text-3xl dark:text-[#F4EFE6]"
            >
              {product.name}
            </h1>

            {/* Flipkart / Meesho Inspired Price & Savings Strip */}
            <div className="mt-4 rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-4 dark:border-[#2E2A25] dark:bg-[#211E1A]">
              {discount.hasDiscount && (
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#2F4F44] dark:text-[#6EC1A4]">
                  Special Offer Price
                </p>
              )}
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <span
                  data-testid="pdp-selling-price"
                  className="font-mono text-3xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]"
                >
                  {formatInr(unitPrice)}
                </span>
                {discount.hasDiscount && unitOriginalPrice && (
                  <>
                    <span className="font-mono text-base text-[#5C534B] line-through tabular-nums dark:text-[#B8AFA4]">
                      {formatInr(unitOriginalPrice)}
                    </span>
                    <span className="rounded-lg bg-[#2F4F44]/12 px-2 py-0.5 font-mono text-xs font-bold text-[#2F4F44] dark:bg-[#2F4F44]/35 dark:text-[#84D5B8]">
                      {discount.discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#615850] dark:text-[#ABA196]">
                {discount.hasDiscount && (
                  <span className="font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
                    You save {formatInr(discount.savingsAmount)}
                  </span>
                )}
                <span>Inclusive of all taxes</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    outOfStock
                      ? 'font-semibold text-[#C2412D] dark:text-[#E06852]'
                      : product.stock <= 25
                        ? 'font-semibold text-[#C2412D] dark:text-[#E06852]'
                        : 'font-semibold text-[#2F4F44] dark:text-[#6EC1A4]'
                  }
                >
                  {outOfStock
                    ? 'Currently Sold Out'
                    : product.stock <= 25
                      ? `Hurry! Only ${product.stock} left in stock`
                      : `In Stock (${product.stock} units ready)`}
                </span>
              </div>
            </div>

            {/* Size / Pack Selector + Category Size Chart */}
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Select Size / Pack
                </span>
                <button
                  type="button"
                  onClick={() => setShowSizeChart((prev) => !prev)}
                  aria-expanded={showSizeChart}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2412D] hover:underline dark:text-[#E06852]"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>{showSizeChart ? 'Hide Size Chart' : 'Size Chart'}</span>
                </button>
              </div>

              <div
                className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4"
                role="radiogroup"
                aria-label="Choose product size or pack"
              >
                {product.packOptions.map((option) => {
                  const optionPrice = computePackPrice(product.price, option);
                  const active = selectedPack === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedPack(option)}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-[#C2412D] bg-[#FDF2F0] text-[#181411] ring-1 ring-[#C2412D] dark:border-[#E06852] dark:bg-[#2B1B18] dark:text-[#F4EFE6] dark:ring-[#E06852]'
                          : 'border-[#DDD6CA] bg-white text-[#181411] hover:border-[#181411]/40 dark:border-[#342F2A] dark:bg-[#221F1B] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]'
                      }`}
                    >
                      <span className="text-xs font-bold whitespace-nowrap">{option}</span>
                      <span className="mt-0.5 font-mono text-xs text-[#615850] tabular-nums dark:text-[#ABA196]">
                        {formatInr(optionPrice)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {showSizeChart && (
                <div
                  data-testid="pdp-size-chart"
                  className="mt-3 overflow-x-auto rounded-xl border border-[#DDD6CA] bg-[#FAF7F1] dark:border-[#342F2A] dark:bg-[#13110F]"
                >
                  <div className="border-b border-[#EAE2D6] px-3 py-2 text-xs font-semibold text-[#181411] dark:border-[#2C2823] dark:text-[#F4EFE6]">
                    {dept.name} · {sizeChart.title}
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EAE2D6] text-[10px] font-semibold uppercase tracking-wider text-[#615850] dark:border-[#2C2823] dark:text-[#ABA196]">
                        <th className="px-3 py-2">{sizeChart.columnHeaders[0]}</th>
                        <th className="px-3 py-2">{sizeChart.columnHeaders[1]}</th>
                        <th className="px-3 py-2">{sizeChart.columnHeaders[2]}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE9DD] dark:divide-[#2C2823]">
                      {sizeChart.guideRows.map((row) => (
                        <tr key={row.size}>
                          <td className="px-3 py-2 font-mono font-semibold text-[#181411] whitespace-nowrap dark:text-[#F4EFE6]">
                            {row.size}
                          </td>
                          <td className="px-3 py-2 text-[#46403B] dark:text-[#C4BBB0]">
                            {row.fit}
                          </td>
                          <td className="px-3 py-2 text-[#615850] dark:text-[#ABA196]">
                            {row.detail}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quantity & Live Line Total Row */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE2D6] pt-4 dark:border-[#2C2823]">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  Quantity
                </span>
                <div className="inline-flex items-center rounded-xl border border-[#CEC5B6] bg-white dark:border-[#3A352F] dark:bg-[#221F1B]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="inline-flex h-10 w-10 items-center justify-center text-[#181411] hover:bg-[#F5F1E9] dark:text-[#F4EFE6] dark:hover:bg-[#2C2823]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span
                    data-testid="pdp-quantity-value"
                    className="w-10 text-center font-mono text-sm font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || quantity >= product.stock}
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    aria-label="Increase quantity"
                    className="inline-flex h-10 w-10 items-center justify-center text-[#181411] hover:bg-[#F5F1E9] disabled:opacity-40 dark:text-[#F4EFE6] dark:hover:bg-[#2C2823]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="text-right">
                <span className="block text-[11px] text-[#615850] dark:text-[#ABA196]">
                  Order Total ({quantity} × {selectedPack})
                </span>
                <span className="font-mono text-lg font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                  {formatInr(lineTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Delivery, Payment & Trust Highlights Card */}
          <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-5 sm:p-6 dark:border-[#2F2B26] dark:bg-[#191714]/95">
            <h2 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
              Delivery &amp; Services
            </h2>

            <div className="mt-3.5 space-y-3 text-xs">
              {/* Free Indian PIN Code Delivery & COD Estimator */}
              <div
                data-testid="pdp-pincode-checker"
                className="rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-3.5 dark:border-[#2C2823] dark:bg-[#221F1B]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="pdp-pincode-input"
                    className="font-semibold text-[#181411] dark:text-[#F4EFE6]"
                  >
                    Check Delivery &amp; COD by PIN Code
                  </label>
                  <span className="text-[11px] text-[#615850] dark:text-[#ABA196]">
                    Pan-India Speed Check
                  </span>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = pinInput.trim();
                    setCheckedPin(trimmed);
                    if (/^[1-9][0-9]{5}$/.test(trimmed) && onSavePincode) {
                      onSavePincode(trimmed);
                    }
                  }}
                  className="mt-2 flex items-center gap-2"
                >
                  <input
                    id="pdp-pincode-input"
                    data-testid="pdp-pincode-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit PIN (e.g. 560038)"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-[#CEC5B6] bg-white px-3 font-mono text-xs text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#191714] dark:text-[#F4EFE6]"
                  />
                  <button
                    type="submit"
                    data-testid="pdp-pincode-check-btn"
                    className="h-9 shrink-0 rounded-lg bg-[#181411] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary)] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
                  >
                    Check
                  </button>
                </form>

                {checkedPin && (() => {
                  const est = estimateDeliveryByPincode(
                    checkedPin,
                    lineTotal,
                    freeShippingThreshold,
                    standardShippingFee
                  );
                  if (!est.valid) {
                    return (
                      <p className="mt-2 text-[11px] font-semibold text-[#C2412D] dark:text-[#E86D57]">
                        {est.error}
                      </p>
                    );
                  }
                  return (
                    <div
                      data-testid="pdp-pincode-result"
                      className="mt-2.5 space-y-1 border-t border-[#EAE2D6] pt-2 text-[11px] dark:border-[#342F2A]"
                    >
                      <p className="font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
                        Delivery to {est.pincode} ({est.regionLabel}) in {est.etaDays}
                      </p>
                      <p className="text-[#46403B] dark:text-[#C4BBB0]">
                        Cash on Delivery Available · {est.shippingNote}
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div className="flex items-start gap-3 rounded-xl bg-[#F5F1E9] p-3 dark:bg-[#221F1B]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2F4F44] dark:text-[#6EC1A4]" />
                <div>
                  {savedAddress ? (
                    <>
                      <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                        Deliver to {savedAddress.customerName} — {savedAddress.postalCode}
                      </p>
                      <p className="mt-0.5 text-[#615850] dark:text-[#ABA196]">
                        {savedAddress.shippingAddress} · Auto-filled on Buy Now checkout
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                        Fast Doorstep Delivery · One-Time Address Save
                      </p>
                      <p className="mt-0.5 text-[#615850] dark:text-[#ABA196]">
                        {freeShippingThreshold <= 0
                          ? 'Free standard shipping on all orders.'
                          : `Free standard shipping on orders ${formatInr(freeShippingThreshold)} and above.`}{' '}
                        Enter your address once for faster repeat checkout.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE2D6] p-3 dark:border-[#2C2823]">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                  <div>
                    <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                      Cash on Delivery
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#615850] dark:text-[#ABA196]">
                      COD &amp; Pay Online at Doorstep
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE2D6] p-3 dark:border-[#2C2823]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2F4F44] dark:text-[#6EC1A4]" />
                  <div>
                    <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                      Factory-Sealed
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#615850] dark:text-[#ABA196]">
                      {supportContact || '48-hr damage replacement'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE2D6] p-3 dark:border-[#2C2823]">
                  <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#181411] dark:text-[#F4EFE6]" />
                  <div>
                    <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                      {storeName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#615850] dark:text-[#ABA196]">
                      Official direct seller
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Product Details & Specifications Card */}
          <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-5 sm:p-6 dark:border-[#2F2B26] dark:bg-[#191714]/95">
            <h2 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
              Product Details &amp; Specifications
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#46403B] dark:text-[#C4BBB0]">
              {product.description}
            </p>

            <dl className="mt-4 divide-y divide-[#EFE9DD] border-t border-[#EFE9DD] text-xs dark:divide-[#2C2823] dark:border-[#2C2823]">
              <div className="grid grid-cols-3 gap-3 py-2.5">
                <dt className="font-medium text-[#615850] dark:text-[#ABA196]">Category</dt>
                <dd className="col-span-2 font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  {dept.name}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-2.5">
                <dt className="font-medium text-[#615850] dark:text-[#ABA196]">SKU Code</dt>
                <dd className="col-span-2 font-mono font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  {product.sku}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-2.5">
                <dt className="font-medium text-[#615850] dark:text-[#ABA196]">Available Sizes</dt>
                <dd className="col-span-2 font-medium text-[#181411] dark:text-[#F4EFE6]">
                  {product.packOptions.join(', ')}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-2.5">
                <dt className="font-medium text-[#615850] dark:text-[#ABA196]">Fulfillment</dt>
                <dd className="col-span-2 text-[#181411] dark:text-[#F4EFE6]">
                  Factory-Sealed · Non-Returnable Final Sale (48-hour transit damage replacement)
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Similar Products Section (Flipkart / Meesho Style Discovery) */}
      {relatedProducts.length > 0 && (
        <div className="mt-12 border-t border-[#DDD6CA]/90 pt-8 dark:border-[#2C2823]">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C2412D] dark:text-[#E06852]">
                Keep Exploring
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
                Similar Products
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory(product.categoryId)}
              className="text-xs font-semibold text-[#C2412D] hover:underline dark:text-[#E06852]"
            >
              View All in {dept.shortName}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((rel) => {
              const relDisc = calculateDiscount(rel.originalPrice, rel.price);
              const relOut = rel.stock <= 0;
              return (
                <article
                  key={rel.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-[#2F2B26] dark:bg-[#191714]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(rel)}
                    aria-label={`View ${rel.name} details`}
                    className="block w-full text-left"
                  >
                    <ProductVisual
                      name={rel.name}
                      sku={rel.sku}
                      categoryId={rel.categoryId}
                      image={rel.image}
                      unitLabel={rel.unitLabel}
                    />
                  </button>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(rel)}
                        className="line-clamp-2 text-left text-sm font-bold text-[#181411] hover:text-[#C2412D] dark:text-[#F4EFE6] dark:hover:text-[#E06852]"
                      >
                        {rel.name}
                      </button>
                      <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
                        <span className="font-mono text-sm font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                          {formatInr(rel.price)}
                        </span>
                        {relDisc.hasDiscount && rel.originalPrice && (
                          <>
                            <span className="font-mono text-[11px] text-[#5C534B] line-through tabular-nums dark:text-[#B8AFA4]">
                              {formatInr(rel.originalPrice)}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-[#2F4F44] dark:text-[#6EC1A4]">
                              {relDisc.discountPercent}% OFF
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#EFE9DD] pt-3 dark:border-[#2C2823]">
                      <button
                        type="button"
                        disabled={relOut}
                        onClick={() =>
                          onAddToCart(rel, rel.packOptions[0] || rel.unitLabel || 'Standard', 1)
                        }
                        className="h-9 rounded-lg border border-[#181411] bg-[#FFFEFA] text-xs font-semibold text-[#181411] hover:bg-[#181411] hover:text-white disabled:opacity-45 dark:border-[#F4EFE6] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411]"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        disabled={relOut}
                        onClick={() =>
                          onBuyNow(rel, rel.packOptions[0] || rel.unitLabel || 'Standard', 1)
                        }
                        className="h-9 rounded-lg bg-[var(--brand-primary)] text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-45"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Flipkart / Meesho Action Bar */}
      <div
        data-testid="pdp-mobile-sticky-bar"
        className="fixed inset-x-0 bottom-0 z-50 transform-gpu border-t border-[#DDD6CA] bg-[#FFFEFA]/98 px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.08)] md:hidden dark:border-[#2C2823] dark:bg-[#141210]/98"
      >
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAdd}
            className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-colors disabled:opacity-50 ${
              justAdded
                ? 'border-[#2F4F44] bg-[#2F4F44] text-white'
                : 'border-[#181411] bg-[#FFFEFA] text-[#181411] dark:border-[#F4EFE6] dark:bg-[#1B1916] dark:text-[#F4EFE6]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4" />
                <span>Add to Bag</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleDirectBuy}
            className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:bg-[#C7BEB2] dark:disabled:bg-[#3A352F]"
          >
            <Zap className="h-4 w-4 fill-current" />
            <span>
              {outOfStock ? 'Sold Out' : `Buy Now · ${formatInr(lineTotal)}`}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
