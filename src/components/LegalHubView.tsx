import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Cookie,
  FileText,
  MailMinus,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  CookiePreferences,
  DataDeletionRequestRecord,
  DataDeletionScope,
  EmailPreferenceState,
  LegalSectionId,
  StoreSettings,
} from '../types/store';
import {
  DATA_MINIMIZATION_DISCLOSURES,
  DELETION_REQUEST_KEY,
  EMAIL_PREFS_KEY,
  FONT_AND_ASSET_LICENSES,
  LEGAL_LAST_UPDATED,
  PLACEHOLDER_BUSINESS_DETAILS,
  THIRD_PARTY_SDK_AUDIT,
  buildMailtoHref,
  createDeletionRequestRecord,
  createEmailUnsubscribeRecord,
  validateDeletionRequest,
  validateEmailUnsubscribe,
} from '../utils/compliance';
import { formatInr } from '../utils/storeLogic';
import { loadLocalJson, saveLocalJson } from '../lib/storeService';

interface LegalHubViewProps {
  activeSection: LegalSectionId;
  storeSettings: StoreSettings;
  cookiePreferences: CookiePreferences;
  userEmail?: string;
  onSelectSection: (section: LegalSectionId) => void;
  onSaveCookiePreferences: (next: CookiePreferences) => void;
  onClearLocalData: () => void;
  onBack: () => void;
}

const TABS: {
  id: LegalSectionId;
  label: string;
  icon: typeof ShieldCheck;
}[] = [
  { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
  { id: 'terms', label: 'Terms & Conditions', icon: FileText },
  { id: 'refunds', label: 'Refund Policy', icon: RotateCcw },
  { id: 'cookies', label: 'Cookie Policy', icon: Cookie },
  { id: 'business', label: 'Business Details', icon: Building2 },
  { id: 'licenses', label: 'Licenses', icon: Scale },
  { id: 'unsubscribe', label: 'Unsubscribe', icon: MailMinus },
  { id: 'delete-data', label: 'Delete My Data', icon: Trash2 },
];

export function LegalHubView({
  activeSection,
  storeSettings,
  cookiePreferences,
  userEmail = '',
  onSelectSection,
  onSaveCookiePreferences,
  onClearLocalData,
  onBack,
}: LegalHubViewProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Email unsubscribe state
  const [unsubRecord, setUnsubRecord] = useState<EmailPreferenceState | null>(() =>
    loadLocalJson<EmailPreferenceState | null>(EMAIL_PREFS_KEY, null)
  );
  const [unsubEmail, setUnsubEmail] = useState(userEmail || unsubRecord?.email || '');
  const [unsubReason, setUnsubReason] = useState('');
  const [unsubError, setUnsubError] = useState<string | null>(null);

  // Data deletion request state
  const [deletionRecord, setDeletionRecord] = useState<DataDeletionRequestRecord | null>(() =>
    loadLocalJson<DataDeletionRequestRecord | null>(DELETION_REQUEST_KEY, null)
  );
  const [delEmail, setDelEmail] = useState(userEmail || deletionRecord?.email || '');
  const [delScope, setDelScope] = useState<DataDeletionScope>('account-and-local');
  const [delReason, setDelReason] = useState('');
  const [delError, setDelError] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [localWiped, setLocalWiped] = useState(false);

  useEffect(() => {
    if (userEmail) {
      setUnsubEmail((prev) => prev || userEmail);
      setDelEmail((prev) => prev || userEmail);
    }
  }, [userEmail]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % TABS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = TABS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const target = TABS[nextIdx];
      onSelectSection(target.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleUnsubscribeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateEmailUnsubscribe(unsubEmail);
    setUnsubError(err);
    if (err) return;
    const record = createEmailUnsubscribeRecord(unsubEmail, unsubReason);
    setUnsubRecord(record);
    saveLocalJson(EMAIL_PREFS_KEY, record);
    setUnsubReason('');
  };

  const handleDeletionSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateDeletionRequest({
      email: delEmail,
      scope: delScope,
      reason: delReason,
    });
    setDelError(err);
    if (err) return;
    const record = createDeletionRequestRecord({
      email: delEmail,
      scope: delScope,
      reason: delReason,
    });
    setDeletionRecord(record);
    saveLocalJson(DELETION_REQUEST_KEY, record);
    setDelReason('');
  };

  const handleConfirmLocalWipe = () => {
    onClearLocalData();
    setConfirmWipe(false);
    setLocalWiped(true);
    window.setTimeout(() => setLocalWiped(false), 5000);
  };

  const storeName = storeSettings.storeName;
  const businessEmailPlaceholder = PLACEHOLDER_BUSINESS_DETAILS.supportEmail;

  return (
    <section
      data-testid="legal-hub-view"
      className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#3A352F] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:border-[#F4EFE6]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Storefront</span>
      </button>

      <header className="mt-5 border-b border-[#DDD6CA] pb-6 dark:border-[#2C2823]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-primary)]">
          Legal, Privacy, Accessibility &amp; User Rights
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
          Policies &amp; Transparency Hub
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A433D] dark:text-[#C4BBB0]">
          Clear information about how {storeName} handles data, pricing, returns, cookies, third-party services, licenses, and your rights to unsubscribe or delete data. Last updated: {LEGAL_LAST_UPDATED}.
        </p>
      </header>

      {/* Keyboard-navigable policy tabs */}
      <div
        role="tablist"
        aria-label="Policy and transparency sections"
        className="mt-6 flex flex-wrap gap-2"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const selected = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`legal-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`legal-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              data-testid={`legal-tab-${tab.id}`}
              onClick={() => onSelectSection(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                selected
                  ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                  : 'border-[#CEC5B6] bg-[#FFFEFA] text-[#4A433D] hover:border-[#181411] hover:text-[#181411] dark:border-[#3A352F] dark:bg-[#191714] dark:text-[#C4BBB0] dark:hover:border-[#F4EFE6] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`legal-panel-${activeSection}`}
        aria-labelledby={`legal-tab-${activeSection}`}
        className="mt-6 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-7 dark:border-[#2F2B26] dark:bg-[#191714]"
      >
        {activeSection === 'privacy' && (
          <div className="space-y-6 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <div>
              <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Privacy Policy
              </h2>
              <p className="mt-2">
                {storeName} collects only the minimum data needed to run your shopping bag, fulfill orders you choose to place, and support optional customer sign-in. We do not sell personal information, run third-party ad tracking pixels, or collect sensitive payment card details in browser storage.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                Data Minimization &amp; Storage Overview
              </h3>
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#DDD6CA] dark:border-[#2F2B26]">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-[#F5F1E9] text-[#4A433D] dark:bg-[#221F1C] dark:text-[#C4BBB0]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">Data Item</th>
                      <th className="px-3.5 py-2.5 font-bold">Stored In</th>
                      <th className="px-3.5 py-2.5 font-bold">Purpose</th>
                      <th className="px-3.5 py-2.5 font-bold">Retention</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2C2823]">
                    {DATA_MINIMIZATION_DISCLOSURES.map((row) => (
                      <tr key={row.name}>
                        <td className="px-3.5 py-2.5 font-semibold text-[#181411] dark:text-[#F4EFE6]">
                          {row.name}
                          <span className="ml-1.5 text-[11px] font-normal text-[#5C534B] dark:text-[#B8AFA4]">
                            ({row.category})
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5">{row.location}</td>
                        <td className="px-3.5 py-2.5">{row.purpose}</td>
                        <td className="px-3.5 py-2.5">{row.retention}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                Third-Party SDK &amp; Service Audit
              </h3>
              <p className="mt-1 text-xs text-[#4A433D] dark:text-[#C4BBB0]">
                No advertising networks, session-replay tools, or hidden analytics SDKs are included in this storefront.
              </p>
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#DDD6CA] dark:border-[#2F2B26]">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-[#F5F1E9] text-[#4A433D] dark:bg-[#221F1C] dark:text-[#C4BBB0]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">SDK / Service</th>
                      <th className="px-3.5 py-2.5 font-bold">Provider</th>
                      <th className="px-3.5 py-2.5 font-bold">Data Sent</th>
                      <th className="px-3.5 py-2.5 font-bold">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2C2823]">
                    {THIRD_PARTY_SDK_AUDIT.map((row) => (
                      <tr key={row.sdk}>
                        <td className="px-3.5 py-2.5 font-semibold text-[#181411] dark:text-[#F4EFE6]">
                          {row.sdk}
                        </td>
                        <td className="px-3.5 py-2.5">{row.provider}</td>
                        <td className="px-3.5 py-2.5">{row.dataSent}</td>
                        <td className="px-3.5 py-2.5">{row.optionalOrEssential}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                Children&apos;s Privacy &amp; Age Consent
              </h3>
              <p className="mt-1">
                Although {storeName} offers Baby &amp; Kids products intended to be purchased by adults, account creation and checkout require confirming that you are 18+ or acting with parent/guardian consent. We do not knowingly collect personal data directly from children under 18 without parental permission.
              </p>
            </div>
          </div>
        )}

        {activeSection === 'terms' && (
          <div className="space-y-5 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
              Terms &amp; Conditions
            </h2>
            <div>
              <h3 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
                1. Transparent Pricing &amp; No Hidden Fees
              </h3>
              <p className="mt-1">
                All product prices are displayed in Indian Rupees (INR) inclusive of applicable taxes. Shipping is shown upfront before order placement: free at or above {formatInr(storeSettings.freeShippingThreshold)}, or {formatInr(storeSettings.standardShippingFee)} standard fee below that threshold. No surprise handling or checkout surcharges are added.
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
                2. Order Acceptance &amp; Cancellation
              </h3>
              <p className="mt-1">
                Orders shown in the Orders page may be cancelled before dispatch while status is Confirmed. Stock quantities and product availability are subject to confirmation before shipment.
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
                3. Account Responsibility &amp; Age Requirement
              </h3>
              <p className="mt-1">
                Account holders and customers placing orders must be 18 years or older, or have explicit consent from a parent or legal guardian. Provide accurate delivery details so orders reach you reliably.
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
                4. Honest Product Descriptions &amp; Reviews
              </h3>
              <p className="mt-1">
                We do not display fabricated reviews, artificial star ratings, or fake countdown/urgency banners. Product details reflect merchant-provided specifications.
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
                5. Intellectual Property &amp; Governing Contact
              </h3>
              <p className="mt-1">
                Store branding, copy, and layout belong to {storeName}; third-party fonts and libraries are licensed separately under the Licenses tab. For disputes or order questions, contact the business details listed under Business Details.
              </p>
            </div>
          </div>
        )}

        {activeSection === 'refunds' && (
          <div className="space-y-5 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
              Refund, Cancellation &amp; Replacement Policy
            </h2>
            <p>
              For hygiene and product-integrity reasons, sealed everyday goods sold by {storeName} are marked <strong>Non-Returnable Final Sale</strong> once opened or accepted in good condition. We disclose this explicitly at checkout before you place an order—never after.
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-4 dark:border-[#2F2B26] dark:bg-[#221F1C]">
                <h3 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Pre-Dispatch Cancellation
                </h3>
                <p className="mt-1 text-xs">
                  Orders in <strong>Confirmed</strong> status can be cancelled directly from the Orders page before dispatch.
                </p>
              </div>
              <div className="rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-4 dark:border-[#2F2B26] dark:bg-[#221F1C]">
                <h3 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                  48-Hour Transit Damage
                </h3>
                <p className="mt-1 text-xs">
                  If an item arrives damaged, leaking, or wrong, report it within 48 hours of delivery with unboxing photos and your Order ID for replacement eligibility or refund review.
                </p>
              </div>
              <div className="rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-4 dark:border-[#2F2B26] dark:bg-[#221F1C]">
                <h3 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Refund Processing
                </h3>
                <p className="mt-1 text-xs">
                  Approved refunds for online payments made at your doorstep are issued back to the original payment method within 5–7 business days after verification.
                </p>
              </div>
            </div>
            <p className="text-xs text-[#4A433D] dark:text-[#C4BBB0]">
              This policy does not restrict any mandatory consumer rights under applicable Indian consumer protection law for defective or misdescribed goods.
            </p>
          </div>
        )}

        {activeSection === 'cookies' && (
          <div className="space-y-6 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <div>
              <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Cookie &amp; Local Storage Policy
              </h2>
              <p className="mt-2">
                {storeName} primarily uses browser <code>localStorage</code> instead of advertising cookies. Optional analytics and personalization remain <strong>off by default</strong> until you opt in. You can update your choice anytime below or via Cookie Settings in the footer.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-4 dark:border-[#2F2B26] dark:bg-[#221F1C]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Essential Storage
                  </p>
                  <p className="text-xs text-[#4A433D] dark:text-[#C4BBB0]">
                    Always on — shopping bag, Day/Dark theme, saved consent state, and sign-in session.
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-[#2F4F44]/30 bg-[#E8F1ED] px-2.5 py-1 text-xs font-semibold text-[#243E35] dark:border-[#6EC1A4]/40 dark:bg-[#192A24] dark:text-[#8CD6BC]">
                  Always Active
                </span>
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#DDD6CA] pt-3 dark:border-[#342F2A]">
                <div>
                  <span className="block text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Optional Usage Analytics
                  </span>
                  <span className="block text-xs text-[#4A433D] dark:text-[#C4BBB0]">
                    Currently {cookiePreferences.analytics ? 'enabled' : 'disabled'}. Off by default.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={cookiePreferences.analytics}
                  onChange={(e) =>
                    onSaveCookiePreferences({
                      ...cookiePreferences,
                      essential: true,
                      analytics: e.target.checked,
                      decided: true,
                      updatedAtIso: new Date().toISOString(),
                    })
                  }
                  className="mt-1 h-4 w-4 rounded border-[#8F8579] accent-[#2F4F44]"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#DDD6CA] pt-3 dark:border-[#342F2A]">
                <div>
                  <span className="block text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Optional Personalization
                  </span>
                  <span className="block text-xs text-[#4A433D] dark:text-[#C4BBB0]">
                    Currently {cookiePreferences.personalization ? 'enabled' : 'disabled'}. Off by default.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={cookiePreferences.personalization}
                  onChange={(e) =>
                    onSaveCookiePreferences({
                      ...cookiePreferences,
                      essential: true,
                      personalization: e.target.checked,
                      decided: true,
                      updatedAtIso: new Date().toISOString(),
                    })
                  }
                  className="mt-1 h-4 w-4 rounded border-[#8F8579] accent-[#2F4F44]"
                />
              </label>
            </div>
          </div>
        )}

        {activeSection === 'business' && (
          <div className="space-y-5 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <div>
              <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Business Details &amp; Grievance Officer
              </h2>
              <p className="mt-2 rounded-xl border border-[#C27803]/35 bg-[#FDF8EE] px-4 py-3 text-xs text-[#6B4200] dark:border-[#E5A93C]/35 dark:bg-[#2A2213] dark:text-[#F2CE85]">
                Merchant setup note: Replace the bracketed placeholder fields below with your official registered entity name, address, GSTIN/CIN, and Grievance Officer contact before accepting live public orders.
              </p>
            </div>

            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { label: 'Storefront Brand Name', value: storeName },
                { label: 'Legal Entity Name', value: PLACEHOLDER_BUSINESS_DETAILS.legalEntityName },
                { label: 'Entity Type', value: PLACEHOLDER_BUSINESS_DETAILS.tradeType },
                { label: 'Registered Address', value: PLACEHOLDER_BUSINESS_DETAILS.registeredAddress },
                { label: 'GSTIN', value: PLACEHOLDER_BUSINESS_DETAILS.gstin },
                { label: 'CIN / Udyam', value: PLACEHOLDER_BUSINESS_DETAILS.cinOrUdyam },
                { label: 'Grievance Officer', value: PLACEHOLDER_BUSINESS_DETAILS.grievanceOfficer },
                { label: 'Support Email', value: PLACEHOLDER_BUSINESS_DETAILS.supportEmail },
                { label: 'Support Phone', value: PLACEHOLDER_BUSINESS_DETAILS.supportPhone },
                { label: 'Support Hours', value: PLACEHOLDER_BUSINESS_DETAILS.supportHours },
                { label: 'Response Window', value: PLACEHOLDER_BUSINESS_DETAILS.responseWindow },
                {
                  label: 'Transit Support Note',
                  value: storeSettings.supportContact || '48-Hr Transit Damage Replacement',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-3.5 dark:border-[#2F2B26] dark:bg-[#221F1C]"
                >
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[#5C534B] dark:text-[#B8AFA4]">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {activeSection === 'licenses' && (
          <div className="space-y-5 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <div>
              <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Font, Library &amp; Image Licenses
              </h2>
              <p className="mt-2">
                Below are the open-source licenses for fonts and UI libraries used in {storeName}, along with image ownership requirements.
              </p>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#DDD6CA] dark:border-[#2F2B26]">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-[#F5F1E9] text-[#4A433D] dark:bg-[#221F1C] dark:text-[#C4BBB0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Asset</th>
                    <th className="px-3.5 py-2.5 font-bold">Type</th>
                    <th className="px-3.5 py-2.5 font-bold">License</th>
                    <th className="px-3.5 py-2.5 font-bold">Source &amp; Usage Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2C2823]">
                  {FONT_AND_ASSET_LICENSES.map((item) => (
                    <tr key={item.asset}>
                      <td className="px-3.5 py-2.5 font-semibold text-[#181411] dark:text-[#F4EFE6]">
                        {item.asset}
                      </td>
                      <td className="px-3.5 py-2.5">{item.type}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px]">{item.license}</td>
                      <td className="px-3.5 py-2.5">
                        <span className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                          {item.source}:
                        </span>{' '}
                        {item.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSection === 'unsubscribe' && (
          <div className="max-w-xl space-y-5 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <div>
              <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Email Preferences &amp; Unsubscribe
              </h2>
              <p className="mt-2">
                {storeName} does not send promotional email campaigns without your consent. Enter your email below to record an immediate marketing opt-out in this browser and optionally email your unsubscribe preference to store support.
              </p>
            </div>

            <form onSubmit={handleUnsubscribeSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="unsub-email"
                  className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Email Address
                </label>
                <input
                  id="unsub-email"
                  data-testid="unsubscribe-email-input"
                  type="email"
                  required
                  value={unsubEmail}
                  onChange={(e) => setUnsubEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
                />
                {unsubError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#A13221] dark:text-[#F29C8B]">
                    {unsubError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="unsub-reason"
                  className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Reason (optional)
                </label>
                <input
                  id="unsub-reason"
                  type="text"
                  maxLength={240}
                  value={unsubReason}
                  onChange={(e) => setUnsubReason(e.target.value)}
                  placeholder="No longer need updates"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
                />
              </div>

              <button
                type="submit"
                data-testid="unsubscribe-submit-btn"
                className="h-11 rounded-xl bg-[#181411] px-5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary)] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
              >
                Unsubscribe from Promotional Emails
              </button>
            </form>

            {unsubRecord && (
              <div
                data-testid="unsubscribe-confirmation"
                className="rounded-xl border border-[#2F4F44]/30 bg-[#F2F6F4] p-4 text-xs text-[#181411] dark:border-[#6EC1A4]/35 dark:bg-[#172620] dark:text-[#F4EFE6]"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F4F44] dark:text-[#6EC1A4]" aria-hidden="true" />
                  <div className="space-y-2">
                    <p className="font-bold">
                      Opt-out saved locally for {unsubRecord.email}.
                    </p>
                    <p className="text-[#3B3530] dark:text-[#C4BBB0]">
                      Order confirmation receipts remain transactional. To register this opt-out with the merchant&apos;s mailbox too, use the pre-filled email link below.
                    </p>
                    <a
                      href={buildMailtoHref(
                        businessEmailPlaceholder,
                        `Unsubscribe request — ${storeName}`,
                        `Please remove ${unsubRecord.email} from promotional emails.${
                          unsubRecord.reason ? ` Reason: ${unsubRecord.reason}` : ''
                        }`
                      )}
                      className="inline-flex h-9 items-center rounded-lg border border-[#2F4F44] bg-white px-3 text-xs font-semibold text-[#2F4F44] hover:bg-[#2F4F44] hover:text-white dark:border-[#6EC1A4] dark:bg-[#191714] dark:text-[#84D5B8]"
                    >
                      Send Unsubscribe Email to Support
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeSection === 'delete-data' && (
          <div className="max-w-2xl space-y-6 text-sm leading-relaxed text-[#3B3530] dark:text-[#D1C9BE]">
            <div>
              <h2 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                Data Deletion Request
              </h2>
              <p className="mt-2">
                You can immediately clear your local browser data below, and submit a cloud account or order-data deletion request with a confirmation reference ID.
              </p>
            </div>

            {/* Instant 2-step Local Data Wipe */}
            <div className="rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-4 dark:border-[#2F2B26] dark:bg-[#221F1C]">
              <h3 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                1. Clear Local Browser Data Instantly
              </h3>
              <p className="mt-1 text-xs text-[#4A433D] dark:text-[#C4BBB0]">
                Removes your local shopping bag, saved delivery address, local order copies, wishlist, saved PIN code, email opt-out, and cookie choices stored in this browser.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {!confirmWipe ? (
                  <button
                    type="button"
                    data-testid="wipe-local-data-btn"
                    onClick={() => setConfirmWipe(true)}
                    className="h-9 rounded-xl border border-[#A13221] bg-white px-4 text-xs font-semibold text-[#A13221] hover:bg-[#A13221] hover:text-white dark:border-[#F29C8B] dark:bg-[#191714] dark:text-[#F29C8B] dark:hover:bg-[#A13221] dark:hover:text-white"
                  >
                    Clear Local Browser Data
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="confirm-wipe-local-data-btn"
                      onClick={handleConfirmLocalWipe}
                      className="h-9 rounded-xl bg-[#A13221] px-4 text-xs font-semibold text-white hover:bg-[#842618]"
                    >
                      Confirm &amp; Clear Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipe(false)}
                      className="h-9 rounded-xl border border-[#CEC5B6] bg-white px-3 text-xs font-semibold text-[#181411] dark:border-[#3A352F] dark:bg-[#191714] dark:text-[#F4EFE6]"
                    >
                      Cancel
                    </button>
                  </>
                )}
                {localWiped && (
                  <span
                    data-testid="local-data-wiped-notice"
                    className="text-xs font-semibold text-[#2F4F44] dark:text-[#84D5B8]"
                  >
                    Local browser data cleared.
                  </span>
                )}
              </div>
            </div>

            {/* Account & Cloud Data Deletion Request Form */}
            <form onSubmit={handleDeletionSubmit} className="space-y-4" noValidate>
              <h3 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                2. Submit Account / Cloud Data Deletion Request
              </h3>

              <div>
                <label
                  htmlFor="del-email"
                  className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Account or Order Email
                </label>
                <input
                  id="del-email"
                  data-testid="deletion-email-input"
                  type="email"
                  required
                  value={delEmail}
                  onChange={(e) => setDelEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
                />
                {delError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#A13221] dark:text-[#F29C8B]">
                    {delError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="del-scope"
                  className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]"
                >
                  What should be deleted?
                </label>
                <select
                  id="del-scope"
                  value={delScope}
                  onChange={(e) => setDelScope(e.target.value as DataDeletionScope)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                >
                  <option value="account-and-local">Account profile, saved address &amp; local data</option>
                  <option value="order-history">Order contact details (subject to tax-law retention)</option>
                  <option value="local-only">Browser-local records only</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="del-reason"
                  className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Additional Details (optional)
                </label>
                <textarea
                  id="del-reason"
                  rows={3}
                  maxLength={400}
                  value={delReason}
                  onChange={(e) => setDelReason(e.target.value)}
                  placeholder="Optional note or Order ID"
                  className="mt-1.5 w-full rounded-xl border border-[#CEC5B6] bg-white p-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:focus:border-[#F4EFE6]"
                />
              </div>

              <button
                type="submit"
                data-testid="deletion-submit-btn"
                className="h-11 rounded-xl bg-[#181411] px-5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary)] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
              >
                Create Deletion Request Receipt
              </button>
            </form>

            {deletionRecord && (
              <div
                data-testid="deletion-confirmation"
                className="rounded-xl border border-[#2F4F44]/30 bg-[#F2F6F4] p-4 text-xs text-[#181411] dark:border-[#6EC1A4]/35 dark:bg-[#172620] dark:text-[#F4EFE6]"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F4F44] dark:text-[#6EC1A4]" aria-hidden="true" />
                  <div className="space-y-2">
                    <p className="font-bold">
                      Request Reference:{' '}
                      <span className="font-mono">{deletionRecord.requestId}</span>
                    </p>
                    <p className="text-[#3B3530] dark:text-[#C4BBB0]">
                      Recorded for <strong>{deletionRecord.email}</strong> (scope: {deletionRecord.scope}). To ensure cloud records are purged from Firebase by the store owner, send the pre-filled request below.
                    </p>
                    <a
                      href={buildMailtoHref(
                        businessEmailPlaceholder,
                        `Data Deletion Request ${deletionRecord.requestId} — ${storeName}`,
                        `Reference ID: ${deletionRecord.requestId}\nEmail: ${deletionRecord.email}\nScope: ${deletionRecord.scope}\nNote: ${deletionRecord.reason || 'None'}`
                      )}
                      className="inline-flex h-9 items-center rounded-lg border border-[#2F4F44] bg-white px-3 text-xs font-semibold text-[#2F4F44] hover:bg-[#2F4F44] hover:text-white dark:border-[#6EC1A4] dark:bg-[#191714] dark:text-[#84D5B8]"
                    >
                      Email Deletion Request to Grievance Officer
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
