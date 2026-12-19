import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules includes default-deny global safety net', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has an explicit match block', () => {
  const collections = Object.keys(blueprint.firestore);
  assert.ok(collections.length >= 4);
  for (const colPath of collections) {
    const clean = colPath.replace(/^\//, '');
    assert.ok(
      rulesContent.includes(`match /${clean}`),
      `Missing match block for ${colPath}`
    );
  }
});

test('Dirty Dozen guards: email_verified, hasOnly, isValidId, immutable createdAt, and no blanket list reads', () => {
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes('data.keys().hasOnly('));
  assert.ok(rulesContent.includes('affectedKeys().hasOnly('));
  assert.ok(rulesContent.includes('isValidId(productId)'));
  assert.ok(rulesContent.includes('isValidId(orderId)'));
  assert.ok(rulesContent.includes('isValidId(userId)'));
  assert.ok(rulesContent.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesContent.includes('incoming().acceptedFinalSale == true') || rulesContent.includes('data.acceptedFinalSale == true'));
  assert.ok(!/allow list:\s*if\s*isSignedIn\(\);/.test(rulesContent), 'Found forbidden blanket list rule');
  assert.ok(!/allow read:\s*if\s*isSignedIn\(\);/.test(rulesContent), 'Found forbidden blanket read rule');
});

test('hardened payload guards: strict HTTPS/raster image URLs, path traversal block, order total integrity, INR pricing, packOptions bounds, and storeSettings validation', () => {
  assert.ok(!rulesContent.includes('^https?://'), 'Plain insecure http:// must not be allowed in imageUrl');
  assert.ok(rulesContent.includes('^https://'), 'HTTPS imageUrl allowlist must be present');
  assert.ok(rulesContent.includes('data:image/(jpeg|png|webp);base64'), 'Only safe raster base64 data URLs allowed');
  assert.ok(rulesContent.includes("!url.matches('.*\\\\.\\\\..*')"), 'Path traversal guard must be present');
  assert.ok(rulesContent.includes('data.total >= data.subtotal + data.shippingFee - 0.02'), 'Order total lower bound integrity check missing');
  assert.ok(rulesContent.includes('data.total <= data.subtotal + data.shippingFee + 0.02'), 'Order total upper bound integrity check missing');
  assert.ok(rulesContent.includes('data.originalPrice >= data.price'), 'Before-discount MRP must be >= after-discount price');
  assert.ok(rulesContent.includes('list.size() <= 10'), 'packOptions array must be strictly bounded to 10');
  assert.ok(rulesContent.includes('isValidPackOptions(data.packOptions)'), 'packOptions must use isValidPackOptions');
  assert.ok(rulesContent.includes('function isValidStoreSettings(data)'), 'StoreSettings validation helper missing');
  assert.ok(rulesContent.includes('isValidId(settingId)'), 'Path variable hardening missing on storeSettings');
  assert.ok(rulesContent.includes('^#[0-9A-Fa-f]{6}$'), 'Strict hex color validation missing on storeSettings');
  assert.ok(rulesContent.includes('function isValidProductImages(list)'), 'Product images gallery validation helper missing');
  assert.ok(rulesContent.includes('list.size() <= 5'), 'Product images array must be strictly bounded to 5');
  assert.ok(rulesContent.includes('isSafeImage(list[4])'), 'All 5 product image slots must be validated with isSafeImage');
  assert.ok(
    rulesContent.includes("data.paymentMethod in ['online_doorstep', 'cod']"),
    'Order paymentMethod must allow online_doorstep and cod only'
  );
  assert.ok(!rulesContent.includes("'prepaid'"), 'prepaid payment method must be removed from Firestore rules');
  assert.ok(
    /match \/orders\/\{orderId\}[\s\S]*?allow create:\s*if\s*isSignedIn\(\)/.test(rulesContent),
    'Order creation must require signed-in authentication'
  );
  assert.ok(
    /match \/orders\/\{orderId\}[\s\S]*?incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\)/.test(rulesContent),
    'Order updates must strictly restrict changes to status and updatedAt'
  );
  assert.ok(
    /match \/orders\/\{orderId\}[\s\S]*?allow delete:\s*if\s*isVerifiedUser\(\)\s*&&\s*isValidId\(orderId\)\s*&&\s*isAdmin\(\);/.test(rulesContent),
    'Order deletion must be restricted to verified admins'
  );
  assert.ok(rulesContent.includes('function isValidPackOptions(list)'), 'All packOptions slots must be validated');
  assert.ok(rulesContent.includes('function isValidItemSummaries(list)'), 'Multiple itemSummaries slots must be validated');
  assert.ok(rulesContent.includes('169\\\\.254\\\\.'), 'Internal link-local metadata URLs must be blocked in rules');
  assert.ok(rulesContent.includes("data.postalCode.matches('^[A-Za-z0-9\\\\-\\\\s]+$')"), 'postalCode format must be validated in orders');
});

