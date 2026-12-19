import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  CartItem,
  CheckoutInput,
  OrderRecord,
  Product,
  SavedCustomerAddress,
} from '../types/store';
import { getDepartmentById } from '../data/catalog';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  calculateCartSummary,
  formatInr,
  validateCheckoutInput,
  type CheckoutValidationErrors,
} from '../utils/storeLogic';
import { InvoiceModal } from './InvoiceModal';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  directBuyItem?: CartItem | null;
  products: Product[];
  defaultEmail?: string;
  defaultName?: string;
  savedAddress: SavedCustomerAddress | null;
  storeName?: string;
  supportContact?: string;
  freeShippingThreshold?: number;
  standardShippingFee?: number;
  isAuthenticated: boolean;
  onClose: () => void;
  onRequestSignIn: () => void;
  onUpdateQty: (productId: string, packOption: string, delta: number) => void;
  onUpdateDirectBuyQty?: (delta: number) => void;
  onRemoveItem: (productId: string, packOption: string) => void;
  onClearCart: () => void;
  onPlaceOrder: (input: CheckoutInput) => Promise<OrderRecord>;
  onViewOrders: () => void;
}

export function CartDrawer({
  open,
  items,
  directBuyItem = null,
  products,
  defaultEmail = '',
  defaultName = '',
  savedAddress,
  storeName = 'KOVA Direct',
  supportContact = '48-hour transit damage replacement',
  freeShippingThreshold = FREE_SHIPPING_THRESHOLD,
  standardShippingFee = STANDARD_SHIPPING_FEE,
  isAuthenticated,
  onClose,
  onRequestSignIn,
  onUpdateQty,
  onUpdateDirectBuyQty,
  onRemoveItem,
  onClearCart,
  onPlaceOrder,
  onViewOrders,
}: CartDrawerProps) {
  const isDirectBuy = Boolean(directBuyItem);
  const activeItems = directBuyItem ? [directBuyItem] : items;
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>(
    directBuyItem ? 'checkout' : 'bag'
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [errors, setErrors] = useState<CheckoutValidationErrors>({});
  const [editingAddress, setEditingAddress] = useState(!savedAddress);
  const [form, setForm] = useState<CheckoutInput>({
    customerName: savedAddress?.customerName || defaultName,
    customerEmail: savedAddress?.customerEmail || defaultEmail,
    customerPhone: savedAddress?.customerPhone || '',
    shippingAddress: savedAddress?.shippingAddress || '',
    postalCode: savedAddress?.postalCode || '',
    paymentMethod: 'online_doorstep',
    acceptedFinalSale: false,
    ageConsentAccepted: false,
  });

  useEffect(() => {
    if (savedAddress) {
      setForm((prev) => ({
        ...prev,
        customerName: savedAddress.customerName || prev.customerName || defaultName,
        customerEmail: savedAddress.customerEmail || prev.customerEmail || defaultEmail,
        customerPhone: savedAddress.customerPhone || prev.customerPhone,
        shippingAddress: savedAddress.shippingAddress || prev.shippingAddress,
        postalCode: savedAddress.postalCode || prev.postalCode,
      }));
      setEditingAddress(false);
    } else {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || defaultName,
        customerEmail: prev.customerEmail || defaultEmail,
      }));
      setEditingAddress(true);
    }
  }, [savedAddress, defaultName, defaultEmail]);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setConfirmedOrder(null);
    setSubmitError(null);
    setErrors({});
    if (directBuyItem) {
      setStep('checkout');
    } else {
      setStep('bag');
    }
  }, [open, directBuyItem]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !invoiceOpen) {
        if (step === 'confirmed') {
          setStep('bag');
          setConfirmedOrder(null);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, invoiceOpen, step, onClose]);

  if (!open) return null;

  const summary = calculateCartSummary(activeItems, {
    freeShippingThreshold,
    standardShippingFee,
  });
  const progressPct =
    freeShippingThreshold <= 0
      ? 100
      : Math.min(100, Math.round((summary.subtotal / freeShippingThreshold) * 100));

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!isAuthenticated) {
      setSubmitError('Please sign in with your account before placing an order.');
      onRequestSignIn();
      return;
    }
    const validation = validateCheckoutInput(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      if (
        validation.customerName ||
        validation.customerEmail ||
        validation.customerPhone ||
        validation.shippingAddress ||
        validation.postalCode
      ) {
        setEditingAddress(true);
      }
      return;
    }

    setSubmitting(true);
    try {
      const order = await onPlaceOrder(form);
      setConfirmedOrder(order);
      setEditingAddress(false);
      setStep('confirmed');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to complete order.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#FFFEFA] text-[#181411] shadow-2xl dark:bg-[#171513] dark:text-[#F4EFE6]">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#DDD6CA] px-5 py-4 dark:border-[#2B2723] sm:px-6">
          <div className="flex items-center gap-2">
            {step === 'checkout' && !isDirectBuy && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                aria-label="Back to shopping bag"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#181411] hover:bg-[#EFE9DD] dark:text-[#F4EFE6] dark:hover:bg-[#25211D]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
              {step === 'bag' && `Your Bag (${summary.itemCount})`}
              {step === 'checkout' && (isDirectBuy ? 'Buy Now Checkout' : 'Direct Checkout')}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close bag drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#181411] hover:bg-[#EFE9DD] dark:text-[#F4EFE6] dark:hover:bg-[#25211D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFE9DD] text-[#615850] dark:bg-[#25211D] dark:text-[#A39A90]">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-base font-semibold text-[#181411] dark:text-[#F4EFE6]">
                    Your bag is empty
                  </p>
                  <p className="mt-1 max-w-xs text-sm text-[#615850] dark:text-[#A39A90]">
                    Browse any of our 10 curated departments to add factory-sealed everyday essentials.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 h-11 rounded-xl bg-[#181411] px-5 text-sm font-semibold text-white hover:bg-[#2F2822] dark:bg-[#F4EFE6] dark:text-[#181411]"
                  >
                    Explore Categories
                  </button>
                </div>
              ) : (
                <div>
                  <div className="rounded-xl bg-[#F5F1E9] p-3.5 dark:bg-[#221F1C]">
                    <p className="text-xs font-medium text-[#181411] dark:text-[#F4EFE6]">
                      {summary.remainingForFreeShipping === 0 ? (
                        'You unlocked Free Standard Shipping.'
                      ) : (
                        <>
                          Add{' '}
                          <span className="font-mono font-semibold tabular-nums">
                            {formatInr(summary.remainingForFreeShipping)}
                          </span>{' '}
                          more for Free Standard Shipping.
                        </>
                      )}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DDD6CA] dark:bg-[#342F2A]">
                      <div
                        className="h-full rounded-full bg-[#2F4F44] transition-all duration-200 dark:bg-[#6EC1A4]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#615850] dark:text-[#A39A90]">
                      {items.length} {items.length === 1 ? 'line item' : 'line items'} ·{' '}
                      <span className="font-mono text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                        {summary.itemCount} {summary.itemCount === 1 ? 'unit' : 'units'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="text-xs font-medium text-[#615850] underline-offset-2 hover:text-[#C2412D] hover:underline dark:text-[#A39A90] dark:hover:text-[#E86D57]"
                    >
                      Clear Bag
                    </button>
                  </div>

                  <ul className="mt-2 divide-y divide-[#EAE2D6] dark:divide-[#2B2723]">
                    {items.map((item) => {
                      const product = products.find((p) => p.id === item.productId);
                      const dept = getDepartmentById(item.categoryId);
                      const atStockCap = product ? item.quantity >= product.stock : false;

                      return (
                        <li
                          key={`${item.productId}-${item.packOption}`}
                          className="flex items-start justify-between gap-3.5 py-4"
                        >
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#DDD6CA] bg-[#EFE9DD] dark:border-[#342F2A] dark:bg-[#221F1C]">
                            {product?.image ? (
                              <img
                                src={product.image}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div
                                className="flex h-full w-full items-center justify-center font-mono text-[10px] font-semibold text-[#181411]"
                                style={{ backgroundColor: dept.surfaceTint }}
                              >
                                {item.sku.slice(-2)}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                              {item.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[#615850] dark:text-[#A39A90]">
                              {item.packOption} ·{' '}
                              <span className="font-mono tabular-nums">
                                {formatInr(item.unitPrice)}
                              </span>{' '}
                              each
                            </p>
                            <div className="mt-2.5 flex items-center gap-2">
                              <div className="inline-flex items-center rounded-lg border border-[#DDD6CA] bg-white dark:border-[#342F2A] dark:bg-[#221F1C]">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.productId, item.packOption, -1)}
                                  aria-label={`Decrease quantity for ${item.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center text-[#181411] hover:bg-[#F5F1E9] dark:text-[#F4EFE6] dark:hover:bg-[#2D2925]"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  disabled={atStockCap}
                                  onClick={() => onUpdateQty(item.productId, item.packOption, 1)}
                                  aria-label={`Increase quantity for ${item.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center text-[#181411] hover:bg-[#F5F1E9] disabled:opacity-40 dark:text-[#F4EFE6] dark:hover:bg-[#2D2925]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.productId, item.packOption)}
                                aria-label={`Remove ${item.name} from bag`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-[#615850] hover:bg-[#FDF2F0] hover:text-[#C2412D] dark:text-[#A39A90] dark:hover:bg-[#2B1A17] dark:hover:text-[#E86D57]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>

                          <p className="font-mono text-sm font-semibold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                            {formatInr(item.unitPrice * item.quantity)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4" noValidate>
              {!isAuthenticated && (
                <div
                  data-testid="checkout-signin-gate"
                  className="rounded-2xl border border-[#C2412D]/40 bg-[#FDF2F0] p-4 dark:border-[#E86D57]/40 dark:bg-[#2B1B18]"
                >
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#A13221] dark:text-[#F29C8B]" />
                    <div className="flex-1">
                      <p className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                        Sign in required to order
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4A433D] dark:text-[#D1C9BE]">
                        Guests cannot place orders. Sign in with your account to complete checkout and track delivery.
                      </p>
                      <button
                        type="button"
                        onClick={onRequestSignIn}
                        className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#181411] px-3.5 text-xs font-semibold text-white hover:bg-[#2F2822] dark:bg-[#F4EFE6] dark:text-[#181411]"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Sign In to Order</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isDirectBuy && directBuyItem && (() => {
                const directProd = products.find((p) => p.id === directBuyItem.productId);
                const maxStock = directProd?.stock ?? 99;
                return (
                  <div
                    data-testid="direct-buy-summary"
                    className="rounded-2xl border border-[#C2412D]/30 bg-[#FDF2F0]/80 p-3.5 dark:border-[#E06852]/35 dark:bg-[#2B1B18]/75"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C2412D] dark:text-[#E86D57]">
                      <Zap className="h-3.5 w-3.5 fill-current" />
                      <span>Direct Buy Item</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#DDD6CA] bg-white dark:border-[#342F2A] dark:bg-[#191714]">
                        {directProd?.image ? (
                          <img
                            src={directProd.image}
                            alt={directBuyItem.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-[10px] font-semibold">
                            {directBuyItem.sku.slice(-2)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                          {directBuyItem.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#615850] dark:text-[#ABA196]">
                          {directBuyItem.packOption} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatInr(directBuyItem.unitPrice)}
                          </span>
                        </p>
                        {onUpdateDirectBuyQty && (
                          <div className="mt-2 inline-flex items-center rounded-lg border border-[#DDD6CA] bg-white dark:border-[#342F2A] dark:bg-[#191714]">
                            <button
                              type="button"
                              disabled={directBuyItem.quantity <= 1}
                              onClick={() => onUpdateDirectBuyQty(-1)}
                              aria-label="Decrease direct buy quantity"
                              className="inline-flex h-7 w-7 items-center justify-center text-[#181411] disabled:opacity-40 dark:text-[#F4EFE6]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-bold tabular-nums">
                              {directBuyItem.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={directBuyItem.quantity >= maxStock}
                              onClick={() => onUpdateDirectBuyQty(1)}
                              aria-label="Increase direct buy quantity"
                              className="inline-flex h-7 w-7 items-center justify-center text-[#181411] disabled:opacity-40 dark:text-[#F4EFE6]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="font-mono text-sm font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                        {formatInr(directBuyItem.unitPrice * directBuyItem.quantity)}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {savedAddress && !editingAddress ? (
                <div
                  data-testid="saved-address-card"
                  className="rounded-2xl border border-[#2F4F44]/25 bg-[#F2F6F4] p-4 dark:border-[#6EC1A4]/25 dark:bg-[#172620]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2F4F44] dark:text-[#6EC1A4]" />
                      <div>
                        <p className="text-xs font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
                          Saved Delivery Address · Auto-filled
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                          {form.customerName}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#46403B] dark:text-[#C4BCB2]">
                          {form.shippingAddress}, {form.postalCode}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-[#615850] dark:text-[#A39A90]">
                          {form.customerPhone} · {form.customerEmail}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingAddress(true)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CEC5B6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Change</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                      {savedAddress ? 'Update Delivery Address' : 'Delivery Details (Saved After 1st Order)'}
                    </p>
                    {savedAddress && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((f) => ({
                            ...f,
                            customerName: savedAddress.customerName,
                            customerEmail: savedAddress.customerEmail,
                            customerPhone: savedAddress.customerPhone,
                            shippingAddress: savedAddress.shippingAddress,
                            postalCode: savedAddress.postalCode,
                          }));
                          setEditingAddress(false);
                        }}
                        className="text-xs font-semibold text-[#2F4F44] hover:underline dark:text-[#6EC1A4]"
                      >
                        Use Saved Address
                      </button>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      maxLength={100}
                      value={form.customerName}
                      onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                      placeholder="Maya Patel"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                    />
                    {errors.customerName && (
                      <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{errors.customerName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                      >
                        Gmail / Email
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        maxLength={160}
                        value={form.customerEmail}
                        onChange={(e) => setForm((f) => ({ ...f, customerEmail: e.target.value }))}
                        placeholder="maya@gmail.com"
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                      />
                      {errors.customerEmail && (
                        <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{errors.customerEmail}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                      >
                        Phone Number
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        maxLength={24}
                        value={form.customerPhone}
                        onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))}
                        placeholder="+1 555-019-2834"
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                      />
                      {errors.customerPhone && (
                        <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{errors.customerPhone}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      Delivery Street Address
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      required
                      maxLength={240}
                      value={form.shippingAddress}
                      onChange={(e) => setForm((f) => ({ ...f, shippingAddress: e.target.value }))}
                      placeholder="742 Market Street, Apt 4B, San Francisco"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                    />
                    {errors.shippingAddress && (
                      <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{errors.shippingAddress}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-postal"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      Postal / ZIP Code
                    </label>
                    <input
                      id="checkout-postal"
                      type="text"
                      required
                      maxLength={16}
                      value={form.postalCode}
                      onChange={(e) => setForm((f) => ({ ...f, postalCode: e.target.value }))}
                      placeholder="94107"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                    />
                    {errors.postalCode && (
                      <p className="mt-1 text-xs text-[#C2412D] dark:text-[#E86D57]">{errors.postalCode}</p>
                    )}
                  </div>
                </div>
              )}

              <fieldset>
                <legend className="text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  Payment Method
                </legend>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    data-testid="payment-online-doorstep"
                    onClick={() => setForm((f) => ({ ...f, paymentMethod: 'online_doorstep' }))}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                      form.paymentMethod === 'online_doorstep'
                        ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                        : 'border-[#DDD6CA] bg-white text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]'
                    }`}
                  >
                    Pay Online at Your Doorstep
                    <span
                      className={`mt-0.5 block font-normal ${
                        form.paymentMethod === 'online_doorstep'
                          ? 'text-white/75 dark:text-[#181411]/75'
                          : 'text-[#615850] dark:text-[#A39A90]'
                      }`}
                    >
                      UPI / QR / Card on delivery
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="payment-cod"
                    onClick={() => setForm((f) => ({ ...f, paymentMethod: 'cod' }))}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                      form.paymentMethod === 'cod'
                        ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                        : 'border-[#DDD6CA] bg-white text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]'
                    }`}
                  >
                    Cash on Delivery
                    <span
                      className={`mt-0.5 block font-normal ${
                        form.paymentMethod === 'cod'
                          ? 'text-white/75 dark:text-[#181411]/75'
                          : 'text-[#615850] dark:text-[#A39A90]'
                      }`}
                    >
                      Pay cash at doorstep
                    </span>
                  </button>
                </div>
              </fieldset>

              <div className="space-y-3 rounded-xl border border-[#EAE2D6] bg-[#F5F1E9] p-3.5 dark:border-[#2B2723] dark:bg-[#221F1C]">
                <div>
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#181411] dark:text-[#F4EFE6]">
                    <input
                      id="checkout-final-sale"
                      type="checkbox"
                      checked={form.acceptedFinalSale}
                      onChange={(e) => setForm((f) => ({ ...f, acceptedFinalSale: e.target.checked }))}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#8F8579] accent-[#C2412D]"
                    />
                    <span>
                      I understand all sealed everyday goods are{' '}
                      <strong>Non-Returnable Final Sale</strong> (eligible for transit damage replacement within 48 hours of delivery with unboxing photo proof).
                    </span>
                  </label>
                  {errors.acceptedFinalSale && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-[#A13221] dark:text-[#F29C8B]">
                      {errors.acceptedFinalSale}
                    </p>
                  )}
                </div>

                <div className="border-t border-[#DDD6CA] pt-3 dark:border-[#342F2A]">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#181411] dark:text-[#F4EFE6]">
                    <input
                      id="checkout-age-consent"
                      data-testid="checkout-age-consent-checkbox"
                      type="checkbox"
                      checked={Boolean(form.ageConsentAccepted)}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, ageConsentAccepted: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#8F8579] accent-[#2F4F44]"
                    />
                    <span>
                      I confirm I am <strong>18 years or older</strong>, or placing this order with parent/guardian consent.
                    </span>
                  </label>
                  {errors.ageConsentAccepted && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-[#A13221] dark:text-[#F29C8B]">
                      {errors.ageConsentAccepted}
                    </p>
                  )}
                </div>
              </div>

              {submitError && (
                <p className="rounded-xl bg-[#FDF2F0] px-3 py-2 text-xs text-[#A13221] dark:bg-[#2B1A17] dark:text-[#F29C8B]">
                  {submitError}
                </p>
              )}
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-5 py-2">
              <div className="flex items-start gap-3 rounded-2xl bg-[#F2F6F4] p-4 dark:bg-[#172620]">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2F4F44] dark:text-[#6EC1A4]" />
                <div>
                  <p className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Order {confirmedOrder.orderNumber} Confirmed — Preparing Shipment
                  </p>
                  <p className="mt-1 text-xs text-[#46403B] dark:text-[#C4BCB2]">
                    Your delivery address is saved for one-tap future orders. Confirmation sent to{' '}
                    {confirmedOrder.customerEmail}.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#DDD6CA] bg-white p-4 text-sm dark:border-[#2B2723] dark:bg-[#221F1C]">
                <p className="text-xs font-semibold text-[#615850] dark:text-[#A39A90]">Receipt Summary</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-[#181411] dark:text-[#F4EFE6]">
                  {confirmedOrder.itemSummaries.map((line, i) => (
                    <li key={i} className="font-mono">
                      {line}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 space-y-1 border-t border-[#EAE2D6] pt-3 text-xs dark:border-[#342F2A]">
                  <div className="flex justify-between text-[#615850] dark:text-[#A39A90]">
                    <span>Payment</span>
                    <span className="font-medium text-[#181411] dark:text-[#F4EFE6]">
                      {confirmedOrder.paymentMethod === 'cod'
                        ? 'Cash on Delivery'
                        : 'Pay Online at Your Doorstep'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#615850] dark:text-[#A39A90]">
                    <span>Deliver To</span>
                    <span className="max-w-[200px] truncate text-right font-medium text-[#181411] dark:text-[#F4EFE6]">
                      {confirmedOrder.shippingAddress}, {confirmedOrder.postalCode}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                    <span>Total Charged</span>
                    <span className="font-mono tabular-nums">{formatInr(confirmedOrder.total)}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setInvoiceOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>View / Download Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAndClose();
                    onViewOrders();
                  }}
                  className="h-11 rounded-xl bg-[#181411] px-4 text-xs font-semibold text-white hover:bg-[#2F2822] dark:bg-[#F4EFE6] dark:text-[#181411]"
                >
                  Track Order Status
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'confirmed' && activeItems.length > 0 && (
          <div className="border-t border-[#DDD6CA] bg-[#F5F1E9] px-5 py-4 dark:border-[#2B2723] dark:bg-[#1E1B18] sm:px-6">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#615850] dark:text-[#A39A90]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#181411] dark:text-[#F4EFE6]">
                  {formatInr(summary.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#615850] dark:text-[#A39A90]">
                <span>Shipping</span>
                <span className="font-mono tabular-nums text-[#181411] dark:text-[#F4EFE6]">
                  {summary.shippingFee === 0 ? 'Free' : formatInr(summary.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#DDD6CA] pt-2 text-base font-bold text-[#181411] dark:border-[#342F2A] dark:text-[#F4EFE6]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatInr(summary.total)}</span>
              </div>
              <p className="pt-0.5 text-[11px] text-[#5C534B] dark:text-[#B8AFA4]">
                Prices inclusive of applicable taxes · Zero hidden handling or checkout fees.
              </p>
            </div>

            {step === 'bag' ? (
              isAuthenticated ? (
                <button
                  type="button"
                  data-testid="proceed-checkout-btn"
                  onClick={() => {
                    setForm((f) => ({
                      ...f,
                      customerName: f.customerName || savedAddress?.customerName || defaultName,
                      customerEmail: f.customerEmail || savedAddress?.customerEmail || defaultEmail,
                      customerPhone: f.customerPhone || savedAddress?.customerPhone || '',
                      shippingAddress: f.shippingAddress || savedAddress?.shippingAddress || '',
                      postalCode: f.postalCode || savedAddress?.postalCode || '',
                    }));
                    setStep('checkout');
                  }}
                  className="mt-4 h-12 w-full rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
                >
                  Proceed to Checkout
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="signin-to-checkout-btn"
                  onClick={onRequestSignIn}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#181411] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2F2822] dark:bg-[#F4EFE6] dark:text-[#181411]"
                >
                  <Lock className="h-4 w-4" />
                  <span>Sign In to Checkout</span>
                </button>
              )
            ) : isAuthenticated ? (
              <button
                type="submit"
                form="checkout-form"
                data-testid="place-order-btn"
                disabled={submitting}
                className="mt-4 h-12 w-full rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:bg-[#C7BEB2] dark:disabled:bg-[#3A3530]"
              >
                {submitting
                  ? 'Confirming Order...'
                  : `Place Final-Sale Order — ${formatInr(summary.total)}`}
              </button>
            ) : (
              <button
                type="button"
                data-testid="signin-to-place-order-btn"
                onClick={onRequestSignIn}
                className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#181411] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2F2822] dark:bg-[#F4EFE6] dark:text-[#181411]"
              >
                <Lock className="h-4 w-4" />
                <span>Sign In to Place Order</span>
              </button>
            )}
          </div>
        )}
      </div>

      <InvoiceModal
        order={invoiceOpen ? confirmedOrder : null}
        storeName={storeName}
        supportContact={supportContact}
        onClose={() => setInvoiceOpen(false)}
      />
    </div>
  );
}
