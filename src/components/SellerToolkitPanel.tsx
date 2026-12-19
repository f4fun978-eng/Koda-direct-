import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  QrCode,
  Upload,
} from 'lucide-react';
import type { OrderRecord, Product } from '../types/store';
import { getDepartmentById, suggestNextSku } from '../data/catalog';
import {
  buildProductHash,
  buildProductTemplateCsv,
  computeDetailedSellerAnalytics,
  exportOrdersCsv,
  exportProductsCsv,
  extractFriendlyErrorMessage,
  formatInr,
  parseProductsCsv,
} from '../utils/storeLogic';

interface SellerToolkitPanelProps {
  products: Product[];
  orders: OrderRecord[];
  storeName: string;
  onAddProduct: (product: Product) => Promise<void>;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SellerToolkitPanel({
  products,
  orders,
  storeName,
  onAddProduct,
}: SellerToolkitPanelProps) {
  const analytics = useMemo(
    () => computeDetailedSellerAnalytics(products, orders),
    [products, orders]
  );

  // Offline QR Code Generator state
  const [qrTarget, setQrTarget] = useState<'store' | string>('store');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);

  const resolvedQrUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://store.local/';
    if (qrTarget === 'store') return base;
    return `${base}${buildProductHash(qrTarget)}`;
  }, [qrTarget]);

  const resolvedQrLabel = useMemo(() => {
    if (qrTarget === 'store') return `${storeName} Storefront`;
    const prod = products.find((p) => p.id === qrTarget);
    return prod ? `${prod.name} (${prod.sku})` : storeName;
  }, [qrTarget, products, storeName]);

  useEffect(() => {
    let cancelled = false;
    setQrError(null);
    QRCode.toDataURL(resolvedQrUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#181411', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrError('Could not generate QR code for this URL.');
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedQrUrl]);

  // Free Bulk CSV Import state
  const [csvPreviewProducts, setCsvPreviewProducts] = useState<Product[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvFilename, setCsvFilename] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string | null>(null);
  const [importDoneMsg, setImportDoneMsg] = useState<string | null>(null);

  const handleCsvFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportDoneMsg(null);
    setImportProgress(null);
    setCsvFilename(file.name);
    const text = await file.text();
    const result = parseProductsCsv(text, products, suggestNextSku);
    setCsvPreviewProducts(result.products.slice(0, 25));
    const nextErrors = [...result.errors];
    if (result.products.length > 25) {
      nextErrors.unshift('Showing first 25 valid rows per batch to keep cloud sync reliable.');
    }
    setCsvErrors(nextErrors);
  };

  const handleRunBulkImport = async () => {
    if (csvPreviewProducts.length === 0 || importing) return;
    setImporting(true);
    setImportDoneMsg(null);
    let importedCount = 0;
    const runtimeErrors: string[] = [];

    for (let i = 0; i < csvPreviewProducts.length; i += 1) {
      const item = csvPreviewProducts[i];
      setImportProgress(`Publishing ${i + 1} of ${csvPreviewProducts.length}: ${item.name}...`);
      try {
        await onAddProduct(item);
        importedCount += 1;
      } catch (err) {
        runtimeErrors.push(
          `${item.sku}: ${extractFriendlyErrorMessage(err, 'Failed to publish.')}`
        );
      }
    }

    setImporting(false);
    setImportProgress(null);
    setCsvErrors(runtimeErrors);
    setCsvPreviewProducts([]);
    if (importedCount > 0) {
      setImportDoneMsg(`Imported ${importedCount} product(s) directly into your catalog.`);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const slug = qrTarget === 'store' ? 'storefront-qr' : `product-${qrTarget}-qr`;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${slug}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div data-testid="seller-toolkit-panel" className="mt-6 space-y-6">
      {/* 1. Free Store Health & Analytics */}
      <section className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2D6] pb-4 dark:border-[#2B2723]">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[var(--brand-primary)]" />
            <div>
              <h1 className="text-xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Free Store Analytics &amp; Stock Alerts
              </h1>
              <p className="text-xs text-[#615850] dark:text-[#A39A90]">
                Live calculations directly from your catalog and orders — zero external tracking cost.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-4 dark:border-[#2C2823] dark:bg-[#221F1B]">
            <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">
              Inventory Retail Value
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
              {formatInr(analytics.totalInventoryValue)}
            </p>
          </div>
          <div className="rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-4 dark:border-[#2C2823] dark:bg-[#221F1B]">
            <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">
              Average Order Value
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
              {formatInr(analytics.averageOrderValue)}
            </p>
          </div>
          <div className="rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-4 dark:border-[#2C2823] dark:bg-[#221F1B]">
            <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">
              Online at Doorstep vs COD Split
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
              {analytics.onlineDoorstepOrderCount} / {analytics.codOrderCount}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Stock Alerts */}
          <div className="rounded-xl border border-[#EAE2D6] p-4 dark:border-[#2C2823]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
              <AlertTriangle className="h-4 w-4 text-[#C2412D] dark:text-[#E86D57]" />
              <span>
                Restock Alerts ({analytics.outOfStockProducts.length} Sold Out ·{' '}
                {analytics.lowStockProducts.length} Low)
              </span>
            </div>
            {analytics.outOfStockProducts.length === 0 && analytics.lowStockProducts.length === 0 ? (
              <p className="mt-2 text-xs text-[#2F4F44] dark:text-[#6EC1A4]">
                All listed products have healthy stock levels (&gt; 10 units).
              </p>
            ) : (
              <ul className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                {analytics.outOfStockProducts.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-[#FDF2F0] px-2.5 py-1.5 text-[#9E2A1B] dark:bg-[#2B1B18] dark:text-[#F3A192]"
                  >
                    <span className="truncate font-medium">
                      {p.name} ({p.sku})
                    </span>
                    <span className="ml-2 font-mono font-bold whitespace-nowrap">SOLD OUT</span>
                  </li>
                ))}
                {analytics.lowStockProducts.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-[#FAF7F1] px-2.5 py-1.5 text-[#615850] dark:bg-[#221F1B] dark:text-[#C4BCB2]"
                  >
                    <span className="truncate font-medium">
                      {p.name} ({p.sku})
                    </span>
                    <span className="ml-2 font-mono font-bold text-[#C2412D] whitespace-nowrap dark:text-[#E86D57]">
                      {p.stock} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Category Stock Breakdown */}
          <div className="rounded-xl border border-[#EAE2D6] p-4 dark:border-[#2C2823]">
            <p className="text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
              Inventory by Category
            </p>
            {analytics.categoryBreakdown.length === 0 ? (
              <p className="mt-2 text-xs text-[#615850] dark:text-[#A39A90]">
                Add products to see category stock breakdown.
              </p>
            ) : (
              <ul className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                {analytics.categoryBreakdown.map((row) => (
                  <li
                    key={row.categoryId}
                    className="flex items-center justify-between rounded-lg bg-[#FAF7F1] px-2.5 py-1.5 dark:bg-[#221F1B]"
                  >
                    <span className="truncate font-medium text-[#181411] dark:text-[#F4EFE6]">
                      {getDepartmentById(row.categoryId).shortName}
                    </span>
                    <span className="ml-2 font-mono text-[#615850] tabular-nums whitespace-nowrap dark:text-[#A39A90]">
                      {row.count} SKU · {row.totalStock} units
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 2. Offline QR Code Studio (Free, zero API) */}
      <section className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex items-center gap-2 border-b border-[#EAE2D6] pb-4 dark:border-[#2B2723]">
          <QrCode className="h-5 w-5 text-[#2F4F44] dark:text-[#6EC1A4]" />
          <div>
            <h2 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
              Free QR Code Poster Studio
            </h2>
            <p className="text-xs text-[#615850] dark:text-[#A39A90]">
              Download crisp PNG QR codes for parcel inserts, WhatsApp statuses, or shop counters.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          <div className="space-y-3 md:col-span-7">
            <div>
              <label
                htmlFor="toolkit-qr-target"
                className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
              >
                Select Destination Link
              </label>
              <select
                id="toolkit-qr-target"
                data-testid="toolkit-qr-select"
                value={qrTarget}
                onChange={(e) => setQrTarget(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
              >
                <option value="store">Main Storefront ({storeName})</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    Product: {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl bg-[#FAF7F1] p-3 text-xs dark:bg-[#221F1B]">
              <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">{resolvedQrLabel}</p>
              <p className="mt-1 break-all font-mono text-[11px] text-[#615850] dark:text-[#A39A90]">
                {resolvedQrUrl}
              </p>
            </div>

            <button
              type="button"
              data-testid="toolkit-qr-download-btn"
              disabled={!qrDataUrl}
              onClick={handleDownloadQr}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#181411] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary)] disabled:opacity-50 dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download QR Code (.png)</span>
            </button>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EAE2D6] bg-white p-4 md:col-span-5 dark:border-[#2C2823] dark:bg-[#221F1B]">
            {qrError ? (
              <p className="text-xs text-[#C2412D]">{qrError}</p>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${resolvedQrLabel}`}
                data-testid="toolkit-qr-image"
                className="h-44 w-44 rounded-lg border border-[#EAE2D6] bg-white p-2"
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center text-xs text-[#615850]">
                Generating QR...
              </div>
            )}
            <span className="mt-2 text-[11px] font-medium text-[#615850] dark:text-[#A39A90]">
              Scan with any phone camera
            </span>
          </div>
        </div>
      </section>

      {/* 3. Free CSV Export & Bulk Product Import */}
      <section className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex items-center gap-2 border-b border-[#EAE2D6] pb-4 dark:border-[#2B2723]">
          <FileSpreadsheet className="h-5 w-5 text-[var(--brand-primary)]" />
          <div>
            <h2 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
              Free CSV Export &amp; Bulk Upload
            </h2>
            <p className="text-xs text-[#615850] dark:text-[#A39A90]">
              Export spreadsheets for Google Sheets / Excel or bulk-import up to 25 products at once.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            data-testid="toolkit-export-products-btn"
            onClick={() =>
              downloadTextFile('kova-products.csv', exportProductsCsv(products), 'text/csv;charset=utf-8')
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FAF7F1] px-3.5 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Products CSV ({products.length})</span>
          </button>

          <button
            type="button"
            data-testid="toolkit-export-orders-btn"
            onClick={() =>
              downloadTextFile('kova-orders.csv', exportOrdersCsv(orders), 'text/csv;charset=utf-8')
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FAF7F1] px-3.5 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Orders CSV ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'kova-bulk-product-template.csv',
                buildProductTemplateCsv(),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2F4F44]/35 bg-[#F2F6F4] px-3.5 text-xs font-semibold text-[#2F4F44] hover:bg-[#2F4F44] hover:text-white dark:border-[#5D9B84]/40 dark:bg-[#1A2A24] dark:text-[#84D5B8]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Download Sample CSV Template</span>
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-dashed border-[#CEC5B6] bg-[#FAF7F1] p-4 dark:border-[#342F2A] dark:bg-[#221F1B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                Bulk Import Products from CSV
              </p>
              <p className="mt-0.5 text-[11px] text-[#615850] dark:text-[#A39A90]">
                Leave SKU blank in CSV to auto-assign category SKU codes automatically.
              </p>
            </div>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#181411] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary)] dark:bg-[#F4EFE6] dark:text-[#181411]">
              <Upload className="h-3.5 w-3.5" />
              <span>Choose CSV File</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleCsvFileUpload(e)}
                className="sr-only"
              />
            </label>
          </div>

          {csvFilename && (
            <p className="mt-2 font-mono text-[11px] text-[#615850] dark:text-[#A39A90]">
              Loaded: {csvFilename}
            </p>
          )}

          {csvErrors.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg bg-[#FDF2F0] p-3 text-xs text-[#9E2A1B] dark:bg-[#2B1B18] dark:text-[#F3A192]">
              {csvErrors.slice(0, 6).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}

          {csvPreviewProducts.length > 0 && (
            <div className="mt-3 space-y-3">
              <div className="max-h-40 overflow-y-auto rounded-lg border border-[#DDD6CA] bg-white p-2.5 text-xs dark:border-[#342F2A] dark:bg-[#191714]">
                {csvPreviewProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 border-b border-[#EFE9DD] py-1.5 last:border-0 dark:border-[#2C2823]"
                  >
                    <span className="truncate font-semibold text-[#181411] dark:text-[#F4EFE6]">
                      {p.sku} · {p.name}
                    </span>
                    <span className="font-mono text-[#2F4F44] whitespace-nowrap dark:text-[#6EC1A4]">
                      {formatInr(p.price)} ({p.stock} qty)
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleRunBulkImport()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {importing
                    ? importProgress || 'Importing...'
                    : `Import ${csvPreviewProducts.length} Valid Product(s)`}
                </span>
              </button>
            </div>
          )}

          {importDoneMsg && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{importDoneMsg}</span>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
