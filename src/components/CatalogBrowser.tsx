import { useState } from 'react';
import {
  Check,
  Flame,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { DEPARTMENTS, getDepartmentById } from '../data/catalog';
import type {
  CartItem,
  CategoryId,
  PopularityFilter,
  Product,
  SortOption,
} from '../types/store';
import {
  calculateDiscount,
  formatInr,
  matchesPopularityFilter,
} from '../utils/storeLogic';
import { ProductVisual } from './ProductVisual';

const PRICE_PRESETS: { label: string; min?: number; max?: number }[] = [
  { label: 'All Prices' },
  { label: 'Under ₹299', min: 0, max: 299 },
  { label: '₹300 – ₹799', min: 300, max: 799 },
  { label: '₹800 – ₹1,999', min: 800, max: 1999 },
  { label: '₹2,000+', min: 2000 },
];

const POPULARITY_OPTIONS: { id: PopularityFilter; label: string }[] = [
  { id: 'all', label: 'All Items' },
  { id: 'trending', label: 'Trending & Popular' },
  { id: 'featured', label: 'Featured Picks' },
  { id: 'deals', label: 'Special Deals' },
];

interface CatalogBrowserProps {
  products: Product[];
  filteredProducts: Product[];
  displayedProducts: Product[];
  cart: CartItem[];
  selectedCategory: CategoryId | 'all';
  searchQuery: string;
  sortBy: SortOption;
  popularityFilter?: PopularityFilter;
  minPrice?: number;
  maxPrice?: number;
  priceBounds: { min: number; max: number };
  inStockOnly: boolean;
  wishlistIds?: string[];
  savedOnly?: boolean;
  addedToastId: string | null;
  standalone?: boolean;
  isAdmin?: boolean;
  freeShippingThreshold?: number;
  onSelectCategory: (category: CategoryId | 'all') => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: SortOption) => void;
  onPopularityFilterChange?: (filter: PopularityFilter) => void;
  onPriceRangeChange: (min?: number, max?: number) => void;
  onInStockChange: (value: boolean) => void;
  onToggleSavedOnly?: (value: boolean) => void;
  onToggleWishlist?: (productId: string) => void;
  onResetFilters: () => void;
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onUpdateQty: (productId: string, packOption: string, delta: number) => void;
  onLoadMore: () => void;
  onShowAll: () => void;
  onQuickAddProduct?: (cat: CategoryId) => void;
  onDeleteProduct?: (product: Product) => Promise<void>;
  onLoadSampleCatalog?: () => void;
}

export function CatalogBrowser({
  products,
  filteredProducts,
  displayedProducts,
  cart,
  selectedCategory,
  searchQuery,
  sortBy,
  popularityFilter = 'all',
  minPrice,
  maxPrice,
  priceBounds,
  inStockOnly,
  wishlistIds = [],
  savedOnly = false,
  addedToastId,
  standalone = false,
  isAdmin = false,
  freeShippingThreshold = 499,
  onSelectCategory,
  onSearchChange,
  onSortChange,
  onPopularityFilterChange,
  onPriceRangeChange,
  onInStockChange,
  onToggleSavedOnly,
  onToggleWishlist,
  onResetFilters,
  onInspectProduct,
  onAddToCart,
  onBuyNow,
  onUpdateQty,
  onLoadMore,
  onShowAll,
  onQuickAddProduct,
  onDeleteProduct,
  onLoadSampleCatalog,
}: CatalogBrowserProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const effectiveMax = maxPrice ?? priceBounds.max;
  const effectiveMin = minPrice ?? priceBounds.min;
  const wishlistSet = new Set(wishlistIds);
  const savedActiveCount = products.filter((p) => p.isActive && wishlistSet.has(p.id)).length;
  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (popularityFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim().length > 0 ? 1 : 0) +
    (minPrice !== undefined || maxPrice !== undefined ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (savedOnly ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;

  const isPresetActive = (preset: { min?: number; max?: number }) => {
    if (preset.min === undefined && preset.max === undefined) {
      return minPrice === undefined && maxPrice === undefined;
    }
    return minPrice === preset.min && maxPrice === preset.max;
  };

  const activeProducts = products.filter((p) => p.isActive);
  const activeProductsCount = activeProducts.length;
  const countForDepartment = (deptId: CategoryId) =>
    activeProducts.filter((p) => p.categoryId === deptId).length;
  const countForPopularity = (popId: PopularityFilter) =>
    activeProducts.filter((p) => matchesPopularityFilter(p, popId)).length;

  const activeDept = selectedCategory === 'all' ? null : getDepartmentById(selectedCategory);
  const activePopularityLabel =
    POPULARITY_OPTIONS.find((opt) => opt.id === popularityFilter)?.label ?? 'All Items';

  return (
    <div className={standalone ? 'mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10' : ''}>
      {/* Catalog Header + Search + Sort Bar */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C2412D] dark:text-[#E06852]">
            10 Curated Departments
          </p>
          {standalone ? (
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#181411] sm:text-4xl dark:text-[#F4EFE6]">
              {activeDept ? activeDept.name : 'Shop by Category'}
            </h1>
          ) : (
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#181411] dark:text-[#F4EFE6]">
              {activeDept ? activeDept.name : 'Shop by Category'}
            </h2>
          )}
          {activeDept && (
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#615850] dark:text-[#ABA196]">
              {activeDept.tagline}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="relative w-full sm:w-auto sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C534B] dark:text-[#B8AFA4]" aria-hidden="true" />
            <input
              type="search"
              data-testid="catalog-search-input"
              aria-label="Search products"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search items, category or SKU..."
              className="h-10 w-full rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] pl-9 pr-8 text-sm text-[#181411] placeholder:text-[#5C534B] focus:border-[#181411] focus:outline-none sm:w-72 dark:border-[#3A352F] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:placeholder:text-[#B8AFA4] dark:focus:border-[#E06852]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#615850] hover:text-[#181411] dark:text-[#ABA196] dark:hover:text-[#F4EFE6]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {onToggleSavedOnly && (
            <button
              type="button"
              data-testid="catalog-saved-filter-btn"
              aria-pressed={savedOnly}
              onClick={() => onToggleSavedOnly(!savedOnly)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                savedOnly
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                  : 'border-[#CEC5B6] bg-[#FFFEFA] text-[#181411] hover:border-[#181411] dark:border-[#3A352F] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`} />
              <span>Saved ({savedActiveCount})</span>
            </button>
          )}

          <select
            aria-label="Sort products"
            data-testid="catalog-sort-select"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="h-10 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3 text-sm text-[#181411] focus:border-[#181411] focus:outline-none dark:border-[#3A352F] dark:bg-[#1B1916] dark:text-[#F4EFE6] dark:focus:border-[#E06852]"
          >
            <option value="popular">Most Popular</option>
            <option value="featured">Featured First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Compact Mobile Toolbar + Quick Category Strip (Standalone < lg) */}
      {standalone && (
        <div className="mt-5 space-y-2.5 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="mobile-filters-toggle"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((open) => !open)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#CEC5B6] bg-[#FFFEFA] px-3.5 text-xs font-semibold text-[#181411] transition-colors hover:border-[#181411] dark:border-[#3A352F] dark:bg-[#1B1916] dark:text-[#F4EFE6]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              <span>{mobileFiltersOpen ? 'Hide Filters' : 'Filters'}</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#181411] px-1.5 font-mono text-[11px] font-bold text-white dark:bg-[#F4EFE6] dark:text-[#181411]">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {onPopularityFilterChange && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {POPULARITY_OPTIONS.slice(1).map((opt) => {
                  const active = popularityFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onPopularityFilterChange(active ? 'all' : opt.id)}
                      className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                          : 'border-[#CEC5B6] bg-[#FFFEFA] text-[#46403B] dark:border-[#3A352F] dark:bg-[#1B1916] dark:text-[#BEB5AA]'
                      }`}
                    >
                      {opt.id === 'trending' ? 'Trending' : opt.id === 'featured' ? 'Featured' : 'Deals'}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Quick category filter"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => onSelectCategory('all')}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                  : 'bg-[#EAE2D6] text-[#46403B] dark:bg-[#23201C] dark:text-[#BEB5AA]'
              }`}
            >
              All ({activeProductsCount})
            </button>
            {DEPARTMENTS.map((dept) => {
              const active = selectedCategory === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectCategory(dept.id)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                      : 'bg-[#EAE2D6] text-[#46403B] dark:bg-[#23201C] dark:text-[#BEB5AA]'
                  }`}
                >
                  {dept.index}. {dept.shortName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Layout */}
      <div className={standalone ? 'mt-5 lg:mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12' : 'mt-6'}>
        {standalone ? (
          <aside
            aria-label="Catalog filters"
            className={`${
              mobileFiltersOpen ? 'block' : 'hidden lg:block'
            } space-y-6 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 p-5 lg:col-span-3 lg:self-start dark:border-[#2F2B26] dark:bg-[#191714]/95`}
          >
            <div className="flex items-center justify-between border-b border-[#EAE2D6] pb-3 dark:border-[#2C2823]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                <SlidersHorizontal className="h-4 w-4 text-[#615850] dark:text-[#ABA196]" />
                <span>Filters</span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2412D] hover:underline dark:text-[#E06852]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Category Facet List */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C534B] dark:text-[#B8AFA4]">
                Categories (10)
              </h2>
              <div
                className="mt-2.5 flex flex-col gap-1"
                role="tablist"
                aria-label="Filter catalog by category"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === 'all'}
                  onClick={() => onSelectCategory('all')}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                      : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#BEB5AA] dark:hover:bg-[#24201C] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  <span>All Categories</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-75">
                    {activeProductsCount}
                  </span>
                </button>
                {DEPARTMENTS.map((dept) => {
                  const active = selectedCategory === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSelectCategory(dept.id)}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                          : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#BEB5AA] dark:hover:bg-[#24201C] dark:hover:text-[#F4EFE6]'
                      }`}
                    >
                      <span className="truncate">
                        {String(dept.index).padStart(2, '0')}. {dept.shortName}
                      </span>
                      <span className="ml-2 font-mono text-[11px] tabular-nums opacity-75">
                        {countForDepartment(dept.id)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Price Range Filter */}
            <div className="border-t border-[#EAE2D6] pt-5 dark:border-[#2C2823]">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C534B] dark:text-[#B8AFA4]">
                  Price Range
                </h2>
                <span className="font-mono text-xs font-semibold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                  {formatInr(effectiveMin)} – {formatInr(effectiveMax)}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Quick price ranges">
                {PRICE_PRESETS.map((preset) => {
                  const active = isPresetActive(preset);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onPriceRangeChange(preset.min, preset.max)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                          : 'bg-[#EFE9DD] text-[#46403B] hover:bg-[#E4DCCE] hover:text-[#181411] dark:bg-[#24211D] dark:text-[#BEB5AA] dark:hover:bg-[#2F2B26] dark:hover:text-[#F4EFE6]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="catalog-max-slider"
                    className="flex items-center justify-between text-xs text-[#615850] dark:text-[#ABA196]"
                  >
                    <span>Maximum Price</span>
                    <span className="font-mono font-medium text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                      Up to {formatInr(effectiveMax)}
                    </span>
                  </label>
                  <input
                    id="catalog-max-slider"
                    type="range"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    step={10}
                    value={effectiveMax}
                    onChange={(e) => {
                      const nextMax = Number(e.target.value);
                      onPriceRangeChange(
                        minPrice !== undefined && minPrice > nextMax ? nextMax : minPrice,
                        nextMax >= priceBounds.max ? undefined : nextMax
                      );
                    }}
                    className="mt-1.5 w-full accent-[#C2412D]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="catalog-min-price"
                      className="block text-[11px] font-medium text-[#615850] dark:text-[#ABA196]"
                    >
                      Min (₹)
                    </label>
                    <input
                      id="catalog-min-price"
                      type="number"
                      min={0}
                      max={priceBounds.max}
                      placeholder={String(priceBounds.min)}
                      value={minPrice ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onPriceRangeChange(raw === '' ? undefined : Math.max(0, Number(raw)), maxPrice);
                      }}
                      className="mt-1 w-full rounded-lg border border-[#CEC5B6] bg-[#F5F1E9] px-2.5 py-1.5 font-mono text-xs text-[#181411] focus:border-[#181411] focus:bg-white focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6] dark:focus:border-[#E06852] dark:focus:bg-[#191714]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="catalog-max-price"
                      className="block text-[11px] font-medium text-[#615850] dark:text-[#ABA196]"
                    >
                      Max (₹)
                    </label>
                    <input
                      id="catalog-max-price"
                      type="number"
                      min={0}
                      max={priceBounds.max}
                      placeholder={String(priceBounds.max)}
                      value={maxPrice ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onPriceRangeChange(minPrice, raw === '' ? undefined : Math.max(0, Number(raw)));
                      }}
                      className="mt-1 w-full rounded-lg border border-[#CEC5B6] bg-[#F5F1E9] px-2.5 py-1.5 font-mono text-xs text-[#181411] focus:border-[#181411] focus:bg-white focus:outline-none dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6] dark:focus:border-[#E06852] dark:focus:bg-[#191714]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Popularity & Spotlight Filter */}
            {onPopularityFilterChange && (
              <div
                className="border-t border-[#EAE2D6] pt-5 dark:border-[#2C2823]"
                data-testid="catalog-popularity-filters"
              >
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C534B] dark:text-[#B8AFA4]">
                  Popularity
                </h2>
                <div className="mt-2.5 flex flex-col gap-1" role="radiogroup" aria-label="Filter by popularity">
                  {POPULARITY_OPTIONS.map((option) => {
                    const active = popularityFilter === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`popularity-filter-${option.id}`}
                        onClick={() => onPopularityFilterChange(option.id)}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                            : 'text-[#46403B] hover:bg-[#F5F1E9] hover:text-[#181411] dark:text-[#BEB5AA] dark:hover:bg-[#24201C] dark:hover:text-[#F4EFE6]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {option.id === 'trending' && <Flame className="h-3.5 w-3.5 text-[#C2412D] dark:text-[#E06852]" />}
                          {option.id === 'featured' && <Sparkles className="h-3.5 w-3.5 text-[#2F4F44] dark:text-[#7BB8A2]" />}
                          <span>{option.label}</span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums opacity-75">
                          {countForPopularity(option.id)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Availability Toggle */}
            <div className="border-t border-[#EAE2D6] pt-4 dark:border-[#2C2823]">
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#181411] dark:text-[#F4EFE6]">
                <span>In-stock items only</span>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => onInStockChange(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CEC5B6] accent-[#C2412D]"
                />
              </label>
            </div>
          </aside>
        ) : (
          <div className="space-y-2.5">
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Filter catalog by category"
            >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => onSelectCategory('all')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                  : 'bg-[#EAE2D6] text-[#46403B] hover:bg-[#DDD4C5] hover:text-[#181411] dark:bg-[#23201C] dark:text-[#BEB5AA] dark:hover:bg-[#2E2A25] dark:hover:text-[#F4EFE6]'
              }`}
            >
              All ({activeProductsCount})
            </button>
            {DEPARTMENTS.map((dept) => {
              const active = selectedCategory === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectCategory(dept.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                      : 'bg-[#EAE2D6] text-[#46403B] hover:bg-[#DDD4C5] hover:text-[#181411] dark:bg-[#23201C] dark:text-[#BEB5AA] dark:hover:bg-[#2E2A25] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {dept.index}. {dept.shortName}
                </button>
              );
            })}
            </div>

            {onPopularityFilterChange && (
              <div className="flex flex-wrap items-center gap-1.5">
                {POPULARITY_OPTIONS.map((opt) => {
                  const active = popularityFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onPopularityFilterChange(opt.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--brand-primary)] text-white'
                          : 'bg-[#F3EEE4] text-[#46403B] hover:bg-[#E7DFD2] dark:bg-[#211E1A] dark:text-[#BEB5AA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Product Results Column */}
        <div className={standalone ? 'lg:col-span-9' : ''}>
          {/* Active Filter Chips Bar */}
          {hasActiveFilters && (
            <div
              data-testid="active-filter-chips"
              className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#E5DDD0] bg-[#FAF7F1] px-3 py-2 text-xs dark:border-[#2D2924] dark:bg-[#171512]"
            >
              <span className="font-semibold text-[#5C534B] dark:text-[#B8AFA4]">Active:</span>
              {activeDept && (
                <button
                  type="button"
                  onClick={() => onSelectCategory('all')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCC0] bg-white px-2.5 py-1 font-medium text-[#181411] hover:border-[#C2412D] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
                >
                  <span>Category: {activeDept.shortName}</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
              {popularityFilter !== 'all' && onPopularityFilterChange && (
                <button
                  type="button"
                  onClick={() => onPopularityFilterChange('all')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCC0] bg-white px-2.5 py-1 font-medium text-[#181411] hover:border-[#C2412D] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
                >
                  <span>{activePopularityLabel}</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
              {(minPrice !== undefined || maxPrice !== undefined) && (
                <button
                  type="button"
                  onClick={() => onPriceRangeChange(undefined, undefined)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCC0] bg-white px-2.5 py-1 font-mono font-medium text-[#181411] hover:border-[#C2412D] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
                >
                  <span>
                    {formatInr(effectiveMin)} – {formatInr(effectiveMax)}
                  </span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCC0] bg-white px-2.5 py-1 font-medium text-[#181411] hover:border-[#C2412D] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
                >
                  <span>“{searchQuery.trim()}”</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => onInStockChange(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCC0] bg-white px-2.5 py-1 font-medium text-[#181411] hover:border-[#C2412D] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
                >
                  <span>In Stock</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
              {savedOnly && onToggleSavedOnly && (
                <button
                  type="button"
                  onClick={() => onToggleSavedOnly(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCC0] bg-white px-2.5 py-1 font-medium text-[#181411] hover:border-[#C2412D] dark:border-[#3A352F] dark:bg-[#221F1B] dark:text-[#F4EFE6]"
                >
                  <span>Saved Only</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
              <button
                type="button"
                data-testid="clear-all-filters-btn"
                onClick={onResetFilters}
                className="ml-auto font-semibold text-[#C2412D] hover:underline dark:text-[#E06852]"
              >
                Clear All
              </button>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#615850] dark:text-[#ABA196]">
            <span>
              Showing{' '}
              <strong
                data-testid="catalog-result-count"
                className="font-mono text-[#181411] tabular-nums dark:text-[#F4EFE6]"
              >
                {displayedProducts.length}
              </strong>{' '}
              of{' '}
              <strong className="font-mono text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                {filteredProducts.length}
              </strong>{' '}
              products
            </span>
            <span>
              {freeShippingThreshold <= 0
                ? 'Free standard shipping on all orders'
                : `Free standard shipping on orders over ${formatInr(freeShippingThreshold)}`}{' '}
              · Cash on Delivery supported
            </span>
          </div>

          {displayedProducts.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA]/95 px-6 py-14 text-center dark:border-[#2F2B26] dark:bg-[#191714]/95">
              <p className="text-lg font-bold text-[#181411] dark:text-[#F4EFE6]">
                {activeProductsCount === 0
                  ? activeDept
                    ? `${activeDept.name} is ready for products`
                    : 'Your 10 categories are ready for products'
                  : activeDept && countForDepartment(activeDept.id) === 0
                    ? `No products added to ${activeDept.name} yet`
                    : 'No products match your current filters'}
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#615850] dark:text-[#ABA196]">
                {activeProductsCount === 0 || (activeDept && countForDepartment(activeDept.id) === 0)
                  ? isAdmin
                    ? 'Add your first product under this category from your Seller Console and it will appear live to shoppers immediately.'
                    : 'New factory-sealed items are being curated for this category. You can explore sample items below or check back soon.'
                  : 'Try widening your price range, switching popularity filter, clearing your search query, or viewing all 10 categories.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {activeProductsCount === 0 && onLoadSampleCatalog && (
                  <button
                    type="button"
                    data-testid="load-sample-catalog-btn"
                    onClick={onLoadSampleCatalog}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#181411] px-5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary)] dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[var(--brand-primary)] dark:hover:text-white"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Load Sample Catalog (10 Items)</span>
                  </button>
                )}
                {isAdmin && onQuickAddProduct && (
                  <button
                    type="button"
                    onClick={() =>
                      onQuickAddProduct(
                        selectedCategory === 'all' ? 'health-personal-care' : selectedCategory
                      )
                    }
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {activeDept ? `Add Product to ${activeDept.shortName}` : 'Add First Product'}
                    </span>
                  </button>
                )}
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="h-11 rounded-xl border border-[#CEC5B6] bg-white px-5 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A352F] dark:bg-[#23201C] dark:text-[#F4EFE6] dark:hover:border-[#6B6258]"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              data-testid="product-grid"
              className={`mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 ${
                standalone ? 'xl:grid-cols-3' : 'lg:grid-cols-3'
              }`}
            >
              {displayedProducts.map((product) => {
                const dept = getDepartmentById(product.categoryId);
                const isAdded = addedToastId === product.id;
                const outOfStock = product.stock <= 0;
                const defaultPack = product.packOptions[0] || product.unitLabel || 'Standard';
                const standardCartItem = cart.find(
                  (c) => c.productId === product.id && c.packOption === defaultPack
                );

                const isSaved = wishlistSet.has(product.id);

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-[#2F2B26] dark:bg-[#191714] dark:hover:border-[#49423B]"
                  >
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => onInspectProduct(product)}
                        aria-label={`View ${product.name} details`}
                        className="block w-full text-left"
                      >
                        <ProductVisual
                          name={product.name}
                          sku={product.sku}
                          categoryId={product.categoryId}
                          image={product.image}
                          unitLabel={product.unitLabel}
                        />
                      </button>

                      {onToggleWishlist && (
                        <button
                          type="button"
                          data-testid={`wishlist-toggle-${product.id}`}
                          aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name} to wishlist`}
                          aria-pressed={isSaved}
                          onClick={() => onToggleWishlist(product.id)}
                          className={`absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-xs transition-colors ${
                            isSaved
                              ? 'border-[#C2412D] bg-[#C2412D] text-white'
                              : 'border-[#DDD6CA] bg-[#FFFEFA]/95 text-[#615850] hover:border-[#C2412D] hover:text-[#C2412D] dark:border-[#342F2A] dark:bg-[#191714]/95 dark:text-[#ABA196] dark:hover:text-[#E86D57]'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-medium text-[#615850] dark:text-[#ABA196]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{dept.shortName}</span>
                            {((product.popularity ?? 0) >= 850 || product.featured) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[#2F4F44] dark:text-[#7BB8A2]">
                                  {(product.popularity ?? 0) >= 850 ? 'Popular' : 'Featured'}
                                </span>
                              </>
                            )}
                            {product.stock <= 25 && product.stock > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#C2412D] dark:text-[#E06852]">Low Stock</span>
                              </>
                            )}
                          </div>
                          {isAdmin && onDeleteProduct && (
                            confirmDeleteId === product.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === product.id}
                                  onClick={async () => {
                                    setDeletingId(product.id);
                                    try {
                                      await onDeleteProduct(product);
                                    } finally {
                                      setDeletingId(null);
                                      setConfirmDeleteId(null);
                                    }
                                  }}
                                  className="rounded-md bg-[#C2412D] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#A13221]"
                                >
                                  {deletingId === product.id ? '...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[#615850] hover:text-[#181411] dark:text-[#ABA196]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                aria-label={`Delete ${product.name}`}
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#C2412D] hover:bg-[#FDF2F0] dark:text-[#E86D57] dark:hover:bg-[#2B1B18]"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            )
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onInspectProduct(product)}
                          className="mt-1.5 block text-left text-base font-bold text-[#181411] transition-colors hover:text-[#C2412D] dark:text-[#F4EFE6] dark:hover:text-[#E06852]"
                        >
                          {product.name}
                        </button>

                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#615850] dark:text-[#ABA196]">
                          {product.description}
                        </p>
                      </div>

                      <div className="mt-4 space-y-3 border-t border-[#EFE9DD] pt-3.5 dark:border-[#2C2823]">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="font-mono text-base font-bold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                              {formatInr(product.price)}
                            </span>
                            {(() => {
                              const disc = calculateDiscount(product.originalPrice, product.price);
                              return disc.hasDiscount && product.originalPrice ? (
                                <>
                                  <span className="font-mono text-xs text-[#5C534B] line-through tabular-nums dark:text-[#B8AFA4]">
                                    {formatInr(product.originalPrice)}
                                  </span>
                                  <span className="font-mono text-[11px] font-bold text-[#2F4F44] dark:text-[#6EC1A4]">
                                    {disc.discountPercent}% OFF
                                  </span>
                                </>
                              ) : null;
                            })()}
                          </div>
                          <span className="text-[11px] text-[#5C534B] whitespace-nowrap dark:text-[#B8AFA4]">
                            {outOfStock ? 'Sold out' : `${product.stock} in stock`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {standardCartItem ? (
                            <div className="inline-flex h-10 items-center justify-between rounded-xl border border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(product.id, defaultPack, -1)}
                                aria-label={`Decrease ${product.name} quantity in bag`}
                                className="inline-flex h-10 w-9 items-center justify-center rounded-l-xl hover:bg-white/15 dark:hover:bg-black/10"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-center font-mono text-xs font-semibold tabular-nums">
                                {standardCartItem.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={standardCartItem.quantity >= product.stock}
                                onClick={() => onUpdateQty(product.id, defaultPack, 1)}
                                aria-label={`Increase ${product.name} quantity in bag`}
                                className="inline-flex h-10 w-9 items-center justify-center rounded-r-xl hover:bg-white/15 disabled:opacity-40 dark:hover:bg-black/10"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => onAddToCart(product)}
                              aria-label={`Add ${product.name} to bag`}
                              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                isAdded
                                  ? 'border-[#2F4F44] bg-[#2F4F44] text-white'
                                  : 'border-[#181411] bg-[#FFFEFA] text-[#181411] hover:bg-[#181411] hover:text-white disabled:border-[#D4CCC0] disabled:text-[#5C534B] dark:border-[#F4EFE6] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411] dark:disabled:border-[#322E29] dark:disabled:text-[#B8AFA4]'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Add to Bag</span>
                                </>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => onBuyNow(product)}
                            aria-label={`Buy ${product.name} now`}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:bg-[#D4CCC0] whitespace-nowrap dark:disabled:bg-[#322E29] dark:disabled:text-[#B8AFA4]"
                          >
                            <Zap className="h-3.5 w-3.5 fill-current" />
                            <span>{outOfStock ? 'Sold Out' : 'Buy Now'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {displayedProducts.length < filteredProducts.length && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onLoadMore}
                className="h-11 rounded-xl border border-[#181411] bg-[#FFFEFA] px-6 text-sm font-semibold text-[#181411] transition-colors hover:bg-[#181411] hover:text-white dark:border-[#F4EFE6] dark:bg-[#191714] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411]"
              >
                Load More Products
              </button>
              <button
                type="button"
                onClick={onShowAll}
                className="h-11 rounded-xl px-4 text-sm font-medium text-[#615850] hover:text-[#181411] dark:text-[#ABA196] dark:hover:text-[#F4EFE6]"
              >
                Show All ({filteredProducts.length})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
