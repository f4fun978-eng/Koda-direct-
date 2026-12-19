import { useEffect, useState } from 'react';
import type { CategoryId } from '../types/store';
import { getDepartmentById } from '../data/catalog';
import { isSafeImageUrl } from '../utils/storeLogic';

interface ProductVisualProps {
  name: string;
  sku: string;
  categoryId: CategoryId;
  image?: string;
  unitLabel: string;
  showOverlayLabel?: boolean;
}

export function ProductVisual({
  name,
  sku,
  categoryId,
  image,
  unitLabel,
  showOverlayLabel = false,
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const dept = getDepartmentById(categoryId);

  useEffect(() => {
    setImgFailed(false);
  }, [image]);

  const safeImage = image && isSafeImageUrl(image) ? image.trim() : null;
  const isDepartmentArt = Boolean(safeImage && safeImage.startsWith('/assets/'));
  const skuNum = Number(sku.split('-').pop() || 1);
  const focalPosition = !isDepartmentArt
    ? 'object-center'
    : skuNum % 3 === 1
      ? 'object-left'
      : skuNum % 3 === 2
        ? 'object-center'
        : 'object-right';

  if (safeImage && !imgFailed) {
    return (
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2F2F5] dark:bg-[#1A1A1E]">
        <img
          src={safeImage}
          alt={`${name} — ${dept.name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover ${focalPosition} transition-transform duration-500 ease-out group-hover:scale-[1.035]`}
        />
        {showOverlayLabel && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent px-3.5 py-2.5">
            <span className="font-mono text-[11px] font-medium tracking-wide text-white/95 tabular-nums">
              {sku} · {unitLabel}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden bg-[#F2F2F5] p-6 text-center dark:bg-[#1A1A1E]"
    >
      <span className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F4F6]">
        {name}
      </span>
      <span className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
        {dept.shortName}
      </span>
    </div>
  );
}
