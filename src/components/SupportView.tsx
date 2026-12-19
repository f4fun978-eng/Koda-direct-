import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  HelpCircle,
  Mail,
  MessageCircle,
  Package,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { LegalSectionId, StoreSettings } from '../types/store';
import {
  STORE_FAQS,
  SUPPORT_TOPICS,
  buildSupportMailtoHref,
  buildSupportWhatsAppHref,
  extractWhatsAppPhone,
  filterFaqs,
  generateSupportTicketId,
  validateSupportRequest,
  type FaqEntry,
  type SupportTopic,
  type SupportValidationErrors,
} from '../utils/support';

interface SupportViewProps {
  storeSettings: StoreSettings;
  defaultName?: string;
  defaultEmail?: string;
  onOpenOrders: () => void;
  onOpenLegal: (section: LegalSectionId) => void;
  onBack: () => void;
}

const FAQ_CATEGORIES: (FaqEntry['category'] | 'All')[] = [
  'All',
  'Ordering',
  'Payments',
  'Delivery',
  'Returns & Refunds',
  'Account & Privacy',
];

export function SupportView({
  storeSettings,
  defaultName = '',
  defaultEmail = '',
  onOpenOrders,
  onOpenLegal,
  onBack,
}: SupportViewProps) {
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState<FaqEntry['category'] | 'All'>('All');
  const [openFaqId, setOpenFaqId] = useState<string | null>(STORE_FAQS[0]?.id ?? null);

  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [orderNumber, setOrderNumber] = useState('');
  const [topic, setTopic] = useState<SupportTopic>('order-status');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<SupportValidationErrors>({});
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const supportEmail = 'support@kova-direct.example';

  const visibleFaqs = useMemo(
    () => filterFaqs(STORE_FAQS, faqQuery, faqCategory),
    [faqQuery, faqCategory]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateSupportRequest({ name, email, orderNumber, topic, message });
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      setTicketId(null);
      return;
    }
    setTicketId(generateSupportTicketId());
    setCopied(false);
  };

  const payload = { name, email, orderNumber, topic, message };
  const mailtoHref = ticketId
    ? buildSupportMailtoHref(storeSettings.storeName, supportEmail, ticketId, payload)
    : '#';
  const sellerWhatsAppPhone = extractWhatsAppPhone(storeSettings.supportContact);
  const whatsappHref = ticketId
    ? buildSupportWhatsAppHref(
        storeSettings.storeName,
        ticketId,
        payload,
        storeSettings.supportContact
      )
    : '#';

  const handleCopyTicket = async () => {
    if (!ticketId) return;
    const topicLabel = SUPPORT_TOPICS.find((t) => t.id === topic)?.label || 'Support';
    const summary = [
      `${storeSettings.storeName} Support Ticket: ${ticketId}`,
      `Name: ${name.trim()}`,
      `Email: ${email.trim()}`,
      orderNumber.trim() ? `Order ID: ${orderNumber.trim().toUpperCase()}` : '',
      `Topic: ${topicLabel}`,
      `Message: ${message.trim()}`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  return (
    <section
      data-testid="support-view"
      className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#DDD6CA] pb-6 md:flex-row md:items-end dark:border-[#2B2723]">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C534B] hover:text-[#181411] dark:text-[#B8AFA4] dark:hover:text-[#F4EFE6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Store</span>
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C2412D] dark:text-[#E86D57]">
            Customer Help Center
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
            Help, FAQ &amp; Contact
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#5C534B] dark:text-[#B8AFA4]">
            Quick answers on sign-in, Pay Online at Your Doorstep, Cash on Delivery, shipping estimates, and transit damage claims—plus zero-cost direct email or WhatsApp support.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenOrders}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
          >
            <Package className="h-3.5 w-3.5" />
            <span>Track an Order</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('refunds')}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Refund Policy</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Split */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Searchable FAQ Accordion */}
        <div className="lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
              <HelpCircle className="h-4.5 w-4.5 text-[var(--brand-primary)]" />
              <span>Frequently Asked Questions</span>
            </h2>
            <div className="relative sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#615850] dark:text-[#A39A90]" />
              <input
                type="search"
                data-testid="faq-search-input"
                aria-label="Search frequently asked questions"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search payment, cancel..."
                className="h-10 w-full rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] pl-9 pr-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
              />
            </div>
          </div>

          <div
            role="tablist"
            aria-label="FAQ categories"
            className="mt-4 flex flex-wrap gap-2"
          >
            {FAQ_CATEGORIES.map((cat) => {
              const active = faqCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFaqCategory(cat)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                      : 'border-[#DDD6CA] bg-[#FFFEFA] text-[#5C534B] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#B8AFA4]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="mt-4 divide-y divide-[#EAE2D6] overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] dark:divide-[#2C2823] dark:border-[#2F2B26] dark:bg-[#191714]">
            {visibleFaqs.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#5C534B] dark:text-[#B8AFA4]">
                No FAQ entries match your search. Try another keyword or send a message using the form.
              </div>
            ) : (
              visibleFaqs.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`panel-${item.id}`}
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[#F9F6F0] dark:hover:bg-[#211E1A]"
                    >
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#615850] dark:text-[#A39A90]">
                          {item.category}
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                          {item.question}
                        </span>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#615850] transition-transform duration-200 dark:text-[#A39A90] ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={`panel-${item.id}`}
                        className="border-t border-[#EAE2D6] bg-[#FAF7F1] px-5 py-4 text-sm leading-relaxed text-[#46403B] dark:border-[#2C2823] dark:bg-[#1E1B18] dark:text-[#D1C9BE]"
                      >
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Zero-Cost Direct Support Request Builder */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2F2B26] dark:bg-[#191714]">
            <h2 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
              Contact Support
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5C534B] dark:text-[#B8AFA4]">
              Fill out your details to generate a reference ticket and send it free via email or WhatsApp—no extra accounts or hidden fees.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor="support-name"
                  className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Your Name
                </label>
                <input
                  id="support-name"
                  type="text"
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Nair"
                  className="mt-1 h-10 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-[#A13221] dark:text-[#F29C8B]">{errors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="support-email"
                    className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                  >
                    Email Address
                  </label>
                  <input
                    id="support-email"
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="mt-1 h-10 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#A13221] dark:text-[#F29C8B]">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="support-order"
                    className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                  >
                    Order ID (Optional)
                  </label>
                  <input
                    id="support-order"
                    type="text"
                    maxLength={16}
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="KD-104200"
                    className="mt-1 h-10 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  />
                  {errors.orderNumber && (
                    <p className="mt-1 text-xs text-[#A13221] dark:text-[#F29C8B]">
                      {errors.orderNumber}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="support-topic"
                  className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Topic
                </label>
                <select
                  id="support-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as SupportTopic)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                >
                  {SUPPORT_TOPICS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="support-message"
                  className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                >
                  How can we help?
                </label>
                <textarea
                  id="support-message"
                  rows={4}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Include product name, pack size, or delivery details..."
                  className="mt-1 w-full rounded-xl border border-[#CEC5B6] bg-white p-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                />
                {errors.message && (
                  <p className="mt-1 text-xs text-[#A13221] dark:text-[#F29C8B]">
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                data-testid="generate-support-ticket-btn"
                className="h-11 w-full rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
              >
                Prepare Support Message
              </button>
            </form>

            {ticketId && (
              <div
                data-testid="support-ticket-ready"
                className="mt-4 space-y-3 rounded-xl border border-[#2F4F44]/30 bg-[#F2F6F4] p-4 dark:border-[#6EC1A4]/30 dark:bg-[#172620]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#2F4F44] dark:text-[#6EC1A4]">
                    Ready to Send · {ticketId}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyTicket()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2F4F44]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181411] dark:border-[#6EC1A4]/30 dark:bg-[#191714] dark:text-[#F4EFE6]"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a
                    href={mailtoHref}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#181411] px-3 text-xs font-semibold text-white hover:bg-[#2F2822] dark:bg-[#F4EFE6] dark:text-[#181411]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Send via Email</span>
                  </a>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="support-whatsapp-btn"
                    onClick={() => void handleCopyTicket()}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#256D4F] px-3 text-xs font-semibold text-white hover:bg-[#1D573F]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{copied ? 'Opening WhatsApp (Copied)' : 'WhatsApp Chat'}</span>
                  </a>
                </div>
                {!sellerWhatsAppPhone && (
                  <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                    Tip: Add your WhatsApp number in Store Design to open direct chat. Message copies automatically when clicked.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
