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

export interface SmartSizeResult {
  primaryUnit: string;
  options: string[];
  reason: string;
  isExplicit: boolean;
}

interface KeywordSizeLadder {
  pattern: RegExp;
  options: string[];
  defaultPrimary?: string;
  label: string;
}

const PRODUCT_SIZE_LADDERS: KeywordSizeLadder[] = [
  {
    pattern: /\b(serum|elixir|ampoule|essential oil|face oil|beard oil|hair oil|perfume|parfum|cologne|edp|edt|fragrance|drop|drops)\b/i,
    options: ['15 ml', '30 ml', '50 ml', '100 ml'],
    defaultPrimary: '30 ml',
    label: 'Liquid / Dropper Bottle',
  },
  {
    pattern: /\b(face wash|body wash|shampoo|conditioner|lotion|cleanser|toner|micellar|shower gel|hand wash|sanitizer|dishwash|spray|detergent|liquid soap)\b/i,
    options: ['100 ml', '250 ml', '500 ml', '1 L'],
    defaultPrimary: '250 ml',
    label: 'Personal Care / Liquid',
  },
  {
    pattern: /\b(sunscreen|spf|cream|moisturizer|moisturiser|balm|scrub|mask|gel|ointment|toothpaste|pomade|wax|butter cream)\b/i,
    options: ['30 g', '50 g', '100 g', '200 g'],
    defaultPrimary: '50 g',
    label: 'Cream / Balm Jar',
  },
  {
    pattern: /\b(juice|kombucha|milk|syrup|water|drink|beverage|oil|olive oil|coconut oil|vinegar|sauce|ketchup|honey water)\b/i,
    options: ['250 ml', '500 ml', '1 L'],
    defaultPrimary: '500 ml',
    label: 'Beverage / Bottle',
  },
  {
    pattern: /\b(chocolate|cacao|bar|cookie|cookies|biscuit|chips|crisp|snack|popcorn|candy|gummies|protein bar|cracker)\b/i,
    options: ['50 g', '100 g', '200 g', '400 g'],
    defaultPrimary: '100 g',
    label: 'Snack / Confectionery',
  },
  {
    pattern: /\b(coffee|espresso|tea|matcha|honey|peanut butter|almond|cashew|pistachio|walnut|dry fruit|raisin|dates|oats|granola|muesli|spice|masala|turmeric|pepper|salt|powder|protein|whey|cocoa)\b/i,
    options: ['250 g', '500 g', '1 kg'],
    defaultPrimary: '500 g',
    label: 'Pantry / Dry Weight',
  },
  {
    pattern: /\b(rice|atta|flour|dal|lentil|sugar|jaggery|ghee|wheat|pasta|noodle|bean|beans)\b/i,
    options: ['500 g', '1 kg', '2 kg', '5 kg'],
    defaultPrimary: '1 kg',
    label: 'Staple Weight',
  },
  {
    pattern: /\b(dog food|cat food|kibble|pet food|litter|treats)\b/i,
    options: ['500 g', '1 kg', '3 kg', '5 kg', '10 kg'],
    defaultPrimary: '1 kg',
    label: 'Pet Nutrition Weight',
  },
  {
    pattern: /\b(diaper|diapers|wipes|napkin|pad|pads|tissue|tissues|swab|swabs|cotton ball)\b/i,
    options: ['Pack of 24', 'Pack of 48', 'Pack of 72'],
    defaultPrimary: 'Pack of 24',
    label: 'Multipack Count',
  },
  {
    pattern: /\b(t-shirt|tee|shirt|hoodie|sweatshirt|jacket|kurta|dress|top|sweater|polo|onesie|romper|pajama|pyjama|shorts|pant|pants|trouser|jogger|legging|fleece|coat)\b/i,
    options: ['S', 'M', 'L', 'XL', 'XXL'],
    defaultPrimary: 'M',
    label: 'Apparel Size',
  },
  {
    pattern: /\b(shoe|shoes|sneaker|sneakers|boot|boots|sandal|sandals|slipper|slippers|footwear|loafer|runner)\b/i,
    options: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'],
    defaultPrimary: 'UK 8',
    label: 'Footwear Size',
  },
  {
    pattern: /\b(watch|chronograph|smartwatch|dial|bezel|timepiece)\b/i,
    options: ['38 mm', '40 mm', '42 mm', '44 mm'],
    defaultPrimary: '40 mm',
    label: 'Watch Case Size',
  },
  {
    pattern: /\b(cable|cord|wire|usb-c|lightning|hdmi|ethernet|braided)\b/i,
    options: ['1 m', '1.5 m', '2 m', '3 m'],
    defaultPrimary: '1.5 m',
    label: 'Cable Length',
  },
  {
    pattern: /\b(power bank|powerbank|portable battery|portable charger|battery pack)\b/i,
    options: ['10000 mAh', '20000 mAh', '30000 mAh'],
    defaultPrimary: '20000 mAh',
    label: 'Battery Capacity',
  },
  {
    pattern: /\b(charger|gan|adapter|adaptor|wall plug|fast charge)\b/i,
    options: ['30W', '45W', '65W', '100W'],
    defaultPrimary: '65W',
    label: 'Charger Wattage',
  },
  {
    pattern: /\b(dumbbell|kettlebell|weight|plate|barbell|ankle weight)\b/i,
    options: ['2 kg', '5 kg', '7.5 kg', '10 kg'],
    defaultPrimary: '5 kg',
    label: 'Equipment Weight',
  },
  {
    pattern: /\b(yoga mat|exercise mat|pilates mat|workout mat)\b/i,
    options: ['4 mm', '6 mm', '8 mm'],
    defaultPrimary: '6 mm',
    label: 'Mat Thickness',
  },
  {
    pattern: /\b(notebook|journal|planner|diary|sketchbook|notepad|binder|folder|paper|pad)\b/i,
    options: ['A6', 'A5', 'B5', 'A4'],
    defaultPrimary: 'A5',
    label: 'Paper Format',
  },
  {
    pattern: /\b(bottle|flask|tumbler|mug|cup|thermos|jug|pitcher|container|jar|bowl|pot|pan|oven)\b/i,
    options: ['350 ml', '500 ml', '750 ml', '1 L'],
    defaultPrimary: '500 ml',
    label: 'Vessel Volume',
  },
  {
    pattern: /\b(candle|diffuser|incense|room spray|mist)\b/i,
    options: ['100 g', '200 g', '350 g'],
    defaultPrimary: '200 g',
    label: 'Home Fragrance Weight',
  },
  {
    pattern: /\b(towel|sheet|bedsheet|blanket|throw|rug|curtain|cushion|pillow)\b/i,
    options: ['Standard', 'Large', 'King'],
    defaultPrimary: 'Standard',
    label: 'Home Textile Size',
  },
];

function extractExplicitMeasurement(text: string): { value: string; kind: 'volume' | 'weight' | 'power' | 'capacity' | 'length' | 'pack' | 'paper' | 'footwear' | 'apparel' } | undefined {
  if (!text.trim()) return undefined;

  // Pack of N
  const packMatch = text.match(/\bpack\s*(?:of\s*)?(\d{1,3})\b/i);
  if (packMatch) {
    return { value: `Pack of ${packMatch[1]}`, kind: 'pack' };
  }

  // mAh capacity
  const mahMatch = text.match(/(?:^|[^a-z0-9])(\d{3,6})\s*m\s*ah\b/i);
  if (mahMatch) {
    return { value: `${mahMatch[1]} mAh`, kind: 'capacity' };
  }

  // Wattage
  const wattMatch = text.match(/(?:^|[^a-z0-9])(\d{1,4})\s*(?:w|watt|watts)(?:$|[^a-z0-9])/i);
  if (wattMatch) {
    return { value: `${wattMatch[1]}W`, kind: 'power' };
  }

  // Volume (ml / L)
  const mlMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*(?:ml|mL|millilit(?:er|re)s?)(?:$|[^a-z0-9])/i);
  if (mlMatch) {
    return { value: `${mlMatch[1]} ml`, kind: 'volume' };
  }
  const lMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*(?:l|ltr|ltrs|lit(?:er|re)s?)(?:$|[^a-z0-9])/i);
  if (lMatch) {
    return { value: `${lMatch[1]} L`, kind: 'volume' };
  }

  // Weight (kg / g)
  const kgMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilograms?)(?:$|[^a-z0-9])/i);
  if (kgMatch) {
    return { value: `${kgMatch[1]} kg`, kind: 'weight' };
  }
  const gMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)(?:$|[^a-z0-9])/i);
  if (gMatch) {
    return { value: `${gMatch[1]} g`, kind: 'weight' };
  }

  // Length / Thickness (mm / cm / m)
  const mmMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*mm(?:$|[^a-z0-9])/i);
  if (mmMatch) {
    return { value: `${mmMatch[1]} mm`, kind: 'length' };
  }
  const cmMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*cm(?:$|[^a-z0-9])/i);
  if (cmMatch) {
    return { value: `${cmMatch[1]} cm`, kind: 'length' };
  }
  const mMatch = text.match(/(?:^|[^a-z0-9])(\d+(?:\.\d+)?)\s*(?:m|mtr|meters?|metres?)(?:$|[^a-z0-9])/i);
  if (mMatch) {
    return { value: `${mMatch[1]} m`, kind: 'length' };
  }

  // Footwear UK size
  const ukMatch = text.match(/\bUK[\s-]*(\d{1,2})\b/i);
  if (ukMatch) {
    return { value: `UK ${ukMatch[1]}`, kind: 'footwear' };
  }

  // Paper size
  const paperMatch = text.match(/\b(A[4-6]|B5)\b/i);
  if (paperMatch) {
    return { value: paperMatch[1].toUpperCase(), kind: 'paper' };
  }

  // Apparel size (strict word boundary, uppercase preferred for S/M/L to avoid random letters)
  const apparelMatch = text.match(/(?:^|[\s,/\-(])(XS|XXL|XL|S|M|L)(?=$|[\s,/\-)])/);
  if (apparelMatch) {
    return { value: apparelMatch[1].toUpperCase(), kind: 'apparel' };
  }

  return undefined;
}

function buildComplementaryLadder(
  measurement: NonNullable<ReturnType<typeof extractExplicitMeasurement>>
): string[] {
  const numMatch = measurement.value.match(/^(\d+(?:\.\d+)?)/);
  const num = numMatch ? Number(numMatch[1]) : NaN;

  if (measurement.kind === 'volume') {
    if (measurement.value.endsWith('L')) return [measurement.value, '500 ml', '1 L', '2 L'];
    if (Number.isFinite(num) && num <= 100) return [measurement.value, '15 ml', '30 ml', '50 ml', '100 ml'];
    if (Number.isFinite(num) && num <= 500) return [measurement.value, '150 ml', '250 ml', '500 ml', '1 L'];
    return [measurement.value, '500 ml', '750 ml', '1 L'];
  }
  if (measurement.kind === 'weight') {
    if (measurement.value.endsWith('kg')) {
      if (Number.isFinite(num) && num <= 2) return [measurement.value, '500 g', '1 kg', '2 kg'];
      return [measurement.value, '1 kg', '3 kg', '5 kg'];
    }
    if (Number.isFinite(num) && num <= 120) return [measurement.value, '50 g', '100 g', '200 g'];
    if (Number.isFinite(num) && num <= 600) return [measurement.value, '250 g', '500 g', '1 kg'];
    return [measurement.value, '500 g', '750 g', '1 kg'];
  }
  if (measurement.kind === 'power') return [measurement.value, '30W', '45W', '65W', '100W'];
  if (measurement.kind === 'capacity') return [measurement.value, '10000 mAh', '20000 mAh', '30000 mAh'];
  if (measurement.kind === 'length') {
    if (measurement.value.endsWith('mm')) {
      return Number.isFinite(num) && num >= 28
        ? [measurement.value, '38 mm', '40 mm', '42 mm', '44 mm']
        : [measurement.value, '4 mm', '6 mm', '8 mm'];
    }
    if (measurement.value.endsWith('m')) return [measurement.value, '1 m', '1.5 m', '2 m', '3 m'];
    return [measurement.value];
  }
  if (measurement.kind === 'paper') return [measurement.value, 'A6', 'A5', 'B5', 'A4'];
  if (measurement.kind === 'footwear') return [measurement.value, 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'];
  if (measurement.kind === 'apparel') return [measurement.value, 'S', 'M', 'L', 'XL', 'XXL'];
  if (measurement.kind === 'pack') {
    if (Number.isFinite(num) && num <= 6) return [measurement.value, 'Pack of 2', 'Pack of 3', 'Pack of 6'];
    return [measurement.value, 'Pack of 24', 'Pack of 48', 'Pack of 72'];
  }
  return [measurement.value];
}

function dedupeSizeOptions(list: string[], maxItems = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase().replace(/\s+/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Automatically determines the best primary display size / gram / ml / spec
 * and complementary selectable size options based on product name, description,
 * and category. The primaryUnit is always placed first so the storefront product
 * display immediately selects and highlights it.
 */
export function buildSmartSizeOptions(input: {
  name?: string;
  description?: string;
  categoryId: CategoryId;
}): SmartSizeResult {
  const chart = getCategorySizeChart(input.categoryId);
  const nameText = (input.name ?? '').trim();
  const descText = (input.description ?? '').trim();
  const combined = [nameText, descText].filter(Boolean).join(' ');

  // 1) Explicit size/weight/volume in name first, then description
  const explicitMatch =
    extractExplicitMeasurement(nameText) || extractExplicitMeasurement(descText);
  const chartMatched = combined ? extractMatchingSizeFromText(combined, input.categoryId) : undefined;

  // 2) Product-type keyword ladder (e.g. "Organic Forest Honey" -> 250 g / 500 g / 1 kg)
  const ladder = combined
    ? PRODUCT_SIZE_LADDERS.find((entry) => entry.pattern.test(combined))
    : undefined;

  if (explicitMatch) {
    const primaryUnit = chartMatched && normalizeCompactToken(chartMatched) === normalizeCompactToken(explicitMatch.value)
      ? chartMatched
      : explicitMatch.value;
    const baseOptions =
      ladder &&
      ((explicitMatch.kind === 'volume' && ladder.options.some((o) => /ml|L$/i.test(o))) ||
        (explicitMatch.kind === 'weight' && ladder.options.some((o) => /g|kg$/i.test(o))) ||
        (explicitMatch.kind === 'power' && ladder.options.some((o) => /W$/i.test(o))) ||
        (explicitMatch.kind === 'capacity' && ladder.options.some((o) => /mAh$/i.test(o))) ||
        (explicitMatch.kind === 'length' && ladder.options.some((o) => /mm|m$/i.test(o))) ||
        (explicitMatch.kind === 'apparel' && ladder.options.includes('M')) ||
        (explicitMatch.kind === 'footwear' && ladder.options.some((o) => o.startsWith('UK '))) ||
        (explicitMatch.kind === 'paper' && ladder.options.includes('A5')) ||
        (explicitMatch.kind === 'pack' && ladder.options.some((o) => o.startsWith('Pack of '))))
        ? ladder.options
        : buildComplementaryLadder(explicitMatch);

    const options = dedupeSizeOptions([primaryUnit, ...baseOptions], 6);
    return {
      primaryUnit,
      options,
      reason: `Detected ${primaryUnit} from product details`,
      isExplicit: true,
    };
  }

  if (chartMatched) {
    const options = dedupeSizeOptions([chartMatched, ...chart.defaultSelected], 6);
    return {
      primaryUnit: chartMatched,
      options,
      reason: `Matched ${chartMatched} from ${chart.title}`,
      isExplicit: true,
    };
  }

  if (ladder) {
    const primaryUnit = ladder.defaultPrimary ?? ladder.options[0];
    const options = dedupeSizeOptions([primaryUnit, ...ladder.options], 6);
    return {
      primaryUnit,
      options,
      reason: `Suggested ${ladder.label} sizes`,
      isExplicit: false,
    };
  }

  const fallbackOptions = dedupeSizeOptions(chart.defaultSelected, 6);
  const fallbackPrimary = fallbackOptions[0] || 'Standard Pack';
  return {
    primaryUnit: fallbackPrimary,
    options: fallbackOptions,
    reason: `Default ${chart.title} sizes`,
    isExplicit: false,
  };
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
