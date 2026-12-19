import { memo, useEffect, useState } from 'react';
import { Check, Copy, Gift, Snowflake } from 'lucide-react';

interface ChristmasAtelierSectionProps {
  storeName: string;
  christmasMode: boolean;
  onToggleChristmasMode: () => void;
  onExploreGifts: () => void;
}

const SEASONAL_WISHES = [
  'Wishing you warmth, calm mornings, and joyful moments this Christmas.',
  'May your home glow with quiet light, good company, and thoughtful gifts.',
  'Sending warm season greetings and bright wishes for the new year ahead.',
];

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isChristmasDay: boolean;
}

function getChristmasCountdown(nowMs: number): CountdownState {
  const now = new Date(nowMs);
  const year = now.getFullYear();
  const isChristmasDay = now.getMonth() === 11 && now.getDate() === 25;
  let target = new Date(year, 11, 25, 0, 0, 0, 0);
  if (now > target && !isChristmasDay) {
    target = new Date(year + 1, 11, 25, 0, 0, 0, 0);
  }
  const diff = Math.max(0, target.getTime() - nowMs);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { days, hours, minutes, seconds, isChristmasDay };
}

function GiftRibbonIllustration({
  boxColor,
  ribbonColor,
  lidOpen,
}: {
  boxColor: string;
  ribbonColor: string;
  lidOpen: boolean;
}) {
  return (
    <svg
      viewBox="0 0 80 76"
      aria-hidden="true"
      className="h-14 w-14 shrink-0 overflow-visible"
    >
      <rect x="14" y="34" width="52" height="36" rx="5" fill={boxColor} />
      <rect x="36" y="34" width="8" height="36" fill={ribbonColor} />
      <g
        style={{
          transformOrigin: '40px 30px',
          transform: lidOpen ? 'translate3d(0, -10px, 0) rotate(-12deg)' : 'translate3d(0, 0, 0)',
          transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <rect x="10" y="23" width="60" height="12" rx="3.5" fill={boxColor} />
        <rect x="36" y="23" width="8" height="12" fill={ribbonColor} />
        <path d="M 40 23 C 28 8, 17 16, 28 23 Z" fill={ribbonColor} />
        <path d="M 40 23 C 52 8, 63 16, 52 23 Z" fill={ribbonColor} />
        <circle cx="40" cy="22" r="3.5" fill={ribbonColor} />
      </g>
    </svg>
  );
}

export const ChristmasAtelierSection = memo(function ChristmasAtelierSection({
  storeName,
  christmasMode,
  onToggleChristmasMode,
  onExploreGifts,
}: ChristmasAtelierSectionProps) {
  const [countdown, setCountdown] = useState<CountdownState>(() =>
    getChristmasCountdown(Date.now())
  );
  const [unwrapped, setUnwrapped] = useState<[boolean, boolean]>([false, false]);
  const [wishIdx, setWishIdx] = useState(0);
  const [copiedWish, setCopiedWish] = useState(false);

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      if (!document.hidden) {
        setCountdown(getChristmasCountdown(Date.now()));
      }
      timer = window.setTimeout(tick, 1000);
    };
    timer = window.setTimeout(tick, 1000);
    return () => window.clearTimeout(timer);
  }, []);

  const unwrapBox = (index: 0 | 1) => {
    setUnwrapped((prev) => {
      const next: [boolean, boolean] = [...prev];
      next[index] = true;
      return next;
    });
  };

  const handleCopyWish = async () => {
    const message = `${SEASONAL_WISHES[wishIdx]} — Sent from ${storeName}`;
    try {
      await navigator.clipboard.writeText(message);
      setCopiedWish(true);
      window.setTimeout(() => setCopiedWish(false), 1800);
    } catch {
      setCopiedWish(false);
    }
  };

  return (
    <section
      data-testid="christmas-atelier-section"
      aria-label="Christmas Edition Showcase"
      className="mx-auto max-w-[1280px] px-4 pb-8 sm:px-6 sm:pb-12"
    >
      <div className="overflow-hidden rounded-2xl border border-[#C9B99B] bg-[#FAF6EE]/94 p-5 shadow-xs sm:p-7 dark:border-[#244337] dark:bg-[#0F1E18]/94">
        {/* Top Row: Live Christmas Countdown & Snow Toggle */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E3D9C7] pb-5 lg:flex-row lg:items-center dark:border-[#213B30]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C2430] dark:text-[#E9C46A]">
              Winter Holiday Edition · {new Date().getFullYear()}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#163126] sm:text-3xl dark:text-[#F6F1E6]">
              {countdown.isChristmasDay
                ? 'Merry Christmas from the Studio'
                : 'Christmas Atelier & Gift Unwrap'}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#4F473F] dark:text-[#C5D2CB]">
              Unwrap a seasonal greeting card to copy and share, jump into gifting categories, or toggle snowfall anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              data-testid="christmas-countdown"
              aria-label="Countdown to Christmas Day"
              className="flex items-center gap-3 rounded-xl border border-[#D7C9B0] bg-[#FFFFFF]/90 px-4 py-2.5 text-[#163126] dark:border-[#294A3D] dark:bg-[#13261F] dark:text-[#F6F1E6]"
            >
              {[
                { label: 'Days', value: countdown.days },
                { label: 'Hrs', value: countdown.hours },
                { label: 'Min', value: countdown.minutes },
                { label: 'Sec', value: countdown.seconds },
              ].map((unit, idx) => (
                <div key={unit.label} className="flex items-center gap-3">
                  <div className="text-center">
                    <div className="font-mono text-lg font-bold leading-none tabular-nums">
                      {String(unit.value).padStart(2, '0')}
                    </div>
                    <div className="mt-1 text-[10px] font-medium text-[#5C534B] dark:text-[#A8BDB2]">
                      {unit.label}
                    </div>
                  </div>
                  {idx < 3 && (
                    <span
                      aria-hidden="true"
                      className="font-mono text-sm text-[#B8A688] dark:text-[#446B5A]"
                    >
                      :
                    </span>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              data-testid="christmas-theme-toggle"
              onClick={onToggleChristmasMode}
              aria-pressed={christmasMode}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                christmasMode
                  ? 'border-[#1B4332] bg-[#1B4332] text-white hover:bg-[#143326] dark:border-[#E9C46A] dark:bg-[#E9C46A] dark:text-[#0F1E18] dark:hover:bg-[#F3D27A]'
                  : 'border-[#CEC5B6] bg-white text-[#181411] hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#1B1916] dark:text-[#F4EFE6]'
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
              <span>{christmasMode ? 'Christmas Snow: On' : 'Christmas Snow: Off'}</span>
            </button>
          </div>
        </div>

        {/* Balanced 2-Column Holiday Unwrap Duo (Personal Gift Note removed as requested) */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Box 1: Shareable Holiday Greeting Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#DFD4C1] bg-[#FFFFFF]/88 p-4 dark:border-[#233F34] dark:bg-[#12241D]/90">
            <div className="flex items-start gap-3.5">
              <GiftRibbonIllustration
                boxColor="#8C2430"
                ribbonColor="#E6BD63"
                lidOpen={unwrapped[0]}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C2430] dark:text-[#F09A9F]">
                  Gift 01
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[#181411] dark:text-[#F6F1E6]">
                  Holiday Wish Card
                </h3>
                {!unwrapped[0] ? (
                  <p className="mt-1 text-xs leading-relaxed text-[#5C534B] dark:text-[#B4C6BD]">
                    Click to untie the ribbon and reveal a festive greeting ready to copy and send.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1E332B] dark:text-[#EAF2EE]">
                    “{SEASONAL_WISHES[wishIdx]}”
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!unwrapped[0] ? (
                <button
                  type="button"
                  data-testid="unwrap-gift-1"
                  onClick={() => unwrapBox(0)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#8C2430] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#711B25]"
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>Unwrap Card</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleCopyWish()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B4332] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#143326] dark:bg-[#E9C46A] dark:text-[#0F1E18]"
                  >
                    {copiedWish ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedWish ? 'Copied' : 'Copy Wish'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWishIdx((i) => (i + 1) % SEASONAL_WISHES.length)}
                    className="inline-flex h-9 items-center rounded-lg border border-[#D4C7B2] px-3 text-xs font-medium text-[#181411] hover:bg-[#F3EDE2] dark:border-[#325748] dark:text-[#E5ECE8] dark:hover:bg-[#1B332A]"
                  >
                    Next Wish
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Box 2: Curated Holiday Gifting Shelf */}
          <div className="flex flex-col justify-between rounded-xl border border-[#DFD4C1] bg-[#FFFFFF]/88 p-4 dark:border-[#233F34] dark:bg-[#12241D]/90">
            <div className="flex items-start gap-3.5">
              <GiftRibbonIllustration
                boxColor="#C6973F"
                ribbonColor="#8C2430"
                lidOpen={unwrapped[1]}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A611C] dark:text-[#E9C46A]">
                  Gift 02
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[#181411] dark:text-[#F6F1E6]">
                  Holiday Picks Shortcut
                </h3>
                {!unwrapped[1] ? (
                  <p className="mt-1 text-xs leading-relaxed text-[#5C534B] dark:text-[#B4C6BD]">
                    Unwrap to jump straight into our 10 everyday departments for thoughtful gifting.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1E332B] dark:text-[#EAF2EE]">
                    Enjoy the 3D Showroom in candlelit <strong>Holiday</strong> lighting with drifting snowfall around every category set.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!unwrapped[1] ? (
                <button
                  type="button"
                  data-testid="unwrap-gift-2"
                  onClick={() => unwrapBox(1)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9E7122] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#825B18]"
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>Unwrap Idea</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExploreGifts}
                  className="inline-flex h-9 items-center rounded-lg bg-[#181411] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#8C2430] dark:bg-[#F6F1E6] dark:text-[#0F1E18] dark:hover:bg-[#E9C46A]"
                >
                  Browse Gift Categories
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
