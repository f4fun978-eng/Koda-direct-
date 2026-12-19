import { useEffect, useState } from 'react';
import { Cookie, SlidersHorizontal, X } from 'lucide-react';
import type { CookiePreferences, LegalSectionId } from '../types/store';

interface CookieConsentBannerProps {
  open: boolean;
  preferences: CookiePreferences;
  storeName: string;
  onSave: (next: CookiePreferences) => void;
  onOpenPolicy: (section: LegalSectionId) => void;
  onDismissWithoutChange?: () => void;
}

export function CookieConsentBanner({
  open,
  preferences,
  storeName,
  onSave,
  onOpenPolicy,
  onDismissWithoutChange,
}: CookieConsentBannerProps) {
  const [expanded, setExpanded] = useState(false);
  const [analytics, setAnalytics] = useState(preferences.analytics);
  const [personalization, setPersonalization] = useState(preferences.personalization);

  useEffect(() => {
    setAnalytics(preferences.analytics);
    setPersonalization(preferences.personalization);
  }, [preferences.analytics, preferences.personalization, open]);

  useEffect(() => {
    if (!open || !expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, expanded]);

  if (!open) return null;

  const commit = (nextAnalytics: boolean, nextPersonalization: boolean) => {
    onSave({
      essential: true,
      analytics: nextAnalytics,
      personalization: nextPersonalization,
      decided: true,
      updatedAtIso: new Date().toISOString(),
    });
    setExpanded(false);
  };

  return (
    <aside
      data-testid="cookie-consent-banner"
      aria-label="Cookie and storage preferences"
      className="fixed inset-x-0 bottom-16 z-40 px-3 pb-3 md:bottom-4 md:px-6"
    >
      <div className="mx-auto max-w-4xl rounded-2xl border border-[#C9BFAF] bg-[#FFFEFA] p-4 text-[#181411] shadow-2xl sm:p-5 dark:border-[#3A352F] dark:bg-[#191714] dark:text-[#F4EFE6]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-[#2F4F44] dark:text-[#84D5B8]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-[#181411] dark:text-[#F4EFE6]">
                Cookie &amp; Local Storage Choices
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4A433D] dark:text-[#C4BBB0]">
                {storeName} uses essential browser storage so your bag, theme, and order preferences work. Optional analytics and personalization stay <strong>off by default</strong> unless you choose to turn them on. Read our{' '}
                <button
                  type="button"
                  onClick={() => onOpenPolicy('cookies')}
                  className="font-semibold text-[#181411] underline underline-offset-2 hover:text-[var(--brand-primary)] dark:text-[#F4EFE6]"
                >
                  Cookie Policy
                </button>{' '}
                or{' '}
                <button
                  type="button"
                  onClick={() => onOpenPolicy('privacy')}
                  className="font-semibold text-[#181411] underline underline-offset-2 hover:text-[var(--brand-primary)] dark:text-[#F4EFE6]"
                >
                  Privacy Policy
                </button>
                .
              </p>
            </div>
          </div>

          {onDismissWithoutChange && preferences.decided && (
            <button
              type="button"
              onClick={onDismissWithoutChange}
              aria-label="Close cookie preferences"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C534B] hover:bg-[#EFE9DD] hover:text-[#181411] dark:text-[#B8AFA4] dark:hover:bg-[#26221E] dark:hover:text-[#F4EFE6]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {expanded && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-[#DDD6CA] bg-[#F5F1E9] p-3.5 dark:border-[#2F2B26] dark:bg-[#221F1C]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Essential Storage (Always Active)
                </p>
                <p className="mt-0.5 text-[11px] text-[#4A433D] dark:text-[#C4BBB0]">
                  Required for shopping bag, theme preference, security, and remembering this consent choice.
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-[#2F4F44]/30 bg-[#E8F1ED] px-2 py-0.5 text-[11px] font-semibold text-[#243E35] dark:border-[#6EC1A4]/40 dark:bg-[#192A24] dark:text-[#8CD6BC]">
                On
              </span>
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#DDD6CA] pt-2.5 dark:border-[#342F2A]">
              <div>
                <span className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Optional Usage Analytics
                </span>
                <span className="mt-0.5 block text-[11px] text-[#4A433D] dark:text-[#C4BBB0]">
                  Off by default. Lets you opt in if privacy-friendly aggregate analytics are added later.
                </span>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-analytics"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded border-[#8F8579] accent-[#2F4F44]"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#DDD6CA] pt-2.5 dark:border-[#342F2A]">
              <div>
                <span className="block text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                  Optional Personalization
                </span>
                <span className="mt-0.5 block text-[11px] text-[#4A433D] dark:text-[#C4BBB0]">
                  Off by default. Saves optional browsing shortcuts like your wishlist and recent PIN code.
                </span>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-personalization"
                checked={personalization}
                onChange={(e) => setPersonalization(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded border-[#8F8579] accent-[#2F4F44]"
              />
            </label>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                data-testid="cookie-save-prefs-btn"
                onClick={() => commit(analytics, personalization)}
                className="h-9 rounded-xl border border-[#181411] bg-[#FFFEFA] px-4 text-xs font-semibold text-[#181411] transition-colors hover:bg-[#181411] hover:text-white dark:border-[#F4EFE6] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411]"
              >
                Save Preferences
              </button>
            </div>
          </div>
        )}

        {/* Equal-weight Reject / Accept controls (no dark patterns) */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-2.5">
          <button
            type="button"
            data-testid="cookie-manage-btn"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#B8AEA0] bg-transparent px-3.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] hover:bg-[#F5F1E9] sm:col-span-1 dark:border-[#4A433B] dark:text-[#F4EFE6] dark:hover:border-[#F4EFE6] dark:hover:bg-[#24201C]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{expanded ? 'Hide Options' : 'Manage Preferences'}</span>
          </button>

          <button
            type="button"
            data-testid="cookie-reject-btn"
            onClick={() => commit(false, false)}
            className="h-10 rounded-xl border border-[#181411] bg-[#FFFEFA] px-3 text-xs font-semibold text-[#181411] transition-colors hover:bg-[#181411] hover:text-white sm:px-4 dark:border-[#F4EFE6] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411]"
          >
            Reject Non-Essential
          </button>

          <button
            type="button"
            data-testid="cookie-accept-btn"
            onClick={() => commit(true, true)}
            className="h-10 rounded-xl border border-[#181411] bg-[#FFFEFA] px-3 text-xs font-semibold text-[#181411] transition-colors hover:bg-[#181411] hover:text-white sm:px-4 dark:border-[#F4EFE6] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411]"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
}
