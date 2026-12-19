import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { CategoryId } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface ProductSwipeGalleryProps {
  images: string[];
  productName: string;
  sku: string;
  categoryId: CategoryId;
  unitLabel: string;
}

/**
 * Pure swipe-gesture gallery for Product Detail Page.
 * Zero arrow buttons, zero prev/next buttons — supports native mobile touch swipe,
 * trackpad horizontal scroll-snap, desktop mouse drag-swipe, and keyboard arrow keys
 * when focused.
 */
export function ProductSwipeGallery({
  images,
  productName,
  sku,
  categoryId,
  unitLabel,
}: ProductSwipeGalleryProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startScrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [hasSwiped, setHasSwiped] = useState(false);

  const count = images.length;

  useEffect(() => {
    setActiveIndex(0);
    setHasSwiped(false);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [sku, count]);

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    const clamped = Math.max(0, Math.min(Math.max(0, count - 1), nextIdx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
      setHasSwiped(true);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Let native touch scroll handle touchscreens seamlessly; enhance mouse/pen drag
    if (e.pointerType === 'touch' || count <= 1) return;
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    el.style.scrollSnapType = 'none';
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore if pointer is not actively registered (e.g. synthetic drag events)
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = trackRef.current;
    if (!state.active || !el) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 4) state.moved = true;
    el.scrollLeft = state.startScrollLeft - dx;
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = trackRef.current;
    if (!state.active || !el) return;
    state.active = false;
    el.style.scrollSnapType = '';
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already released
    }
    const dx = e.clientX - state.startX;
    const w = el.clientWidth || 1;
    let target = Math.round(el.scrollLeft / w);
    if (Math.abs(dx) > Math.min(56, w * 0.16)) {
      const base = Math.round(state.startScrollLeft / w);
      target = dx < 0 ? base + 1 : base - 1;
    }
    target = Math.max(0, Math.min(count - 1, target));
    el.scrollTo({ left: target * w, behavior: 'smooth' });
    if (target !== activeIndex) {
      setActiveIndex(target);
      setHasSwiped(true);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || count <= 1) return;
    const w = el.clientWidth || 1;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = Math.min(count - 1, activeIndex + 1);
      el.scrollTo({ left: next * w, behavior: 'smooth' });
      setActiveIndex(next);
      setHasSwiped(true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = Math.max(0, activeIndex - 1);
      el.scrollTo({ left: prev * w, behavior: 'smooth' });
      setActiveIndex(prev);
      setHasSwiped(true);
    }
  };

  if (count === 0) {
    return (
      <div
        data-testid="product-swipe-gallery"
        data-active-index={0}
        data-slide-count={1}
        className="overflow-hidden rounded-xl border border-[#EAE2D6] dark:border-[#2C2823]"
      >
        <ProductVisual
          name={productName}
          sku={sku}
          categoryId={categoryId}
          unitLabel={unitLabel}
        />
      </div>
    );
  }

  return (
    <div className="select-none">
      <div
        ref={trackRef}
        data-testid="product-swipe-gallery"
        data-active-index={activeIndex}
        data-slide-count={count}
        tabIndex={count > 1 ? 0 : -1}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${productName} photo gallery — swipe left or right to view all ${count} photos`}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        className={`relative flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-xl border border-[#EAE2D6] bg-[#F5F1E9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] dark:border-[#2C2823] dark:bg-[#141210] [&::-webkit-scrollbar]:hidden ${
          count > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        {images.map((src, idx) => (
          <div
            key={`${sku}-slide-${idx}`}
            data-testid={`swipe-slide-${idx}`}
            className="w-full shrink-0 snap-center snap-always"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5F1E9] dark:bg-[#1B1815]">
              <img
                src={src}
                alt={`${productName} — view ${idx + 1} of ${count}`}
                draggable={false}
                referrerPolicy="no-referrer"
                className="pointer-events-none h-full w-full object-cover"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Pure visual indicator row (ZERO arrow buttons, ZERO click nav buttons) */}
      {count > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3 px-0.5">
          <div
            data-testid="swipe-progress-dots"
            aria-hidden="true"
            className="flex items-center gap-1.5"
          >
            {images.map((_, idx) => (
              <span
                key={`dot-${idx}`}
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  idx === activeIndex
                    ? 'w-5 bg-[#181411] dark:bg-[#F4EFE6]'
                    : 'w-1.5 bg-[#CEC5B6] dark:bg-[#49423B]'
                }`}
              />
            ))}
          </div>
          <span
            data-testid="swipe-counter"
            className="font-mono text-[11px] font-medium text-[#615850] tabular-nums dark:text-[#ABA196]"
          >
            {activeIndex + 1} / {count}
            {!hasSwiped ? ' · Swipe' : ''}
          </span>
        </div>
      )}
    </div>
  );
}
