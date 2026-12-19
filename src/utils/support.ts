export type SupportTopic =
  | 'order-status'
  | 'payment-doorstep'
  | 'transit-damage'
  | 'cancellation'
  | 'account-privacy'
  | 'product-question';

export interface FaqEntry {
  id: string;
  category: 'Ordering' | 'Payments' | 'Delivery' | 'Returns & Refunds' | 'Account & Privacy';
  question: string;
  answer: string;
}

export interface SupportRequestInput {
  name: string;
  email: string;
  orderNumber?: string;
  topic: SupportTopic;
  message: string;
}

export interface SupportValidationErrors {
  name?: string;
  email?: string;
  orderNumber?: string;
  message?: string;
}

export const SUPPORT_TOPICS: { id: SupportTopic; label: string }[] = [
  { id: 'order-status', label: 'Order Tracking & Delivery' },
  { id: 'payment-doorstep', label: 'Pay Online at Your Doorstep / COD' },
  { id: 'transit-damage', label: '48-Hour Transit Damage Report' },
  { id: 'cancellation', label: 'Cancel Before Dispatch' },
  { id: 'product-question', label: 'Product Size / Pack Question' },
  { id: 'account-privacy', label: 'Account, Email or Data Request' },
];

export const STORE_FAQS: FaqEntry[] = [
  {
    id: 'faq-signin',
    category: 'Ordering',
    question: 'Do I need to sign in before placing an order?',
    answer:
      'Yes. Signing in with your Google or Gmail account is required so every order is securely linked to your profile for order tracking, receipts, cancellation before dispatch, and saved delivery addresses.',
  },
  {
    id: 'faq-payment-options',
    category: 'Payments',
    question: 'What payment modes are accepted?',
    answer:
      'You can choose Pay Online at Your Doorstep (UPI, QR code, or card scan when your parcel arrives) or Cash on Delivery (pay cash at your doorstep). Zero hidden checkout or handling fees are added.',
  },
  {
    id: 'faq-doorstep-online',
    category: 'Payments',
    question: 'How does Pay Online at Your Doorstep work?',
    answer:
      'No upfront online payment is taken on the website. Once our delivery partner arrives with your sealed parcel, you verify the Order ID and QR code on your invoice and pay digitally via UPI, QR, or card at your doorstep.',
  },
  {
    id: 'faq-shipping',
    category: 'Delivery',
    question: 'How long does shipping take and how much does it cost?',
    answer:
      'Standard delivery times vary by Indian PIN code — use the free PIN Code Estimator on any product page for metro vs. regional estimates. Shipping is automatically free above the free-shipping threshold shown in your bag.',
  },
  {
    id: 'faq-cancel',
    category: 'Ordering',
    question: 'Can I cancel my order?',
    answer:
      'Yes, you can cancel an order directly from the Orders page while its status is still "Confirmed" (before dispatch). Once packed or shipped, orders cannot be cancelled online.',
  },
  {
    id: 'faq-damage',
    category: 'Returns & Refunds',
    question: 'What if an item arrives damaged or leaking?',
    answer:
      'Sealed everyday essentials are final-sale once opened, but transit damage or wrong items are covered under our 48-hour reporting window. Keep the outer packaging, take unboxing photos, and message us with your Order ID.',
  },
  {
    id: 'faq-refunds',
    category: 'Returns & Refunds',
    question: 'How long do approved refunds take?',
    answer:
      'For approved claims on online payments made at your doorstep, refunds are processed back to the original payment method within 5–7 business days after verification.',
  },
  {
    id: 'faq-gallery',
    category: 'Ordering',
    question: 'How do I view multiple photos of a product?',
    answer:
      'Click any product card to open its dedicated product page. Swipe left or right on the main photo (touch, trackpad, mouse drag, or Left/Right arrow keys) to browse all uploaded views. Switch to the 3D Studio tab to rotate the category showcase.',
  },
  {
    id: 'faq-privacy',
    category: 'Account & Privacy',
    question: 'How can I manage cookies, unsubscribe, or request data deletion?',
    answer:
      'Optional analytics and personalization stay off by default unless you opt in. Use the footer links (Cookie Preferences, Unsubscribe, or Delete My Data) at any time to manage or clear your preferences.',
  },
];

export function filterFaqs(
  faqs: FaqEntry[],
  query: string,
  category: FaqEntry['category'] | 'All' = 'All'
): FaqEntry[] {
  const q = query.trim().toLowerCase();
  return faqs.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.question.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });
}

export function validateSupportRequest(
  input: SupportRequestInput
): SupportValidationErrors {
  const errors: SupportValidationErrors = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const orderNumber = (input.orderNumber || '').trim();
  const message = input.message.trim();

  if (name.length < 2 || name.length > 100) {
    errors.name = 'Enter your name (2–100 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    errors.email = 'Enter a valid email address.';
  }
  if (orderNumber && !/^KD-[0-9]{4,10}$/i.test(orderNumber)) {
    errors.orderNumber = 'Order ID should look like KD-104200.';
  }
  if (message.length < 10 || message.length > 1000) {
    errors.message = 'Please describe your question (10–1000 characters).';
  }
  return errors;
}

export function generateSupportTicketId(seed = Date.now()): string {
  const digits = String(Math.abs(seed) % 900000 + 100000);
  return `SUP-${digits}`;
}

export function buildSupportMailtoHref(
  storeName: string,
  supportEmail: string,
  ticketId: string,
  input: SupportRequestInput
): string {
  const topicLabel =
    SUPPORT_TOPICS.find((t) => t.id === input.topic)?.label || 'General Support';
  const orderLine = input.orderNumber?.trim()
    ? `Order ID: ${input.orderNumber.trim().toUpperCase()}\n`
    : '';
  const subject = `[${ticketId}] ${storeName} — ${topicLabel}`;
  const body = `Ticket: ${ticketId}\nName: ${input.name.trim()}\nEmail: ${input.email.trim()}\n${orderLine}Topic: ${topicLabel}\n\n${input.message.trim()}`;
  const trimmedEmail = (supportEmail || '').trim();
  const safeEmail =
    trimmedEmail.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
      ? trimmedEmail
      : 'support@example.com';
  return `mailto:${encodeURIComponent(safeEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function extractWhatsAppPhone(contact?: string): string {
  const raw = (contact || '').trim();
  if (!raw) return '';
  // Look for a phone-like sequence (at least 10 digits with optional +, spaces, hyphens, parens)
  const phoneMatch = raw.match(/(?:\+?\d[\d\s\-()]{8,18}\d)/);
  if (!phoneMatch) return '';
  let digits = phoneMatch[0].replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

export function buildSupportWhatsAppHref(
  storeName: string,
  ticketId: string,
  input: SupportRequestInput,
  supportContact?: string
): string {
  const topicLabel =
    SUPPORT_TOPICS.find((t) => t.id === input.topic)?.label || 'General Support';
  const orderPart = input.orderNumber?.trim()
    ? ` | Order: ${input.orderNumber.trim().toUpperCase()}`
    : '';
  const text = `${storeName} Support (${ticketId}) — ${topicLabel}${orderPart}\nFrom: ${input.name.trim()} (${input.email.trim()})\n${input.message.trim()}`;
  const phone = extractWhatsAppPhone(supportContact);
  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildOrderHelpWhatsAppHref(
  storeName: string,
  orderNumber: string,
  status: string,
  paymentMethod: 'online_doorstep' | 'cod',
  supportContact?: string
): string {
  const paymentLabel =
    paymentMethod === 'cod' ? 'Cash on Delivery' : 'Pay Online at Your Doorstep';
  const text = `Hi ${storeName} Support, I need help with Order ${orderNumber} (Status: ${status}, Payment: ${paymentLabel}).`;
  const phone = extractWhatsAppPhone(supportContact);
  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function isSupportHash(hash: string): boolean {
  return hash.toLowerCase().startsWith('#/support');
}
