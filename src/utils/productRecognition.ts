import {
  CATEGORY_SKU_CODE,
  DEPARTMENTS,
  getCategorySizeChart,
  getDepartmentById,
  suggestNextSku,
} from '../data/catalog';
import type { CategoryId, Product } from '../types/store';

export type SkuFormatMode = 'category-seq' | 'smart-name';

export interface LocalRecognitionResult {
  categoryId: CategoryId;
  categoryName: string;
  confidence: 'high' | 'medium';
  matchedKeywords: string[];
  suggestedName?: string;
  suggestedUnitLabel?: string;
  suggestedSizes?: string[];
  source: 'name' | 'filename' | 'url';
}

export interface AiProductRecognitionResult {
  categoryId: CategoryId;
  suggestedName: string;
  suggestedDescription: string;
  suggestedUnitLabel: string;
  suggestedMrp: number;
  suggestedPrice: number;
  confidence: 'high' | 'medium' | 'low';
  matchedReason: string;
}

const STOP_WORDS = new Set([
  'THE',
  'AND',
  'FOR',
  'WITH',
  'PACK',
  'SET',
  'OF',
  'NEW',
  'PRO',
  'PURE',
  'ORGANIC',
  'NATURAL',
  'PREMIUM',
  'ORIGINAL',
  'CLASSIC',
  'DAILY',
  'ULTRA',
  'SUPER',
  'BEST',
]);

const GENERIC_FILENAME_PATTERNS = [
  /^(img|image|dsc|pxl|photo|pic)[-_ \d]*$/i,
  /^screenshot/i,
  /^whatsapp/i,
  /^untitled/i,
  /^download([-_ \d]*)?$/i,
  /^\d{5,}$/,
];

const CATEGORY_KEYWORD_MAP: Record<CategoryId, string[]> = {
  'pet-care': [
    'dog food',
    'cat food',
    'pet care',
    'dog kibble',
    'cat litter',
    'kibble',
    'dog',
    'puppy',
    'cat',
    'kitten',
    'pet',
    'leash',
    'collar',
    'harness',
    'chew',
    'pet bowl',
    'litter',
    'aquarium',
    'fish food',
    'paw',
    'tick',
    'flea',
    'treats',
  ],
  'electronic-accessories': [
    'gan charger',
    'fast charger',
    'power bank',
    'powerbank',
    'usb-c',
    'type-c',
    'charging cable',
    'phone stand',
    'charger',
    'gan',
    'usb',
    'cable',
    'adapter',
    'earbuds',
    'earphone',
    'headphone',
    'headphones',
    'bluetooth',
    'speaker',
    'mouse',
    'keyboard',
    'webcam',
    'hdmi',
    'hub',
    'dongle',
    'tripod',
    'smartwatch',
    'laptop stand',
    'surge',
    'extension board',
    'mah',
    'watt',
  ],
  'sports-fitness': [
    'yoga mat',
    'resistance band',
    'protein shaker',
    'skipping rope',
    'foam roller',
    'yoga',
    'dumbbell',
    'dumbbells',
    'kettlebell',
    'barbell',
    'gym',
    'fitness',
    'workout',
    'exercise',
    'shaker',
    'thermo flask',
    'sports bottle',
    'pull up',
    'ankle weight',
    'hand grip',
    'tpe mat',
    'pilates',
    'cycling',
    'cricket',
    'badminton',
  ],
  'home-kitchen': [
    'dutch oven',
    'cutting board',
    'storage jar',
    'lunch box',
    'dinner set',
    'cast iron',
    'cookware',
    'saucepan',
    'frying pan',
    'skillet',
    'kadai',
    'tawa',
    'spatula',
    'ladle',
    'knife',
    'peeler',
    'blender',
    'mixer',
    'kettle',
    'airtight',
    'container',
    'jar',
    'tiffin',
    'flask',
    'mug',
    'cup',
    'plate',
    'bowl',
    'kitchen',
    'bedsheet',
    'pillow',
    'curtain',
    'mop',
    'organizer',
    'hanger',
    'candle',
  ],
  'beauty-grooming': [
    'glow serum',
    'face serum',
    'hair serum',
    'beard oil',
    'lip balm',
    'nail polish',
    'vitamin c',
    'niacinamide',
    'hyaluronic',
    'serum',
    'sunscreen',
    'spf',
    'lipstick',
    'lip',
    'mascara',
    'eyeliner',
    'kajal',
    'foundation',
    'concealer',
    'compact',
    'blush',
    'moisturizer',
    'face cream',
    'night cream',
    'toner',
    'micellar',
    'face mask',
    'sheet mask',
    'scrub',
    'beard',
    'razor',
    'trimmer',
    'shaving',
    'perfume',
    'cologne',
    'cosmetic',
    'makeup',
    'hair oil',
  ],
  'health-personal-care': [
    'body wash',
    'body cleanser',
    'hand wash',
    'bamboo toothbrush',
    'first aid',
    'face wash',
    'toothbrush',
    'toothpaste',
    'mouthwash',
    'cleanser',
    'soap',
    'sanitizer',
    'shampoo',
    'conditioner',
    'deodorant',
    'roll-on',
    'lotion',
    'hygiene',
    'cotton',
    'swab',
    'bandage',
    'thermometer',
    'oximeter',
    'supplement',
    'multivitamin',
    'omega',
    'probiotic',
    'essential oil',
    'loofah',
    'shower gel',
  ],
  'food-beverages': [
    'roast coffee',
    'green tea',
    'olive oil',
    'peanut butter',
    'dark chocolate',
    'protein bar',
    'coffee',
    'espresso',
    'tea',
    'matcha',
    'chocolate',
    'cocoa',
    'honey',
    'ghee',
    'rice',
    'basmati',
    'oats',
    'muesli',
    'granola',
    'almond',
    'cashew',
    'walnut',
    'pistachio',
    'dry fruit',
    'spice',
    'masala',
    'turmeric',
    'noodle',
    'pasta',
    'sauce',
    'jam',
    'pickle',
    'juice',
    'kombucha',
    'syrup',
    'snack',
    'biscuit',
    'cookie',
    'chips',
    'cracker',
    'flour',
    'atta',
    'dal',
  ],
  'baby-kids': [
    'baby bottle',
    'feeding set',
    'baby wipes',
    'baby lotion',
    'silicone bib',
    'diaper',
    'diapers',
    'baby',
    'infant',
    'newborn',
    'toddler',
    'kids',
    'pacifier',
    'teether',
    'sippy',
    'bib',
    'rattle',
    'cradle',
    'stroller',
    'nursing',
    'cerelac',
    'rash cream',
    'onesie',
    'romper',
  ],
  'stationery-office': [
    'dot-grid journal',
    'fountain pen',
    'gel pen',
    'sticky note',
    'spiral notebook',
    'journal',
    'notebook',
    'diary',
    'planner',
    'sketchbook',
    'pen',
    'pencil',
    'marker',
    'highlighter',
    'eraser',
    'sharpener',
    'ruler',
    'stapler',
    'calculator',
    'scissors',
    'tape',
    'glue',
    'folder',
    'binder',
    'clipboard',
    'desk',
    'stationery',
    'office',
    'envelope',
    'a4',
    'a5',
    'a6',
    'b5',
  ],
  'fashion-accessories': [
    'travel sunglasses',
    'leather wallet',
    'wrist watch',
    'sunglasses',
    'wayfarer',
    'aviator',
    'watch',
    'chronograph',
    'wallet',
    'belt',
    'handbag',
    'tote',
    'sling bag',
    'backpack',
    'clutch',
    'scarf',
    'stole',
    'cap',
    'hat',
    'beanie',
    'glove',
    'sunglass',
    'earring',
    'bracelet',
    'necklace',
    'ring',
    't-shirt',
    'shirt',
    'hoodie',
    'jacket',
    'jeans',
    'trouser',
    'kurta',
    'dress',
    'sneaker',
    'socks',
    'footwear',
  ],
};

function sanitizeSkuToken(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .trim();
}

/**
 * Generates deterministic, Firestore-compliant SKUs (`^[A-Z0-9\-]+$`, length <= 32).
 * - `category-seq`: `KD-ELC-01`
 * - `smart-name`: `KD-ELC-GAN-01` (derives a clean token from productName when available)
 */
export function buildAutoSku(options: {
  categoryId: CategoryId;
  productName?: string;
  existingProducts: Product[];
  mode?: SkuFormatMode;
}): string {
  const { categoryId, productName = '', existingProducts, mode = 'category-seq' } = options;
  if (mode !== 'smart-name' || !productName.trim()) {
    return suggestNextSku(categoryId, existingProducts);
  }

  const code = CATEGORY_SKU_CODE[categoryId] ?? 'GEN';
  const words = productName
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .map((w) => sanitizeSkuToken(w))
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const fallbackWords = productName
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .map((w) => sanitizeSkuToken(w))
    .filter((w) => w.length >= 2);

  const chosen = (words[0] || fallbackWords[0] || '').slice(0, 4);
  if (!chosen) {
    return suggestNextSku(categoryId, existingProducts);
  }

  const prefix = `KD-${code}-${chosen}`;
  const used = new Set(existingProducts.map((p) => p.sku.toUpperCase()));
  const samePrefixCount = existingProducts.filter((p) =>
    p.sku.toUpperCase().startsWith(`${prefix}-`)
  ).length;
  let seq = samePrefixCount + 1;
  let candidate = `${prefix}-${String(seq).padStart(2, '0')}`.slice(0, 32);
  while (used.has(candidate)) {
    seq++;
    candidate = `${prefix}-${String(seq).padStart(2, '0')}`.slice(0, 32);
  }
  return candidate;
}

/**
 * Turns a descriptive product image filename (e.g. `65w-gan-fast-charger.jpg`)
 * into a clean title while ignoring generic camera filenames (`IMG_1234.jpg`).
 */
export function extractNameFromFileName(fileName: string): string | undefined {
  const base = fileName.split(/[\\/]/).pop() ?? '';
  const withoutExt = base.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
  if (!withoutExt) return undefined;

  if (GENERIC_FILENAME_PATTERNS.some((rx) => rx.test(withoutExt))) {
    return undefined;
  }

  const cleaned = withoutExt
    .replace(/\b\d{3,4}x\d{3,4}\b/gi, ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 3 || /^\d+$/.test(cleaned)) {
    return undefined;
  }

  const words = cleaned.split(' ').map((word) => {
    if (/^\d+(ml|g|kg|l|w|mm|m|mah)$/i.test(word)) {
      return word.toLowerCase().replace('w', 'W').replace('l', 'L').replace('mah', 'mAh');
    }
    if (/^(usb|gan|led|spf|bpa|tpe|uv|xl|xxl|xs|nb|a4|a5|a6|b5)$/i.test(word)) {
      return word.toUpperCase();
    }
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });

  const formatted = words.join(' ').trim().slice(0, 120);
  return formatted.length >= 3 ? formatted : undefined;
}

function normalizeCompactToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Finds a matching category size option inside product name/filename text
 * (e.g. "250ml" -> "250 ml", "65w" -> "65W", "3kg" -> "3 kg").
 */
export function extractMatchingSizeFromText(
  text: string,
  categoryId: CategoryId
): string | undefined {
  const chart = getCategorySizeChart(categoryId);
  const normalizedText = normalizeCompactToken(text);
  if (!normalizedText) return undefined;

  const sortedPresets = [...chart.presetSizes].sort((a, b) => b.length - a.length);
  for (const preset of sortedPresets) {
    const compactPreset = normalizeCompactToken(preset);
    if (!compactPreset) continue;
    // Allow optional whitespace/underscore/hyphen between number & unit (e.g. "3 kg" or "3kg" or "3_kg")
    const flexiblePattern = preset
      .trim()
      .split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('[\\s_-]*');
    const boundaryRx = new RegExp(`(?:^|[^a-z0-9])${flexiblePattern}(?:$|[^a-z0-9])`, 'i');
    if (boundaryRx.test(text)) {
      return preset;
    }
    if (compactPreset.length > 4 && normalizedText.includes(compactPreset)) {
      return preset;
    }
  }

  return undefined;
}

/**
 * Fast, deterministic category, unit, and title recognizer from product name,
 * uploaded filename, or image URL.
 */
export function recognizeProductFromInput(input: {
  name?: string;
  fileName?: string;
  imageUrl?: string;
}): LocalRecognitionResult | null {
  const namePart = (input.name ?? '').trim();
  const filePart = (input.fileName ?? '').trim();
  const urlPart = (input.imageUrl ?? '').trim();

  const source: 'name' | 'filename' | 'url' = namePart
    ? 'name'
    : filePart
      ? 'filename'
      : 'url';

  const derivedFileName = filePart ? extractNameFromFileName(filePart) : undefined;
  let urlSlug = '';
  if (urlPart && !urlPart.startsWith('data:')) {
    try {
      const parsed = new URL(urlPart);
      urlSlug = parsed.pathname.split('/').pop() ?? '';
    } catch {
      urlSlug = urlPart;
    }
  }

  const combinedText = [namePart, derivedFileName ?? filePart, urlSlug]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (combinedText.trim().length < 2) {
    return null;
  }

  const normalizedHaystack = ` ${combinedText.replace(/[^a-z0-9-]+/g, ' ')} `;
  let bestCategory: CategoryId | null = null;
  let bestScore = 0;
  let bestMatches: string[] = [];

  for (const dept of DEPARTMENTS) {
    const keywords = CATEGORY_KEYWORD_MAP[dept.id] ?? [];
    let score = 0;
    const matched: string[] = [];

    for (const kw of keywords) {
      const isPhrase = kw.includes(' ');
      if (isPhrase) {
        if (combinedText.includes(kw)) {
          score += 5;
          matched.push(kw);
        }
      } else {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordRx = new RegExp(`(?:^|\\s)${escaped}s?(?:\\s|$)`, 'i');
        if (wordRx.test(normalizedHaystack)) {
          score += 3;
          matched.push(kw);
        }
      }
    }

    // Small bonus if department words appear directly
    const deptWords = dept.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
    for (const dw of deptWords) {
      if (normalizedHaystack.includes(` ${dw} `)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCategory = dept.id;
      bestMatches = matched;
    }
  }

  if (!bestCategory || bestScore < 3) {
    return null;
  }

  const matchedSize = extractMatchingSizeFromText(
    [namePart, derivedFileName ?? filePart, urlSlug].filter(Boolean).join(' '),
    bestCategory
  );
  const chart = getCategorySizeChart(bestCategory);
  const suggestedSizes = matchedSize
    ? [matchedSize, ...chart.defaultSelected.filter((s) => s !== matchedSize)].slice(0, 6)
    : [...chart.defaultSelected];

  return {
    categoryId: bestCategory,
    categoryName: getDepartmentById(bestCategory).name,
    confidence: bestScore >= 5 ? 'high' : 'medium',
    matchedKeywords: Array.from(new Set(bestMatches)).slice(0, 4),
    suggestedName: !namePart && derivedFileName ? derivedFileName : undefined,
    suggestedUnitLabel: matchedSize ?? chart.defaultSelected[0],
    suggestedSizes,
    source,
  };
}
