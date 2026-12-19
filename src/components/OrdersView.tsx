import { useState } from 'react';
import { MessageCircle, Package, Receipt, Search, Truck } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { OrderRecord, OrderStatus } from '../types/store';
import { extractFriendlyErrorMessage, formatInr } from '../utils/storeLogic';
import { buildOrderHelpWhatsAppHref } from '../utils/support';
import { InvoiceModal } from './InvoiceModal';

interface OrdersViewProps {
  orders: OrderRecord[];
  user: User | null;
  storeName?: string;
  supportContact?: string;
  onOpenAuth: () => void;
  onCancelOrder: (order: OrderRecord) => Promise<void>;
  onBackToCatalog: () => void;
}

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

export function OrdersView({
  orders,
  user,
  storeName = 'KOVA Direct',
  supportContact = '48-hour transit damage replacement',
  onOpenAuth,
  onCancelOrder,
  onBackToCatalog,
}: OrdersViewProps) {
  const [lookup, setLookup] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [copiedHelpId, setCopiedHelpId] = useState<string | null>(null);

  const handleWhatsAppHelpClick = (order: OrderRecord) => {
    const paymentLabel =
      order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Pay Online at Your Doorstep';
    const text = `Hi ${storeName} Support, I need help with Order ${order.orderNumber} (Status: ${order.status}, Payment: ${paymentLabel}).`;
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedHelpId(order.id);
    window.setTimeout(() => {
      setCopiedHelpId((cur) => (cur === order.id ? null : cur));
    }, 2200);
  };

  const normalized = lookup.trim().toLowerCase();
  const visibleOrders = normalized
    ? orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(normalized) ||
          o.customerEmail.toLowerCase().includes(normalized)
      )
    : orders;

  const handleCancel = async (order: OrderRecord) => {
    setBusyId(order.id);
    setActionError(null);
    try {
      await onCancelOrder(order);
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, 'Could not cancel this order.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DDD6CA] pb-6 dark:border-[#2B2723] md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C2412D] dark:text-[#E86D57]">
            Order Tracking &amp; Receipts
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
            Your Orders
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#615850] dark:text-[#A39A90]" />
            <input
              type="search"
              aria-label="Search orders by Order ID or email"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder="Search KD-104200..."
              className="h-10 w-full rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] pl-9 pr-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6] sm:w-60"
            />
          </div>
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-10 rounded-xl border border-[#181411] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] transition-colors hover:bg-[#181411] hover:text-white dark:border-[#F4EFE6] dark:bg-[#191715] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411] whitespace-nowrap"
            >
              Sign in with Gmail
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#C2412D]/30 bg-[#FDF2F0] px-4 py-3 text-xs font-semibold text-[#A13221] dark:bg-[#2B1A17] dark:text-[#F29C8B]"
        >
          {actionError}
        </div>
      )}

      {visibleOrders.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] px-6 py-16 text-center dark:border-[#2B2723] dark:bg-[#191715]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFE9DD] text-[#615850] dark:bg-[#25211D] dark:text-[#A39A90]">
            <Package className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
            {orders.length === 0 ? 'No orders placed yet' : 'No matching orders found'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#615850] dark:text-[#A39A90]">
            {orders.length === 0
              ? `Orders placed through ${storeName} appear here immediately, and your delivery address is remembered for future checkouts.`
              : 'Double-check your Order ID (e.g. KD-104200) or clear the search filter.'}
          </p>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="mt-6 h-11 rounded-xl bg-[var(--brand-primary)] px-6 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            Explore Categories
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {visibleOrders.map((order) => {
            const currentStepIdx = STEPS.findIndex((s) => s.key === order.status);
            const isCancelled = order.status === 'cancelled';

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 dark:border-[#2B2723] dark:bg-[#191715] sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE2D6] pb-4 dark:border-[#2B2723]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#615850] dark:text-[#A39A90]">
                      <span className="font-mono font-semibold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(order.createdAtIso).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {order.paymentMethod === 'cod'
                          ? 'Cash on Delivery'
                          : 'Pay Online at Your Doorstep'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.source === 'cloud' ? 'Cloud Synced' : 'Saved Locally'}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#181411] dark:text-[#F4EFE6]">
                      {order.customerName} — {order.shippingAddress}, {order.postalCode}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-lg font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                      {formatInr(order.total)}
                    </p>
                    <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">
                      Status:{' '}
                      <span
                        className={
                          isCancelled
                            ? 'text-[#C2412D] dark:text-[#E86D57]'
                            : 'text-[#2F4F44] dark:text-[#6EC1A4]'
                        }
                      >
                        {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                      </span>
                    </p>
                  </div>
                </div>

                {!isCancelled && (
                  <div className="mt-5 grid grid-cols-4 gap-2">
                    {STEPS.map((step, idx) => {
                      const reached = idx <= currentStepIdx;
                      return (
                        <div key={step.key}>
                          <div
                            className={`h-1.5 rounded-full ${
                              reached
                                ? 'bg-[#2F4F44] dark:bg-[#6EC1A4]'
                                : 'bg-[#EAE2D6] dark:bg-[#2B2723]'
                            }`}
                          />
                          <p
                            className={`mt-1.5 text-xs font-medium ${
                              reached
                                ? 'text-[#181411] dark:text-[#F4EFE6]'
                                : 'text-[#5C534B] dark:text-[#B8AFA4]'
                            }`}
                          >
                            {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <ul className="space-y-1 text-xs text-[#46403B] dark:text-[#C4BCB2]">
                    {order.itemSummaries.map((line, idx) => (
                      <li key={idx} className="font-mono">
                        {line}
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#615850] dark:text-[#A39A90]">
                      <Truck className="h-3.5 w-3.5" />
                      <span>Sealed Dispatch</span>
                    </span>
                    <button
                      type="button"
                      data-testid={`view-invoice-${order.orderNumber}`}
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC5B6] bg-white px-3 py-1.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:hover:border-[#6B6258] whitespace-nowrap"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Invoice / Receipt</span>
                    </button>
                    <a
                      href={buildOrderHelpWhatsAppHref(
                        storeName,
                        order.orderNumber,
                        order.status,
                        order.paymentMethod,
                        supportContact
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleWhatsAppHelpClick(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F4F44]/30 bg-[#F2F6F4] px-3 py-1.5 text-xs font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white dark:border-[#6EC1A4]/30 dark:bg-[#172620] dark:text-[#8CC6B0] dark:hover:bg-[#2F4F44] dark:hover:text-white whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>{copiedHelpId === order.id ? 'Copied · WhatsApp' : 'Get Help'}</span>
                    </a>
                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void handleCancel(order)}
                        className="rounded-lg border border-[#CEC5B6] px-3 py-1.5 text-xs font-semibold text-[#C2412D] transition-colors hover:border-[#C2412D] hover:bg-[#FDF2F0] disabled:opacity-50 dark:border-[#342F2A] dark:text-[#E86D57] dark:hover:bg-[#2B1A17] whitespace-nowrap"
                      >
                        {busyId === order.id ? 'Cancelling...' : 'Cancel Before Dispatch'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <InvoiceModal
        order={invoiceOrder}
        storeName={storeName}
        supportContact={supportContact}
        onClose={() => setInvoiceOrder(null)}
      />
    </section>
  );
}
