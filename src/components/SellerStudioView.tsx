import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  LogOut,
  MessageCircle,
  Moon,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Upload,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CategoryId,
  OrderRecord,
  OrderStatus,
  Product,
  StoreSettings,
} from '../types/store';
import {
  CATEGORY_SKU_CODE,
  DEPARTMENTS,
  DEPARTMENT_IMAGES,
  getCategorySizeChart,
  getDepartmentById,
} from '../data/catalog';
import {
  MAX_PRODUCT_IMAGES,
  calculateDiscount,
  computeSellerMetrics,
  extractFriendlyErrorMessage,
  formatInr,
  isSafeImageUrl,
  validateProductMutation,
} from '../utils/storeLogic';
import {
  buildAutoSku,
  buildSmartSizeOptions,
  extractMatchingSizeFromText,
  recognizeProductFromInput,
  type AiProductRecognitionResult,
  type SkuFormatMode,
} from '../utils/productRecognition';
import { compressProductImageFile } from '../utils/imageUpload';
import { extractWhatsAppPhone } from '../utils/support';
import { ImageEditorModal } from './ImageEditorModal';
import { StoreCustomizerSection } from './StoreCustomizerSection';
import { SellerToolkitPanel } from './SellerToolkitPanel';

interface SellerStudioViewProps {
  products: Product[];
  orders: OrderRecord[];
  storeSettings: StoreSettings;
  user: User | null;
  isAdmin: boolean;
  theme: 'light' | 'dark';
  initialCategory?: CategoryId;
  onToggleTheme: () => void;
  onBackToStore: () => void;
  onSignOut: () => Promise<void>;
  onUpdateProduct: (product: Product) => Promise<void>;
  onAddProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onUpdateOrderStatus: (order: OrderRecord, status: OrderStatus) => Promise<void>;
  onDeleteOrder: (order: OrderRecord) => Promise<void>;
  onSaveStoreSettings: (settings: StoreSettings) => Promise<void>;
  onPreviewProduct?: (product: Product) => void;
}

const ORDER_STATUSES: OrderStatus[] = ['confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];

export function SellerStudioView({
  products,
  orders,
  storeSettings,
  user,
  isAdmin,
  theme,
  initialCategory,
  onToggleTheme,
  onBackToStore,
  onSignOut,
  onUpdateProduct,
  onAddProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onDeleteOrder,
  onSaveStoreSettings,
  onPreviewProduct,
}: SellerStudioViewProps) {
  const [tab, setTab] = useState<'inventory' | 'orders' | 'create' | 'design' | 'tools'>(
    initialCategory || products.length === 0 ? 'create' : 'inventory'
  );
  const [filterCat, setFilterCat] = useState<CategoryId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [lastPublishedId, setLastPublishedId] = useState<string | null>(null);
  const [draftOriginalPrice, setDraftOriginalPrice] = useState('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftStock, setDraftStock] = useState('');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [quickWhatsApp, setQuickWhatsApp] = useState(storeSettings.supportContact || '');
  const [editingQuickWhatsApp, setEditingQuickWhatsApp] = useState(false);
  const [savingQuickWhatsApp, setSavingQuickWhatsApp] = useState(false);
  const savedWhatsAppPhone = extractWhatsAppPhone(storeSettings.supportContact);

  useEffect(() => {
    setQuickWhatsApp(storeSettings.supportContact || '');
  }, [storeSettings.supportContact]);

  const handleSaveQuickWhatsApp = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setStatusFeedback(null);
    const cleaned = quickWhatsApp.trim().slice(0, 100);
    const phone = extractWhatsAppPhone(cleaned);
    if (!phone) {
      setActionError('Enter a valid 10-digit WhatsApp number (for example, +91 98765 43210).');
      return;
    }
    setSavingQuickWhatsApp(true);
    try {
      await onSaveStoreSettings({ ...storeSettings, supportContact: cleaned });
      setEditingQuickWhatsApp(false);
      setStatusFeedback(`WhatsApp inquiry chat enabled (+${phone}).`);
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, 'Could not save WhatsApp number.'));
    } finally {
      setSavingQuickWhatsApp(false);
    }
  };

  // Add Product form state with automatic category/name-driven SKU, recognition & INR pricing
  const defaultCat: CategoryId = initialCategory || 'health-personal-care';
  const [newCat, setNewCat] = useState<CategoryId>(defaultCat);
  const [isCategoryManual, setIsCategoryManual] = useState<boolean>(Boolean(initialCategory));
  const [skuMode, setSkuMode] = useState<SkuFormatMode>('category-seq');
  const [isSkuManual, setIsSkuManual] = useState(false);
  const [newSku, setNewSku] = useState(() =>
    buildAutoSku({ categoryId: defaultCat, existingProducts: products, mode: 'category-seq' })
  );
  const [newName, setNewName] = useState('');
  const [selectedSizes, setSelectedSizes] = useState<string[]>(
    () => [...getCategorySizeChart(defaultCat).defaultSelected]
  );
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [showSizeGuide, setShowSizeGuide] = useState(true);
  const [newUnit, setNewUnit] = useState(
    () => getCategorySizeChart(defaultCat).defaultSelected[0] || 'Standard Pack'
  );
  const [isUnitManual, setIsUnitManual] = useState(false);
  const [isSizesManual, setIsSizesManual] = useState(false);
  const [autoSizeNotice, setAutoSizeNotice] = useState<string | null>(null);
  const [newDesc, setNewDesc] = useState('');
  const [newOriginalPrice, setNewOriginalPrice] = useState('599');
  const [newPrice, setNewPrice] = useState('449');
  const [newStock, setNewStock] = useState('50');

  // Product recognition & multi-photo gallery state (1 to 5 images)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdxRef = useRef<number | null>(null);
  const [galleryItems, setGalleryItems] = useState<
    Array<{ id: string; url: string; meta: string; fileName?: string }>
  >([]);
  const [editingGalleryIdx, setEditingGalleryIdx] = useState<number | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const uploadedPhotoUrl = galleryItems[0]?.url ?? null;
  const uploadedFileName = galleryItems[0]?.fileName ?? null;
  const [autoRecognizeEnabled, setAutoRecognizeEnabled] = useState(true);
  const [recognizingAi, setRecognizingAi] = useState(false);
  const [recognitionBanner, setRecognitionBanner] = useState<{
    source: 'instant' | 'ai';
    title: string;
    detail: string;
  } | null>(null);
  const [recognitionError, setRecognitionError] = useState<string | null>(null);

  const [createError, setCreateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Sync incoming quick-add category ONLY when initialCategory changes (not on product mutations)
  useEffect(() => {
    if (initialCategory) {
      const smart = buildSmartSizeOptions({
        name: newName,
        description: newDesc,
        categoryId: initialCategory,
      });
      setNewCat(initialCategory);
      setIsCategoryManual(true);
      setIsSkuManual(false);
      setIsSizesManual(false);
      setSelectedSizes(smart.options);
      setCustomSizeInput('');
      setIsUnitManual(false);
      setNewUnit(smart.primaryUnit);
      setAutoSizeNotice(`Auto-set: ${smart.primaryUnit} · ${smart.options.join(', ')}`);
      setTab('create');
    }
  }, [initialCategory]);

  // Automatically update SKU whenever category, product name (in smart-name mode), skuMode, or catalog changes
  useEffect(() => {
    if (!isSkuManual) {
      setNewSku(
        buildAutoSku({
          categoryId: newCat,
          productName: newName,
          existingProducts: products,
          mode: skuMode,
        })
      );
    }
  }, [newCat, newName, products, skuMode, isSkuManual]);

  const metrics = computeSellerMetrics(products, orders);
  const selectedDept = getDepartmentById(newCat);
  const activeSizeChart = getCategorySizeChart(newCat);

  const filteredProducts = products.filter((p) => {
    if (filterCat !== 'all' && p.categoryId !== filterCat) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
  });

  const applySmartSizesForText = (
    nameVal: string,
    descVal: string,
    catVal: CategoryId,
    options?: { force?: boolean; preferredUnit?: string }
  ) => {
    if (!options?.force && (!autoRecognizeEnabled || isSizesManual)) return;
    const smart = buildSmartSizeOptions({
      name: options?.preferredUnit ? `${options.preferredUnit} ${nameVal}` : nameVal,
      description: descVal,
      categoryId: catVal,
    });
    const finalPrimary = options?.preferredUnit?.trim() || smart.primaryUnit;
    const finalOptions = [
      finalPrimary,
      ...smart.options.filter((s) => s.toLowerCase().replace(/\s+/g, '') !== finalPrimary.toLowerCase().replace(/\s+/g, '')),
    ].slice(0, 6);
    setSelectedSizes(finalOptions);
    if (options?.force || !isUnitManual) {
      setNewUnit(finalPrimary);
    }
    setAutoSizeNotice(`${smart.reason} · ${finalOptions.join(', ')}`);
  };

  const applyCategoryDefaults = (
    cat: CategoryId,
    options?: { hintText?: string; descText?: string; keepName?: boolean; preferredUnit?: string; forceSizes?: boolean }
  ) => {
    const smart = buildSmartSizeOptions({
      name: options?.preferredUnit
        ? `${options.preferredUnit} ${options?.hintText || newName}`
        : options?.hintText ?? newName,
      description: options?.descText ?? newDesc,
      categoryId: cat,
    });
    const primaryUnit = options?.preferredUnit?.trim() || smart.primaryUnit;
    const nextSizes = [
      primaryUnit,
      ...smart.options.filter((s) => s.toLowerCase().replace(/\s+/g, '') !== primaryUnit.toLowerCase().replace(/\s+/g, '')),
    ].slice(0, 6);

    setNewCat(cat);
    if (options?.forceSizes || !isSizesManual) {
      setSelectedSizes(nextSizes);
      setAutoSizeNotice(`${smart.reason} · ${nextSizes.join(', ')}`);
    }
    setCustomSizeInput('');
    if (options?.forceSizes || !isUnitManual) {
      setNewUnit(primaryUnit);
    }
    if (!isSkuManual) {
      setNewSku(
        buildAutoSku({
          categoryId: cat,
          productName: newName,
          existingProducts: products,
          mode: skuMode,
        })
      );
    }
  };

  const handleCategoryChange = (cat: CategoryId) => {
    setIsCategoryManual(true);
    setIsSkuManual(false);
    setIsUnitManual(false);
    setIsSizesManual(false);
    applyCategoryDefaults(cat, { hintText: newName, descText: newDesc, forceSizes: true });
    setNewSku(
      buildAutoSku({
        categoryId: cat,
        productName: newName,
        existingProducts: products,
        mode: skuMode,
      })
    );
  };

  const runInstantTextRecognition = (input: {
    name?: string;
    fileName?: string;
    imageUrl?: string;
  }) => {
    if (!autoRecognizeEnabled || isCategoryManual) return;
    const match = recognizeProductFromInput(input);
    if (!match) return;

    const hintText = [input.name, input.fileName, input.imageUrl].filter(Boolean).join(' ');
    const smart = buildSmartSizeOptions({
      name: hintText,
      description: newDesc,
      categoryId: match.categoryId,
    });
    applyCategoryDefaults(match.categoryId, {
      hintText,
      descText: newDesc,
      preferredUnit: smart.isExplicit ? smart.primaryUnit : match.suggestedUnitLabel || smart.primaryUnit,
      forceSizes: !isSizesManual,
    });
    if (!input.name?.trim() && match.suggestedName) {
      setNewName(match.suggestedName);
    }
    setRecognitionError(null);
    setRecognitionBanner({
      source: 'instant',
      title: `Auto-matched ${match.categoryName}`,
      detail: `Detected ${match.matchedKeywords.join(', ')} (${match.source}) · SKU set to ${buildAutoSku({
        categoryId: match.categoryId,
        productName: input.name || match.suggestedName || '',
        existingProducts: products,
        mode: skuMode,
      })}`,
    });
  };

  const handleNameChange = (nextName: string) => {
    setNewName(nextName);
    const match = autoRecognizeEnabled && !isCategoryManual
      ? recognizeProductFromInput({
          name: nextName,
          fileName: uploadedFileName ?? undefined,
          imageUrl: imageUrlInput,
        })
      : null;
    if (match) {
      runInstantTextRecognition({
        name: nextName,
        fileName: uploadedFileName ?? undefined,
        imageUrl: imageUrlInput,
      });
    } else {
      applySmartSizesForText(nextName, newDesc, newCat);
    }
  };

  const runAiRecognition = async (overrides?: {
    imageDataUrl?: string;
    fileName?: string;
    name?: string;
    imageUrl?: string;
    explicit?: boolean;
  }) => {
    const activeDataUrl = overrides?.imageDataUrl ?? uploadedPhotoUrl ?? undefined;
    const activeFileName = overrides?.fileName ?? uploadedFileName ?? undefined;
    const activeName = overrides?.name ?? newName;
    const activeUrl = overrides?.imageUrl ?? imageUrlInput.trim();

    if (!activeDataUrl && !activeName.trim() && !activeFileName && !activeUrl) {
      setRecognitionError('Enter a product name or upload a product image first.');
      return;
    }

    setRecognizingAi(true);
    setRecognitionError(null);
    try {
      const idToken = user ? await user.getIdToken() : '';
      const response = await fetch('/api/recognize-product', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          name: activeName.trim() || undefined,
          fileName: activeFileName || undefined,
          imageDataUrl: activeDataUrl,
          imageUrl: activeUrl || undefined,
        }),
      });
      const payload = (await response.json()) as Partial<AiProductRecognitionResult> & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Could not recognize product.');
      }

      if (payload.categoryId) {
        const resolvedName =
          (!activeName.trim() || overrides?.explicit) && payload.suggestedName
            ? payload.suggestedName
            : activeName;
        if (!activeName.trim() && payload.suggestedName) {
          setNewName(payload.suggestedName);
        }
        if ((!newDesc.trim() || overrides?.explicit) && payload.suggestedDescription) {
          setNewDesc(payload.suggestedDescription);
        }

        const matchedChartSize = extractMatchingSizeFromText(
          `${payload.suggestedUnitLabel || ''} ${resolvedName}`,
          payload.categoryId
        );
        const unitToUse = matchedChartSize || payload.suggestedUnitLabel;

        setIsCategoryManual(false);
        setIsUnitManual(false);
        applyCategoryDefaults(payload.categoryId, {
          hintText: `${resolvedName} ${unitToUse || ''}`,
          preferredUnit: unitToUse,
        });

        if (!isSkuManual) {
          setNewSku(
            buildAutoSku({
              categoryId: payload.categoryId,
              productName: resolvedName,
              existingProducts: products,
              mode: skuMode,
            })
          );
        }

        const isDefaultPricing =
          (newOriginalPrice === '599' && newPrice === '449') ||
          (!newOriginalPrice.trim() && !newPrice.trim());
        if ((isDefaultPricing || overrides?.explicit) && payload.suggestedPrice) {
          setNewPrice(String(payload.suggestedPrice));
          setNewOriginalPrice(
            String(payload.suggestedMrp && payload.suggestedMrp > payload.suggestedPrice
              ? payload.suggestedMrp
              : Math.round(payload.suggestedPrice * 1.25))
          );
        }

        const deptName = getDepartmentById(payload.categoryId).name;
        setRecognitionBanner({
          source: 'ai',
          title: `Recognized: ${deptName} (${payload.confidence || 'high'} confidence)`,
          detail: payload.matchedReason || 'Category, SKU, size options, and metadata populated automatically.',
        });
      }
    } catch (err) {
      setRecognitionError(
        err instanceof Error ? err.message : 'Unable to run image/name recognition.'
      );
    } finally {
      setRecognizingAi(false);
    }
  };

  const handleToggleSizeOption = (sizeLabel: string) => {
    setIsSizesManual(true);
    setAutoSizeNotice(null);
    setSelectedSizes((prev) => {
      const exists = prev.includes(sizeLabel);
      let next: string[];
      if (exists) {
        if (prev.length <= 1) return prev; // Keep at least 1 size selected
        next = prev.filter((s) => s !== sizeLabel);
      } else {
        if (prev.length >= 10) return prev;
        next = [...prev, sizeLabel];
      }
      if (!isUnitManual && next[0]) {
        setNewUnit(next[0]);
      }
      return next;
    });
  };

  const handleAddCustomSize = () => {
    const clean = customSizeInput.trim().slice(0, 40);
    if (!clean) return;
    setIsSizesManual(true);
    setAutoSizeNotice(null);
    setSelectedSizes((prev) => {
      if (prev.some((s) => s.toLowerCase() === clean.toLowerCase()) || prev.length >= 10) {
        return prev;
      }
      const next = [...prev, clean];
      if (!isUnitManual && next.length === 1) {
        setNewUnit(next[0]);
      }
      return next;
    });
    setCustomSizeInput('');
  };

  const handleApplyAutoSizes = () => {
    setIsSizesManual(false);
    setIsUnitManual(false);
    applySmartSizesForText(newName, newDesc, newCat, { force: true });
  };

  const handleResetAutoSku = () => {
    setIsSkuManual(false);
    setNewSku(
      buildAutoSku({
        categoryId: newCat,
        productName: newName,
        existingProducts: products,
        mode: skuMode,
      })
    );
  };

  const handleToggleSkuMode = (nextMode: SkuFormatMode) => {
    setSkuMode(nextMode);
    setIsSkuManual(false);
    setNewSku(
      buildAutoSku({
        categoryId: newCat,
        productName: newName,
        existingProducts: products,
        mode: nextMode,
      })
    );
  };

  const processPhotoFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files);
    if (fileArr.length === 0) return;

    const remaining = MAX_PRODUCT_IMAGES - galleryItems.length;
    if (remaining <= 0) {
      setPhotoError(`Maximum ${MAX_PRODUCT_IMAGES} images allowed. Remove or replace an existing image first.`);
      return;
    }

    const toProcess = fileArr.slice(0, remaining);
    setPhotoError(
      fileArr.length > remaining
        ? `Added the first ${remaining} photo${remaining === 1 ? '' : 's'} (max ${MAX_PRODUCT_IMAGES} per product).`
        : null
    );
    setRecognitionError(null);
    setUploadingPhoto(true);
    try {
      const added: Array<{ id: string; url: string; meta: string; fileName?: string }> = [];
      for (const file of toProcess) {
        const compressed = await compressProductImageFile(file);
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: compressed.dataUrl,
          meta: `${compressed.sizeKb} KB · ${compressed.width}×${compressed.height}`,
          fileName: file.name,
        });
      }
      const hadNone = galleryItems.length === 0;
      setGalleryItems((prev) => [...prev, ...added].slice(0, MAX_PRODUCT_IMAGES));
      setImageUrlInput('');
      if (hadNone && added[0]) {
        runInstantTextRecognition({ name: newName, fileName: added[0].fileName });
        if (autoRecognizeEnabled) {
          void runAiRecognition({
            imageDataUrl: added[0].url,
            fileName: added[0].fileName,
            name: newName,
          });
        }
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReplacePhotoFile = async (file: File, targetIdx: number) => {
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressProductImageFile(file);
      setGalleryItems((prev) =>
        prev.map((item, idx) =>
          idx === targetIdx
            ? {
                ...item,
                url: compressed.dataUrl,
                meta: `${compressed.sizeKb} KB · ${compressed.width}×${compressed.height}`,
                fileName: file.name,
              }
            : item
        )
      );
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to replace image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processPhotoFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleReplaceFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetIdx = replaceTargetIdxRef.current;
    replaceTargetIdxRef.current = null;
    if (file && targetIdx !== null) {
      void handleReplacePhotoFile(file, targetIdx);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processPhotoFiles(e.dataTransfer.files);
    }
  };

  const handleAddImageUrl = () => {
    const clean = imageUrlInput.trim();
    if (!clean) return;
    if (galleryItems.length >= MAX_PRODUCT_IMAGES) {
      setPhotoError(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per product.`);
      return;
    }
    if (!isSafeImageUrl(clean)) {
      setPhotoError('Enter a valid https:// image URL (JPG, PNG, or WebP).');
      return;
    }
    setPhotoError(null);
    const hadNone = galleryItems.length === 0;
    setGalleryItems((prev) =>
      [
        ...prev,
        {
          id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: clean,
          meta: 'External HTTPS URL',
        },
      ].slice(0, MAX_PRODUCT_IMAGES)
    );
    setImageUrlInput('');
    if (hadNone) {
      runInstantTextRecognition({ name: newName, imageUrl: clean });
    }
  };

  const handleRemoveGalleryItem = (index: number) => {
    setGalleryItems((prev) => prev.filter((_, idx) => idx !== index));
    setPhotoError(null);
  };

  const handleMakeCoverImage = (index: number) => {
    if (index <= 0) return;
    setGalleryItems((prev) => {
      if (index >= prev.length) return prev;
      const chosen = prev[index];
      return [chosen, ...prev.slice(0, index), ...prev.slice(index + 1)];
    });
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setDraftOriginalPrice(
      product.originalPrice !== undefined ? String(product.originalPrice) : ''
    );
    setDraftPrice(String(product.price));
    setDraftStock(String(product.stock));
    setStatusFeedback(null);
  };

  const commitEdit = async (product: Product) => {
    const parsedPrice = Number(draftPrice);
    const parsedOriginal =
      draftOriginalPrice.trim() === '' ? undefined : Number(draftOriginalPrice);
    const parsedStock = Math.round(Number(draftStock));
    const validationErr = validateProductMutation({
      sku: product.sku,
      name: product.name,
      description: product.description,
      price: parsedPrice,
      originalPrice: parsedOriginal,
      stock: parsedStock,
    });
    if (validationErr) {
      setStatusFeedback(validationErr);
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      await onUpdateProduct({
        ...product,
        price: parsedPrice,
        originalPrice:
          parsedOriginal !== undefined && parsedOriginal > parsedPrice
            ? parsedOriginal
            : undefined,
        stock: parsedStock,
      });
      setEditingId(null);
      setStatusFeedback(`Updated ${product.name} (${product.sku}).`);
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, `Failed to update ${product.name}.`));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (product: Product) => {
    setActionError(null);
    try {
      await onUpdateProduct({ ...product, isActive: !product.isActive });
      setStatusFeedback(
        `${product.name} is now ${!product.isActive ? 'live on storefront' : 'hidden from storefront'}.`
      );
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, `Failed to update visibility for ${product.name}.`));
    }
  };

  const handleDelete = async (product: Product) => {
    setSaving(true);
    setActionError(null);
    try {
      await onDeleteProduct(product);
      setConfirmDeleteId(null);
      if (lastPublishedId === product.id) {
        setLastPublishedId(null);
      }
      setStatusFeedback(`Deleted ${product.name} (${product.sku}) from storefront.`);
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, `Failed to delete ${product.name}.`));
    } finally {
      setSaving(false);
    }
  };

  const handleOrderStatusChange = async (order: OrderRecord, nextStatus: OrderStatus) => {
    setActionError(null);
    try {
      await onUpdateOrderStatus(order, nextStatus);
      setStatusFeedback(`Order ${order.orderNumber} marked as ${nextStatus}.`);
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, `Could not update status for ${order.orderNumber}.`));
    }
  };

  const handleDeleteOrder = async (order: OrderRecord) => {
    setDeletingOrderId(order.id);
    setActionError(null);
    try {
      await onDeleteOrder(order);
      setConfirmDeleteOrderId(null);
      setStatusFeedback(`Deleted order ${order.orderNumber}.`);
    } catch (err) {
      setActionError(extractFriendlyErrorMessage(err, `Could not delete order ${order.orderNumber}.`));
    } finally {
      setDeletingOrderId(null);
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const parsedPrice = Number(newPrice);
    const parsedOriginal =
      newOriginalPrice.trim() === '' ? undefined : Number(newOriginalPrice);
    const parsedStock = Math.round(Number(newStock));
    const pendingUrl = imageUrlInput.trim();
    const collectedUrls = [
      ...galleryItems.map((g) => g.url),
      ...(pendingUrl && galleryItems.length < MAX_PRODUCT_IMAGES ? [pendingUrl] : []),
    ].slice(0, MAX_PRODUCT_IMAGES);
    const resolvedCustomImage = collectedUrls[0] || undefined;

    const cleanUnit = newUnit.trim();
    const basePackOptions =
      selectedSizes.length > 0 ? selectedSizes : [cleanUnit || 'Standard Pack'];
    const resolvedPackOptions = cleanUnit
      ? [
          cleanUnit,
          ...basePackOptions.filter(
            (s) => s.toLowerCase().replace(/\s+/g, '') !== cleanUnit.toLowerCase().replace(/\s+/g, '')
          ),
        ].slice(0, 10)
      : basePackOptions;

    const err = validateProductMutation({
      sku: newSku,
      name: newName,
      description: newDesc,
      price: parsedPrice,
      originalPrice: parsedOriginal,
      stock: parsedStock,
      imageUrl: resolvedCustomImage,
      images: collectedUrls.length > 0 ? collectedUrls : undefined,
      packOptions: resolvedPackOptions,
    });
    if (err) {
      setCreateError(err);
      return;
    }

    const cleanSku = newSku.trim().toUpperCase();
    if (products.some((p) => p.sku === cleanSku)) {
      setCreateError(`SKU ${cleanSku} already exists in your catalog.`);
      return;
    }

    setSaving(true);
    try {
      const finalCover = resolvedCustomImage || DEPARTMENT_IMAGES[newCat];
      const finalImages = collectedUrls.length > 0 ? collectedUrls : finalCover ? [finalCover] : undefined;
      const created: Product = {
        id: cleanSku.toLowerCase(),
        sku: cleanSku,
        name: newName.trim(),
        categoryId: newCat,
        description: newDesc.trim(),
        price: parsedPrice,
        originalPrice:
          parsedOriginal !== undefined && parsedOriginal > parsedPrice
            ? parsedOriginal
            : undefined,
        stock: parsedStock,
        unitLabel: newUnit.trim() || resolvedPackOptions[0] || 'Standard Pack',
        packOptions: resolvedPackOptions,
        isActive: true,
        nonReturnable: true,
        image: finalCover,
        images: finalImages,
      };
      await onAddProduct(created);
      const nextChart = getCategorySizeChart(newCat);
      const nextCatalog = [created, ...products];
      setIsCategoryManual(false);
      setIsSkuManual(false);
      setNewSku(
        buildAutoSku({
          categoryId: newCat,
          productName: '',
          existingProducts: nextCatalog,
          mode: skuMode,
        })
      );
      setNewName('');
      setNewDesc('');
      setSelectedSizes([...nextChart.defaultSelected]);
      setCustomSizeInput('');
      setIsUnitManual(false);
      setIsSizesManual(false);
      setAutoSizeNotice(null);
      setNewUnit(nextChart.defaultSelected[0] || 'Standard Pack');
      setGalleryItems([]);
      setEditingGalleryIdx(null);
      setImageUrlInput('');
      setPhotoError(null);
      setRecognitionBanner(null);
      setRecognitionError(null);
      setLastPublishedId(created.id);
      setStatusFeedback(`Published ${created.name} (${created.sku}) under ${getDepartmentById(newCat).name}.`);
      setTab('inventory');
    } catch (err) {
      setCreateError(extractFriendlyErrorMessage(err, 'Could not publish product. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const liveOriginalNum = newOriginalPrice.trim() === '' ? NaN : Number(newOriginalPrice);
  const liveSellingNum = newPrice.trim() === '' ? NaN : Number(newPrice);
  const liveDiscount = calculateDiscount(
    Number.isFinite(liveOriginalNum) ? liveOriginalNum : undefined,
    Number.isFinite(liveSellingNum) ? liveSellingNum : undefined
  );
  const isMrpLowerThanSelling =
    Number.isFinite(liveOriginalNum) &&
    Number.isFinite(liveSellingNum) &&
    liveOriginalNum > 0 &&
    liveSellingNum > 0 &&
    liveOriginalNum < liveSellingNum;

  const rawPreviewSrc = uploadedPhotoUrl || imageUrlInput.trim() || null;
  const previewImageSrc = rawPreviewSrc && isSafeImageUrl(rawPreviewSrc) ? rawPreviewSrc : null;

  return (
    <div
      data-testid="seller-portal-shell"
      className="kova-seller-bg min-h-screen pb-20 text-[#181411] dark:text-[#F4EFE6] md:pb-0"
    >
      {/* Dedicated Standalone Seller Portal Header (Separate from Customer Storefront) */}
      <header className="sticky top-0 z-40 border-b border-[#DDD6CA] bg-[#FFFEFA]/95 dark:border-[#2B2723] dark:bg-[#171513]/95">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-display text-lg font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6] whitespace-nowrap">
              {storeSettings.storeName} Seller Console
            </span>
            <span className="hidden text-xs text-[#615850] dark:text-[#A39A90] sm:inline">
              · Private Owner Portal
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#CEC5B6] bg-[#F5F1E9] text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:hover:border-[#F4EFE6]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6] dark:hover:border-[#F4EFE6] whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>View Storefront</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                aria-label="Sign out of Seller Console"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#181411] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#C2412D] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[#E05A43] dark:hover:text-white whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-8">
        {/* Dedicated Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24 space-y-5 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 dark:border-[#2B2723] dark:bg-[#191715]">
            <div className="border-b border-[#EAE2D6] pb-4 dark:border-[#2B2723]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
                <Shield className="h-4 w-4" />
                <span>{isAdmin ? 'Verified Store Owner' : 'Local Preview'}</span>
              </div>
              {user?.email && (
                <p className="mt-1 truncate font-mono text-xs text-[#615850] dark:text-[#A39A90]">
                  {user.email}
                </p>
              )}
            </div>

            <nav aria-label="Seller workspace navigation" className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setTab('create')}
                className={`flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                  tab === 'create'
                    ? 'bg-[#C2412D] text-white'
                    : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#C4BCB2] dark:hover:bg-[#24201C] dark:hover:text-white'
                }`}
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('inventory')}
                className={`flex h-11 items-center justify-between rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                  tab === 'inventory'
                    ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                    : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#C4BCB2] dark:hover:bg-[#24201C] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Package className="h-4 w-4" />
                  <span>Products</span>
                </span>
                <span className="font-mono text-xs tabular-nums opacity-75">{products.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`flex h-11 items-center justify-between rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                  tab === 'orders'
                    ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                    : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#C4BCB2] dark:hover:bg-[#24201C] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ShoppingBag className="h-4 w-4" />
                  <span>Orders</span>
                </span>
                <span className="font-mono text-xs tabular-nums opacity-75">{orders.length}</span>
              </button>

              <button
                type="button"
                data-testid="seller-nav-store-design"
                onClick={() => setTab('design')}
                className={`flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                  tab === 'design'
                    ? 'bg-[#2F4F44] text-white'
                    : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#C4BCB2] dark:hover:bg-[#24201C] dark:hover:text-white'
                }`}
              >
                <Palette className="h-4 w-4" />
                <span>Store Design</span>
              </button>

              <button
                type="button"
                data-testid="seller-nav-toolkit"
                onClick={() => setTab('tools')}
                className={`flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                  tab === 'tools'
                    ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                    : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#C4BCB2] dark:hover:bg-[#24201C] dark:hover:text-white'
                }`}
              >
                <Wrench className="h-4 w-4" />
                <span>Free Toolkit</span>
              </button>
            </nav>

            <div className="border-t border-[#EAE2D6] pt-4 text-xs text-[#615850] dark:border-[#2B2723] dark:text-[#A39A90]">
              <p className="font-semibold text-[#181411] dark:text-[#F4EFE6]">Category SKU Map</p>
              <div className="mt-2 grid grid-cols-2 gap-1 font-mono text-[11px]">
                {DEPARTMENTS.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded bg-[#F5F1E9] px-1.5 py-0.5 dark:bg-[#221F1C]">
                    <span className="truncate">{d.shortName.split(' ')[0]}</span>
                    <span className="font-semibold text-[#C2412D] dark:text-[#E86D57]">
                      {CATEGORY_SKU_CODE[d.id]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Seller Workspace Column */}
        <main className="lg:col-span-9">
          {/* 4-Metric KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-4 dark:border-[#2B2723] dark:bg-[#191715]">
              <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">Active Products</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                {metrics.activeCount} / {metrics.totalSkus}
              </p>
            </div>
            <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-4 dark:border-[#2B2723] dark:bg-[#191715]">
              <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">Stock Units</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                {metrics.totalInventoryUnits.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-4 dark:border-[#2B2723] dark:bg-[#191715]">
              <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">Orders</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                {metrics.orderCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-4 dark:border-[#2B2723] dark:bg-[#191715]">
              <p className="text-xs font-medium text-[#615850] dark:text-[#A39A90]">Gross Sales</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                {formatInr(metrics.grossRevenue)}
              </p>
            </div>
          </div>

          {/* Direct WhatsApp Inquiry Number Bar (visible right in Seller Console) */}
          {tab !== 'design' && (
            <div
              data-testid="seller-quick-whatsapp-bar"
              className="mt-4 rounded-2xl border border-[#256D4F]/30 bg-[#F2F8F5] px-4 py-3 dark:border-[#6EC1A4]/25 dark:bg-[#13201B]"
            >
              {savedWhatsAppPhone && !editingQuickWhatsApp ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#256D4F] dark:text-[#6EC1A4]">
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <span>WhatsApp Inquiry Chat Active: +{savedWhatsAppPhone}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingQuickWhatsApp(true)}
                    className="rounded-lg border border-[#256D4F]/30 bg-white px-3 py-1 font-semibold text-[#181411] hover:border-[#256D4F] dark:border-[#6EC1A4]/30 dark:bg-[#191715] dark:text-[#F4EFE6]"
                  >
                    Change Number
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveQuickWhatsApp(e)}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#181411] sm:shrink-0 dark:text-[#F4EFE6]">
                    <MessageCircle className="h-4 w-4 text-[#256D4F] dark:text-[#6EC1A4]" />
                    <span>WhatsApp Number:</span>
                  </div>
                  <input
                    type="text"
                    data-testid="seller-quick-whatsapp-input"
                    maxLength={100}
                    value={quickWhatsApp}
                    onChange={(e) => setQuickWhatsApp(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-[#256D4F]/35 bg-white px-3 text-xs text-[#181411] focus:border-[#256D4F] focus:outline-none dark:border-[#6EC1A4]/30 dark:bg-[#191715] dark:text-[#F4EFE6]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      data-testid="seller-quick-whatsapp-save"
                      disabled={savingQuickWhatsApp}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#256D4F] px-4 text-xs font-semibold text-white hover:bg-[#1D573F] disabled:opacity-55"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savingQuickWhatsApp ? 'Saving...' : 'Save'}</span>
                    </button>
                    {editingQuickWhatsApp && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickWhatsApp(storeSettings.supportContact || '');
                          setEditingQuickWhatsApp(false);
                        }}
                        className="h-9 rounded-lg border border-[#CEC5B6] px-3 text-xs font-medium text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Mobile/Tablet Tab Bar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 lg:hidden">
            <div
              className="flex w-full flex-wrap gap-1 rounded-xl bg-[#EAE2D6] p-1 dark:bg-[#23201D]"
              role="tablist"
              aria-label="Seller tools"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'create'}
                onClick={() => setTab('create')}
                className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'create'
                    ? 'bg-[#FFFEFA] text-[#181411] shadow-xs dark:bg-[#181512] dark:text-[#F4EFE6]'
                    : 'text-[#615850] dark:text-[#A39A90]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Product</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'inventory'}
                onClick={() => setTab('inventory')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'inventory'
                    ? 'bg-[#FFFEFA] text-[#181411] shadow-xs dark:bg-[#181512] dark:text-[#F4EFE6]'
                    : 'text-[#615850] dark:text-[#A39A90]'
                }`}
              >
                Products ({products.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'orders'}
                onClick={() => setTab('orders')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'orders'
                    ? 'bg-[#FFFEFA] text-[#181411] shadow-xs dark:bg-[#181512] dark:text-[#F4EFE6]'
                    : 'text-[#615850] dark:text-[#A39A90]'
                }`}
              >
                Orders ({orders.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'design'}
                onClick={() => setTab('design')}
                className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'design'
                    ? 'bg-[#2F4F44] text-white shadow-xs'
                    : 'text-[#615850] dark:text-[#A39A90]'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Store Design</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'tools'}
                onClick={() => setTab('tools')}
                className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'tools'
                    ? 'bg-[#181411] text-white shadow-xs dark:bg-[#F4EFE6] dark:text-[#181411]'
                    : 'text-[#615850] dark:text-[#A39A90]'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>Toolkit</span>
              </button>
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#C2412D]/30 bg-[#FDF2F0] px-4 py-2.5 text-xs font-semibold text-[#A13221] dark:bg-[#2B1A17] dark:text-[#F29C8B]"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error message"
                className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {statusFeedback && (() => {
            const recentlyPublished = lastPublishedId
              ? products.find((p) => p.id === lastPublishedId)
              : undefined;
            return (
              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2F4F44]/25 bg-[#F2F6F4] px-4 py-2.5 text-xs font-semibold text-[#2F4F44] dark:border-[#6EC1A4]/25 dark:bg-[#162620] dark:text-[#86D6BA]"
                role="status"
              >
                <span>{statusFeedback}</span>
                {recentlyPublished && (
                  <div className="flex items-center gap-2">
                    {onPreviewProduct && (
                      <button
                        type="button"
                        onClick={() => onPreviewProduct(recentlyPublished)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#2F4F44]/35 bg-white px-2.5 text-[11px] font-semibold text-[#181411] hover:border-[#181411] dark:border-[#6EC1A4]/35 dark:bg-[#191715] dark:text-[#F4EFE6]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>View Product Page</span>
                      </button>
                    )}
                    {confirmDeleteId === recentlyPublished.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDelete(recentlyPublished)}
                          className="h-7 rounded-lg bg-[#C2412D] px-2.5 text-[11px] font-semibold text-white hover:bg-[#A13221]"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-7 rounded-lg px-2 text-[11px] font-medium text-[#615850] dark:text-[#C4BCB2]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmDeleteId(recentlyPublished.id)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E7C2B9] bg-[#FDF2F0] px-2.5 text-[11px] font-semibold text-[#C2412D] hover:bg-[#C2412D] hover:text-white dark:border-[#6A2E23] dark:bg-[#2B1B18] dark:text-[#F3A192]"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Tab 1: Add Product with Auto-SKU & Image Upload */}
          {tab === 'create' && (
            <>
              <form
                onSubmit={handleCreateSubmit}
                className="mt-6 space-y-5 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 sm:p-7 dark:border-[#2B2723] dark:bg-[#191715]"
              >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE2D6] pb-4 dark:border-[#2B2723]">
                <div>
                  <h1 className="text-2xl font-bold text-[#181411] dark:text-[#F4EFE6]">
                    Add Product to Storefront
                  </h1>
                  <p className="mt-1 text-xs text-[#615850] dark:text-[#A39A90]">
                    Upload an image or type a product name to automatically detect category, size options, and SKU code (e.g.{' '}
                    <span className="font-mono font-semibold text-[#C2412D] dark:text-[#E86D57]">
                      {newSku}
                    </span>
                    ).
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DDD6CA] bg-[#FAF7F1] px-3 py-2 text-xs font-semibold text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]">
                  <input
                    type="checkbox"
                    data-testid="auto-recognize-toggle"
                    checked={autoRecognizeEnabled}
                    onChange={(e) => setAutoRecognizeEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CEC5B6] accent-[#C2412D]"
                  />
                  <span>Auto-Detect Category & SKU</span>
                </label>
              </div>

              {/* Smart Recognition Automation Panel */}
              <div
                data-testid="smart-recognition-panel"
                className="rounded-2xl border border-[#D8E2DC] bg-[#F2F6F4] p-4 dark:border-[#2D453C] dark:bg-[#16241E]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2F4F44] text-white">
                      <Wand2 className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#181411] dark:text-[#F4EFE6]">
                        Smart Product Recognition (Image & Name)
                      </p>
                      <p className="text-[11px] text-[#46403B] dark:text-[#A9C4B8]">
                        Typing a name updates category & SKU immediately. Uploading a photo or clicking Recognize runs AI vision & text auto-fill.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="ai-recognize-btn"
                    disabled={recognizingAi || uploadingPhoto}
                    onClick={() => void runAiRecognition({ explicit: true })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2F4F44] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#233D34] disabled:opacity-60 whitespace-nowrap"
                  >
                    {recognizingAi ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Recognizing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Recognize Image / Name</span>
                      </>
                    )}
                  </button>
                </div>

                {recognitionBanner && (
                  <div
                    data-testid="recognition-status-banner"
                    role="status"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2F4F44]/25 bg-white/85 px-3 py-2 text-xs dark:border-[#6EC1A4]/25 dark:bg-[#191715]/90"
                  >
                    <div>
                      <span className="font-bold text-[#2F4F44] dark:text-[#7FD1B4]">
                        {recognitionBanner.title}
                      </span>
                      <span className="ml-2 text-[#46403B] dark:text-[#C4BCB2]">
                        {recognitionBanner.detail}
                      </span>
                    </div>
                    {isCategoryManual && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCategoryManual(false);
                          runInstantTextRecognition({
                            name: newName,
                            fileName: uploadedFileName ?? undefined,
                            imageUrl: imageUrlInput,
                          });
                        }}
                        className="text-[11px] font-semibold text-[#C2412D] hover:underline dark:text-[#E86D57]"
                      >
                        Re-sync Auto Category
                      </button>
                    )}
                  </div>
                )}

                {recognitionError && (
                  <p
                    data-testid="recognition-error"
                    role="alert"
                    className="mt-2.5 text-xs font-medium text-[#C2412D] dark:text-[#F29C8B]"
                  >
                    {recognitionError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="new-cat"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      Category (10 Departments){' '}
                      <span className="font-normal text-[#2F4F44] dark:text-[#6EC1A4]">
                        · {isCategoryManual ? 'Manual' : 'Auto'}
                      </span>
                    </label>
                    {isCategoryManual && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCategoryManual(false);
                          runInstantTextRecognition({
                            name: newName,
                            fileName: uploadedFileName ?? undefined,
                            imageUrl: imageUrlInput,
                          });
                        }}
                        className="text-[11px] font-semibold text-[#C2412D] hover:underline dark:text-[#E86D57]"
                      >
                        Unlock Auto
                      </button>
                    )}
                  </div>
                  <select
                    id="new-cat"
                    data-testid="seller-category-select"
                    value={newCat}
                    onChange={(e) => handleCategoryChange(e.target.value as CategoryId)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.index}. {d.name} ({CATEGORY_SKU_CODE[d.id]})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label
                      htmlFor="new-sku"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      SKU Code{' '}
                      <span className="font-normal text-[#2F4F44] dark:text-[#6EC1A4]">
                        · {isSkuManual ? 'Custom' : skuMode === 'smart-name' ? 'Smart Auto' : `Auto (${CATEGORY_SKU_CODE[newCat]})`}
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="sku-mode-toggle"
                        onClick={() =>
                          handleToggleSkuMode(skuMode === 'category-seq' ? 'smart-name' : 'category-seq')
                        }
                        className="rounded-md bg-[#EFE9DD] px-2 py-0.5 text-[10px] font-semibold text-[#46403B] hover:bg-[#E2D9CA] dark:bg-[#2A2621] dark:text-[#C4BCB2]"
                      >
                        {skuMode === 'category-seq' ? 'Use Name Slug' : 'Use Seq Code'}
                      </button>
                      {isSkuManual && (
                        <button
                          type="button"
                          onClick={handleResetAutoSku}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2412D] hover:underline dark:text-[#E86D57]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Reset Auto
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="new-sku"
                    data-testid="seller-sku-input"
                    type="text"
                    required
                    value={newSku}
                    onChange={(e) => {
                      setIsSkuManual(true);
                      setNewSku(e.target.value.toUpperCase());
                    }}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-[#FAF7F1] px-3 font-mono text-sm font-semibold uppercase text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  />
                  <p className="mt-1 text-[11px] text-[#615850] dark:text-[#A39A90]">
                    Auto-assigned for {selectedDept.name}. Updates automatically by category{skuMode === 'smart-name' ? ' & product name' : ''}.
                  </p>
                </div>
              </div>

              {/* Multi-Image Product Gallery Upload (1 to 5 images + inline Re-edit) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                    Product Photos (1 to {MAX_PRODUCT_IMAGES})
                  </span>
                  <span
                    data-testid="seller-gallery-count"
                    className="font-mono text-[11px] font-semibold text-[#2F4F44] tabular-nums dark:text-[#6EC1A4]"
                  >
                    {galleryItems.length} / {MAX_PRODUCT_IMAGES} added
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  id="seller-photo-upload"
                  data-testid="seller-photo-input"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReplaceFileChange}
                  className="sr-only"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  className={`mt-1.5 rounded-2xl border-2 border-dashed p-4 transition-colors ${
                    dragActive
                      ? 'border-[#C2412D] bg-[#FDF2F0] dark:bg-[#2B1B18]'
                      : 'border-[#CEC5B6] bg-[#FAF7F1] dark:border-[#342F2A] dark:bg-[#221F1C]'
                  }`}
                >
                  {galleryItems.length > 0 ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                        {galleryItems.map((item, idx) => (
                          <div
                            key={item.id}
                            data-testid={`gallery-slot-${idx}`}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-[#DDD6CA] bg-white dark:border-[#342F2A] dark:bg-[#171513]"
                          >
                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE9DD] dark:bg-[#221F1C]">
                              <img
                                src={item.url}
                                alt={`Product photo ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              <span
                                className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                  idx === 0
                                    ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                                    : 'bg-black/60 text-white'
                                }`}
                              >
                                {idx === 0 ? 'Cover' : `#${idx + 1}`}
                              </span>
                            </div>
                            <div className="flex flex-col gap-1 p-1.5">
                              <span className="truncate font-mono text-[10px] text-[#615850] dark:text-[#A39A90]">
                                {item.meta}
                              </span>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  data-testid={`gallery-reedit-btn-${idx}`}
                                  onClick={() => setEditingGalleryIdx(idx)}
                                  className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-[#CEC5B6] bg-[#FAF7F1] text-[10px] font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                >
                                  <SlidersHorizontal className="h-3 w-3" />
                                  <span>Re-edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    replaceTargetIdxRef.current = idx;
                                    replaceInputRef.current?.click();
                                  }}
                                  className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-[#CEC5B6] bg-white text-[10px] font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#191715] dark:text-[#F4EFE6]"
                                >
                                  <Upload className="h-3 w-3" />
                                  <span>Swap</span>
                                </button>
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                {idx > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => handleMakeCoverImage(idx)}
                                    className="inline-flex h-6 items-center gap-0.5 text-[10px] font-semibold text-[#2F4F44] hover:underline dark:text-[#6EC1A4]"
                                  >
                                    <Star className="h-2.5 w-2.5" />
                                    <span>Cover</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-[#615850] dark:text-[#A39A90]">
                                    Main
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveGalleryItem(idx)}
                                  aria-label={`Remove photo ${idx + 1}`}
                                  className="inline-flex h-6 items-center gap-0.5 text-[10px] font-semibold text-[#C2412D] hover:underline dark:text-[#E86D57]"
                                >
                                  <X className="h-3 w-3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}

                        {galleryItems.length < MAX_PRODUCT_IMAGES && (
                          <button
                            type="button"
                            disabled={uploadingPhoto}
                            onClick={() => fileInputRef.current?.click()}
                            className="flex min-h-[140px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CEC5B6] bg-white/70 p-3 text-center text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] hover:bg-white disabled:opacity-50 dark:border-[#3A3530] dark:bg-[#191715]/60 dark:text-[#F4EFE6] dark:hover:border-[#F4EFE6]"
                          >
                            <Plus className="h-5 w-5 text-[#C2412D] dark:text-[#E86D57]" />
                            <span>{uploadingPhoto ? 'Adding...' : 'Add Photo'}</span>
                            <span className="font-mono text-[10px] font-normal text-[#615850] dark:text-[#A39A90]">
                              {MAX_PRODUCT_IMAGES - galleryItems.length} left
                            </span>
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#615850] dark:text-[#A39A90]">
                        Upload 1 photo and click <strong>Re-edit</strong> → <strong>Save as New Slide</strong> to crop, zoom, or adjust up to {MAX_PRODUCT_IMAGES} swipeable gallery views.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-5 text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFE9DD] text-[#181411] dark:bg-[#2D2925] dark:text-[#F4EFE6]">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                        {uploadingPhoto ? 'Optimizing photos...' : 'Upload 1 to 5 product photos'}
                      </p>
                      <p className="mt-1 max-w-md text-xs text-[#615850] dark:text-[#A39A90]">
                        Start with 1 photo and re-edit it into 4–5 zoomed/cropped gallery slides, or upload multiple JPG, PNG, or WebP images at once.
                      </p>
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#181411] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C2412D] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[#E05A43] dark:hover:text-white"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Choose Image File(s)</span>
                      </button>
                    </div>
                  )}
                </div>

                {photoError && (
                  <p className="mt-1.5 text-xs font-medium text-[#C2412D] dark:text-[#E86D57]">
                    {photoError}
                  </p>
                )}

                {galleryItems.length < MAX_PRODUCT_IMAGES && (
                  <div className="mt-2.5">
                    <label
                      htmlFor="new-image-url"
                      className="block text-[11px] font-medium text-[#615850] dark:text-[#A39A90]"
                    >
                      Or add an HTTPS image URL ({galleryItems.length}/{MAX_PRODUCT_IMAGES})
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        id="new-image-url"
                        type="url"
                        maxLength={500}
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddImageUrl();
                          }
                        }}
                        placeholder="https://example.com/product-photo.jpg"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#CEC5B6] bg-white px-3 text-xs text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        disabled={!imageUrlInput.trim()}
                        className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[#CEC5B6] bg-white px-3 text-xs font-semibold text-[#181411] hover:border-[#181411] disabled:opacity-50 dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add URL</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="new-name"
                    className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                  >
                    Product Name
                  </label>
                  <input
                    id="new-name"
                    data-testid="seller-name-input"
                    type="text"
                    required
                    maxLength={120}
                    value={newName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Organic Bamboo Toothbrush Set"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-unit"
                    className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                  >
                    Primary Display Size ({activeSizeChart.unitHint})
                  </label>
                  <input
                    id="new-unit"
                    type="text"
                    maxLength={40}
                    value={newUnit}
                    onChange={(e) => {
                      setIsUnitManual(true);
                      setNewUnit(e.target.value);
                    }}
                    placeholder={`e.g. ${activeSizeChart.defaultSelected[0] || 'Standard Pack'}`}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  />
                </div>
              </div>

              {/* Dynamic Category-Aware Size Chart & Option Selector */}
              <div
                data-testid="seller-size-chart-panel"
                className="rounded-2xl border border-[#DDD6CA] bg-[#FAF7F1] p-4 dark:border-[#342F2A] dark:bg-[#221F1C]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Ruler className="h-4 w-4 text-[#C2412D] dark:text-[#E86D57]" />
                    <span className="text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                      {selectedDept.name} · {activeSizeChart.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      data-testid="selected-sizes-count"
                      className="font-mono text-[11px] font-semibold text-[#2F4F44] tabular-nums dark:text-[#6EC1A4]"
                    >
                      {selectedSizes.length} selected (max 10)
                    </span>
                    <button
                      type="button"
                      data-testid="auto-size-button"
                      onClick={handleApplyAutoSizes}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#2F4F44]/35 bg-[#2F4F44]/10 px-2 text-[11px] font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white dark:border-[#6EC1A4]/40 dark:bg-[#6EC1A4]/15 dark:text-[#6EC1A4] dark:hover:bg-[#6EC1A4] dark:hover:text-[#181411]"
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>Auto Size / g / ml</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSizeGuide((prev) => !prev)}
                      aria-expanded={showSizeGuide}
                      className="text-[11px] font-semibold text-[#C2412D] hover:underline dark:text-[#E86D57]"
                    >
                      {showSizeGuide ? 'Hide Chart' : 'Show Chart'}
                    </button>
                  </div>
                </div>

                <p className="mt-1 text-[11px] text-[#615850] dark:text-[#A39A90]">
                  Sizes, grams, or ml update automatically from your product name, description, and category, and show first on the main product display.
                </p>
                {autoSizeNotice && (
                  <p
                    data-testid="auto-size-notice"
                    className="mt-1 font-mono text-[11px] font-medium text-[#2F4F44] dark:text-[#6EC1A4]"
                  >
                    {autoSizeNotice}
                  </p>
                )}

                {/* Selectable Preset Size Options */}
                <div
                  data-testid="size-chart-presets"
                  role="group"
                  aria-label={`${selectedDept.name} size options`}
                  className="mt-3 flex flex-wrap gap-1.5"
                >
                  {activeSizeChart.presetSizes.map((size) => {
                    const active = selectedSizes.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleToggleSizeOption(size)}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-mono text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                            : 'border-[#CEC5B6] bg-white text-[#46403B] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#191715] dark:text-[#C4BCB2] dark:hover:border-[#F4EFE6]'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{size}</span>
                      </button>
                    );
                  })}

                  {/* Custom seller-added sizes not in preset list */}
                  {selectedSizes
                    .filter((size) => !activeSizeChart.presetSizes.includes(size))
                    .map((customSize) => (
                      <button
                        key={customSize}
                        type="button"
                        aria-label={`Remove custom size ${customSize}`}
                        onClick={() => handleToggleSizeOption(customSize)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#C2412D] bg-[#C2412D] px-2.5 font-mono text-xs font-semibold text-white"
                      >
                        <span>{customSize}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                </div>

                {/* Add Custom Size Inline Input */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    id="new-custom-size"
                    data-testid="custom-size-input"
                    type="text"
                    maxLength={40}
                    value={customSizeInput}
                    onChange={(e) => setCustomSizeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSize();
                      }
                    }}
                    placeholder={`Add custom size (${activeSizeChart.unitHint})...`}
                    aria-label="Add custom size option"
                    className="h-9 min-w-[200px] flex-1 rounded-lg border border-[#CEC5B6] bg-white px-3 text-xs text-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSize}
                    disabled={!customSizeInput.trim() || selectedSizes.length >= 10}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CEC5B6] bg-white px-3 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] disabled:opacity-50 dark:border-[#3A3530] dark:bg-[#191715] dark:text-[#F4EFE6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Size</span>
                  </button>
                </div>

                {/* Category Reference Size Chart Table */}
                {showSizeGuide && (
                  <div
                    data-testid="size-chart-guide"
                    className="mt-3 overflow-x-auto rounded-xl border border-[#E5DDD0] bg-white dark:border-[#342F2A] dark:bg-[#191715]"
                  >
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EAE2D6] bg-[#F5F1E9]/70 text-[11px] font-semibold uppercase tracking-wider text-[#615850] dark:border-[#2C2823] dark:bg-[#221F1B] dark:text-[#A39A90]">
                          <th className="px-3 py-2">{activeSizeChart.columnHeaders[0]}</th>
                          <th className="px-3 py-2">{activeSizeChart.columnHeaders[1]}</th>
                          <th className="px-3 py-2">{activeSizeChart.columnHeaders[2]}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DD] dark:divide-[#2C2823]">
                        {activeSizeChart.guideRows.map((row) => (
                          <tr key={row.size}>
                            <td className="px-3 py-2 font-mono font-semibold text-[#181411] whitespace-nowrap dark:text-[#F4EFE6]">
                              {row.size}
                            </td>
                            <td className="px-3 py-2 text-[#46403B] dark:text-[#C4BCB2]">
                              {row.fit}
                            </td>
                            <td className="px-3 py-2 text-[#615850] dark:text-[#A39A90]">
                              {row.detail}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="new-desc"
                  className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                >
                  Product Description
                </label>
                <textarea
                  id="new-desc"
                  rows={3}
                  required
                  maxLength={500}
                  value={newDesc}
                  onChange={(e) => {
                    const nextDesc = e.target.value;
                    setNewDesc(nextDesc);
                    applySmartSizesForText(newName, nextDesc, newCat);
                  }}
                  placeholder="Describe ingredients, specifications, and factory-sealed packaging..."
                  className="mt-1.5 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 py-2.5 text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                />
              </div>

              {/* Dual INR Pricing + Auto Discount Calculator */}
              <div className="rounded-2xl border border-[#DDD6CA] bg-[#FAF7F1] p-4 dark:border-[#342F2A] dark:bg-[#221F1C]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#615850] dark:text-[#A39A90]">
                    Pricing in INR (₹)
                  </span>
                  <span
                    data-testid="auto-discount-readout"
                    className={`font-mono text-xs font-bold tabular-nums ${
                      isMrpLowerThanSelling
                        ? 'text-[#C2412D] dark:text-[#E86D57]'
                        : liveDiscount.hasDiscount
                          ? 'text-[#2F4F44] dark:text-[#6EC1A4]'
                          : 'text-[#615850] dark:text-[#A39A90]'
                    }`}
                  >
                    {isMrpLowerThanSelling
                      ? 'MRP must be ≥ After-Discount Price'
                      : liveDiscount.hasDiscount
                        ? `${liveDiscount.discountPercent}% OFF · Save ${formatInr(liveDiscount.savingsAmount)}`
                        : '0% OFF · No Discount'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="new-original-price"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      Before Discount / MRP (₹)
                    </label>
                    <input
                      id="new-original-price"
                      data-testid="seller-mrp-input"
                      type="number"
                      step="1"
                      min="1"
                      max="1000000"
                      placeholder="e.g. 599"
                      value={newOriginalPrice}
                      onChange={(e) => setNewOriginalPrice(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-price"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      After Discount Price (₹)
                    </label>
                    <input
                      id="new-price"
                      data-testid="seller-price-input"
                      type="number"
                      step="1"
                      min="1"
                      max="1000000"
                      required
                      placeholder="e.g. 449"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-stock"
                      className="block text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]"
                    >
                      Stock Quantity
                    </label>
                    <input
                      id="new-stock"
                      type="number"
                      min="0"
                      required
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#CEC5B6] bg-white px-3 font-mono text-sm text-[#181411] dark:border-[#342F2A] dark:bg-[#191715] dark:text-[#F4EFE6]"
                    />
                  </div>
                </div>

                {Number.isFinite(liveSellingNum) && liveSellingNum > 0 && !isMrpLowerThanSelling && (
                  <div className="mt-3 flex flex-wrap items-baseline gap-2.5 border-t border-[#EAE2D6] pt-3 text-xs dark:border-[#342F2A]">
                    <span className="text-[#615850] dark:text-[#A39A90]">Storefront Price Preview:</span>
                    <span className="font-mono text-base font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                      {formatInr(liveSellingNum)}
                    </span>
                    {liveDiscount.hasDiscount && (
                      <>
                        <span className="font-mono text-xs text-[#5C534B] dark:text-[#B8AFA4] line-through tabular-nums">
                          {formatInr(liveOriginalNum)}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#2F4F44] dark:text-[#6EC1A4]">
                          ({liveDiscount.discountPercent}% OFF)
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {createError && (
                <p className="text-xs font-medium text-[#C2412D] dark:text-[#E86D57]">
                  {createError}
                </p>
              )}

              <button
                type="submit"
                disabled={saving || uploadingPhoto}
                className="h-11 rounded-xl bg-[#C2412D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#A13221] disabled:bg-[#C7BEB2] dark:disabled:bg-[#3A3530]"
              >
                {saving ? 'Publishing...' : 'Publish Product Live'}
              </button>
            </form>

            {products.length > 0 && (
              <div
                data-testid="seller-recent-products"
                className="mt-6 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-5 dark:border-[#2B2723] dark:bg-[#191715]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2D6] pb-3 dark:border-[#2B2723]">
                  <div>
                    <h2 className="text-base font-bold text-[#181411] dark:text-[#F4EFE6]">
                      Your Added Products ({products.length})
                    </h2>
                    <p className="text-xs text-[#615850] dark:text-[#A39A90]">
                      Preview any product page or delete an item right from here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('inventory')}
                    className="text-xs font-semibold text-[#C2412D] hover:underline dark:text-[#E86D57]"
                  >
                    Manage Full Inventory
                  </button>
                </div>

                <ul className="mt-3 divide-y divide-[#EAE2D6] dark:divide-[#2B2723]">
                  {products.slice(0, 8).map((product) => {
                    const dept = getDepartmentById(product.categoryId);
                    const isConfirming = confirmDeleteId === product.id;
                    return (
                      <li
                        key={product.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {product.image && (
                            <img
                              src={product.image}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="h-11 w-11 shrink-0 rounded-xl border border-[#DDD6CA] object-cover dark:border-[#342F2A]"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                              {product.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#615850] dark:text-[#A39A90]">
                              {product.sku} · {dept.shortName} · {formatInr(product.price)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {onPreviewProduct && (
                            <button
                              type="button"
                              onClick={() => onPreviewProduct(product)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CEC5B6] px-2.5 text-xs font-semibold text-[#181411] hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#F4EFE6] dark:hover:bg-[#25221E]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>View</span>
                            </button>
                          )}

                          {isConfirming ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDelete(product)}
                                className="h-8 rounded-lg bg-[#C2412D] px-3 text-xs font-semibold text-white hover:bg-[#A13221]"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-8 rounded-lg border border-[#CEC5B6] px-2.5 text-xs text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => setConfirmDeleteId(product.id)}
                              aria-label={`Delete ${product.name}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7C2B9] bg-[#FDF2F0] px-2.5 text-xs font-semibold text-[#C2412D] transition-colors hover:bg-[#C2412D] hover:text-white dark:border-[#6A2E23] dark:bg-[#2B1B18] dark:text-[#F3A192] dark:hover:bg-[#C2412D] dark:hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            </>
          )}

          {/* Tab 2: Inventory Management */}
          {tab === 'inventory' && (
            <div className="mt-6 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] dark:border-[#2B2723] dark:bg-[#191715]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D6] p-4 dark:border-[#2B2723]">
                <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#615850] dark:text-[#A39A90]" />
                  <input
                    type="search"
                    aria-label="Filter inventory by product name or SKU"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search your products..."
                    className="h-10 w-full rounded-xl border border-[#CEC5B6] bg-white pl-9 pr-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                  />
                </div>

                <select
                  aria-label="Filter inventory by category"
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value as CategoryId | 'all')}
                  className="h-10 rounded-xl border border-[#CEC5B6] bg-white px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                >
                  <option value="all">All 10 Categories</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.index}. {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <p className="text-base font-semibold text-[#181411] dark:text-[#F4EFE6]">
                    {products.length === 0
                      ? 'No products published yet'
                      : 'No products match this filter'}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-[#615850] dark:text-[#A39A90]">
                    {products.length === 0
                      ? 'Add your first product with an auto-generated category SKU and uploaded photo.'
                      : 'Clear the search or switch to All 10 Categories.'}
                  </p>
                  {products.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('create')}
                      className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#C2412D] px-5 text-xs font-semibold text-white hover:bg-[#A13221]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Your First Product</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Inventory Cards */}
                  <div className="divide-y divide-[#EAE2D6] dark:divide-[#2B2723] md:hidden">
                    {filteredProducts.map((product) => {
                      const dept = getDepartmentById(product.categoryId);
                      const isEditing = editingId === product.id;

                      return (
                        <div key={product.id} className="space-y-3 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              {product.image && (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  referrerPolicy="no-referrer"
                                  className="h-12 w-12 rounded-xl border border-[#DDD6CA] object-cover dark:border-[#342F2A]"
                                />
                              )}
                              <div>
                                <p className="font-mono text-[11px] text-[#615850] dark:text-[#A39A90]">
                                  {product.sku} · {dept.shortName}
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                                  {product.name}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void toggleActive(product)}
                              className={`text-xs font-semibold ${
                                product.isActive
                                  ? 'text-[#2F4F44] dark:text-[#6EC1A4]'
                                  : 'text-[#5C534B] dark:text-[#B8AFA4]'
                              }`}
                            >
                              {product.isActive ? 'Live' : 'Hidden'}
                            </button>
                          </div>

                          {isEditing ? (
                            <div className="grid grid-cols-3 gap-2">
                              <label className="text-[11px] text-[#615850] dark:text-[#A39A90]">
                                MRP (₹)
                                <input
                                  type="number"
                                  step="1"
                                  min="1"
                                  placeholder="Optional"
                                  value={draftOriginalPrice}
                                  onChange={(e) => setDraftOriginalPrice(e.target.value)}
                                  className="mt-1 h-10 w-full rounded-lg border border-[#181411] bg-white px-2 font-mono text-xs text-[#181411] dark:border-[#6EC1A4] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                />
                              </label>
                              <label className="text-[11px] text-[#615850] dark:text-[#A39A90]">
                                Offer (₹)
                                <input
                                  type="number"
                                  step="1"
                                  min="1"
                                  value={draftPrice}
                                  onChange={(e) => setDraftPrice(e.target.value)}
                                  className="mt-1 h-10 w-full rounded-lg border border-[#181411] bg-white px-2 font-mono text-xs text-[#181411] dark:border-[#6EC1A4] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                />
                              </label>
                              <label className="text-[11px] text-[#615850] dark:text-[#A39A90]">
                                Stock
                                <input
                                  type="number"
                                  min="0"
                                  value={draftStock}
                                  onChange={(e) => setDraftStock(e.target.value)}
                                  className="mt-1 h-10 w-full rounded-lg border border-[#181411] bg-white px-2 font-mono text-xs text-[#181411] dark:border-[#6EC1A4] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                />
                              </label>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                              <span className="font-bold">{formatInr(product.price)}</span>
                              {(() => {
                                const disc = calculateDiscount(product.originalPrice, product.price);
                                return disc.hasDiscount && product.originalPrice ? (
                                  <>
                                    <span className="text-[#5C534B] dark:text-[#B8AFA4] line-through">
                                      {formatInr(product.originalPrice)}
                                    </span>
                                    <span className="font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
                                      {disc.discountPercent}% OFF
                                    </span>
                                  </>
                                ) : null;
                              })()}
                              <span className="text-[#615850] dark:text-[#A39A90]">
                                · {product.stock} in stock
                              </span>
                            </div>
                          )}

                          <div className="flex items-center gap-2">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void commitEdit(product)}
                                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#181411] px-3 text-xs font-semibold text-white dark:bg-[#F4EFE6] dark:text-[#181411]"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="h-9 rounded-lg border border-[#CEC5B6] px-3 text-xs text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                {onPreviewProduct && (
                                  <button
                                    type="button"
                                    onClick={() => onPreviewProduct(product)}
                                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CEC5B6] px-2.5 text-xs font-semibold text-[#181411] dark:border-[#342F2A] dark:text-[#F4EFE6]"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>View</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => startEdit(product)}
                                  className="h-9 rounded-lg border border-[#CEC5B6] px-3 text-xs font-semibold text-[#181411] dark:border-[#342F2A] dark:text-[#F4EFE6]"
                                >
                                  Edit
                                </button>
                                {confirmDeleteId === product.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => void handleDelete(product)}
                                      className="h-9 rounded-lg bg-[#C2412D] px-3 text-xs font-semibold text-white hover:bg-[#A13221]"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="h-9 rounded-lg border border-[#CEC5B6] px-2.5 text-xs text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setConfirmDeleteId(product.id)}
                                    aria-label={`Delete ${product.name}`}
                                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E7C2B9] bg-[#FDF2F0] px-2.5 text-xs font-semibold text-[#C2412D] hover:bg-[#C2412D] hover:text-white dark:border-[#6A2E23] dark:bg-[#2B1B18] dark:text-[#F3A192] dark:hover:bg-[#C2412D] dark:hover:text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Delete</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Inventory Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#EAE2D6] bg-[#F5F1E9] text-xs font-semibold text-[#615850] dark:border-[#2B2723] dark:bg-[#221F1C] dark:text-[#A39A90]">
                        <tr>
                          <th className="px-4 py-3">Product</th>
                          <th className="px-4 py-3">SKU</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3 text-right">Price</th>
                          <th className="px-4 py-3 text-right">Stock</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2B2723]">
                        {filteredProducts.map((product) => {
                          const dept = getDepartmentById(product.categoryId);
                          const isEditing = editingId === product.id;

                          return (
                            <tr key={product.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#211E1B]">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  {product.image && (
                                    <img
                                      src={product.image}
                                      alt={product.name}
                                      referrerPolicy="no-referrer"
                                      className="h-10 w-10 shrink-0 rounded-lg border border-[#DDD6CA] object-cover dark:border-[#342F2A]"
                                    />
                                  )}
                                  <span className="font-medium text-[#181411] dark:text-[#F4EFE6]">
                                    {product.name}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-[#615850] tabular-nums whitespace-nowrap dark:text-[#A39A90]">
                                {product.sku}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#615850] whitespace-nowrap dark:text-[#A39A90]">
                                {dept.shortName}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      step="1"
                                      min="1"
                                      placeholder="MRP ₹"
                                      aria-label={`Before discount MRP for ${product.name}`}
                                      value={draftOriginalPrice}
                                      onChange={(e) => setDraftOriginalPrice(e.target.value)}
                                      className="w-20 rounded-lg border border-[#CEC5B6] bg-white px-2 py-1 text-right text-xs dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                    />
                                    <input
                                      type="number"
                                      step="1"
                                      min="1"
                                      placeholder="Offer ₹"
                                      aria-label={`After discount price for ${product.name}`}
                                      value={draftPrice}
                                      onChange={(e) => setDraftPrice(e.target.value)}
                                      className="w-20 rounded-lg border border-[#181411] bg-white px-2 py-1 text-right text-xs dark:border-[#6EC1A4] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                    />
                                  </div>
                                ) : (
                                  <div className="flex flex-col items-end">
                                    <span className="font-semibold text-[#181411] dark:text-[#F4EFE6]">
                                      {formatInr(product.price)}
                                    </span>
                                    {(() => {
                                      const disc = calculateDiscount(product.originalPrice, product.price);
                                      return disc.hasDiscount && product.originalPrice ? (
                                        <span className="text-[11px]">
                                          <span className="text-[#5C534B] dark:text-[#B8AFA4] line-through">
                                            {formatInr(product.originalPrice)}
                                          </span>{' '}
                                          <span className="font-semibold text-[#2F4F44] dark:text-[#6EC1A4]">
                                            {disc.discountPercent}% OFF
                                          </span>
                                        </span>
                                      ) : null;
                                    })()}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    min="0"
                                    aria-label={`Stock for ${product.name}`}
                                    value={draftStock}
                                    onChange={(e) => setDraftStock(e.target.value)}
                                    className="w-20 rounded-lg border border-[#181411] bg-white px-2 py-1 text-right text-xs dark:border-[#6EC1A4] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                                  />
                                ) : (
                                  product.stock
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <button
                                  type="button"
                                  onClick={() => void toggleActive(product)}
                                  className={`font-semibold underline-offset-2 hover:underline ${
                                    product.isActive
                                      ? 'text-[#2F4F44] dark:text-[#6EC1A4]'
                                      : 'text-[#5C534B] dark:text-[#B8AFA4]'
                                  }`}
                                >
                                  {product.isActive ? 'Live' : 'Hidden'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => void commitEdit(product)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#181411] px-2.5 py-1 text-xs font-medium text-white dark:bg-[#F4EFE6] dark:text-[#181411]"
                                    >
                                      <Check className="h-3 w-3" />
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                      className="rounded-lg border border-[#CEC5B6] px-2.5 py-1 text-xs text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    {onPreviewProduct && (
                                      <button
                                        type="button"
                                        onClick={() => onPreviewProduct(product)}
                                        aria-label={`View ${product.name} product page`}
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#CEC5B6] px-2.5 py-1 text-xs font-medium text-[#181411] hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#F4EFE6] dark:hover:bg-[#25221E]"
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                        <span>View</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => startEdit(product)}
                                      className="rounded-lg border border-[#CEC5B6] px-3 py-1 text-xs font-medium text-[#181411] hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#F4EFE6] dark:hover:bg-[#25221E]"
                                    >
                                      Edit
                                    </button>
                                    {confirmDeleteId === product.id ? (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() => void handleDelete(product)}
                                          className="rounded-lg bg-[#C2412D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#A13221]"
                                        >
                                          Confirm Delete
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(null)}
                                          className="rounded-lg border border-[#CEC5B6] px-2 py-1 text-xs text-[#615850] dark:border-[#342F2A] dark:text-[#A39A90]"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => setConfirmDeleteId(product.id)}
                                        aria-label={`Delete ${product.name}`}
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7C2B9] bg-[#FDF2F0] px-2.5 py-1 text-xs font-semibold text-[#C2412D] transition-colors hover:bg-[#C2412D] hover:text-white dark:border-[#6A2E23] dark:bg-[#2B1B18] dark:text-[#F3A192] dark:hover:bg-[#C2412D] dark:hover:text-white"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 3: Fulfillment Orders */}
          {tab === 'orders' && (
            <div className="mt-6 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] dark:border-[#2B2723] dark:bg-[#191715]">
              {orders.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#615850] dark:text-[#A39A90]">
                  No customer orders yet. Orders placed from your storefront appear here for dispatch management.
                </div>
              ) : (
                <div className="divide-y divide-[#EAE2D6] dark:divide-[#2B2723]">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#615850] dark:text-[#A39A90]">
                          <span className="font-mono font-semibold text-[#181411] dark:text-[#F4EFE6]">
                            {order.orderNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{order.customerName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{order.paymentMethod === 'cod' ? 'COD' : 'Online at Doorstep'}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#46403B] dark:text-[#C4BCB2]">
                          {order.shippingAddress}, {order.postalCode} · {order.customerPhone}
                        </p>
                        <p className="mt-1 font-mono text-xs text-[#615850] dark:text-[#A39A90]">
                          {order.itemSummaries.join(' | ')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-sm font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                          {formatInr(order.total)}
                        </span>
                        <select
                          aria-label={`Fulfillment status for ${order.orderNumber}`}
                          value={order.status}
                          disabled={deletingOrderId === order.id}
                          onChange={(e) =>
                            void handleOrderStatusChange(order, e.target.value as OrderStatus)
                          }
                          className="h-9 rounded-lg border border-[#CEC5B6] bg-white px-3 text-xs font-medium text-[#181411] disabled:opacity-60 dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.charAt(0).toUpperCase() + st.slice(1)}
                            </option>
                          ))}
                        </select>
                        {confirmDeleteOrderId === order.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingOrderId === order.id}
                              onClick={() => void handleDeleteOrder(order)}
                              aria-label={`Confirm delete order ${order.orderNumber}`}
                              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#C2412D] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#A13221] disabled:opacity-60"
                            >
                              {deletingOrderId === order.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : null}
                              <span>Confirm Delete</span>
                            </button>
                            <button
                              type="button"
                              disabled={deletingOrderId === order.id}
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="h-9 rounded-lg border border-[#CEC5B6] px-2.5 text-xs font-medium text-[#615850] hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#A39A90] dark:hover:bg-[#25221E]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={deletingOrderId === order.id}
                            onClick={() => setConfirmDeleteOrderId(order.id)}
                            aria-label={`Delete order ${order.orderNumber}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E7C2B9] bg-[#FDF2F0] px-2.5 text-xs font-semibold text-[#C2412D] transition-colors hover:bg-[#C2412D] hover:text-white disabled:opacity-60 dark:border-[#6A2E23] dark:bg-[#2B1B18] dark:text-[#F3A192] dark:hover:bg-[#C2412D] dark:hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Dedicated Owner-Only Store Design & Customization Studio */}
          {tab === 'design' && (
            <StoreCustomizerSection
              settings={storeSettings}
              onSaveSettings={onSaveStoreSettings}
              onPreviewStorefront={onBackToStore}
            />
          )}

          {/* Tab 5: Free Seller Toolkit (Analytics, Offline QR Studio, CSV Export & Import) */}
          {tab === 'tools' && (
            <SellerToolkitPanel
              products={products}
              orders={orders}
              storeName={storeSettings.storeName}
              onAddProduct={onAddProduct}
            />
          )}
        </main>
      </div>

      {/* Dedicated Mobile Bottom Bar for Seller Console */}
      <nav
        aria-label="Seller mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DDD6CA] bg-[#FFFEFA]/98 px-1.5 pb-[env(safe-area-inset-bottom)] dark:border-[#2B2723] dark:bg-[#171513]/98 md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${
              tab === 'create'
                ? 'text-[#C2412D] dark:text-[#E86D57]'
                : 'text-[#615850] dark:text-[#A39A90]'
            }`}
          >
            <Plus className="h-5 w-5" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('inventory')}
            className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${
              tab === 'inventory'
                ? 'text-[#C2412D] dark:text-[#E86D57]'
                : 'text-[#615850] dark:text-[#A39A90]'
            }`}
          >
            <Package className="h-5 w-5" />
            <span>Products</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${
              tab === 'orders'
                ? 'text-[#C2412D] dark:text-[#E86D57]'
                : 'text-[#615850] dark:text-[#A39A90]'
            }`}
          >
            <ShoppingBag className="h-5 w-5" />
            <span>Orders</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('design')}
            className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${
              tab === 'design'
                ? 'text-[#2F4F44] dark:text-[#6EC1A4]'
                : 'text-[#615850] dark:text-[#A39A90]'
            }`}
          >
            <Palette className="h-5 w-5" />
            <span>Design</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('tools')}
            className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${
              tab === 'tools'
                ? 'text-[#C2412D] dark:text-[#E86D57]'
                : 'text-[#615850] dark:text-[#A39A90]'
            }`}
          >
            <Wrench className="h-5 w-5" />
            <span>Toolkit</span>
          </button>
        </div>
      </nav>

      {editingGalleryIdx !== null && galleryItems[editingGalleryIdx] && (
        <ImageEditorModal
          imageSrc={galleryItems[editingGalleryIdx].url}
          imageIndex={editingGalleryIdx}
          canDuplicateAsNew={galleryItems.length < MAX_PRODUCT_IMAGES}
          onClose={() => setEditingGalleryIdx(null)}
          onSaveReplace={(dataUrl, sizeKb, width, height) => {
            const target = editingGalleryIdx;
            setGalleryItems((prev) =>
              prev.map((item, idx) =>
                idx === target
                  ? {
                      ...item,
                      url: dataUrl,
                      meta: `${sizeKb} KB · ${width}×${height}`,
                    }
                  : item
              )
            );
          }}
          onSaveAsNew={(dataUrl, sizeKb, width, height) => {
            setGalleryItems((prev) =>
              [
                ...prev,
                {
                  id: `edit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  url: dataUrl,
                  meta: `${sizeKb} KB · ${width}×${height}`,
                },
              ].slice(0, MAX_PRODUCT_IMAGES)
            );
          }}
        />
      )}
    </div>
  );
}
