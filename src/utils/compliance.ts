import type {
  CookiePreferences,
  DataDeletionRequestRecord,
  DataDeletionScope,
  EmailPreferenceState,
  LegalSectionId,
} from '../types/store';

export const COOKIE_CONSENT_KEY = 'kova_direct_cookie_prefs_v1';
export const EMAIL_PREFS_KEY = 'kova_direct_email_prefs_v1';
export const DELETION_REQUEST_KEY = 'kova_direct_deletion_request_v1';

export const LEGAL_LAST_UPDATED = 'December 18, 2026';

export const VALID_LEGAL_SECTIONS: readonly LegalSectionId[] = [
  'privacy',
  'terms',
  'refunds',
  'cookies',
  'business',
  'licenses',
  'unsubscribe',
  'delete-data',
] as const;

export const DEFAULT_COOKIE_PREFERENCES: CookiePreferences = {
  essential: true,
  analytics: false,
  personalization: false,
  decided: false,
};

export function isLegalSectionId(value: string | null | undefined): value is LegalSectionId {
  if (!value) return false;
  return (VALID_LEGAL_SECTIONS as readonly string[]).includes(value);
}

export function buildLegalHash(section: LegalSectionId = 'privacy'): string {
  return `#/legal/${section}`;
}

export function parseLegalHash(hash: string): LegalSectionId | null {
  const match = /^#\/legal(?:\/([a-z0-9-]+))?(?:[?#]|$)/i.exec((hash || '').trim());
  if (!match) return null;
  const candidate = (match[1] || 'privacy').toLowerCase();
  return isLegalSectionId(candidate) ? candidate : 'privacy';
}

export function sanitizeCookiePreferences(
  raw: Partial<CookiePreferences> | null | undefined
): CookiePreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_COOKIE_PREFERENCES };
  }
  return {
    essential: true,
    analytics: raw.analytics === true,
    personalization: raw.personalization === true,
    decided: raw.decided === true,
    ...(typeof raw.updatedAtIso === 'string' && raw.updatedAtIso
      ? { updatedAtIso: raw.updatedAtIso }
      : {}),
  };
}

export function validateAgeConsent(accepted: boolean | undefined): string | undefined {
  if (accepted !== true) {
    return 'Please confirm you are 18+ or have parent/guardian consent before proceeding.';
  }
  return undefined;
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = (email || '').trim();
  return trimmed.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function validateEmailUnsubscribe(email: string): string | null {
  if (!isValidEmailAddress(email)) {
    return 'Enter a valid email address to update your communication preferences.';
  }
  return null;
}

export function createEmailUnsubscribeRecord(
  email: string,
  reason = '',
  nowIso = new Date().toISOString()
): EmailPreferenceState {
  return {
    email: email.trim().toLowerCase(),
    marketingOptOut: true,
    reason: reason.trim().slice(0, 240),
    updatedAtIso: nowIso,
  };
}

export function validateDeletionRequest(input: {
  email: string;
  scope: DataDeletionScope;
  reason?: string;
}): string | null {
  if (!isValidEmailAddress(input.email)) {
    return 'Enter the email address associated with your order or account.';
  }
  if (
    input.scope !== 'local-only' &&
    input.scope !== 'account-and-local' &&
    input.scope !== 'order-history'
  ) {
    return 'Select which data you would like removed.';
  }
  if ((input.reason || '').trim().length > 400) {
    return 'Keep your request note under 400 characters.';
  }
  return null;
}

export function generateDeletionRequestId(seed = Date.now()): string {
  const code = String((Math.abs(seed) % 900000) + 100000);
  return `DEL-${code}`;
}

export function createDeletionRequestRecord(
  input: {
    email: string;
    scope: DataDeletionScope;
    reason?: string;
  },
  seed = Date.now(),
  nowIso = new Date().toISOString()
): DataDeletionRequestRecord {
  return {
    requestId: generateDeletionRequestId(seed),
    email: input.email.trim().toLowerCase(),
    scope: input.scope,
    reason: (input.reason || '').trim().slice(0, 400),
    submittedAtIso: nowIso,
    status: 'recorded-locally',
  };
}

export function buildMailtoHref(toEmail: string, subject: string, body: string): string {
  const safeEmail = isValidEmailAddress(toEmail) ? toEmail.trim() : 'support@example.com';
  return `mailto:${encodeURIComponent(safeEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export interface DataStorageDisclosure {
  name: string;
  location: string;
  purpose: string;
  retention: string;
  category: 'Essential' | 'Optional';
}

export const DATA_MINIMIZATION_DISCLOSURES: DataStorageDisclosure[] = [
  {
    name: 'Shopping bag & theme preference',
    location: 'Browser localStorage',
    purpose: 'Remember items in your bag and Day/Dark display mode without requiring an account.',
    retention: 'Until you clear your bag or wipe local browser data.',
    category: 'Essential',
  },
  {
    name: 'Cookie consent preference',
    location: 'Browser localStorage',
    purpose: 'Remember whether you declined or enabled optional cookies so you are not re-prompted.',
    retention: 'Until cleared in Cookie Settings or browser settings.',
    category: 'Essential',
  },
  {
    name: 'Delivery details & order receipt',
    location: 'Browser localStorage & Firestore (when signed in)',
    purpose: 'Fulfill orders you place, show tracking status, and save repeat delivery fields you submit.',
    retention: 'Local data is removable anytime; cloud records removed on request via grievance email.',
    category: 'Essential',
  },
  {
    name: 'Optional saved wishlist & PIN code',
    location: 'Browser localStorage',
    purpose: 'Remember bookmarked items and your last checked delivery PIN code.',
    retention: 'Only created when you save an item or enter a PIN; removable anytime.',
    category: 'Optional',
  },
  {
    name: 'Account credentials',
    location: 'Firebase Authentication',
    purpose: 'Authenticate signed-in customers and verify the authorized store owner.',
    retention: 'Active while your account exists; request deletion anytime in Delete My Data.',
    category: 'Essential',
  },
];

export interface SdkAuditEntry {
  sdk: string;
  provider: string;
  purpose: string;
  dataSent: string;
  optionalOrEssential: string;
}

export const THIRD_PARTY_SDK_AUDIT: SdkAuditEntry[] = [
  {
    sdk: 'Firebase Authentication & Cloud Firestore',
    provider: 'Google LLC',
    purpose: 'Account sign-in, product catalog sync, and signed-in order storage.',
    dataSent: 'Account email, auth token, order delivery details when signed in.',
    optionalOrEssential: 'Essential for accounts & cloud sync',
  },
  {
    sdk: 'Google Fonts CSS API',
    provider: 'Google LLC',
    purpose: 'Loads Fraunces, Plus Jakarta Sans, and JetBrains Mono typefaces.',
    dataSent: 'Standard HTTP request headers (IP address, browser user agent).',
    optionalOrEssential: 'Essential for typography',
  },
  {
    sdk: 'Three.js (WebGL)',
    provider: 'Local npm bundle (MIT)',
    purpose: 'Renders the interactive 3D product stage directly in your browser.',
    dataSent: 'None — runs locally in the browser.',
    optionalOrEssential: 'Local client rendering',
  },
  {
    sdk: 'Lucide React & QRCode',
    provider: 'Local npm bundle (ISC / MIT)',
    purpose: 'Renders UI icons and generates merchant QR codes locally.',
    dataSent: 'None — runs locally in the browser.',
    optionalOrEssential: 'Local client rendering',
  },
  {
    sdk: 'Product Recognition API (server-side)',
    provider: 'Store backend (/api/recognize-product)',
    purpose: 'Seller-only tool to suggest SKU/category from product name or uploaded image.',
    dataSent: 'Only triggered manually by the store owner inside the private Seller Console; not called on customer visits.',
    optionalOrEssential: 'Seller tool only (store: false)',
  },
];

export interface AssetLicenseEntry {
  asset: string;
  type: 'Font' | 'Icon / Library' | 'Imagery';
  license: string;
  source: string;
  notes: string;
}

export const FONT_AND_ASSET_LICENSES: AssetLicenseEntry[] = [
  {
    asset: 'Fraunces',
    type: 'Font',
    license: 'SIL Open Font License 1.1',
    source: 'Google Fonts (Undercase Type)',
    notes: 'Editorial display headings. Free for commercial and web embedding under SIL OFL 1.1.',
  },
  {
    asset: 'Plus Jakarta Sans',
    type: 'Font',
    license: 'SIL Open Font License 1.1',
    source: 'Google Fonts (Tokotype)',
    notes: 'Primary UI and body typeface. Free for commercial and web embedding under SIL OFL 1.1.',
  },
  {
    asset: 'JetBrains Mono',
    type: 'Font',
    license: 'SIL Open Font License 1.1',
    source: 'Google Fonts (JetBrains)',
    notes: 'SKU codes, order numbers, and INR tabular numerals.',
  },
  {
    asset: 'Lucide Icons (lucide-react)',
    type: 'Icon / Library',
    license: 'ISC License',
    source: 'lucide.dev',
    notes: 'Crisp vector UI icons bundled locally.',
  },
  {
    asset: 'Three.js',
    type: 'Icon / Library',
    license: 'MIT License',
    source: 'threejs.org',
    notes: 'Client-side 3D turntable studio renderer.',
  },
  {
    asset: 'QRCode',
    type: 'Icon / Library',
    license: 'MIT License',
    source: 'soldair/node-qrcode',
    notes: 'Generates downloadable QR codes locally inside the Seller Console.',
  },
  {
    asset: 'Department Studio Photography & Procedural 3D Visuals',
    type: 'Imagery',
    license: 'Storefront Original / Merchant Supplied',
    source: 'Included studio assets & seller uploads',
    notes: 'Department hero visuals are bundled storefront assets. Sellers uploading product photos must hold rights or commercial permission for those images.',
  },
];

export const PLACEHOLDER_BUSINESS_DETAILS = {
  legalEntityName: '[Replace with Registered Business / Proprietor Name]',
  tradeType: 'Sole Proprietorship / Private Entity (update before launch)',
  registeredAddress: '[Street Address, City, State, PIN Code, India]',
  gstin: '[GSTIN Placeholder — add if GST-registered]',
  cinOrUdyam: '[CIN / Udyam Registration — optional / if applicable]',
  grievanceOfficer: '[Name of Grievance Officer]',
  supportEmail: '[support@yourdomain.com]',
  supportPhone: '[+91 XXXXX XXXXX]',
  supportHours: 'Monday – Saturday, 10:00 AM – 6:00 PM IST',
  responseWindow: 'Acknowledged within 48 hours; resolution target within 7 business days.',
};
