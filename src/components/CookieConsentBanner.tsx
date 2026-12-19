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
      className="fixed inset-x-0 bottom-16 z-40 px-3 pb-2.5 md:bottom-4 md:px-6"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E4E4E8] bg-white/96 px-3.5 py-2.5 text-[#111113] shadow-lg sm:px-4 sm:py-3 dark:border-[#2A2A30] dark:bg-[#141417]/96 dark:text-[#F4F4F6]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#52525B] sm:text-xs dark:text-[#A1A1AA]">
            <Cookie className="h-3.5 w-3.5 shrink-0 text-[#52525B] sm:h-4 sm:w-4 dark:text-[#A1A1AA]" aria-hidden="true" />
            <p className="leading-tight sm:leading-snug">
              Essential storage only. Optional cookies are off.{' '}
              <button
                type="button"
                onClick={() => onOpenPolicy('cookies')}
                className="font-medium text-[#111113] underline underline-offset-2 hover:opacity-75 dark:text-[#F4F4F6]"
              >
                Learn more
              </button>
            </p>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
            <button
              type="button"
              data-testid="cookie-manage-btn"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#111113] sm:h-8 sm:px-2.5 sm:text-xs dark:text-[#A1A1AA] dark:hover:bg-[#232328] dark:hover:text-[#F4F4F6]"
            >
              <SlidersHorizontal className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Options</span>
            </button>

            <button
              type="button"
              data-testid="cookie-reject-btn"
              onClick={() => commit(false, false)}
              className="h-7 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-[11px] font-semibold text-[#111113] transition-colors hover:border-[#111113] sm:h-8 sm:px-3 sm:text-xs dark:border-[#3F3F46] dark:bg-[#1C1C20] dark:text-[#F4F4F6] dark:hover:border-[#F4F4F6]"
            >
              Reject
            </button>

            <button
              type="button"
              data-testid="cookie-accept-btn"
              onClick={() => commit(true, true)}
              className="h-7 rounded-lg border border-[#111113] bg-[#111113] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] sm:h-8 sm:px-3 sm:text-xs dark:border-[#F4F4F6] dark:bg-[#F4F4F6] dark:text-[#111113] dark:hover:bg-white"
            >
              Accept
            </button>

            {onDismissWithoutChange && preferences.decided && (
              <button
                type="button"
                onClick={onDismissWithoutChange}
                aria-label="Close cookie preferences"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:bg-[#232328]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {expanded && (
          <div className="mt-3 space-y-2.5 border-t border-[#E4E4E8] pt-3 dark:border-[#2A2A30]">
            <div className="flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-semibold text-[#111113] dark:text-[#F4F4F6]">Essential storage</p>
                <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  Bag, theme, and order session for {storeName}.
                </p>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#2F4F44] dark:text-[#8CD6BC]">
                Always On
              </span>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-[#F4F4F5] pt-2 text-xs dark:border-[#232328]">
              <div>
                <span className="block font-semibold text-[#111113] dark:text-[#F4F4F6]">Analytics</span>
                <span className="block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  Off by default. Privacy-friendly usage insights.
                </span>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-analytics"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded border-[#A1A1AA] accent-[#111113]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-[#F4F4F5] pt-2 text-xs dark:border-[#232328]">
              <div>
                <span className="block font-semibold text-[#111113] dark:text-[#F4F4F6]">Personalization</span>
                <span className="block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  Off by default. Remembers saved items and PIN code.
                </span>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-personalization"
                checked={personalization}
                onChange={(e) => setPersonalization(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded border-[#A1A1AA] accent-[#111113]"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => onOpenPolicy('privacy')}
                className="text-[11px] text-[#71717A] underline underline-offset-2 hover:text-[#111113] dark:text-[#A1A1AA]"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                data-testid="cookie-save-prefs-btn"
                onClick={() => commit(analytics, personalization)}
                className="h-8 rounded-lg bg-[#111113] px-3.5 text-xs font-semibold text-white hover:bg-[#27272A] dark:bg-[#F4F4F6] dark:text-[#111113]"
              >
                Save Choices
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
