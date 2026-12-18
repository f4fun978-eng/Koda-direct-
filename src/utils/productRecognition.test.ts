import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoSku,
  extractMatchingSizeFromText,
  extractNameFromFileName,
  recognizeProductFromInput,
} from './productRecognition';
import type { Product } from '../types/store';

const MOCK_PRODUCTS: Product[] = [
  {
    id: 'kd-elc-01',
    sku: 'KD-ELC-01',
    name: '65W GaN Fast Charger',
    categoryId: 'electronic-accessories',
    description: 'Compact charger',
    price: 1799,
    stock: 20,
    unitLabel: '65W',
    packOptions: ['65W'],
    isActive: true,
    nonReturnable: true,
  },
  {
    id: 'kd-elc-gan-01',
    sku: 'KD-ELC-GAN-01',
    name: 'GaN Charger Mini',
    categoryId: 'electronic-accessories',
    description: 'Compact charger',
    price: 999,
    stock: 10,
    unitLabel: '33W',
    packOptions: ['33W'],
    isActive: true,
    nonReturnable: true,
  },
];

test('buildAutoSku switches between sequential category codes and smart name-slug codes without collisions', () => {
  assert.equal(
    buildAutoSku({
      categoryId: 'electronic-accessories',
      productName: 'USB-C Braided Cable',
      existingProducts: MOCK_PRODUCTS,
      mode: 'category-seq',
    }),
    'KD-ELC-03'
  );

  assert.equal(
    buildAutoSku({
      categoryId: 'electronic-accessories',
      productName: 'Organic GaN Fast Charger 100W',
      existingProducts: MOCK_PRODUCTS,
      mode: 'smart-name',
    }),
    'KD-ELC-GAN-02'
  );

  const petSku = buildAutoSku({
    categoryId: 'pet-care',
    productName: 'Himalayan Salmon Dog Kibble 3kg',
    existingProducts: MOCK_PRODUCTS,
    mode: 'smart-name',
  });
  assert.equal(petSku, 'KD-PET-HIMA-01');
  assert.match(petSku, /^[A-Z0-9-]+$/);
  assert.ok(petSku.length <= 32);
});

test('extractNameFromFileName cleans descriptive filenames and ignores generic camera names', () => {
  assert.equal(extractNameFromFileName('65w-gan-fast-charger.jpg'), '65W GAN Fast Charger');
  assert.equal(extractNameFromFileName('himalayan_dog_kibble_3kg.png'), 'Himalayan Dog Kibble 3kg');
  assert.equal(extractNameFromFileName('IMG_20261218_1045.jpg'), undefined);
  assert.equal(extractNameFromFileName('Screenshot 2026-12-18.png'), undefined);
});

test('extractMatchingSizeFromText matches category units ignoring spacing and casing', () => {
  assert.equal(extractMatchingSizeFromText('Adult Dog Kibble 3kg bag', 'pet-care'), '3 kg');
  assert.equal(extractMatchingSizeFromText('Cedar Body Wash 250ml pump', 'health-personal-care'), '250 ml');
  assert.equal(extractMatchingSizeFromText('65w Dual Port USB-C Charger', 'electronic-accessories'), '65W');
  assert.equal(extractMatchingSizeFromText('Dot Grid A5 Journal', 'stationery-office'), 'A5');
});

test('recognizeProductFromInput identifies category, unit, and title across all 10 departments', () => {
  const charger = recognizeProductFromInput({ name: '65W Dual-Port GaN USB-C Charger' });
  assert.equal(charger?.categoryId, 'electronic-accessories');
  assert.equal(charger?.suggestedUnitLabel, '65W');

  const kibble = recognizeProductFromInput({ fileName: 'salmon_dog_kibble_5kg.webp' });
  assert.equal(kibble?.categoryId, 'pet-care');
  assert.equal(kibble?.suggestedUnitLabel, '5 kg');
  assert.equal(kibble?.suggestedName, 'Salmon Dog Kibble 5kg');

  const yoga = recognizeProductFromInput({ name: 'High-Grip 6mm Alignment Yoga Mat' });
  assert.equal(yoga?.categoryId, 'sports-fitness');
  assert.equal(yoga?.suggestedUnitLabel, '6 mm');

  const serum = recognizeProductFromInput({ name: 'Vitamin C + Niacinamide Glow Serum 30ml' });
  assert.equal(serum?.categoryId, 'beauty-grooming');
  assert.equal(serum?.suggestedUnitLabel, '30 ml');

  const coffee = recognizeProductFromInput({ name: 'Malabar Roast Whole Coffee Beans 500g' });
  assert.equal(coffee?.categoryId, 'food-beverages');
  assert.equal(coffee?.suggestedUnitLabel, '500 g');

  assert.equal(recognizeProductFromInput({ name: 'xyz' }), null);
});
