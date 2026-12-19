import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORE_FAQS,
  buildOrderHelpWhatsAppHref,
  buildSupportMailtoHref,
  buildSupportWhatsAppHref,
  extractWhatsAppPhone,
  filterFaqs,
  generateSupportTicketId,
  isSupportHash,
  validateSupportRequest,
} from './support';

test('filterFaqs filters by search query and category', () => {
  const all = filterFaqs(STORE_FAQS, '', 'All');
  assert.equal(all.length, STORE_FAQS.length);

  const payments = filterFaqs(STORE_FAQS, '', 'Payments');
  assert.ok(payments.length >= 2);
  assert.ok(payments.every((f) => f.category === 'Payments'));

  const doorstep = filterFaqs(STORE_FAQS, 'doorstep', 'All');
  assert.ok(doorstep.length >= 2);
});

test('validateSupportRequest enforces name, email, optional order ID, and message', () => {
  const invalid = validateSupportRequest({
    name: 'A',
    email: 'nope',
    orderNumber: 'BAD-ID',
    topic: 'order-status',
    message: 'Hi',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.email);
  assert.ok(invalid.orderNumber);
  assert.ok(invalid.message);

  const valid = validateSupportRequest({
    name: 'Rohan Nair',
    email: 'rohan@gmail.com',
    orderNumber: 'KD-104200',
    topic: 'payment-doorstep',
    message: 'Checking how UPI payment at my doorstep works for this order.',
  });
  assert.deepEqual(valid, {});
});

test('support ticket and free mailto/WhatsApp links encode details cleanly', () => {
  const id = generateSupportTicketId(123456);
  assert.match(id, /^SUP-[0-9]{6}$/);

  const input = {
    name: 'Maya Patel',
    email: 'maya@gmail.com',
    orderNumber: 'KD-200100',
    topic: 'transit-damage' as const,
    message: 'Outer box arrived dented, attaching photos.',
  };

  const mailto = buildSupportMailtoHref('KOVA Direct', 'support@kova-direct.example', id, input);
  assert.ok(mailto.startsWith('mailto:support%40kova-direct.example?'));
  assert.ok(mailto.includes('KD-200100'));
  assert.ok(mailto.includes(encodeURIComponent(id)));

  const wa = buildSupportWhatsAppHref('KOVA Direct', id, input);
  assert.ok(wa.startsWith('https://wa.me/?text='));
  assert.ok(wa.includes('KD-200100'));

  const orderWa = buildOrderHelpWhatsAppHref('KOVA Direct', 'KD-300400', 'confirmed', 'online_doorstep');
  assert.ok(orderWa.includes('KD-300400'));
  assert.ok(orderWa.includes('Pay%20Online%20at%20Your%20Doorstep'));

  assert.equal(isSupportHash('#/support'), true);
  assert.equal(isSupportHash('#/catalog'), false);

  // Seller phone extraction & direct chat URLs
  assert.equal(extractWhatsAppPhone('WhatsApp / Call +91 98765 43210'), '919876543210');
  assert.equal(extractWhatsAppPhone('9876543210'), '919876543210');
  assert.equal(extractWhatsAppPhone('09876543210'), '919876543210');
  assert.equal(extractWhatsAppPhone('0091 98765 43210'), '919876543210');
  assert.equal(extractWhatsAppPhone('48-hour damage replacement'), '');

  const directWa = buildSupportWhatsAppHref('KOVA Direct', id, input, 'WhatsApp +91 98765 43210');
  assert.ok(directWa.startsWith('https://wa.me/919876543210?text='));

  const directOrderWa = buildOrderHelpWhatsAppHref(
    'KOVA Direct',
    'KD-300400',
    'confirmed',
    'online_doorstep',
    '9876543210'
  );
  assert.ok(directOrderWa.startsWith('https://wa.me/919876543210?text='));
});
