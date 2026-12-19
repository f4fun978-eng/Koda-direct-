import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  ExternalLink,
  Megaphone,
  MessageCircle,
  Palette,
  RotateCcw,
  Sparkles,
  Store,
  Truck,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type { StoreBackdropStyle, StoreSettings } from '../types/store';
import {
  DEFAULT_STORE_SETTINGS,
  STORE_THEME_PRESETS,
  darkenHexColor,
  extractFriendlyErrorMessage,
  formatInr,
  isValidHexColor,
  validateStoreSettings,
} from '../utils/storeLogic';
import { compressProductImageFile } from '../utils/imageUpload';
import { extractWhatsAppPhone } from '../utils/support';

interface StoreCustomizerSectionProps {
  settings: StoreSettings;
  onSaveSettings: (next: StoreSettings) => Promise<void>;
  onPreviewStorefront: () => void;
}

const BACKDROP_OPTIONS: { id: StoreBackdropStyle; label: string; hint: string }[] = [
  { id: 'blueprint', label: 'Architectural Blueprint', hint: 'Studio rings & fine drafting grid' },
  { id: 'glow', label: 'Soft Studio Glow', hint: 'Warm ambient color pools' },
  { id: 'minimal', label: 'Clean Minimal', hint: 'Ultra-clean solid editorial paper' },
];

export function StoreCustomizerSection({
  settings,
  onSaveSettings,
  onPreviewStorefront,
}: StoreCustomizerSectionProps) {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(settings);

  const updateField = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError(null);
    setSuccessMsg(null);
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploadingLogo(true);
    try {
      const compressed = await compressProductImageFile(file);
      updateField('logoUrl', compressed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload logo image.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const validationError = validateStoreSettings(draft);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings(draft);
      setSuccessMsg('Store design saved and published live across your storefront.');
    } catch (err) {
      setError(extractFriendlyErrorMessage(err, 'Could not publish store design changes.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWhatsAppOnly = async () => {
    setError(null);
    setSuccessMsg(null);
    const cleanedContact = draft.supportContact.trim().slice(0, 100);
    const phone = extractWhatsAppPhone(cleanedContact);
    if (!phone) {
      setError('Please enter a valid 10-digit WhatsApp number (for example, +91 98765 43210).');
      return;
    }
    const nextSettings: StoreSettings = {
      ...settings,
      supportContact: cleanedContact,
    };
    const validationError = validateStoreSettings(nextSettings);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      await onSaveSettings(nextSettings);
      setSuccessMsg(`WhatsApp inquiry number saved (+${phone}). Product, order, and support buttons now open your chat directly.`);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err, 'Could not save WhatsApp number.'));
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const resetCopy: StoreSettings = { ...DEFAULT_STORE_SETTINGS };
      setDraft(resetCopy);
      await onSaveSettings(resetCopy);
      setConfirmReset(false);
      setSuccessMsg('Store design reset to default theme and published.');
    } catch (err) {
      setError(extractFriendlyErrorMessage(err, 'Could not reset store settings.'));
    } finally {
      setSaving(false);
    }
  };

  const previewPrimary = isValidHexColor(draft.primaryColor)
    ? draft.primaryColor
    : DEFAULT_STORE_SETTINGS.primaryColor;
  const previewPrimaryHover = darkenHexColor(previewPrimary);
  const previewSecondary = isValidHexColor(draft.secondaryColor)
    ? draft.secondaryColor
    : DEFAULT_STORE_SETTINGS.secondaryColor;

  return (
    <form
      data-testid="store-customizer-section"
      onSubmit={handleSubmit}
      className="mt-6 space-y-6"
      noValidate
    >
      {/* Section Header + Live Storefront Preview */}
      <div className="overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE2D6] p-5 sm:p-6 dark:border-[#2B2723]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#2F4F44] dark:text-[#6EC1A4]">
              <Palette className="h-3.5 w-3.5" />
              <span>Owner-Only Customization Studio</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
              Store Design &amp; Branding
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#615850] dark:text-[#A39A90]">
              Change your store name, brand colors, homepage headline, promo banner, background style, and shipping rules anytime. Changes publish instantly to all shoppers.
            </p>
          </div>

          <button
            type="button"
            onClick={onPreviewStorefront}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#F5F1E9] px-3.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Live Store</span>
          </button>
        </div>

        {/* Live Miniature Storefront Preview */}
        <div className="bg-[#F5F1E9]/70 p-4 sm:p-6 dark:bg-[#12100E]">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#615850] dark:text-[#A39A90]">
            Live Storefront Preview
          </p>
          <div
            data-testid="store-customizer-preview"
            className="overflow-hidden rounded-xl border border-[#DDD6CA] bg-[#FFFEFA] shadow-sm dark:border-[#2F2B26] dark:bg-[#191714]"
          >
            {draft.showAnnouncement && draft.announcementText.trim() && (
              <div
                className="px-3 py-1.5 text-center text-[11px] font-semibold text-white"
                style={{ backgroundColor: previewSecondary }}
              >
                {draft.announcementText}
              </div>
            )}

            <div className="flex items-center justify-between border-b border-[#EAE2D6] px-4 py-2.5 dark:border-[#2C2823]">
              <div className="flex items-center gap-2">
                {draft.logoUrl && (
                  <img
                    src={draft.logoUrl}
                    alt={`${draft.storeName} logo preview`}
                    className="h-6 w-6 rounded-md object-cover"
                  />
                )}
                <span className="font-display text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                  {draft.storeName || 'Your Store Name'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#615850] dark:text-[#ABA196]">
                <span>Showroom</span>
                <span>Categories</span>
                <span
                  className="rounded-md px-2 py-0.5 font-semibold text-white"
                  style={{ backgroundColor: previewPrimary }}
                >
                  Bag (0)
                </span>
              </div>
            </div>

            <div
              className="p-5"
              style={{
                backgroundImage:
                  draft.backdropStyle === 'minimal'
                    ? 'none'
                    : `radial-gradient(50% 60% at 92% 10%, ${previewPrimary}22 0%, transparent 70%), radial-gradient(45% 50% at 8% 92%, ${previewSecondary}18 0%, transparent 70%)`,
              }}
            >
              <p
                className="text-[10px] font-bold uppercase tracking-[0.16em]"
                style={{ color: previewPrimary }}
              >
                {draft.heroEyebrow || 'Store Eyebrow'}
              </p>
              <h2 className="mt-1.5 font-display text-xl font-bold leading-tight text-[#181411] sm:text-2xl dark:text-[#F4EFE6]">
                {draft.heroHeadline || 'Your Store Headline'}
              </h2>
              <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-[#524A43] dark:text-[#BEB5AA]">
                {draft.heroSubheadline || 'Your store introduction copy appears here.'}
              </p>
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <span
                  className="inline-flex h-8 items-center rounded-lg px-3.5 text-xs font-semibold text-white"
                  style={{
                    backgroundColor: previewPrimary,
                    boxShadow: `0 1px 0 ${previewPrimaryHover}`,
                  }}
                >
                  {draft.heroCtaLabel || 'Explore'}
                </span>
                <span
                  className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: previewSecondary }}
                >
                  Free Shipping {formatInr(draft.freeShippingThreshold)}+
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Top Card: WhatsApp & Support Contact */}
      <div
        id="whatsapp-contact-section"
        data-testid="customizer-whatsapp-card"
        className="rounded-2xl border border-[#256D4F]/35 bg-[#F2F8F5] p-5 sm:p-6 dark:border-[#6EC1A4]/30 dark:bg-[#13201B]"
      >
        <div className="flex items-center gap-2 border-b border-[#256D4F]/20 pb-3 dark:border-[#6EC1A4]/20">
          <MessageCircle className="h-4 w-4 text-[#256D4F] dark:text-[#6EC1A4]" />
          <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
            WhatsApp &amp; Support Contact
          </h2>
        </div>

        <p className="mt-2.5 text-xs text-[#46403B] dark:text-[#C4BBB0]">
          Add your 10-digit WhatsApp number so product inquiry, order help, and support buttons open your chat directly with a pre-typed message.
        </p>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-start">
          <div className="flex-1">
            <label htmlFor="custom-support-contact" className="sr-only">
              WhatsApp / Support Contact
            </label>
            <input
              id="custom-support-contact"
              data-testid="customizer-support-contact"
              type="text"
              maxLength={100}
              value={draft.supportContact}
              onChange={(e) => updateField('supportContact', e.target.value)}
              placeholder="+91 98765 43210"
              className="h-11 w-full rounded-xl border border-[#256D4F]/35 bg-white px-3.5 text-sm text-[#181411] focus:border-[#256D4F] focus:outline-none dark:border-[#6EC1A4]/30 dark:bg-[#191715] dark:text-[#F4EFE6]"
            />
            {extractWhatsAppPhone(draft.supportContact) ? (
              <p className="mt-1.5 text-[11px] font-semibold text-[#256D4F] dark:text-[#6EC1A4]">
                Direct WhatsApp chat enabled (+{extractWhatsAppPhone(draft.supportContact)})
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-[#615850] dark:text-[#A39A90]">
                Example: +91 98765 43210 or 9876543210
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={saving}
            data-testid="customizer-save-whatsapp-btn"
            onClick={() => void handleSaveWhatsAppOnly()}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#256D4F] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1D573F] disabled:opacity-55"
          >
            <Check className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Number'}</span>
          </button>
        </div>
      </div>

      {/* Card 1: Brand Identity & Optional Logo */}
      <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex items-center gap-2 border-b border-[#EAE2D6] pb-3.5 dark:border-[#2B2723]">
          <Store className="h-4 w-4 text-[#C2412D] dark:text-[#E86D57]" />
          <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
            Store Identity &amp; Logo
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="custom-store-name"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Store Name
            </label>
            <input
              id="custom-store-name"
              data-testid="customizer-store-name"
              type="text"
              maxLength={48}
              value={draft.storeName}
              onChange={(e) => updateField('storeName', e.target.value)}
              placeholder="e.g. Surya Direct"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
            <p className="mt-1 text-[11px] text-[#615850] dark:text-[#A39A90]">
              Updates header wordmark, browser tab title, product seller badge, and footer.
            </p>
          </div>

          <div>
            <label
              htmlFor="custom-store-tagline"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Store Tagline
            </label>
            <input
              id="custom-store-tagline"
              type="text"
              maxLength={100}
              value={draft.storeTagline}
              onChange={(e) => updateField('storeTagline', e.target.value)}
              placeholder="10-Category Online Direct Storefront"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-3.5 dark:border-[#342F2A] dark:bg-[#221F1C]">
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoUpload}
            className="sr-only"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {draft.logoUrl ? (
                <img
                  src={draft.logoUrl}
                  alt="Uploaded store logo"
                  className="h-11 w-11 rounded-xl border border-[#DDD6CA] bg-white object-cover dark:border-[#3A3530]"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-[#CEC5B6] bg-white text-[#615850] dark:border-[#3A3530] dark:bg-[#191715] dark:text-[#A39A90]">
                  <Store className="h-4 w-4" />
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  Optional Store Logo
                </p>
                <p className="text-[11px] text-[#615850] dark:text-[#A39A90]">
                  Upload a square icon or monogram shown beside your store name.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CEC5B6] bg-white px-3 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#191715] dark:text-[#F4EFE6]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingLogo ? 'Uploading...' : draft.logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
              </button>
              {draft.logoUrl && (
                <button
                  type="button"
                  onClick={() => updateField('logoUrl', undefined)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#C2412D] hover:bg-[#FDF2F0] dark:text-[#E86D57] dark:hover:bg-[#2B1B18]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Color Palette & Storefront Atmosphere */}
      <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex items-center gap-2 border-b border-[#EAE2D6] pb-3.5 dark:border-[#2B2723]">
          <Palette className="h-4 w-4 text-[#C2412D] dark:text-[#E86D57]" />
          <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
            Brand Colors &amp; Store Atmosphere
          </h2>
        </div>

        {/* One-Click Theme Presets */}
        <div className="mt-4">
          <p className="text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
            Quick Theme Presets
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STORE_THEME_PRESETS.map((preset) => {
              const selected =
                draft.primaryColor.toUpperCase() === preset.primaryColor.toUpperCase() &&
                draft.secondaryColor.toUpperCase() === preset.secondaryColor.toUpperCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      primaryColor: preset.primaryColor,
                      secondaryColor: preset.secondaryColor,
                      backdropStyle: preset.backdropStyle,
                    }))
                  }
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-[#181411] bg-[#FAF7F1] text-[#181411] ring-1 ring-[#181411] dark:border-[#F4EFE6] dark:bg-[#24201C] dark:text-[#F4EFE6] dark:ring-[#F4EFE6]'
                      : 'border-[#DDD6CA] bg-white text-[#46403B] hover:border-[#181411]/40 dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#C4BCB2]'
                  }`}
                >
                  <span className="truncate">{preset.name}</span>
                  <span className="ml-2 flex shrink-0 items-center gap-1">
                    <span
                      className="h-4 w-4 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.secondaryColor }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Color Pickers */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="custom-primary-color"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Primary Brand Color (Buttons, Buy Now, Accents)
            </label>
            <div className="mt-1.5 flex items-center gap-2.5">
              <input
                type="color"
                aria-label="Pick primary brand color"
                value={previewPrimary}
                onChange={(e) => updateField('primaryColor', e.target.value.toUpperCase())}
                className="h-11 w-14 cursor-pointer rounded-xl border border-[#CEC5B6] bg-white p-1 dark:border-[#342F2A] dark:bg-[#221F1C]"
              />
              <input
                id="custom-primary-color"
                data-testid="customizer-primary-color"
                type="text"
                maxLength={7}
                value={draft.primaryColor}
                onChange={(e) => updateField('primaryColor', e.target.value.toUpperCase())}
                placeholder="#C2412D"
                className="h-11 flex-1 rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm uppercase text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-secondary-color"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Secondary Color (Discounts, Promo Bar, Badges)
            </label>
            <div className="mt-1.5 flex items-center gap-2.5">
              <input
                type="color"
                aria-label="Pick secondary accent color"
                value={previewSecondary}
                onChange={(e) => updateField('secondaryColor', e.target.value.toUpperCase())}
                className="h-11 w-14 cursor-pointer rounded-xl border border-[#CEC5B6] bg-white p-1 dark:border-[#342F2A] dark:bg-[#221F1C]"
              />
              <input
                id="custom-secondary-color"
                data-testid="customizer-secondary-color"
                type="text"
                maxLength={7}
                value={draft.secondaryColor}
                onChange={(e) => updateField('secondaryColor', e.target.value.toUpperCase())}
                placeholder="#2F4F44"
                className="h-11 flex-1 rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm uppercase text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
              />
            </div>
          </div>
        </div>

        {/* Backdrop Style + 3D Showroom Toggle */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <span className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
              Store Background Design
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {BACKDROP_OPTIONS.map((opt) => {
                const active = draft.backdropStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateField('backdropStyle', opt.id)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                        : 'border-[#DDD6CA] bg-white text-[#181411] hover:border-[#181411]/40 dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        active ? 'opacity-80' : 'text-[#615850] dark:text-[#A39A90]'
                      }`}
                    >
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center lg:col-span-4">
            <label className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DDD6CA] bg-[#FAF7F1] p-3.5 dark:border-[#342F2A] dark:bg-[#221F1C]">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>3D Showroom Stage</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#615850] dark:text-[#A39A90]">
                  Show interactive 3D turntable on home page
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.show3DShowroom}
                onChange={(e) => updateField('show3DShowroom', e.target.checked)}
                className="h-4 w-4 rounded accent-[#C2412D]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Card 3: Headlines, Hero Copy & Promo Announcement Bar */}
      <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex items-center gap-2 border-b border-[#EAE2D6] pb-3.5 dark:border-[#2B2723]">
          <Type className="h-4 w-4 text-[#C2412D] dark:text-[#E86D57]" />
          <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
            Homepage Headlines &amp; Announcement Banner
          </h2>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="custom-hero-eyebrow"
                className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
              >
                Top Eyebrow Label
              </label>
              <input
                id="custom-hero-eyebrow"
                type="text"
                maxLength={80}
                value={draft.heroEyebrow}
                onChange={(e) => updateField('heroEyebrow', e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
              />
            </div>

            <div>
              <label
                htmlFor="custom-hero-cta"
                className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
              >
                Main Button Label
              </label>
              <input
                id="custom-hero-cta"
                type="text"
                maxLength={40}
                value={draft.heroCtaLabel}
                onChange={(e) => updateField('heroCtaLabel', e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-hero-headline"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Main Storefront Headline
            </label>
            <input
              id="custom-hero-headline"
              data-testid="customizer-hero-headline"
              type="text"
              maxLength={120}
              value={draft.heroHeadline}
              onChange={(e) => updateField('heroHeadline', e.target.value)}
              placeholder="Everyday Essentials, Curated in 3D."
              className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
          </div>

          <div>
            <label
              htmlFor="custom-hero-subheadline"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Storefront Description / Subheadline
            </label>
            <textarea
              id="custom-hero-subheadline"
              rows={2}
              maxLength={280}
              value={draft.heroSubheadline}
              onChange={(e) => updateField('heroSubheadline', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 py-2.5 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
          </div>

          {/* Announcement Strip Toggle */}
          <div className="rounded-xl border border-[#EAE2D6] bg-[#FAF7F1] p-4 dark:border-[#342F2A] dark:bg-[#221F1C]">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                <Megaphone className="h-4 w-4 text-[#2F4F44] dark:text-[#6EC1A4]" />
                <span>Show Top Announcement / Offer Banner</span>
              </span>
              <input
                type="checkbox"
                data-testid="customizer-announcement-toggle"
                checked={draft.showAnnouncement}
                onChange={(e) => updateField('showAnnouncement', e.target.checked)}
                className="h-4 w-4 rounded accent-[#C2412D]"
              />
            </label>

            <div className="mt-3">
              <label
                htmlFor="custom-announcement-text"
                className="block text-[11px] font-medium text-[#615850] dark:text-[#A39A90]"
              >
                Banner Message (Festive sale, free shipping offer, or store notice)
              </label>
              <input
                id="custom-announcement-text"
                data-testid="customizer-announcement-text"
                type="text"
                maxLength={160}
                value={draft.announcementText}
                onChange={(e) => updateField('announcementText', e.target.value)}
                placeholder="Festive Sale: Flat 20% off + Free Delivery on orders above ₹499!"
                className="mt-1.5 h-10 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-xs text-[#181411] dark:border-[#3A3530] dark:bg-[#191715] dark:text-[#F4EFE6]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Card 4: Shipping Rates & Footer */}
      <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-6 dark:border-[#2B2723] dark:bg-[#191715]">
        <div className="flex items-center gap-2 border-b border-[#EAE2D6] pb-3.5 dark:border-[#2B2723]">
          <Truck className="h-4 w-4 text-[#2F4F44] dark:text-[#6EC1A4]" />
          <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
            Shipping Rules &amp; Footer
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="custom-free-shipping"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Free Shipping Above (₹ INR)
            </label>
            <input
              id="custom-free-shipping"
              data-testid="customizer-free-shipping"
              type="number"
              min={0}
              max={100000}
              step={1}
              value={draft.freeShippingThreshold}
              onChange={(e) => updateField('freeShippingThreshold', Math.max(0, Number(e.target.value)))}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
            <p className="mt-1 text-[11px] text-[#615850] dark:text-[#A39A90]">
              Set to 0 to offer free shipping on every order.
            </p>
          </div>

          <div>
            <label
              htmlFor="custom-shipping-fee"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Standard Shipping Fee (₹ INR)
            </label>
            <input
              id="custom-shipping-fee"
              type="number"
              min={0}
              max={5000}
              step={1}
              value={draft.standardShippingFee}
              onChange={(e) => updateField('standardShippingFee', Math.max(0, Number(e.target.value)))}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="custom-footer-tagline"
              className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
            >
              Footer Tagline
            </label>
            <input
              id="custom-footer-tagline"
              type="text"
              maxLength={140}
              value={draft.footerTagline}
              onChange={(e) => updateField('footerTagline', e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
            />
          </div>
        </div>
      </div>

      {/* Feedback & Publish Action Bar */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#C2412D]/30 bg-[#FDF2F0] px-4 py-3 text-xs font-semibold text-[#A13221] dark:bg-[#2B1A17] dark:text-[#F29C8B]"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2F4F44]/30 bg-[#F2F6F4] px-4 py-3 text-xs font-semibold text-[#2F4F44] dark:border-[#6EC1A4]/30 dark:bg-[#162620] dark:text-[#86D6BA]"
        >
          <span className="flex items-center gap-1.5">
            <Check className="h-4 w-4" />
            <span>{successMsg}</span>
          </span>
          <button
            type="button"
            onClick={onPreviewStorefront}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#2F4F44]/30 bg-white px-3 text-[11px] font-semibold text-[#181411] hover:border-[#181411] dark:bg-[#191715] dark:text-[#F4EFE6]"
          >
            <ExternalLink className="h-3 w-3" />
            <span>View Live Storefront</span>
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-4 sm:p-5 dark:border-[#2B2723] dark:bg-[#191715]">
        <div>
          {confirmReset ? (
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-semibold text-[#C2412D] dark:text-[#E86D57]">
                Reset all store design settings?
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleResetDefaults()}
                className="h-9 rounded-lg bg-[#C2412D] px-3 text-xs font-semibold text-white hover:bg-[#A13221]"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 rounded-lg border border-[#CEC5B6] px-3 text-xs font-medium text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] px-3.5 text-xs font-semibold text-[#615850] transition-colors hover:border-[#181411] hover:text-[#181411] dark:border-[#342F2A] dark:text-[#A39A90] dark:hover:border-[#F4EFE6] dark:hover:text-[#F4EFE6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Defaults</span>
            </button>
          )}
        </div>

        <button
          type="submit"
          data-testid="customizer-save-btn"
          disabled={saving}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-55"
          style={{ backgroundColor: previewPrimary }}
        >
          <Check className="h-4 w-4" />
          <span>
            {saving
              ? 'Publishing Changes...'
              : hasChanges
                ? 'Save & Publish Store Design'
                : 'Publish Store Design'}
          </span>
        </button>
      </div>
    </form>
  );
}
