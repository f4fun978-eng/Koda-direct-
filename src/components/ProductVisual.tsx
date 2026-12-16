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
}

function ArchitecturalIllustration({
  categoryId,
  accentHex,
}: {
  categoryId: CategoryId;
  accentHex: string;
}) {
  switch (categoryId) {
    case 'baby-kids':
      return (
        <svg viewBox="0 0 240 180" className="h-32 w-40" aria-hidden="true">
          <ellipse cx="120" cy="148" rx="74" ry="12" fill="#111315" fillOpacity="0.08" />
          {/* Ring Stacker */}
          <rect x="64" y="132" width="52" height="10" rx="5" fill="#D4A97D" />
          <rect x="70" y="118" width="40" height="12" rx="6" fill="#D92D20" />
          <rect x="75" y="104" width="30" height="12" rx="6" fill="#F59E0B" />
          <rect x="80" y="90" width="20" height="12" rx="6" fill="#10B981" />
          <circle cx="90" cy="80" r="9" fill="#D4A97D" />
          {/* Feeding Bottle */}
          <rect x="136" y="74" width="38" height="68" rx="10" fill="#FFFFFF" stroke="#111315" strokeWidth="2" />
          <rect x="140" y="100" width="30" height="36" rx="4" fill="#FEF3C7" />
          <rect x="134" y="64" width="42" height="12" rx="4" fill={accentHex} />
          <path d="M148 64 C148 50, 162 50, 162 64 Z" fill="#FDE68A" stroke="#111315" strokeWidth="1.5" />
        </svg>
      );
    case 'stationery-office':
      return (
        <svg viewBox="0 0 240 180" className="h-32 w-40" aria-hidden="true">
          <ellipse cx="120" cy="148" rx="78" ry="12" fill="#111315" fillOpacity="0.08" />
          {/* Lay-flat Notebook */}
          <rect x="54" y="54" width="66" height="88" rx="6" fill="#EA580C" />
          <rect x="64" y="68" width="44" height="8" rx="2" fill="#FFFFFF" fillOpacity="0.88" />
          <rect x="64" y="82" width="30" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.55" />
          {[62, 76, 90, 104, 118, 132].map((y) => (
            <circle key={y} cx="54" cy={y} r="4" fill="#1E293B" />
          ))}
          {/* Calculator */}
          <rect x="130" y="76" width="54" height="66" rx="7" fill="#1E293B" />
          <rect x="138" y="84" width="38" height="14" rx="2" fill="#CBD5C0" />
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => (
              <rect
                key={`${row}-${col}`}
                x={138 + col * 13}
                y={104 + row * 11}
                width="10"
                height="8"
                rx="1.5"
                fill={row === 2 && col === 2 ? '#D92D20' : '#64748B'}
              />
            ))
          )}
        </svg>
      );
    case 'pet-care':
      return (
        <svg viewBox="0 0 240 180" className="h-32 w-40" aria-hidden="true">
          <ellipse cx="120" cy="148" rx="78" ry="12" fill="#111315" fillOpacity="0.08" />
          {/* Sealed Pet Food Bag */}
          <rect x="128" y="48" width="56" height="92" rx="8" fill={accentHex} />
          <rect x="138" y="68" width="36" height="28" rx="4" fill="#FFFFFF" fillOpacity="0.92" />
          <circle cx="156" cy="82" r="7" fill={accentHex} fillOpacity="0.25" />
          {/* Crimson Non-Slip Bowl */}
          <path d="M58 108 L118 108 L126 142 L50 142 Z" fill="#D92D20" />
          <ellipse cx="88" cy="108" rx="30" ry="7" fill="#78350F" />
          <rect x="50" y="138" width="76" height="6" rx="3" fill="#18181B" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 180" className="h-32 w-40" aria-hidden="true">
          <ellipse cx="120" cy="148" rx="72" ry="12" fill="#111315" fillOpacity="0.08" />
          <rect x="76" y="54" width="88" height="86" rx="14" fill="#FFFFFF" stroke="#111315" strokeWidth="2" />
          <rect x="92" y="76" width="56" height="10" rx="3" fill={accentHex} />
          <rect x="92" y="96" width="40" height="6" rx="2" fill="#CBD5E1" />
          <rect x="92" y="108" width="52" height="6" rx="2" fill="#E2E8F0" />
        </svg>
      );
  }
}

export function ProductVisual({
  name,
  sku,
  categoryId,
  image,
  unitLabel,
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
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFEDE8] dark:bg-[#23201C]">
        <img
          src={safeImage}
          alt={`${name} — ${dept.name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover ${focalPosition} transition-transform duration-300 ease-out group-hover:scale-[1.03]`}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent px-3.5 py-2.5">
          <span className="font-mono text-[11px] font-medium tracking-wide text-white/95 tabular-nums">
            {sku} · {unitLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden bg-[var(--dept-tint)] p-5 dark:bg-[#221F1B]"
      style={{ '--dept-tint': dept.surfaceTint } as Record<string, string>}
    >
      <ArchitecturalIllustration categoryId={categoryId} accentHex={dept.accentHex} />
      <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-[#5A616A] dark:text-[#B5ABA0]">
        <span className="font-mono tabular-nums">{sku}</span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{unitLabel}</span>
      </div>
    </div>
  );
}
