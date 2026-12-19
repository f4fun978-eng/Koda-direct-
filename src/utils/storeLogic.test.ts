import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_SIZE_CHARTS,
  DEPARTMENTS,
  INITIAL_PRODUCTS,
  getCategorySizeChart,
  suggestNextSku,
} from '../data/catalog';
import type { Product } from '../types/store';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  addCartItem,
  buildOrderItemSummaries,
  calculateCartSummary,
  calculateDiscount,
  computePackPrice,
  computeSellerMetrics,
  extractSavedAddress,
  filterAndSortProducts,
  formatInr,
  generateOrderNumber,
  isSafeImageUrl,
  isSellerAccount,
  removeCartItem,
  updateCartItemQty,
  validateCheckoutInput,
  validateGmailAuthInput,
  validateProductMutation,
} from './storeLogic';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'kd-spt-01',
    sku: 'KD-SPT-01',
    name: 'Yoga Blocks',
    categoryId: 'sports-fitness',
    description: 'High density cork yoga blocks',
    price: 19,
    stock: 40,
    unitLabel: '2-Pack',
    packOptions: ['Standard', 'Value Pack (×2)', 'Bulk Case (×4)'],
    isActive: true,
    nonReturnable: true,
    popularity: 420,
  },
  {
    id: 'kd-spt-02',
    sku: 'KD-SPT-02',
    name: 'Yoga Mats',
    categoryId: 'sports-fitness',
    description: '6mm grip mat with strap',
    price: 36,
    stock: 25,
    unitLabel: '6mm TPE',
    packOptions: ['Standard', 'Value Pack (×2)', 'Bulk Case (×4)'],
    isActive: true,
    nonReturnable: true,
    featured: true,
    popularity: 880,
  },
  {
    id: 'kd-hpc-01',
    sku: 'KD-HPC-01',
    name: 'Bamboo Toothbrush',
    categoryId: 'health-personal-care',
    description: 'Charcoal soft bristles',
    price: 8,
    stock: 90,
    unitLabel: '2-Pack',
    packOptions: ['Standard', 'Value Pack (×2)', 'Bulk Case (×4)'],
    isActive: true,
    nonReturnable: true,
    popularity: 610,
  },
];

test('storefront starts with all 10 categories and zero pre-seeded products', () => {
  assert.equal(DEPARTMENTS.length, 10);
  assert.equal(INITIAL_PRODUCTS.length, 0);
  assert.equal(suggestNextSku('health-personal-care', []), 'KD-HPC-01');
  assert.equal(suggestNextSku('sports-fitness', SAMPLE_PRODUCTS), 'KD-SPT-03');
});

test('cart helpers add, increment, clamp to stock, decrement, and remove items cleanly', () => {
  const baseItem = {
    productId: 'kd-hpc-01',
    sku: 'KD-HPC-01',
    name: 'Bamboo Toothbrush',
    categoryId: 'health-personal-care' as const,
    unitPrice: 8,
    packOption: 'Standard',
    quantity: 1,
  };

  let cart = addCartItem([], baseItem, 3);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 1);

  cart = addCartItem(cart, { ...baseItem, quantity: 5 }, 3);
  assert.equal(cart[0].quantity, 3);

  cart = updateCartItemQty(cart, 'kd-hpc-01', 'Standard', -1, 3);
  assert.equal(cart[0].quantity, 2);

  cart = updateCartItemQty(cart, 'kd-hpc-01', 'Standard', -2, 3);
  assert.equal(cart.length, 0);

  cart = addCartItem(cart, baseItem, 10);
  cart = removeCartItem(cart, 'kd-hpc-01', 'Standard');
  assert.equal(cart.length, 0);
});

test('cart summary applies INR standard shipping below ₹499 and free shipping at or above ₹499', () => {
  const smallCart = calculateCartSummary([
    {
      productId: 'kd-hpc-01',
      sku: 'KD-HPC-01',
      name: 'Toothbrush',
      categoryId: 'health-personal-care',
      unitPrice: 150,
      packOption: '250 ml',
      quantity: 2,
    },
  ]);
  assert.equal(smallCart.itemCount, 2);
  assert.equal(smallCart.subtotal, 300);
  assert.equal(smallCart.shippingFee, STANDARD_SHIPPING_FEE);
  assert.equal(smallCart.total, 300 + STANDARD_SHIPPING_FEE);
  assert.equal(smallCart.remainingForFreeShipping, FREE_SHIPPING_THRESHOLD - 300);

  const largeCart = calculateCartSummary([
    {
      productId: 'kd-pet-01',
      sku: 'KD-PET-01',
      name: 'Adult Dog Kibble',
      categoryId: 'pet-care',
      unitPrice: 899,
      packOption: '3 kg',
      quantity: 1,
    },
  ]);
  assert.equal(largeCart.shippingFee, 0);
  assert.equal(largeCart.total, 899);
  assert.equal(largeCart.remainingForFreeShipping, 0);
});

test('pack multiplier discounts bulk packs deterministically', () => {
  assert.equal(computePackPrice(10, 'Standard'), 10);
  assert.equal(computePackPrice(10, 'Value Pack (×2)'), 18.8);
  assert.equal(computePackPrice(10, 'Bulk Case (×4)'), 35.2);
});

test('filtering by department, price range, search query, and sort order returns expected products', () => {
  const yogaResults = filterAndSortProducts(SAMPLE_PRODUCTS, {
    categoryId: 'sports-fitness',
    searchQuery: 'yoga',
    sortBy: 'price-asc',
  });
  assert.equal(yogaResults.length, 2);
  assert.equal(yogaResults[0].name, 'Yoga Blocks');
  assert.equal(yogaResults[1].name, 'Yoga Mats');

  const midPriced = filterAndSortProducts(SAMPLE_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '',
    minPrice: 15,
    maxPrice: 30,
    sortBy: 'price-desc',
  });
  assert.equal(midPriced.length, 1);
  assert.equal(midPriced[0].name, 'Yoga Blocks');

  const popularAll = filterAndSortProducts(SAMPLE_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '',
    sortBy: 'popular',
  });
  assert.equal(popularAll[0].name, 'Yoga Mats');
  assert.equal(popularAll[1].name, 'Bamboo Toothbrush');
});

test('gmail password auth validation enforces @gmail.com and password rules without OTP', () => {
  const invalidSignup = validateGmailAuthInput({
    mode: 'signup',
    fullName: 'A',
    email: 'buyer@yahoo.com',
    password: '123',
    confirmPassword: '456',
  });
  assert.ok(invalidSignup.fullName);
  assert.ok(invalidSignup.email);
  assert.ok(invalidSignup.password);
  assert.ok(invalidSignup.confirmPassword);

  const validSignup = validateGmailAuthInput({
    mode: 'signup',
    fullName: 'Priya Verma',
    email: 'priya.verma@gmail.com',
    password: 'myStrongPassword',
    confirmPassword: 'myStrongPassword',
  });
  assert.deepEqual(validSignup, {});

  const validSignin = validateGmailAuthInput({
    mode: 'signin',
    email: 'priya.verma@gmail.com',
    password: 'myStrongPassword',
  });
  assert.deepEqual(validSignin, {});
});

test('seller role check requires verified seller email and saved address extraction trims cleanly', () => {
  assert.equal(isSellerAccount('surya0007u@gmail.com', true, 'surya0007u@gmail.com'), true);
  assert.equal(isSellerAccount('surya0007u@gmail.com', false, 'surya0007u@gmail.com'), false);
  assert.equal(isSellerAccount('customer@gmail.com', true, 'surya0007u@gmail.com'), false);

  const saved = extractSavedAddress({
    customerName: '  Rohan Nair  ',
    customerEmail: ' rohan@gmail.com ',
    customerPhone: ' +91 98765 43210 ',
    shippingAddress: ' 14 MG Road, Indiranagar ',
    postalCode: ' 560038 ',
    paymentMethod: 'cod',
    acceptedFinalSale: true,
  });
  assert.equal(saved.customerName, 'Rohan Nair');
  assert.equal(saved.shippingAddress, '14 MG Road, Indiranagar');
  assert.equal(saved.postalCode, '560038');
});

test('checkout validation blocks empty fields, unaccepted final-sale policy, and missing age consent', () => {
  const invalid = validateCheckoutInput({
    customerName: 'A',
    customerEmail: 'not-an-email',
    customerPhone: '123',
    shippingAddress: '12',
    postalCode: '1',
    paymentMethod: 'online_doorstep',
    acceptedFinalSale: false,
    ageConsentAccepted: false,
  });
  assert.ok(invalid.customerName);
  assert.ok(invalid.customerEmail);
  assert.ok(invalid.customerPhone);
  assert.ok(invalid.shippingAddress);
  assert.ok(invalid.postalCode);
  assert.ok(invalid.acceptedFinalSale);
  assert.ok(invalid.ageConsentAccepted);

  const valid = validateCheckoutInput({
    customerName: 'Maya Patel',
    customerEmail: 'maya@gmail.com',
    customerPhone: '+1 555-019-2834',
    shippingAddress: '742 Evergreen Terrace, Suite 4B',
    postalCode: '94107',
    paymentMethod: 'cod',
    acceptedFinalSale: true,
    ageConsentAccepted: true,
  });
  assert.deepEqual(valid, {});
});

test('product mutation validation and order formatting obey blueprint constraints', () => {
  assert.equal(
    validateProductMutation({
      sku: 'KD-CUSTOM-01',
      name: 'Travel Bottle',
      description: 'Leakproof insulated bottle',
      price: 25,
      stock: 50,
      imageUrl: 'https://example.com/bottle.jpg',
    }),
    null
  );
  assert.ok(
    validateProductMutation({
      sku: 'bad sku!',
      name: 'X',
      description: 'hi',
      price: -5,
      stock: 1.5,
      imageUrl: 'ftp://invalid',
    })
  );

  const orderNum = generateOrderNumber(123456);
  assert.match(orderNum, /^KD-[0-9]{4,10}$/);

  const summaries = buildOrderItemSummaries([
    {
      productId: 'kd-pet-09',
      sku: 'KD-PET-09',
      name: 'Pet Bowls',
      categoryId: 'pet-care',
      unitPrice: 22,
      packOption: 'Standard',
      quantity: 2,
    },
  ]);
  assert.equal(summaries.length, 1);
  assert.ok(summaries[0].includes('2x Pet Bowls'));

  const metrics = computeSellerMetrics(SAMPLE_PRODUCTS, []);
  assert.equal(metrics.totalSkus, 3);
  assert.equal(metrics.activeCount, 3);
});

test('auto SKU changes deterministically per category and uploaded data images are validated', () => {
  const expectedPrefixes: Record<string, string> = {
    'health-personal-care': 'KD-HPC-01',
    'food-beverages': 'KD-FNB-01',
    'home-kitchen': 'KD-HMK-01',
    'beauty-grooming': 'KD-BNG-01',
    'baby-kids': 'KD-BNK-01',
    'stationery-office': 'KD-STN-01',
    'electronic-accessories': 'KD-ELC-01',
    'fashion-accessories': 'KD-FSH-01',
    'sports-fitness': 'KD-SPT-01',
    'pet-care': 'KD-PET-01',
  };

  for (const dept of DEPARTMENTS) {
    assert.equal(suggestNextSku(dept.id, []), expectedPrefixes[dept.id]);
  }

  assert.equal(
    validateProductMutation({
      sku: 'KD-ELC-01',
      name: 'GaN Charger 65W',
      description: 'Compact dual-port USB-C fast charger',
      price: 29.9,
      stock: 40,
      imageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/',
    }),
    null
  );

  assert.ok(
    validateProductMutation({
      sku: 'KD-ELC-02',
      name: 'Oversized Photo Test',
      description: 'Should reject image payloads over 120 KB',
      price: 15,
      stock: 10,
      imageUrl: `data:image/jpeg;base64,${'A'.repeat(120050)}`,
    })
  );

  // Safe image URL allowlist checks
  assert.equal(isSafeImageUrl('https://cdn.example.com/item.webp'), true);
  assert.equal(isSafeImageUrl('/assets/images/dept_health_care_1797308796350.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageUrl('http://insecure.example.com/item.jpg'), false);
  assert.equal(isSafeImageUrl('/assets/images/../../etc/passwd.jpg'), false);
});

test('INR currency formatting, automatic discount calculation, and dual-price validation work accurately', () => {
  assert.equal(formatInr(449), '₹449');
  assert.equal(formatInr(1299), '₹1,299');
  assert.equal(formatInr(100000), '₹1,00,000');
  assert.equal(formatInr(249.5), '₹249.50');

  const d25 = calculateDiscount(599, 449);
  assert.equal(d25.hasDiscount, true);
  assert.equal(d25.discountPercent, 25);
  assert.equal(d25.savingsAmount, 150);

  assert.deepEqual(calculateDiscount(500, 500), {
    hasDiscount: false,
    discountPercent: 0,
    savingsAmount: 0,
  });
  assert.deepEqual(calculateDiscount(400, 500), {
    hasDiscount: false,
    discountPercent: 0,
    savingsAmount: 0,
  });
  assert.deepEqual(calculateDiscount(undefined, 449), {
    hasDiscount: false,
    discountPercent: 0,
    savingsAmount: 0,
  });

  // Valid dual INR pricing + pet food kg sizes
  assert.equal(
    validateProductMutation({
      sku: 'KD-PET-01',
      name: 'High-Protein Adult Dog Kibble',
      description: 'Balanced chicken & rice formula sealed fresh',
      originalPrice: 1200,
      price: 899,
      stock: 40,
      packOptions: ['1 kg', '3 kg', '5 kg', '10 kg'],
    }),
    null
  );

  // Reject MRP lower than after-discount price
  assert.ok(
    validateProductMutation({
      sku: 'KD-PET-02',
      name: 'Invalid Discount Test',
      description: 'MRP cannot be below selling price',
      originalPrice: 399,
      price: 499,
      stock: 20,
    })
  );

  // Reject empty or > 10 packOptions
  assert.ok(
    validateProductMutation({
      sku: 'KD-PET-03',
      name: 'Empty Size Test',
      description: 'Must have at least 1 size option',
      price: 499,
      stock: 10,
      packOptions: [],
    })
  );
  assert.ok(
    validateProductMutation({
      sku: 'KD-PET-04',
      name: 'Too Many Sizes Test',
      description: 'At most 10 size options allowed',
      price: 499,
      stock: 10,
      packOptions: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'],
    })
  );
});

test('category size charts cover all 10 departments with category-appropriate units', () => {
  assert.equal(Object.keys(CATEGORY_SIZE_CHARTS).length, 10);
  for (const dept of DEPARTMENTS) {
    const chart = getCategorySizeChart(dept.id);
    assert.ok(chart.presetSizes.length >= 6, `${dept.id} should have at least 6 preset sizes`);
    assert.ok(chart.defaultSelected.length >= 1, `${dept.id} should have default selected sizes`);
    assert.ok(chart.guideRows.length >= 3, `${dept.id} should have reference size guide rows`);
  }

  const petChart = getCategorySizeChart('pet-care');
  assert.ok(petChart.presetSizes.includes('500 g'));
  assert.ok(petChart.presetSizes.includes('1 kg'));
  assert.ok(petChart.presetSizes.includes('3 kg'));
  assert.ok(petChart.presetSizes.includes('5 kg'));
  assert.ok(petChart.presetSizes.includes('10 kg'));
  assert.ok(petChart.presetSizes.includes('20 kg'));

  const fashionChart = getCategorySizeChart('fashion-accessories');
  assert.ok(fashionChart.presetSizes.includes('S'));
  assert.ok(fashionChart.presetSizes.includes('M'));
  assert.ok(fashionChart.presetSizes.includes('L'));
  assert.ok(fashionChart.presetSizes.includes('XL'));
});

test('direct buy item builder, product hash routing, related products, and cart deletion cleanup work reliably', async () => {
  const {
    buildProductHash,
    createBuyNowItem,
    getRelatedProducts,
    parseProductHash,
    removeProductFromCart,
  } = await import('./storeLogic');

  const buyItem = createBuyNowItem(SAMPLE_PRODUCTS[0], 'Value Pack (×2)', 3);
  assert.ok(buyItem);
  assert.equal(buyItem.productId, 'kd-spt-01');
  assert.equal(buyItem.packOption, 'Value Pack (×2)');
  assert.equal(buyItem.quantity, 3);
  assert.equal(buyItem.unitPrice, computePackPrice(19, 'Value Pack (×2)'));

  // Clamps to stock and blocks out-of-stock products
  const clamped = createBuyNowItem(SAMPLE_PRODUCTS[0], 'Standard', 999);
  assert.equal(clamped?.quantity, 40);
  const soldOut = createBuyNowItem({ ...SAMPLE_PRODUCTS[0], stock: 0 });
  assert.equal(soldOut, null);

  // Hash routing for separate product pages
  const hash = buildProductHash('kd-pet-01');
  assert.equal(hash, '#/product/kd-pet-01');
  assert.equal(parseProductHash(hash), 'kd-pet-01');
  assert.equal(parseProductHash('#/seller'), null);
  assert.equal(parseProductHash(''), null);

  // Related products prioritize same category first and exclude current product
  const related = getRelatedProducts(SAMPLE_PRODUCTS, SAMPLE_PRODUCTS[0], 4);
  assert.equal(related.length, 2);
  assert.equal(related[0].id, 'kd-spt-02');
  assert.equal(related[1].id, 'kd-hpc-01');

  // Removing a deleted product strips all pack variants of that product from cart
  const multiCart = [
    { ...buyItem, packOption: 'Standard' },
    { ...buyItem, packOption: 'Value Pack (×2)' },
    {
      productId: 'kd-hpc-01',
      sku: 'KD-HPC-01',
      name: 'Bamboo Toothbrush',
      categoryId: 'health-personal-care' as const,
      unitPrice: 8,
      packOption: 'Standard',
      quantity: 1,
    },
  ];
  const afterDelete = removeProductFromCart(multiCart, 'kd-spt-01');
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].productId, 'kd-hpc-01');
});

test('store customization settings validate, sanitize, darken colors, and drive custom shipping calculations', async () => {
  const {
    DEFAULT_STORE_SETTINGS,
    STORE_THEME_PRESETS,
    darkenHexColor,
    extractFriendlyErrorMessage,
    isValidHexColor,
    sanitizeStoreSettings,
    validateStoreSettings,
  } = await import('./storeLogic');

  assert.equal(validateStoreSettings(DEFAULT_STORE_SETTINGS), null);
  assert.ok(STORE_THEME_PRESETS.length >= 6);
  assert.equal(isValidHexColor('#C2412D'), true);
  assert.equal(isValidHexColor('red'), false);
  assert.equal(darkenHexColor('#C2412D').startsWith('#'), true);
  assert.equal(darkenHexColor('#C2412D').length, 7);

  // Reject invalid store name, hex color, or empty announcement when enabled
  assert.ok(validateStoreSettings({ ...DEFAULT_STORE_SETTINGS, storeName: 'A' }));
  assert.ok(validateStoreSettings({ ...DEFAULT_STORE_SETTINGS, primaryColor: 'not-hex' }));
  assert.ok(
    validateStoreSettings({
      ...DEFAULT_STORE_SETTINGS,
      showAnnouncement: true,
      announcementText: ' ',
    })
  );
  assert.ok(
    validateStoreSettings({
      ...DEFAULT_STORE_SETTINGS,
      logoUrl: 'javascript:alert(1)',
    })
  );

  // Sanitize restores safe defaults for corrupted/malicious partial inputs
  const sanitized = sanitizeStoreSettings({
    storeName: '  Nova Mart  ',
    primaryColor: 'bad',
    freeShippingThreshold: -20,
    backdropStyle: 'glow',
    logoUrl: 'javascript:alert(1)',
  });
  assert.equal(sanitized.storeName, 'Nova Mart');
  assert.equal(sanitized.primaryColor, DEFAULT_STORE_SETTINGS.primaryColor);
  assert.equal(sanitized.freeShippingThreshold, DEFAULT_STORE_SETTINGS.freeShippingThreshold);
  assert.equal(sanitized.backdropStyle, 'glow');
  assert.equal(sanitized.logoUrl, undefined);

  // Custom shipping threshold & fee override default ₹499 / ₹49 cleanly
  const customCart = calculateCartSummary(
    [
      {
        productId: 'kd-hpc-01',
        sku: 'KD-HPC-01',
        name: 'Face Wash',
        categoryId: 'health-personal-care',
        unitPrice: 600,
        packOption: '200 ml',
        quantity: 1,
      },
    ],
    { freeShippingThreshold: 999, standardShippingFee: 79 }
  );
  assert.equal(customCart.shippingFee, 79);
  assert.equal(customCart.total, 679);
  assert.equal(customCart.remainingForFreeShipping, 399);

  // Friendly error parser unpacks FirestoreErrorInfo JSON cleanly
  const friendly = extractFriendlyErrorMessage(
    new Error(JSON.stringify({ error: 'Missing or insufficient permissions.', operationType: 'write' }))
  );
  assert.ok(friendly.toLowerCase().includes('permission denied'));
});

test('free commerce toolkit: PIN code estimator, WhatsApp share, XSS-safe invoice HTML, CSV export/import, and analytics', async () => {
  const {
    buildOrderInvoiceHtml,
    buildProductTemplateCsv,
    buildWhatsAppProductShareUrl,
    computeDetailedSellerAnalytics,
    estimateDeliveryByPincode,
    exportOrdersCsv,
    exportProductsCsv,
    parseProductsCsv,
  } = await import('./storeLogic');

  // Indian PIN code delivery estimator
  const metro = estimateDeliveryByPincode('560038', 650, 499, 49);
  assert.equal(metro.valid, true);
  assert.ok(metro.regionLabel.includes('Metro Delivery'));
  assert.equal(metro.codAvailable, true);
  assert.equal(metro.freeShippingEligible, true);

  const regional = estimateDeliveryByPincode('313001', 250, 499, 49);
  assert.equal(regional.valid, true);
  assert.equal(regional.freeShippingEligible, false);
  assert.ok(regional.shippingNote.includes('₹49'));

  const invalidPin = estimateDeliveryByPincode('1234', 500);
  assert.equal(invalidPin.valid, false);
  assert.ok(invalidPin.error);

  // WhatsApp share URL builder
  const waUrl = buildWhatsAppProductShareUrl(
    { name: 'Adult Dog Kibble', price: 649, originalPrice: 899, unitLabel: '2 kg' },
    'KOVA Direct',
    'https://store.example.com/#/product/kd-pet-01'
  );
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  const decodedWa = decodeURIComponent(waUrl.split('text=')[1]);
  assert.ok(decodedWa.includes('Adult Dog Kibble'));
  assert.ok(decodedWa.includes('28% OFF'));
  assert.ok(decodedWa.includes('KOVA Direct'));
  assert.ok(decodedWa.includes('inquire about'));

  const directWaUrl = buildWhatsAppProductShareUrl(
    { name: 'Adult Dog Kibble', price: 649, originalPrice: 899, unitLabel: '2 kg' },
    'KOVA Direct',
    'https://store.example.com/#/product/kd-pet-01',
    '+91 98765 43210'
  );
  assert.ok(directWaUrl.startsWith('https://wa.me/919876543210?text='));

  // XSS-safe HTML tax invoice generation
  const sampleOrder = {
    id: 'ord-1',
    orderNumber: 'KD-901234',
    userId: 'u1',
    customerName: '<script>alert(1)</script> Aarav',
    customerEmail: 'aarav@gmail.com',
    customerPhone: '+91 9876543210',
    shippingAddress: '12 MG Road',
    postalCode: '560001',
    paymentMethod: 'cod' as const,
    acceptedFinalSale: true as const,
    itemSummaries: ['2x Yoga Mats (6mm TPE) — ₹72'],
    itemCount: 2,
    subtotal: 72,
    shippingFee: 49,
    total: 121,
    status: 'confirmed' as const,
    createdAtIso: '2026-01-15T10:30:00.000Z',
    source: 'local' as const,
  };
  const invoiceHtml = buildOrderInvoiceHtml(sampleOrder, 'KOVA <Test>', '24h help');
  assert.ok(!invoiceHtml.includes('<script>alert(1)</script>'));
  assert.ok(invoiceHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(invoiceHtml.includes('KD-901234'));
  assert.ok(invoiceHtml.includes('₹121'));

  // CSV export + template + bulk import
  const prodCsv = exportProductsCsv(SAMPLE_PRODUCTS);
  assert.ok(prodCsv.includes('KD-SPT-01'));
  assert.ok(prodCsv.includes('Yoga Blocks'));

  const ordersCsv = exportOrdersCsv([sampleOrder]);
  assert.ok(ordersCsv.includes('KD-901234'));
  assert.ok(ordersCsv.includes('560001'));

  const templateCsv = buildProductTemplateCsv();
  const parsed = parseProductsCsv(templateCsv, SAMPLE_PRODUCTS, suggestNextSku);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.products.length, 2);
  assert.equal(parsed.products[0].sku, 'KD-PET-01');
  assert.equal(parsed.products[1].sku, 'KD-ELC-01');

  // Detailed analytics & low/out-of-stock alerts
  const analytics = computeDetailedSellerAnalytics(
    [
      ...SAMPLE_PRODUCTS,
      { ...SAMPLE_PRODUCTS[0], id: 'low-1', sku: 'KD-SPT-09', stock: 5 },
      { ...SAMPLE_PRODUCTS[0], id: 'out-1', sku: 'KD-SPT-10', stock: 0 },
    ],
    [
      sampleOrder,
      { ...sampleOrder, id: 'ord-2', paymentMethod: 'online_doorstep', total: 499 },
      { ...sampleOrder, id: 'ord-3', status: 'cancelled', total: 999 },
    ]
  );
  assert.equal(analytics.onlineDoorstepOrderCount, 1);
  assert.equal(analytics.codOrderCount, 1);
  assert.equal(analytics.averageOrderValue, 310);
  assert.equal(analytics.lowStockProducts.length, 1);
  assert.equal(analytics.outOfStockProducts.length, 1);

  // Wishlist onlyIds filter
  const wishFiltered = filterAndSortProducts(SAMPLE_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '',
    sortBy: 'popular',
    onlyIds: ['kd-hpc-01'],
  });
  assert.equal(wishFiltered.length, 1);
  assert.equal(wishFiltered[0].id, 'kd-hpc-01');
});

test('dynamic catalog popularity filter, category/pack search, and 10-category sample catalog work reliably', async () => {
  const { SAMPLE_CATALOG_PRODUCTS } = await import('../data/catalog');
  const { matchesPopularityFilter } = await import('./storeLogic');

  assert.equal(SAMPLE_CATALOG_PRODUCTS.length, 10);
  const deptIds = new Set(SAMPLE_CATALOG_PRODUCTS.map((p) => p.categoryId));
  assert.equal(deptIds.size, 10);

  // Popularity tiers
  const trending = filterAndSortProducts(SAMPLE_CATALOG_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '',
    sortBy: 'popular',
    popularityFilter: 'trending',
  });
  assert.ok(trending.length >= 6);
  assert.ok(trending.every((p) => matchesPopularityFilter(p, 'trending')));
  // Top popularity item (GaN Charger = 960) comes first
  assert.equal(trending[0].id, 'kd-elc-01');

  const featuredOnly = filterAndSortProducts(SAMPLE_CATALOG_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '',
    sortBy: 'featured',
    popularityFilter: 'featured',
  });
  assert.ok(featuredOnly.length >= 4);
  assert.ok(featuredOnly.every((p) => Boolean(p.featured)));

  const dealsOnly = filterAndSortProducts(SAMPLE_CATALOG_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '',
    sortBy: 'price-asc',
    popularityFilter: 'deals',
  });
  assert.equal(dealsOnly.length, 9);

  // Category & pack option search matching
  const kibbleByPack = filterAndSortProducts(SAMPLE_CATALOG_PRODUCTS, {
    categoryId: 'all',
    searchQuery: '10 kg',
    sortBy: 'popular',
  });
  assert.equal(kibbleByPack.length, 1);
  assert.equal(kibbleByPack[0].id, 'kd-pet-01');

  const pantryByDeptTerm = filterAndSortProducts(SAMPLE_CATALOG_PRODUCTS, {
    categoryId: 'all',
    searchQuery: 'beverages',
    sortBy: 'popular',
  });
  assert.equal(pantryByDeptTerm.length, 1);
  assert.equal(pantryByDeptTerm[0].categoryId, 'food-beverages');
});

test('getProductGalleryImages returns deduplicated safe gallery capped at MAX_PRODUCT_IMAGES', async () => {
  const { MAX_PRODUCT_IMAGES, getProductGalleryImages } = await import('./storeLogic');
  assert.equal(MAX_PRODUCT_IMAGES, 5);

  const baseProduct = {
    image: 'https://example.com/cover.jpg',
    images: [
      'https://example.com/cover.jpg',
      'https://example.com/angle-2.jpg',
      '   ',
      'https://example.com/angle-3.jpg',
      'https://example.com/angle-4.jpg',
      'https://example.com/angle-5.jpg',
      'https://example.com/angle-6.jpg',
    ],
  };
  assert.deepEqual(getProductGalleryImages(baseProduct), [
    'https://example.com/cover.jpg',
    'https://example.com/angle-2.jpg',
    'https://example.com/angle-3.jpg',
    'https://example.com/angle-4.jpg',
    'https://example.com/angle-5.jpg',
  ]);

  // Prepends primary image when absent from images array
  assert.deepEqual(
    getProductGalleryImages({
      image: 'https://example.com/main.jpg',
      images: ['https://example.com/side.jpg'],
    }),
    ['https://example.com/main.jpg', 'https://example.com/side.jpg']
  );

  // Falls back to single image or empty array
  assert.deepEqual(getProductGalleryImages({ image: 'https://example.com/solo.jpg' }), [
    'https://example.com/solo.jpg',
  ]);
  assert.deepEqual(getProductGalleryImages({ image: '' }), []);
});

test('validateProductMutation enforces 1..5 safe, size-bounded gallery images', () => {
  const basePayload = {
    sku: 'KD-GLR-001',
    name: 'Gallery Lamp',
    description: 'Studio desk lamp with adjustable arm and five angles.',
    price: 49,
    stock: 10,
  };

  // Valid 1..5 safe HTTPS + JPEG data URL
  const dataImg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  assert.equal(
    validateProductMutation({
      ...basePayload,
      imageUrl: 'https://example.com/1.jpg',
      images: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
        dataImg,
      ],
    }),
    null
  );

  // Rejects more than 5 images
  assert.match(
    validateProductMutation({
      ...basePayload,
      images: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
        'https://example.com/5.jpg',
        'https://example.com/6.jpg',
      ],
    }) ?? '',
    /5/
  );

  // Rejects unsafe javascript: URL
  assert.ok(
    validateProductMutation({
      ...basePayload,
      images: ['https://example.com/1.jpg', 'javascript:alert(1)'],
    }) !== null
  );

  // Rejects oversized image string (> 120000 chars)
  const oversized = `data:image/jpeg;base64,${'A'.repeat(120001)}`;
  assert.ok(
    validateProductMutation({
      ...basePayload,
      images: [oversized],
    }) !== null
  );
});

test('security hardening: CSV formula neutralization, internal URL blocking, and invoice CSP', async () => {
  const { escapeCsvCell, buildOrderInvoiceHtml } = await import('./storeLogic');

  assert.equal(escapeCsvCell('=HYPERLINK("http://evil","x")'), `"'=HYPERLINK(""http://evil"",""x"")"`);
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('-2+3'), "'-2+3");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeCsvCell('Normal Name'), 'Normal Name');

  assert.equal(isSafeImageUrl('https://localhost/admin.png'), false);
  assert.equal(isSafeImageUrl('https://127.0.0.1/secret.jpg'), false);
  assert.equal(isSafeImageUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isSafeImageUrl('https://192.168.1.5/photo.jpg'), false);
  assert.equal(isSafeImageUrl('https://cdn.example.com/a\nb.jpg'), false);

  const html = buildOrderInvoiceHtml(
    {
      id: 'kd-123456-test',
      orderNumber: 'KD-123456',
      userId: 'u1',
      customerName: 'Asha',
      customerEmail: 'asha@example.com',
      customerPhone: '+91 9876543210',
      shippingAddress: '12 MG Road',
      postalCode: '560001',
      paymentMethod: 'online_doorstep',
      acceptedFinalSale: true,
      itemSummaries: ['1x Soap (100 g) — ₹199'],
      itemCount: 1,
      subtotal: 199,
      shippingFee: 49,
      total: 248,
      status: 'confirmed',
      createdAtIso: '2026-12-19T10:00:00.000Z',
      source: 'cloud',
    },
    'KOVA Direct'
  );
  assert.ok(html.includes('http-equiv="Content-Security-Policy"'));
  assert.ok(html.includes("default-src 'none'"));
});

