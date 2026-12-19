import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_MINIMIZATION_DISCLOSURES,
  DEFAULT_COOKIE_PREFERENCES,
  FONT_AND_ASSET_LICENSES,
  THIRD_PARTY_SDK_AUDIT,
  VALID_LEGAL_SECTIONS,
  buildLegalHash,
  buildMailtoHref,
  createDeletionRequestRecord,
  createEmailUnsubscribeRecord,
  parseLegalHash,
  sanitizeCookiePreferences,
  validateAgeConsent,
  validateDeletionRequest,
  validateEmailUnsubscribe,
} from './compliance';

test('cookie preferences default to essential-only with analytics and personalization OFF', () => {
  assert.equal(DEFAULT_COOKIE_PREFERENCES.essential, true);
  assert.equal(DEFAULT_COOKIE_PREFERENCES.analytics, false);
  assert.equal(DEFAULT_COOKIE_PREFERENCES.personalization, false);
  assert.equal(DEFAULT_COOKIE_PREFERENCES.decided, false);

  const sanitized = sanitizeCookiePreferences({
    analytics: undefined,
    personalization: 'yes' as unknown as boolean,
    decided: true,
  });
  assert.equal(sanitized.essential, true);
  assert.equal(sanitized.analytics, false);
  assert.equal(sanitized.personalization, false);
  assert.equal(sanitized.decided, true);
});

test('legal hash builder and parser support all 8 policy & user-rights sections', () => {
  for (const section of VALID_LEGAL_SECTIONS) {
    const hash = buildLegalHash(section);
    assert.equal(parseLegalHash(hash), section);
  }
  assert.equal(parseLegalHash('#/legal'), 'privacy');
  assert.equal(parseLegalHash('#/legal/unknown-tab'), 'privacy');
  assert.equal(parseLegalHash('#/catalog'), null);
  assert.equal(parseLegalHash('#/product/kd-pet-01'), null);
});

test('age consent validation enforces explicit acceptance', () => {
  assert.ok(validateAgeConsent(false));
  assert.ok(validateAgeConsent(undefined));
  assert.equal(validateAgeConsent(true), undefined);
});

test('email unsubscribe validation and record creation work cleanly', () => {
  assert.ok(validateEmailUnsubscribe('not-an-email'));
  assert.equal(validateEmailUnsubscribe('User@Example.com'), null);

  const rec = createEmailUnsubscribeRecord(' User@Example.com ', 'No emails please', '2026-12-18T00:00:00.000Z');
  assert.equal(rec.email, 'user@example.com');
  assert.equal(rec.marketingOptOut, true);
  assert.equal(rec.reason, 'No emails please');
  assert.equal(rec.updatedAtIso, '2026-12-18T00:00:00.000Z');
});

test('data deletion request validation, reference ID, and mailto link builder work safely', () => {
  assert.ok(validateDeletionRequest({ email: 'bad', scope: 'local-only' }));
  assert.equal(
    validateDeletionRequest({ email: 'buyer@gmail.com', scope: 'account-and-local', reason: 'Closing account' }),
    null
  );

  const rec = createDeletionRequestRecord(
    { email: 'Buyer@Gmail.com', scope: 'account-and-local', reason: 'Please erase profile' },
    123456,
    '2026-12-18T00:00:00.000Z'
  );
  assert.match(rec.requestId, /^DEL-[0-9]{6}$/);
  assert.equal(rec.email, 'buyer@gmail.com');
  assert.equal(rec.status, 'recorded-locally');

  const href = buildMailtoHref('support@example.com', 'Deletion DEL-123456', 'Erase my data');
  assert.ok(href.startsWith('mailto:support%40example.com?subject='));
});

test('transparency disclosures cover data minimization, third-party SDK audit, and font/asset licenses', () => {
  assert.ok(DATA_MINIMIZATION_DISCLOSURES.length >= 4);
  assert.ok(THIRD_PARTY_SDK_AUDIT.length >= 4);
  const licenseNames = FONT_AND_ASSET_LICENSES.map((l) => l.asset);
  assert.ok(licenseNames.includes('Fraunces'));
  assert.ok(licenseNames.includes('Plus Jakarta Sans'));
  assert.ok(licenseNames.includes('JetBrains Mono'));
  assert.ok(licenseNames.some((n) => n.toLowerCase().includes('lucide')));
  assert.ok(licenseNames.some((n) => n.toLowerCase().includes('three')));
});
