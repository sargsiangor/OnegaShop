'use client';

import React, { useState, useMemo, useEffect, useRef, Suspense, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Search,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import styles from './page.module.css';
import ProductCard from '@/components/ProductCard/ProductCard';
import { useLanguage } from '@/context/LanguageContext';
import { MOCK_PRODUCTS, Product } from '@/data/mockProducts';
import ProductDetailsModal from '@/components/ProductDetailsModal/ProductDetailsModal';
import ProductsBackgroundVideo from '@/components/ProductsBackgroundVideo/ProductsBackgroundVideo';
import CategorySidebar, {
  CatalogFilterState,
  FilterCounts,
} from '@/components/CategorySidebar/CategorySidebar';
import { translateCategory } from '@/utils/categoryTranslations';
import { useCategories } from '@/context/CategoriesContext';
import { trackStoreEvent } from '@/utils/analytics';
import { useTheme } from '@/context/ThemeContext';
import { HERO_THEMES } from '@/config/heroThemes';

const MOBILE_QUICK_CATEGORIES: Array<{
  id: string;
  label: { en: string; ru: string; arm: string };
}> = [
  { id: 'all', label: { en: 'All', ru: 'Все', arm: 'Բոլորը' } },
  { id: 'makeup', label: { en: 'Makeup', ru: 'Макияж', arm: 'Դիմահարդարում' } },
  { id: 'care', label: { en: 'Skincare', ru: 'Уход', arm: 'Խնամք' } },
  { id: 'fragrance', label: { en: 'Fragrance', ru: 'Парфюмерия', arm: 'Օծանելիք' } },
  { id: 'hair', label: { en: 'Hair', ru: 'Волосы', arm: 'Մազեր' } },
  { id: 'nails', label: { en: 'Nails', ru: 'Ногти', arm: 'Եղունգներ' } },
  { id: 'body', label: { en: 'Body', ru: 'Тело', arm: 'Մարմին' } },
  { id: 'men', label: { en: 'Men', ru: 'Мужчинам', arm: 'Տղամարդկանց' } },
];

function normalizeCatKey(raw: string): string {
  const k = raw.trim().toLowerCase();
  return k === 'skincare' ? 'care' : k;
}

function getEffectivePrice(p: Product): number {
  return p.discountPrice !== null &&
    p.discountPrice !== undefined &&
    Number(p.discountPrice) > 0 &&
    Number(p.discountPrice) < Number(p.price)
    ? Number(p.discountPrice)
    : Number(p.price);
}

function ProductsPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { lang } = useLanguage();
  const { categories: liveCategories } = useCategories();
  const langKey = (lang === 'arm' || lang === 'ru' ? lang : 'en') as 'en' | 'ru' | 'arm';

  const mobileQuickCategories = useMemo(() => {
    const allPill = {
      id: 'all',
      label: { en: 'All', ru: 'Все', arm: 'Բոլորը' },
    };
    if (!liveCategories.length) return MOBILE_QUICK_CATEGORIES;
    return [
      allPill,
      ...liveCategories
        .filter((c) => c.id !== 'brands')
        .map((c) => ({ id: c.id, label: c.name })),
    ];
  }, [liveCategories]);

  const [filters, setFilters] = useState<CatalogFilterState>({
    categories: [],
    subcategory: null,
    subsubcategory: null,
    brands: [],
    minPrice: '',
    maxPrice: '',
    inStockOnly: false,
    onSaleOnly: false,
    onlyNew: false,
    sortOrder: 'default',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isSelfUrlSyncRef = useRef(false);
  const urlSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTrackedSearchRef = useRef<string>('');
  const filtersRef = useRef(filters);
  const searchQueryRef = useRef(searchQuery);
  filtersRef.current = filters;
  searchQueryRef.current = searchQuery;

  // Shared site-wide color theme synced across all pages
  const { themeIndex, selectTheme } = useTheme();

  useEffect(() => {
    return () => {
      if (urlSyncTimerRef.current) clearTimeout(urlSyncTimerRef.current);
    };
  }, []);

  // Body scroll-lock & Escape key handler for mobile filter drawer
  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileDrawerOpen(false);
    };
    document.addEventListener('keydown', handleEsc);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMobileDrawerOpen]);

  // Floating back-to-top button visibility on long catalog scrolls
  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 520);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelectTheme = (idx: number) => {
    selectTheme(idx);
  };

  // Read filters from URL search params (initial load, MegaMenu navigation, Back/Forward)
  useEffect(() => {
    if (isSelfUrlSyncRef.current) {
      isSelfUrlSyncRef.current = false;
      return;
    }

    const catParam = searchParams.get('category');
    const subParam = searchParams.get('subcategory');
    const sub2Param = searchParams.get('subsubcategory');
    const brandsParam = searchParams.get('brands');
    const minParam = searchParams.get('minPrice') || '';
    const maxParam = searchParams.get('maxPrice') || '';
    const inStockParam = searchParams.get('inStock') === '1';
    const onSaleParam = searchParams.get('onSale') === '1';
    const newParam = searchParams.get('new') === '1';
    const sortParam = searchParams.get('sort');
    const qParam = searchParams.get('q') || '';

    let cats: string[] = [];
    let isNew = newParam;

    if (catParam) {
      const split = catParam
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (split.some((c) => c.toLowerCase() === 'new')) {
        isNew = true;
      }
      cats = split.filter((c) => c.toLowerCase() !== 'new');
    }

    setFilters({
      categories: cats,
      subcategory: subParam || null,
      subsubcategory: sub2Param || null,
      brands: brandsParam
        ? brandsParam
            .split(',')
            .map((b) => b.trim())
            .filter(Boolean)
        : [],
      minPrice: minParam,
      maxPrice: maxParam,
      inStockOnly: inStockParam,
      onSaleOnly: onSaleParam,
      onlyNew: isNew,
      sortOrder:
        sortParam === 'lowToHigh' || sortParam === 'highToLow' ? sortParam : 'default',
    });
    setSearchQuery(qParam);
  }, [searchParams]);

  const syncUrlImmediate = useCallback(
    (nextFilters: CatalogFilterState, nextQuery: string) => {
      if (urlSyncTimerRef.current) {
        clearTimeout(urlSyncTimerRef.current);
        urlSyncTimerRef.current = null;
      }
      const params = new URLSearchParams();
      if (nextFilters.categories.length > 0) {
        params.set('category', nextFilters.categories.join(','));
      }
      if (nextFilters.subcategory) params.set('subcategory', nextFilters.subcategory);
      if (nextFilters.subsubcategory) params.set('subsubcategory', nextFilters.subsubcategory);
      if (nextFilters.brands.length > 0) params.set('brands', nextFilters.brands.join(','));
      if (nextFilters.minPrice.trim()) params.set('minPrice', nextFilters.minPrice.trim());
      if (nextFilters.maxPrice.trim()) params.set('maxPrice', nextFilters.maxPrice.trim());
      if (nextFilters.inStockOnly) params.set('inStock', '1');
      if (nextFilters.onSaleOnly) params.set('onSale', '1');
      if (nextFilters.onlyNew) params.set('new', '1');
      if (nextFilters.sortOrder !== 'default') params.set('sort', nextFilters.sortOrder);
      if (nextQuery.trim()) params.set('q', nextQuery.trim());

      const qs = params.toString();
      const targetUrl = qs ? `/products?${qs}` : '/products';
      const currentQs = searchParams.toString();
      const currentUrl = currentQs ? `/products?${currentQs}` : '/products';
      if (targetUrl === currentUrl) return;

      isSelfUrlSyncRef.current = true;
      router.replace(targetUrl, { scroll: false });
    },
    [router, searchParams],
  );

  const syncUrlDebounced = useCallback(
    (nextFilters: CatalogFilterState, nextQuery: string) => {
      if (urlSyncTimerRef.current) clearTimeout(urlSyncTimerRef.current);
      urlSyncTimerRef.current = setTimeout(() => {
        syncUrlImmediate(nextFilters, nextQuery);
      }, 280);
    },
    [syncUrlImmediate],
  );

  const updateFilters = useCallback(
    (
      updater: (prev: CatalogFilterState) => CatalogFilterState,
      options?: { debounceUrl?: boolean },
    ) => {
      setFilters((prev) => {
        const next = updater(prev);
        if (options?.debounceUrl) {
          syncUrlDebounced(next, searchQueryRef.current);
        } else {
          syncUrlImmediate(next, searchQueryRef.current);
        }
        return next;
      });
    },
    [syncUrlDebounced, syncUrlImmediate],
  );

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (!value) {
      syncUrlImmediate(filtersRef.current, '');
    } else {
      syncUrlDebounced(filtersRef.current, value);
    }
  };

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/products`,
        );
        if (res.ok) {
          const data = await res.json();
          setProducts(data.length > 0 ? data : MOCK_PRODUCTS);
        } else {
          setProducts(MOCK_PRODUCTS);
        }
      } catch (err) {
        console.error('Failed to fetch products', err);
        setProducts(MOCK_PRODUCTS);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProducts();
  }, []);

  const getTranslation = (key: string) => {
    const translations: Record<string, Record<string, string>> = {
      en: {
        allProducts: 'All Products',
        results: 'items',
        noProducts: 'No products match your selected filters.',
        searchPlaceholder: 'Search cosmetics, brands, categories...',
        clearAll: 'Clear all',
        filtersBtn: 'Filters',
        showProducts: 'Show Products',
        inStock: 'In Stock',
        onSale: 'On Sale',
        newOnly: 'New Arrivals',
        sortFeatured: 'Sort: Featured',
        sortPriceAsc: 'Price: Low → High',
        sortPriceDesc: 'Price: High → Low',
      },
      ru: {
        allProducts: 'Все товары',
        results: 'товаров',
        noProducts: 'Нет товаров, соответствующих выбранным фильтрам.',
        searchPlaceholder: 'Поиск косметики, брендов, категорий...',
        clearAll: 'Сбросить все',
        filtersBtn: 'Фильтры',
        showProducts: 'Показать товары',
        inStock: 'В наличии',
        onSale: 'Со скидкой',
        newOnly: 'Новинки',
        sortFeatured: 'По умолчанию',
        sortPriceAsc: 'Цена: по возр.',
        sortPriceDesc: 'Цена: по убыв.',
      },
      arm: {
        allProducts: 'Բոլոր ապրանքները',
        results: 'ապրանք',
        noProducts: 'Ընտրված ֆիլտրերին համապատասխան ապրանքներ չկան։',
        searchPlaceholder: 'Որոնել կոսմետիկա, բրենդ, կատեգորիա...',
        clearAll: 'Մաքրել բոլորը',
        filtersBtn: 'Ֆիլտրեր',
        showProducts: 'Ցույց տալ ապրանքները',
        inStock: 'Առկա',
        onSale: 'Զեղչված',
        newOnly: 'Նորույթներ',
        sortFeatured: 'Լռելյայն',
        sortPriceAsc: 'Գին՝ էժանից',
        sortPriceDesc: 'Գին՝ թանկից',
      },
    };
    return translations[lang]?.[key] || translations.en[key] || key;
  };

  // Compute live counts across categories, subcategories, brands, and catalog price bounds
  const filterCounts: FilterCounts = useMemo(() => {
    const byCategory: Record<string, number> = {};
    const bySubcategory: Record<string, number> = {};
    const bySubsubcategory: Record<string, number> = {};
    const brandMap = new Map<string, number>();
    let minP = Infinity;
    let maxP = 0;

    for (const p of products) {
      const pAny = p as any;
      const catKey = normalizeCatKey(p.category || '');
      if (catKey) byCategory[catKey] = (byCategory[catKey] || 0) + 1;

      const sub1 = (pAny.subcategory1 || '').trim().toLowerCase();
      if (sub1) bySubcategory[sub1] = (bySubcategory[sub1] || 0) + 1;

      const sub2 = (pAny.subcategory2 || '').trim().toLowerCase();
      if (sub2) bySubsubcategory[sub2] = (bySubsubcategory[sub2] || 0) + 1;

      const brand = typeof pAny.brand === 'string' ? pAny.brand.trim() : '';
      if (brand) brandMap.set(brand, (brandMap.get(brand) || 0) + 1);

      const price = getEffectivePrice(p);
      if (price < minP) minP = price;
      if (price > maxP) maxP = price;
    }

    const byBrand = Array.from(brandMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return {
      byCategory,
      bySubcategory,
      bySubsubcategory,
      byBrand,
      catalogMinPrice: minP === Infinity ? 0 : minP,
      catalogMaxPrice: maxP,
    };
  }, [products]);

  const filteredAndSortedProducts = useMemo(() => {
    let result = products;

    if (filters.categories.length > 0) {
      const normalizedSelected = filters.categories.map(normalizeCatKey);
      result = result.filter((p) =>
        normalizedSelected.includes(normalizeCatKey(p.category || '')),
      );
    }

    if (filters.subcategory) {
      const subNorm = filters.subcategory.toLowerCase();
      result = result.filter((p) => {
        const pAny = p as any;
        return (
          (pAny.subcategory1 || '').toLowerCase() === subNorm ||
          (pAny.subcategory2 || '').toLowerCase() === subNorm
        );
      });
    }

    if (filters.subsubcategory) {
      const sub2Norm = filters.subsubcategory.toLowerCase();
      result = result.filter((p) => {
        const pAny = p as any;
        return (
          (pAny.subcategory2 || '').toLowerCase() === sub2Norm ||
          (pAny.subcategory1 || '').toLowerCase() === sub2Norm
        );
      });
    }

    if (filters.brands.length > 0) {
      const brandSet = new Set(filters.brands.map((b) => b.toLowerCase()));
      result = result.filter((p) => {
        const b = typeof (p as any).brand === 'string' ? (p as any).brand.trim().toLowerCase() : '';
        return brandSet.has(b);
      });
    }

    if (filters.inStockOnly) {
      result = result.filter((p) => {
        const pAny = p as any;
        const available = pAny.isAvailable !== false;
        const qty = pAny.quantity !== undefined ? Number(pAny.quantity) : 1;
        return available && qty > 0;
      });
    }

    if (filters.onSaleOnly) {
      result = result.filter(
        (p) =>
          p.discountPrice !== null &&
          p.discountPrice !== undefined &&
          Number(p.discountPrice) > 0 &&
          Number(p.discountPrice) < Number(p.price),
      );
    }

    if (filters.onlyNew) {
      result = result.filter((p) => Boolean((p as any).isNew));
    }

    const minVal = filters.minPrice.trim() !== '' ? Number(filters.minPrice) : null;
    const maxVal = filters.maxPrice.trim() !== '' ? Number(filters.maxPrice) : null;
    if (minVal !== null && !Number.isNaN(minVal)) {
      result = result.filter((p) => getEffectivePrice(p) >= minVal);
    }
    if (maxVal !== null && !Number.isNaN(maxVal)) {
      result = result.filter((p) => getEffectivePrice(p) <= maxVal);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter((p) => {
        const pAny = p as any;
        const fields = [
          p.name?.en,
          p.name?.ru,
          p.name?.arm,
          p.category,
          translateCategory(p.category, lang),
          pAny.brand,
          pAny.subcategory1,
          pAny.subcategory2,
        ];
        return fields.some((val) => typeof val === 'string' && val.toLowerCase().includes(q));
      });
    }

    if (filters.sortOrder === 'lowToHigh') {
      result = [...result].sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (filters.sortOrder === 'highToLow') {
      result = [...result].sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    }

    return result;
  }, [products, filters, searchQuery, lang]);

  // Log finished catalog searches (debounced 950ms so we only record real queries, not keystrokes)
  useEffect(() => {
    if (isLoading) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const key = `${trimmed.toLowerCase()}:${filteredAndSortedProducts.length}`;
    if (lastTrackedSearchRef.current === key) return;

    const timer = setTimeout(() => {
      lastTrackedSearchRef.current = key;
      trackStoreEvent({
        type: 'search',
        query: trimmed,
        resultCount: filteredAndSortedProducts.length,
      });
    }, 950);
    return () => clearTimeout(timer);
  }, [searchQuery, filteredAndSortedProducts.length, isLoading]);

  // Handlers
  const handleToggleCategory = (categoryId: string) => {
    const targetNorm = normalizeCatKey(categoryId);
    updateFilters((prev) => {
      const exists = prev.categories.some((c) => normalizeCatKey(c) === targetNorm);
      const nextCats = exists
        ? prev.categories.filter((c) => normalizeCatKey(c) !== targetNorm)
        : [...prev.categories, categoryId];
      return {
        ...prev,
        categories: nextCats,
        subcategory: exists ? null : prev.subcategory,
        subsubcategory: exists ? null : prev.subsubcategory,
      };
    });
  };

  const handleSelectQuickCategory = (catId: string) => {
    if (catId === 'all') {
      updateFilters((prev) => ({
        ...prev,
        categories: [],
        subcategory: null,
        subsubcategory: null,
      }));
      return;
    }
    const norm = normalizeCatKey(catId);
    updateFilters((prev) => {
      const isSoleSelected =
        prev.categories.length === 1 &&
        normalizeCatKey(prev.categories[0]) === norm &&
        !prev.subcategory &&
        !prev.subsubcategory;
      return {
        ...prev,
        categories: isSoleSelected ? [] : [catId],
        subcategory: null,
        subsubcategory: null,
      };
    });
  };

  const handleCycleMobileSort = () => {
    updateFilters((prev) => {
      const nextSort: CatalogFilterState['sortOrder'] =
        prev.sortOrder === 'default'
          ? 'lowToHigh'
          : prev.sortOrder === 'lowToHigh'
            ? 'highToLow'
            : 'default';
      return { ...prev, sortOrder: nextSort };
    });
  };

  const handleSelectSubcategory = (categoryId: string, subcategoryId: string) => {
    updateFilters((prev) => {
      const sameSub =
        prev.subcategory?.toLowerCase() === subcategoryId.toLowerCase() && !prev.subsubcategory;
      return {
        ...prev,
        categories: [categoryId],
        subcategory: sameSub ? null : subcategoryId,
        subsubcategory: null,
      };
    });
  };

  const handleSelectSubsubcategory = (
    categoryId: string,
    subcategoryId: string,
    subsubcategoryId: string,
  ) => {
    updateFilters((prev) => {
      const same = prev.subsubcategory?.toLowerCase() === subsubcategoryId.toLowerCase();
      return {
        ...prev,
        categories: [categoryId],
        subcategory: subcategoryId,
        subsubcategory: same ? null : subsubcategoryId,
      };
    });
  };

  const handleToggleBrand = (brand: string) => {
    updateFilters((prev) => {
      const exists = prev.brands.some((b) => b.toLowerCase() === brand.toLowerCase());
      return {
        ...prev,
        brands: exists
          ? prev.brands.filter((b) => b.toLowerCase() !== brand.toLowerCase())
          : [...prev.brands, brand],
      };
    });
  };

  const handleResetAll = () => {
    const empty: CatalogFilterState = {
      categories: [],
      subcategory: null,
      subsubcategory: null,
      brands: [],
      minPrice: '',
      maxPrice: '',
      inStockOnly: false,
      onSaleOnly: false,
      onlyNew: false,
      sortOrder: 'default',
    };
    setFilters(empty);
    setSearchQuery('');
    syncUrlImmediate(empty, '');
  };

  const activeFilterCount =
    filters.categories.length +
    (filters.subcategory ? 1 : 0) +
    (filters.subsubcategory ? 1 : 0) +
    filters.brands.length +
    (filters.minPrice.trim() || filters.maxPrice.trim() ? 1 : 0) +
    (filters.inStockOnly ? 1 : 0) +
    (filters.onSaleOnly ? 1 : 0) +
    (filters.onlyNew ? 1 : 0);

  const hasActiveChips = activeFilterCount > 0 || searchQuery.trim().length > 0;

  const headingTitle = (() => {
    if (filters.subsubcategory) return translateCategory(filters.subsubcategory, lang);
    if (filters.subcategory) return translateCategory(filters.subcategory, lang);
    if (filters.categories.length === 1) return translateCategory(filters.categories[0], lang);
    if (filters.onlyNew) return getTranslation('newOnly');
    return getTranslation('allProducts');
  })();

  const mobileSortLabel =
    filters.sortOrder === 'lowToHigh'
      ? getTranslation('sortPriceAsc')
      : filters.sortOrder === 'highToLow'
        ? getTranslation('sortPriceDesc')
        : getTranslation('sortFeatured');

  const renderFilterSidebar = (embedded = false) => (
    <CategorySidebar
      filters={filters}
      counts={filterCounts}
      activeFilterCount={activeFilterCount}
      onToggleCategory={handleToggleCategory}
      onSelectSubcategory={handleSelectSubcategory}
      onSelectSubsubcategory={handleSelectSubsubcategory}
      onToggleBrand={handleToggleBrand}
      onPriceChange={(minPrice, maxPrice) =>
        updateFilters((prev) => ({ ...prev, minPrice, maxPrice }), { debounceUrl: true })
      }
      onToggleInStock={() =>
        updateFilters((prev) => ({ ...prev, inStockOnly: !prev.inStockOnly }))
      }
      onToggleOnSale={() =>
        updateFilters((prev) => ({ ...prev, onSaleOnly: !prev.onSaleOnly }))
      }
      onToggleOnlyNew={() =>
        updateFilters((prev) => ({ ...prev, onlyNew: !prev.onlyNew }))
      }
      onSortChange={(sortOrder) => updateFilters((prev) => ({ ...prev, sortOrder }))}
      onResetAll={handleResetAll}
      embedded={embedded}
      onClose={embedded ? () => setIsMobileDrawerOpen(false) : undefined}
    />
  );

  const normalizedSelectedCats = filters.categories.map(normalizeCatKey);

  return (
    <>
      <ProductsBackgroundVideo />
      <div className={styles.pageOverlay} />

      <div className={styles.container}>
        {/* Desktop Unified Sticky Scrollable Filter Rail */}
        <div className={styles.sidebarColumn}>{renderFilterSidebar(false)}</div>

        <main className={styles.mainContent}>
          <div className={styles.catalogHeaderBar}>
            <div className={styles.titleBlock}>
              <h1 className={styles.pageTitle}>{headingTitle}</h1>
              <span className={styles.resultsBadge}>
                {filteredAndSortedProducts.length} {getTranslation('results')}
              </span>
            </div>

            {/* Color Theme Picker (rotates every 30s until manually selected) */}
            <div className={styles.themeDots} role="group" aria-label="Color theme selector">
              {HERO_THEMES.map((theme, idx) => (
                <button
                  key={theme.id}
                  type="button"
                  className={`${styles.themeDot} ${
                    idx === themeIndex ? styles.themeDotActive : ''
                  }`}
                  style={{ backgroundColor: theme.salmon }}
                  onClick={() => handleSelectTheme(idx)}
                  aria-label={`Select ${theme.label} theme`}
                  title={theme.label}
                />
              ))}
            </div>

            <div className={styles.headerControls}>
              <div className={styles.searchBar}>
                <Search size={16} className={styles.searchIcon} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder={getTranslation('searchPlaceholder')}
                  className={styles.searchInput}
                  aria-label="Search products"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className={styles.searchClearBtn}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Mobile Twin Action Bar: Filters Drawer + 1-Tap Sort Cycling Pill */}
              <div className={styles.mobileActionRow}>
                <button
                  type="button"
                  className={styles.mobileFilterBtn}
                  onClick={() => setIsMobileDrawerOpen(true)}
                >
                  <SlidersHorizontal size={15} />
                  <span>{getTranslation('filtersBtn')}</span>
                  {activeFilterCount > 0 && (
                    <span className={styles.mobileFilterCount}>{activeFilterCount}</span>
                  )}
                </button>

                <button
                  type="button"
                  className={`${styles.mobileSortBtn} ${
                    filters.sortOrder !== 'default' ? styles.mobileSortBtnActive : ''
                  }`}
                  onClick={handleCycleMobileSort}
                >
                  {filters.sortOrder === 'lowToHigh' ? (
                    <ArrowUp size={15} />
                  ) : filters.sortOrder === 'highToLow' ? (
                    <ArrowDown size={15} />
                  ) : (
                    <ArrowUpDown size={15} />
                  )}
                  <span className={styles.mobileSortText}>{mobileSortLabel}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Quick-Category Swipe Rail (hidden on desktop where left sidebar is visible) */}
          <nav className={styles.mobileCategoryRail} aria-label="Quick categories">
            {mobileQuickCategories.map((item) => {
              const isActive =
                item.id === 'all'
                  ? filters.categories.length === 0 &&
                    !filters.subcategory &&
                    !filters.subsubcategory
                  : normalizedSelectedCats.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.mobileCatPill} ${
                    isActive ? styles.mobileCatPillActive : ''
                  }`}
                  onClick={() => handleSelectQuickCategory(item.id)}
                >
                  {item.label[langKey]}
                </button>
              );
            })}
          </nav>

          {hasActiveChips && (
            <div className={styles.activeChipsBar}>
              {filters.categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={styles.filterChip}
                  onClick={() => handleToggleCategory(cat)}
                >
                  <span>{translateCategory(cat, lang)}</span>
                  <X size={13} />
                </button>
              ))}
              {filters.subcategory && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() =>
                    updateFilters((prev) => ({
                      ...prev,
                      subcategory: null,
                      subsubcategory: null,
                    }))
                  }
                >
                  <span>{translateCategory(filters.subcategory, lang)}</span>
                  <X size={13} />
                </button>
              )}
              {filters.subsubcategory && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() =>
                    updateFilters((prev) => ({ ...prev, subsubcategory: null }))
                  }
                >
                  <span>{translateCategory(filters.subsubcategory, lang)}</span>
                  <X size={13} />
                </button>
              )}
              {filters.brands.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={styles.filterChip}
                  onClick={() => handleToggleBrand(b)}
                >
                  <span>{b}</span>
                  <X size={13} />
                </button>
              ))}
              {(filters.minPrice.trim() || filters.maxPrice.trim()) && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() =>
                    updateFilters((prev) => ({ ...prev, minPrice: '', maxPrice: '' }))
                  }
                >
                  <span>
                    {filters.minPrice.trim() || '0'} – {filters.maxPrice.trim() || '∞'} AMD
                  </span>
                  <X size={13} />
                </button>
              )}
              {filters.inStockOnly && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() =>
                    updateFilters((prev) => ({ ...prev, inStockOnly: false }))
                  }
                >
                  <span>{getTranslation('inStock')}</span>
                  <X size={13} />
                </button>
              )}
              {filters.onSaleOnly && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() =>
                    updateFilters((prev) => ({ ...prev, onSaleOnly: false }))
                  }
                >
                  <span>{getTranslation('onSale')}</span>
                  <X size={13} />
                </button>
              )}
              {filters.onlyNew && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() => updateFilters((prev) => ({ ...prev, onlyNew: false }))}
                >
                  <span>{getTranslation('newOnly')}</span>
                  <X size={13} />
                </button>
              )}
              {searchQuery.trim() && (
                <button
                  type="button"
                  className={styles.filterChip}
                  onClick={() => handleSearchChange('')}
                >
                  <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X size={13} />
                </button>
              )}
              <button type="button" className={styles.clearAllBtn} onClick={handleResetAll}>
                {getTranslation('clearAll')}
              </button>
            </div>
          )}

          {isLoading ? (
            <div className={styles.productGrid}>
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div key={idx} className={styles.skeletonCard} aria-hidden="true">
                  <div className={styles.skeletonImage} />
                  <div className={styles.skeletonLineLg} />
                  <div className={styles.skeletonLineSm} />
                  <div className={styles.skeletonBtn} />
                </div>
              ))}
            </div>
          ) : filteredAndSortedProducts.length > 0 ? (
            <div className={styles.productGrid}>
              {filteredAndSortedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onClick={(p) => {
                    setSelectedProduct(p);
                    setIsModalOpen(true);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>{getTranslation('noProducts')}</div>
          )}
        </main>
      </div>

      {/* Floating Back-to-Top Glass Pill on Long Catalog Scrolls */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            className={styles.scrollTopBtn}
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll back to top"
          >
            <ArrowUp size={19} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Slide-Over Frosted Glass Filter Drawer */}
      <AnimatePresence>
        {isMobileDrawerOpen && (
          <motion.div
            key="mobile-filter-overlay"
            className={styles.mobileDrawerOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setIsMobileDrawerOpen(false)}
          />
        )}
        {isMobileDrawerOpen && (
          <motion.div
            key="mobile-filter-drawer"
            className={styles.mobileDrawer}
            role="dialog"
            aria-modal="true"
            aria-label={getTranslation('filtersBtn')}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={styles.mobileDrawerScroll}>{renderFilterSidebar(true)}</div>
            <div className={styles.mobileDrawerFooter}>
              <button
                type="button"
                className={styles.showProductsBtn}
                onClick={() => setIsMobileDrawerOpen(false)}
              >
                {getTranslation('showProducts')} ({filteredAndSortedProducts.length})
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ProductDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        product={selectedProduct}
      />
    </>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div style={{ padding: '10rem 2rem', textAlign: 'center' }}>Loading...</div>}>
      <ProductsPageContent />
    </Suspense>
  );
}
