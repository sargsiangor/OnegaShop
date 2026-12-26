'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Edit2, Trash2, Search, Minus, Plus, ImageOff, Check, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCategories } from '@/context/CategoriesContext';
import { normalizeLang, translateCategory } from '@/utils/categoryTranslations';
import { isMediaUrl, resolveMediaUrl } from '@/utils/mediaUrl';
import { useAdminText, extractApiError } from './adminI18n';
import styles from './admin.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

interface Product {
  id: number;
  name: { en: string; ru?: string; arm?: string };
  price: number;
  discountPrice?: number | null;
  quantity: number;
  category: string;
  subcategory1?: string;
  brand?: string | null;
  image?: string | null;
  isAvailable: boolean;
  isNew?: boolean;
  [key: string]: any;
}

export default function AdminProductList({
  onEdit,
  refreshKey,
  onDataChange,
  onNotify,
}: {
  onEdit: (product: Product) => void;
  refreshKey?: number;
  onDataChange?: () => void;
  onNotify?: (message: string, type: 'success' | 'error') => void;
}) {
  const { lang } = useLanguage();
  const { categories } = useCategories();
  const safeLang = normalizeLang(lang);
  const t = useAdminText(lang);

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [discountFilter, setDiscountFilter] = useState<'all' | 'on_sale'>('all');

  const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});
  const [failedImgs, setFailedImgs] = useState<Record<number, boolean>>({});
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (confirmingDeleteId === null) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && deletingId === null) {
        setConfirmingDeleteId(null);
      }
    };
    const timer = setTimeout(() => {
      if (deletingId === null) setConfirmingDeleteId(null);
    }, 6000);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('keydown', onEsc);
      clearTimeout(timer);
    };
  }, [confirmingDeleteId, deletingId]);

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/products`, {
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : []);
        setError(null);
      } else {
        setError('Failed to fetch products.');
      }
    } catch {
      setError('An error occurred while fetching products.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [refreshKey]);

  const handleAdjustStock = async (product: Product, delta: number) => {
    const nextQty = Math.max(0, product.quantity + delta);
    if (nextQty === product.quantity || busyIds[product.id]) return;

    setBusyIds((prev) => ({ ...prev, [product.id]: true }));
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, quantity: nextQty } : p)),
    );

    try {
      const res = await fetch(`${API_URL}/api/admin/products/${product.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: nextQty }),
      });

      if (res.ok) {
        onNotify?.(t('stockUpdated'), 'success');
        onDataChange?.();
      } else {
        const data = await res.json().catch(() => ({}));
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, quantity: product.quantity } : p)),
        );
        onNotify?.(extractApiError(data, 'Failed to update stock.'), 'error');
      }
    } catch {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, quantity: product.quantity } : p)),
      );
      onNotify?.('Failed to update stock.', 'error');
    } finally {
      setBusyIds((prev) => ({ ...prev, [product.id]: false }));
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    if (busyIds[product.id]) return;
    const nextStatus = !product.isAvailable;

    setBusyIds((prev) => ({ ...prev, [product.id]: true }));
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, isAvailable: nextStatus } : p)),
    );

    try {
      const res = await fetch(`${API_URL}/api/admin/products/${product.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAvailable: nextStatus }),
      });

      if (res.ok) {
        onNotify?.(t('statusUpdated'), 'success');
        onDataChange?.();
      } else {
        const data = await res.json().catch(() => ({}));
        setProducts((prev) =>
          prev.map((p) =>
            p.id === product.id ? { ...p, isAvailable: product.isAvailable } : p,
          ),
        );
        onNotify?.(extractApiError(data, 'Failed to update status.'), 'error');
      }
    } catch {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, isAvailable: product.isAvailable } : p,
        ),
      );
      onNotify?.('Failed to update status.', 'error');
    } finally {
      setBusyIds((prev) => ({ ...prev, [product.id]: false }));
    }
  };

  const confirmDelete = async (productId: number) => {
    if (deletingId !== null) return;
    setDeletingId(productId);
    try {
      const res = await fetch(`${API_URL}/api/admin/products/${productId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        onNotify?.(t('productDeleted'), 'success');
        onDataChange?.();
        setConfirmingDeleteId(null);
      } else {
        const data = await res.json().catch(() => ({}));
        onNotify?.(extractApiError(data, 'Failed to delete product.'), 'error');
        setConfirmingDeleteId(null);
      }
    } catch {
      onNotify?.('Error deleting product.', 'error');
      setConfirmingDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (term) {
        const nameMatches =
          (p.name?.en?.toLowerCase().includes(term) ?? false) ||
          (p.name?.ru?.toLowerCase().includes(term) ?? false) ||
          (p.name?.arm?.toLowerCase().includes(term) ?? false);
        const skuMatches = String(p.id).includes(term);
        const brandMatches = p.brand?.toLowerCase().includes(term) ?? false;
        if (!nameMatches && !skuMatches && !brandMatches) return false;
      }

      if (categoryFilter !== 'all' && p.category !== categoryFilter) {
        return false;
      }

      if (stockFilter === 'in' && p.quantity <= 0) return false;
      if (stockFilter === 'low' && (p.quantity <= 0 || p.quantity > 5)) return false;
      if (stockFilter === 'out' && p.quantity > 0) return false;

      if (statusFilter === 'active' && !p.isAvailable) return false;
      if (statusFilter === 'inactive' && p.isAvailable) return false;

      if (discountFilter === 'on_sale') {
        const hasSale =
          (typeof p.discountPrice === 'number' && p.discountPrice > 0 && p.discountPrice < p.price) ||
          Boolean(p.hasInvalidManualDiscount);
        if (!hasSale) return false;
      }

      return true;
    });
  }, [products, searchTerm, categoryFilter, stockFilter, statusFilter, discountFilter]);

  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#7c645c' }}>
        {t('loadingProducts')}
      </div>
    );
  }
  if (error) return <div className={styles.errorText}>{error}</div>;

  return (
    <div>
      <div className={styles.filterRow}>
        <div className={styles.searchWrap}>
          <Search size={16} />
          <input
            type="text"
            placeholder={t('searchProducts')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <select
          className={styles.filterSelect}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">{t('allCategories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name[safeLang] || c.name.en}
            </option>
          ))}
        </select>

        <select
          className={styles.filterSelect}
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as any)}
        >
          <option value="all">{t('allStock')}</option>
          <option value="in">{t('inStockOnly')}</option>
          <option value="low">{t('lowStockOnly')}</option>
          <option value="out">{t('outOfStockOnly')}</option>
        </select>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
        >
          <option value="all">{t('allStatus')}</option>
          <option value="active">{t('activeOnly')}</option>
          <option value="inactive">{t('inactiveOnly')}</option>
        </select>

        <select
          className={styles.filterSelect}
          value={discountFilter}
          onChange={(e) => setDiscountFilter(e.target.value as any)}
        >
          <option value="all">{t('allPricing')}</option>
          <option value="on_sale">{t('onSaleOnly')}</option>
        </select>
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              <th>{t('sku')}</th>
              <th>{t('image')}</th>
              <th>{t('name')}</th>
              <th>{t('category')}</th>
              <th>{t('price')}</th>
              <th>{t('stock')}</th>
              <th>{t('status')}</th>
              <th>{t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((product) => {
              const hasValidDiscount =
                typeof product.discountPrice === 'number' &&
                product.discountPrice > 0 &&
                product.discountPrice < product.price;
              const displayName =
                product.name?.[safeLang] || product.name?.en || `#${product.id}`;
              const isRowBusy = Boolean(busyIds[product.id]) || deletingId === product.id;
              const isConfirming = confirmingDeleteId === product.id;

              return (
                <tr key={product.id} className={isConfirming ? styles.confirmingRow : undefined}>
                  <td style={{ fontWeight: 600, color: '#7c645c' }}>#{product.id}</td>
                  <td>
                    <div className={styles.productThumbCell}>
                      {product.image && !failedImgs[product.id] ? (
                        isMediaUrl(product.image) ? (
                          <img
                            src={resolveMediaUrl(product.image)}
                            alt={displayName}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImgs((prev) => ({ ...prev, [product.id]: true }))
                            }
                            className={styles.productThumbImg}
                          />
                        ) : (
                          <span style={{ fontSize: '1.45rem' }}>{product.image}</span>
                        )
                      ) : (
                        <ImageOff size={16} color="#b59d95" />
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={styles.productNamePrimary}>{displayName}</span>
                    {(product.brand || product.isNew) && (
                      <span className={styles.productMetaSub}>
                        {product.brand && <span>{product.brand}</span>}
                        {product.isNew && (
                          <span className={styles.newChip}>{t('newTag')}</span>
                        )}
                      </span>
                    )}
                  </td>
                  <td>
                    <span>{translateCategory(product.category, lang)}</span>
                    {product.subcategory1 && (
                      <span className={styles.productMetaSub} style={{ display: 'block' }}>
                        {translateCategory(product.subcategory1, lang)}
                      </span>
                    )}
                  </td>
                  <td>
                    {hasValidDiscount ? (
                      <>
                        <span className={styles.priceMain}>
                          {product.discountPrice!.toLocaleString()} AMD
                        </span>
                        <span className={styles.priceStrike}>
                          {product.price.toLocaleString()} AMD
                        </span>
                        <span
                          className={
                            product.discountSource === 'RULE'
                              ? styles.discountSourceRulePill
                              : styles.discountSourceManualPill
                          }
                        >
                          {product.discountSource === 'RULE' && product.appliedDiscountRule?.name
                            ? `${t('ruleDiscountTag')}: ${product.appliedDiscountRule.name}`
                            : t('manualDiscountTag')}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={styles.priceMain}>
                          {product.price.toLocaleString()} AMD
                        </span>
                        {product.hasInvalidManualDiscount && (
                          <span className={styles.discountWarnPill}>
                            {t('invalidManualDiscountTag')}
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td>
                    <div className={styles.stockStepper}>
                      <button
                        type="button"
                        className={styles.stockStepBtn}
                        onClick={() => handleAdjustStock(product, -1)}
                        disabled={isRowBusy || product.quantity <= 0}
                        aria-label="Decrease stock"
                      >
                        <Minus size={13} />
                      </button>
                      <span
                        className={`${styles.stockValue} ${
                          product.quantity === 0
                            ? styles.outOfStock
                            : product.quantity <= 5
                              ? styles.lowStock
                              : ''
                        }`}
                      >
                        {product.quantity}
                      </span>
                      <button
                        type="button"
                        className={styles.stockStepBtn}
                        onClick={() => handleAdjustStock(product, 1)}
                        disabled={isRowBusy}
                        aria-label="Increase stock"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`${styles.statusToggleBtn} ${
                        product.isAvailable ? styles.statusActive : styles.statusInactive
                      }`}
                      onClick={() => handleToggleAvailability(product)}
                      disabled={isRowBusy}
                    >
                      {product.isAvailable ? t('active') : t('inactive')}
                    </button>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      {isConfirming ? (
                        <div className={styles.inlineConfirmGroup}>
                          <button
                            type="button"
                            className={styles.actionDangerSolidBtn}
                            onClick={() => confirmDelete(product.id)}
                            disabled={deletingId !== null}
                          >
                            <Check size={14} />
                            {deletingId === product.id ? '...' : t('confirmAction')}
                          </button>
                          <button
                            type="button"
                            className={styles.actionCancelIconBtn}
                            onClick={() => setConfirmingDeleteId(null)}
                            disabled={deletingId !== null}
                            aria-label={t('cancel')}
                            title={t('cancel')}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => onEdit(product)}
                          >
                            <Edit2 size={14} /> {t('edit')}
                          </button>
                          <button
                            type="button"
                            className={styles.actionDangerBtn}
                            onClick={() => setConfirmingDeleteId(product.id)}
                          >
                            <Trash2 size={14} /> {t('delete')}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={8} className={styles.emptyCell}>
                  {t('noProducts')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
