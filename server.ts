import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_CATEGORY_IDS = [
  'health-personal-care',
  'food-beverages',
  'home-kitchen',
  'beauty-grooming',
  'baby-kids',
  'stationery-office',
  'electronic-accessories',
  'fashion-accessories',
  'sports-fitness',
  'pet-care',
] as const;

type ValidCategoryId = (typeof VALID_CATEGORY_IDS)[number];

const CATEGORY_SET = new Set<string>(VALID_CATEGORY_IDS);

const CATEGORY_DESCRIPTIONS: Record<ValidCategoryId, string> = {
  'health-personal-care': 'Health & Personal Care (body wash, hygiene, oral care, vitamins, wellness)',
  'food-beverages': 'Food & Beverages (pantry staples, coffee, tea, snacks, cooking oils, dry goods)',
  'home-kitchen': 'Home & Kitchen (cookware, storage containers, utensils, flasks, home essentials)',
  'beauty-grooming': 'Beauty & Grooming (skincare serums, SPF, makeup, hair oils, beard grooming, fragrance)',
  'baby-kids': 'Baby & Kids (diapers, infant feeding, baby wipes, gentle baby skincare, toddler gear)',
  'stationery-office': 'Stationery & Office (notebooks, journals, pens, desk organizers, study supplies)',
  'electronic-accessories': 'Electronic Accessories (chargers, USB-C cables, earbuds, power banks, stands)',
  'fashion-accessories': 'Fashion & Accessories (sunglasses, watches, wallets, bags, apparel)',
  'sports-fitness': 'Sports & Fitness (yoga mats, dumbbells, shakers, resistance bands, workout gear)',
  'pet-care': 'Pet Care (dog/cat food, kibble, treats, pet bowls, leashes, pet grooming)',
};

const RECOGNITION_SCHEMA = {
  type: 'object',
  properties: {
    categoryId: {
      type: 'string',
      description: `Must be exactly one of: ${VALID_CATEGORY_IDS.join(', ')}`,
    },
    suggestedName: {
      type: 'string',
      description: 'Concise, clear e-commerce product title (3 to 80 chars)',
    },
    suggestedDescription: {
      type: 'string',
      description: 'Helpful 1-2 sentence storefront description mentioning key material/use.',
    },
    suggestedUnitLabel: {
      type: 'string',
      description: 'Appropriate pack size, weight, volume, wattage, or size label (e.g. 250 ml, 2 kg, 65W, A5, Free Size).',
    },
    suggestedMrp: {
      type: 'integer',
      description: 'Realistic Indian Rupee (INR) before-discount MRP integer between 99 and 25000.',
    },
    suggestedPrice: {
      type: 'integer',
      description: 'Realistic Indian Rupee (INR) selling price integer <= suggestedMrp.',
    },
    confidence: {
      type: 'string',
      description: 'high, medium, or low',
    },
    matchedReason: {
      type: 'string',
      description: 'Short 1-sentence reason explaining what was recognized from the image or name.',
    },
  },
  required: [
    'categoryId',
    'suggestedName',
    'suggestedDescription',
    'suggestedUnitLabel',
    'suggestedMrp',
    'suggestedPrice',
    'confidence',
    'matchedReason',
  ],
};

function normalizeCategoryId(raw: string | undefined): ValidCategoryId {
  const clean = (raw || '').trim().toLowerCase();
  if (CATEGORY_SET.has(clean)) return clean as ValidCategoryId;
  for (const id of VALID_CATEGORY_IDS) {
    if (clean.includes(id)) return id;
  }
  return 'health-personal-care';
}

function parseImageDataUrl(rawUrl: unknown): { mimeType: string; base64: string } | null {
  if (typeof rawUrl !== 'string') return null;
  const match = rawUrl
    .trim()
    .match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64 = match[2];
  if (base64.length > 3_000_000) {
    throw new Error('Uploaded image payload exceeds size limit for recognition.');
  }
  return { mimeType: rawMime, base64 };
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '4mb' }));

  app.post('/api/recognize-product', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 140) : '';
      const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 140) : '';
      const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim().slice(0, 500) : '';
      const parsedImage = parseImageDataUrl(body.imageDataUrl);

      if (!name && !fileName && !parsedImage && !imageUrl) {
        return res.status(400).json({
          error: 'Provide a product name or upload a product image before running recognition.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const categoryGuide = VALID_CATEGORY_IDS.map(
        (id) => `- "${id}": ${CATEGORY_DESCRIPTIONS[id]}`
      ).join('\n');

      const contextLines = [
        name ? `Seller product name: "${name}"` : null,
        fileName ? `Image filename: "${fileName}"` : null,
        imageUrl && !imageUrl.startsWith('data:') ? `Image URL: "${imageUrl}"` : null,
      ]
        .filter(Boolean)
        .join('\n');

      const promptText = [
        'Analyze this e-commerce product from the provided image and/or text details.',
        'Classify it into the single best categoryId from the 10 allowed store departments below:',
        categoryGuide,
        '',
        contextLines || 'Identify the product directly from the attached image.',
        '',
        'Return concise Indian D2C retail metadata (INR integer prices, standard metric/size unit label).',
      ].join('\n');

      const inputParts: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [];

      if (parsedImage) {
        inputParts.push({
          type: 'image',
          mime_type: parsedImage.mimeType,
          data: parsedImage.base64,
        });
      }
      inputParts.push({ type: 'text', text: promptText });

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction:
          'You are a precise e-commerce catalog merchandiser for an Indian retail store. Output strictly valid JSON matching the requested schema.',
        input: inputParts,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RECOGNITION_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Recognition returned an empty response. Please retry or adjust the photo/name.',
        });
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const categoryId = normalizeCategoryId(
        typeof parsed.categoryId === 'string' ? parsed.categoryId : undefined
      );
      const rawPrice = Math.max(49, Math.min(1000000, Math.round(Number(parsed.suggestedPrice) || 499)));
      const rawMrp = Math.max(
        rawPrice,
        Math.min(1000000, Math.round(Number(parsed.suggestedMrp) || Math.round(rawPrice * 1.25)))
      );

      const confidenceRaw = typeof parsed.confidence === 'string' ? parsed.confidence.toLowerCase() : 'medium';
      const confidence =
        confidenceRaw === 'high' || confidenceRaw === 'low' ? confidenceRaw : 'medium';

      return res.json({
        categoryId,
        suggestedName:
          typeof parsed.suggestedName === 'string' && parsed.suggestedName.trim()
            ? parsed.suggestedName.trim().slice(0, 120)
            : name || 'Curated Store Item',
        suggestedDescription:
          typeof parsed.suggestedDescription === 'string' && parsed.suggestedDescription.trim()
            ? parsed.suggestedDescription.trim().slice(0, 500)
            : 'Factory-sealed everyday product curated for direct delivery.',
        suggestedUnitLabel:
          typeof parsed.suggestedUnitLabel === 'string' && parsed.suggestedUnitLabel.trim()
            ? parsed.suggestedUnitLabel.trim().slice(0, 40)
            : 'Standard',
        suggestedMrp: rawMrp,
        suggestedPrice: rawPrice,
        confidence,
        matchedReason:
          typeof parsed.matchedReason === 'string' && parsed.matchedReason.trim()
            ? parsed.matchedReason.trim().slice(0, 200)
            : 'Matched against store department specifications.',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to recognize product right now.';
      return res.status(502).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = isProd ? Number(process.env.PORT || 3000) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`KOVA Direct server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
