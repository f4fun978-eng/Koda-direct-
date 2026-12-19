import { useEffect, useState } from 'react';
import { Check, Download, Printer, Receipt, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { OrderRecord } from '../types/store';
import { buildOrderInvoiceHtml, formatInr } from '../utils/storeLogic';

interface InvoiceModalProps {
  order: OrderRecord | null;
  storeName?: string;
  supportContact?: string;
  onClose: () => void;
}

export function InvoiceModal({
  order,
  storeName = 'KOVA Direct',
  supportContact = '48-hour transit damage replacement',
  onClose,
}: InvoiceModalProps) {
  const [downloaded, setDownloaded] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    setDownloaded(false);
  }, [order?.id]);

  useEffect(() => {
    if (!order) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    const payload = `${storeName} | ${order.orderNumber} | ${formatInr(order.total)} | ${order.paymentMethod === 'cod' ? 'COD' : 'Pay Online at Doorstep'}`;
    QRCode.toDataURL(payload, { width: 140, margin: 1, color: { dark: '#181411', light: '#FFFEFA' } })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [order, storeName]);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const formattedDate = new Date(order.createdAtIso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const handleDownloadHtml = () => {
    const html = buildOrderInvoiceHtml(order, storeName, supportContact);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `invoice-${order.orderNumber.toLowerCase()}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 1800);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      data-testid="invoice-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Order invoice ${order.orderNumber}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kova-printable-invoice flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] text-[#181411] shadow-2xl dark:border-[#342F2A] dark:bg-[#191714] dark:text-[#F4EFE6]">
        {/* Header */}
        <div className="kova-no-print flex items-center justify-between border-b border-[#EAE2D6] px-5 py-4 dark:border-[#2C2823]">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[var(--brand-primary)]" />
            <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
              Order Receipt &amp; Tax Summary
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#615850] hover:bg-[#EFE9DD] hover:text-[#181411] dark:text-[#ABA196] dark:hover:bg-[#25211D] dark:hover:text-[#F4EFE6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#181411] pb-4 dark:border-[#F4EFE6]">
            <div>
              <h3 className="font-display text-xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                {storeName}
              </h3>
              <p className="mt-0.5 text-xs text-[#615850] dark:text-[#ABA196]">
                Direct Retail Tax Invoice · INR Inclusive of Taxes
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-mono text-sm font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                {order.orderNumber}
              </p>
              <p className="mt-0.5 text-xs text-[#615850] dark:text-[#ABA196]">{formattedDate}</p>
              <p className="mt-0.5 text-xs font-semibold text-[#2F4F44] uppercase dark:text-[#6EC1A4]">
                Status: {order.status}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div className="rounded-xl bg-[#F5F1E9] p-3.5 dark:bg-[#221F1B]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#615850] dark:text-[#ABA196]">
                Deliver To
              </p>
              <p className="mt-1 font-bold text-[#181411] dark:text-[#F4EFE6]">
                {order.customerName}
              </p>
              <p className="mt-0.5 text-[#46403B] dark:text-[#C4BBB0]">
                {order.shippingAddress}, {order.postalCode}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#615850] dark:text-[#ABA196]">
                {order.customerPhone} · {order.customerEmail}
              </p>
            </div>

            <div className="rounded-xl bg-[#F5F1E9] p-3.5 dark:bg-[#221F1B]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#615850] dark:text-[#ABA196]">
                Payment &amp; Fulfillment
              </p>
              <p className="mt-1 font-bold text-[#181411] dark:text-[#F4EFE6]">
                {order.paymentMethod === 'cod'
                  ? 'Cash on Delivery (COD)'
                  : 'Pay Online at Your Doorstep'}
              </p>
              <p className="mt-0.5 text-[#46403B] dark:text-[#C4BBB0]">
                {order.itemCount} unit(s) · Sealed Direct Dispatch
              </p>
              <p className="mt-1 text-[11px] text-[#615850] dark:text-[#ABA196]">
                {supportContact}
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-[#DDD6CA] dark:border-[#2F2B26]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAE2D6] bg-[#F5F1E9] text-[10px] font-bold uppercase tracking-wider text-[#615850] dark:border-[#2C2823] dark:bg-[#221F1B] dark:text-[#ABA196]">
                  <th className="w-10 px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Item Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DD] dark:divide-[#2C2823]">
                {order.itemSummaries.map((line, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2.5 font-mono text-[#615850] dark:text-[#ABA196]">
                      {i + 1}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#181411] dark:text-[#F4EFE6]">
                      {line}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            {qrDataUrl && (
              <div
                data-testid="invoice-order-qr"
                className="inline-flex items-center gap-3 rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-2.5 dark:border-[#2C2823] dark:bg-[#221F1B]"
              >
                <img
                  src={qrDataUrl}
                  alt={`Verification QR code for order ${order.orderNumber}`}
                  className="h-16 w-16 rounded-md bg-white p-0.5"
                />
                <div className="text-[11px] leading-snug text-[#5C534B] dark:text-[#B8AFA4]">
                  <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                    Doorstep Verify QR
                  </p>
                  <p className="font-mono text-[10px]">{order.orderNumber}</p>
                  <p className="mt-0.5">Scan at delivery handoff</p>
                </div>
              </div>
            )}

            <div className="w-full max-w-xs space-y-1.5 text-xs sm:ml-auto">
              <div className="flex justify-between text-[#615850] dark:text-[#ABA196]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#181411] dark:text-[#F4EFE6]">
                  {formatInr(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#615850] dark:text-[#ABA196]">
                <span>Shipping</span>
                <span className="font-mono tabular-nums text-[#181411] dark:text-[#F4EFE6]">
                  {order.shippingFee === 0 ? 'Free' : formatInr(order.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#181411] pt-2 text-sm font-bold text-[#181411] dark:border-[#F4EFE6] dark:text-[#F4EFE6]">
                <span>Total Paid / Due</span>
                <span className="font-mono tabular-nums">{formatInr(order.total)}</span>
              </div>
            </div>
          </div>

          <p className="mt-5 border-t border-[#EAE2D6] pt-3 text-[11px] leading-relaxed text-[#5C534B] dark:border-[#2C2823] dark:text-[#B8AFA4]">
            Prices are in INR inclusive of applicable taxes with zero hidden checkout fees. To unsubscribe from promotional messages or request data deletion, open the store footer links (Unsubscribe or Delete My Data).
          </p>
        </div>

        {/* Footer Actions */}
        <div className="kova-no-print flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EAE2D6] bg-[#F5F1E9] px-5 py-3.5 dark:border-[#2C2823] dark:bg-[#1E1B18]">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            data-testid="download-invoice-btn"
            onClick={handleDownloadHtml}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
          >
            {downloaded ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            <span>{downloaded ? 'Receipt Downloaded' : 'Download Invoice (.html)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
