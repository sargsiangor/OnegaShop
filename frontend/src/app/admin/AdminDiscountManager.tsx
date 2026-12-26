'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Percent,
  Plus,
  Edit2,
  Trash2,
  Power,
  X,
  Check,
  Search,
  Sparkles,
  Calendar,
  Tag,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCategories } from '@/context/CategoriesContext';
import { normalizeLang, translateCategory } from '@/utils/categoryTranslations';
import { useAdminText, extractApiError } from './adminI18n';
import styles from './admin.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

type ScopeType = 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCTS';
type DiscountType = 'PERCENT' | 'FIXED';

interface DiscountRuleItem {
  id: string;
  name: string;
  scopeType: ScopeType;
  categories: string[];
  brands: string[];
  productIds: number[];
  discountType: DiscountType;
  value: number;
  roundingStep: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  status: 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED';
  matchedCount: number;
  createdAt: string;
}

interface PreviewSample {
  id: number;
  name: { en?: string; ru?: string; arm?: string } | string;
  brand: string | null;
  category: string;
  originalPrice: number;
  newDiscountPrice: number;
  effectivePercent: number;
}

interface CatalogProductLite {
  id: number;
  name: { en?: string; ru?: string; arm?: string };
  brand?: string | null;
  category: string;
  price: number;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminDiscountManager({
  onNotify,
  onDataChange,
}: {
  onNotify?: (message: string, type: 'success' | 'error') => void;
  onDataChange?: () => void;
}) {
  const { lang } = useLanguage();
  const { categories: navCategories } = useCategories();
  const safeLang = normalizeLang(lang);
  const t = useAdminText(lang);

  const [rules, setRules] = useState<DiscountRuleItem[]>([]);
  const [availableBrands, setAvailableBrands] = useState<string[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProductLite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [scopeType, setScopeType] = useState<ScopeType>('CATEGORY');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [discountType, setDiscountType] = useState<DiscountType>('PERCENT');
  const [valueStr, setValueStr] = useState('15');
  const [roundingStep, setRoundingStep] = useState<number>(100);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [brandSearch, setBrandSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');

  // Live preview
  const [preview, setPreview] = useState<{
    matchedCount: number;
    sampleProducts: PreviewSample[];
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchRules = useCallback(async () => {
    setIsLoading(true);
    try {
      const [rulesRes, prodRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/discounts`, { credentials: 'include' }),
        fetch(`${API_URL}/api/admin/products`, { credentials: 'include' }),
      ]);
      if (rulesRes.ok) {
        const data = await rulesRes.json();
        setRules(Array.isArray(data?.rules) ? data.rules : []);
        setAvailableBrands(Array.isArray(data?.availableBrands) ? data.availableBrands : []);
        setAvailableCategories(
          Array.isArray(data?.availableCategories) ? data.availableCategories : [],
        );
        setError(null);
      } else {
        setError('Failed to load discount campaigns.');
      }
      if (prodRes.ok) {
        const prods = await prodRes.json();
        setCatalogProducts(Array.isArray(prods) ? prods : []);
      }
    } catch {
      setError('Failed to load discount campaigns.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // Debounced live impact preview while form is open
  useEffect(() => {
    if (!isFormOpen) return;
    const numericVal = parseInt(valueStr, 10);
    const hasValidTarget =
      scopeType === 'ALL' ||
      (scopeType === 'CATEGORY' && selectedCategories.length > 0) ||
      (scopeType === 'BRAND' && selectedBrands.length > 0) ||
      (scopeType === 'PRODUCTS' && selectedProductIds.length > 0);

    if (
      !hasValidTarget ||
      !Number.isFinite(numericVal) ||
      numericVal <= 0 ||
      (discountType === 'PERCENT' && numericVal > 95)
    ) {
      setPreview(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoadingPreview(true);
      try {
        const res = await fetch(`${API_URL}/api/admin/discounts/preview`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scopeType,
            categories: selectedCategories,
            brands: selectedBrands,
            productIds: selectedProductIds,
            discountType,
            value: numericVal,
            roundingStep,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setPreview(data);
        }
      } catch {
        // Ignore transient preview error
      } finally {
        setLoadingPreview(false);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [
    isFormOpen,
    scopeType,
    selectedCategories,
    selectedBrands,
    selectedProductIds,
    discountType,
    valueStr,
    roundingStep,
  ]);

  const resetForm = () => {
    setEditingRuleId(null);
    setName('');
    setScopeType('CATEGORY');
    setSelectedCategories([]);
    setSelectedBrands([]);
    setSelectedProductIds([]);
    setDiscountType('PERCENT');
    setValueStr('15');
    setRoundingStep(100);
    setStartsAt('');
    setEndsAt('');
    setBrandSearch('');
    setProductSearch('');
    setPreview(null);
  };

  const openCreateForm = () => {
    if (isFormOpen && !editingRuleId) {
      setIsFormOpen(false);
      return;
    }
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (rule: DiscountRuleItem) => {
    setEditingRuleId(rule.id);
    setName(rule.name);
    setScopeType(rule.scopeType);
    setSelectedCategories(rule.categories || []);
    setSelectedBrands(rule.brands || []);
    setSelectedProductIds(rule.productIds || []);
    setDiscountType(rule.discountType);
    setValueStr(String(rule.value));
    setRoundingStep(rule.roundingStep || 0);
    setStartsAt(toDatetimeLocalValue(rule.startsAt));
    setEndsAt(toDatetimeLocalValue(rule.endsAt));
    setIsFormOpen(true);
  };

  const toggleStringItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const toggleProductId = (id: number) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allCategoryChoices = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of navCategories) {
      if (c.id === 'brands') continue;
      map.set(c.id, c.name[safeLang] || c.name.en);
    }
    for (const raw of availableCategories) {
      if (!map.has(raw)) {
        map.set(raw, translateCategory(raw, safeLang));
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [navCategories, availableCategories, safeLang]);

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return availableBrands;
    return availableBrands.filter((b) => b.toLowerCase().includes(q));
  }, [availableBrands, brandSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = !q
      ? catalogProducts
      : catalogProducts.filter((p) => {
          const hay = [
            String(p.id),
            p.name?.en,
            p.name?.ru,
            p.name?.arm,
            p.brand,
            p.category,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });
    return list.slice(0, 40);
  }, [catalogProducts, productSearch]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseInt(valueStr, 10);
    if (!name.trim() || !Number.isFinite(numericVal) || numericVal <= 0) {
      onNotify?.('Please enter a campaign name and valid discount value.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        scopeType,
        categories: scopeType === 'CATEGORY' ? selectedCategories : [],
        brands: scopeType === 'BRAND' ? selectedBrands : [],
        productIds: scopeType === 'PRODUCTS' ? selectedProductIds : [],
        discountType,
        value: numericVal,
        roundingStep,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      };

      const url = editingRuleId
        ? `${API_URL}/api/admin/discounts/${editingRuleId}`
        : `${API_URL}/api/admin/discounts`;
      const method = editingRuleId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(extractApiError(data, 'Failed to save campaign.'), 'error');
        return;
      }

      onNotify?.(editingRuleId ? t('discountUpdated') : t('discountSaved'), 'success');
      setIsFormOpen(false);
      resetForm();
      await fetchRules();
      onDataChange?.();
    } catch {
      onNotify?.('Network error while saving campaign.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleRule = async (rule: DiscountRuleItem) => {
    if (busyId) return;
    setBusyId(rule.id);
    try {
      const res = await fetch(`${API_URL}/api/admin/discounts/${rule.id}/toggle`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (res.ok) {
        onNotify?.(t('discountToggled'), 'success');
        await fetchRules();
        onDataChange?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const res = await fetch(`${API_URL}/api/admin/discounts/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        onNotify?.(t('discountDeleted'), 'success');
        setConfirmDeleteId(null);
        await fetchRules();
        onDataChange?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const getProductLabel = (p: { name: any; id: number }) => {
    if (typeof p.name === 'string') return p.name;
    return p.name?.[safeLang] || p.name?.en || p.name?.arm || `#${p.id}`;
  };

  const renderScopeSummary = (rule: DiscountRuleItem) => {
    if (rule.scopeType === 'ALL') return t('scopeAll');
    if (rule.scopeType === 'CATEGORY') {
      return (rule.categories || []).map((c) => translateCategory(c, safeLang)).join(', ');
    }
    if (rule.scopeType === 'BRAND') {
      return (rule.brands || []).join(', ');
    }
    return `${(rule.productIds || []).length} ${t('productsCount').toLowerCase()}`;
  };

  const renderStatusBadge = (status: DiscountRuleItem['status']) => {
    if (status === 'ACTIVE') {
      return <span className={`${styles.badge} ${styles.badgeApplied}`}>{t('statusActive')}</span>;
    }
    if (status === 'SCHEDULED') {
      return <span className={`${styles.badge} ${styles.badgePending}`}>{t('statusScheduled')}</span>;
    }
    if (status === 'EXPIRED') {
      return <span className={`${styles.badge} ${styles.badgeCanceled}`}>{t('statusExpired')}</span>;
    }
    return <span className={`${styles.badge} ${styles.badgeOffline}`}>{t('statusPaused')}</span>;
  };

  return (
    <div>
      <div className={styles.sectionToolbar}>
        <div>
          <h2 className={styles.sectionHeading}>{t('discountsHeading')}</h2>
          <p className={styles.sectionSubText}>{t('discountsSubtitle')}</p>
        </div>
        <div className={styles.toolbarActions}>
          <button
            type="button"
            className={isFormOpen ? styles.secondaryBtn : styles.primaryBtn}
            onClick={openCreateForm}
          >
            {isFormOpen ? (
              <>
                <X size={16} /> {t('cancel')}
              </>
            ) : (
              <>
                <Plus size={16} /> {t('newDiscount')}
              </>
            )}
          </button>
        </div>
      </div>

      {isFormOpen && (
        <form onSubmit={handleSave} className={styles.subGlassPanel}>
          <div className={styles.discountFormHeader}>
            <h3 className={styles.sectionHeading} style={{ fontSize: '1.25rem' }}>
              {editingRuleId ? t('editDiscount') : t('newDiscount')}
            </h3>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
            >
              <X size={15} /> {t('cancel')}
            </button>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>{t('discountName')}</label>
              <input
                type="text"
                placeholder={t('discountNamePlaceholder')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label>{t('discountScope')}</label>
              <div className={styles.statusPills}>
                {(['CATEGORY', 'BRAND', 'PRODUCTS', 'ALL'] as ScopeType[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    className={`${styles.statusFilterPill} ${
                      scopeType === sc ? styles.statusFilterPillActive : ''
                    }`}
                    onClick={() => setScopeType(sc)}
                  >
                    {sc === 'ALL'
                      ? t('scopeAll')
                      : sc === 'CATEGORY'
                        ? t('scopeCategory')
                        : sc === 'BRAND'
                          ? t('scopeBrand')
                          : t('scopeProducts')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dynamic Scope Picker */}
          {scopeType === 'CATEGORY' && (
            <div className={styles.discountPickerBox}>
              <div className={styles.discountChipGrid}>
                {allCategoryChoices.map((cat) => {
                  const selected = selectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`${styles.discountSelectChip} ${
                        selected ? styles.discountSelectChipActive : ''
                      }`}
                      onClick={() =>
                        toggleStringItem(selectedCategories, cat.id, setSelectedCategories)
                      }
                    >
                      {selected && <Check size={13} />}
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scopeType === 'BRAND' && (
            <div className={styles.discountPickerBox}>
              <div className={styles.searchWrap} style={{ marginBottom: '0.75rem', maxWidth: 320 }}>
                <Search size={15} />
                <input
                  type="text"
                  placeholder={t('searchBrandsPlaceholder')}
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                />
              </div>
              <div className={styles.discountChipGrid}>
                {filteredBrands.map((brand) => {
                  const selected = selectedBrands.includes(brand);
                  return (
                    <button
                      key={brand}
                      type="button"
                      className={`${styles.discountSelectChip} ${
                        selected ? styles.discountSelectChipActive : ''
                      }`}
                      onClick={() => toggleStringItem(selectedBrands, brand, setSelectedBrands)}
                    >
                      {selected && <Check size={13} />}
                      {brand}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scopeType === 'PRODUCTS' && (
            <div className={styles.discountPickerBox}>
              <div className={styles.searchWrap} style={{ marginBottom: '0.75rem', maxWidth: 380 }}>
                <Search size={15} />
                <input
                  type="text"
                  placeholder={t('searchCatalogProducts')}
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                />
              </div>
              <div className={styles.discountProductGrid}>
                {filteredProducts.map((p) => {
                  const selected = selectedProductIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`${styles.discountProductChip} ${
                        selected ? styles.discountProductChipActive : ''
                      }`}
                      onClick={() => toggleProductId(p.id)}
                    >
                      <span className={styles.discountProductChipTitle}>
                        {selected && <Check size={13} />}
                        {getProductLabel(p)}
                      </span>
                      <span className={styles.discountProductChipMeta}>
                        #{p.id} · {p.price.toLocaleString()} AMD
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Discount Value, Type & Rounding */}
          <div className={styles.catFormThreeCol} style={{ marginTop: '1rem' }}>
            <div className={styles.formGroup}>
              <label>{t('discountTypeLabel')}</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
              >
                <option value="PERCENT">{t('discountTypePercent')}</option>
                <option value="FIXED">{t('discountTypeFixed')}</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>
                {t('discountValue')} ({discountType === 'PERCENT' ? '%' : 'AMD'})
              </label>
              <input
                type="number"
                min={1}
                max={discountType === 'PERCENT' ? 95 : 10000000}
                value={valueStr}
                onChange={(e) => setValueStr(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label>{t('discountRounding')}</label>
              <select
                value={roundingStep}
                onChange={(e) => setRoundingStep(Number(e.target.value))}
              >
                <option value={0}>{t('roundingNone')}</option>
                <option value={100}>{t('rounding100')}</option>
                <option value={500}>{t('rounding500')}</option>
              </select>
            </div>
          </div>

          {/* Optional Schedule */}
          <div className={styles.formGrid} style={{ marginTop: '0.85rem' }}>
            <div className={styles.formGroup}>
              <label>
                <Calendar size={13} style={{ display: 'inline', marginRight: 5 }} />
                {t('startsAt')} ({t('none')})
              </label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>

            <div className={styles.formGroup}>
              <label>
                <Calendar size={13} style={{ display: 'inline', marginRight: 5 }} />
                {t('endsAt')} ({t('none')})
              </label>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>

          {/* Live Impact Preview */}
          <div className={styles.discountPreviewCard}>
            <div className={styles.discountPreviewHeader}>
              <span>
                <Sparkles size={15} /> {t('livePreviewTitle')}
              </span>
              {preview && (
                <strong>
                  {preview.matchedCount} {t('matchedProducts')}
                </strong>
              )}
            </div>

            {loadingPreview ? (
              <div className={styles.discountPreviewEmpty}>...</div>
            ) : preview && preview.sampleProducts.length > 0 ? (
              <div className={styles.discountPreviewList}>
                {preview.sampleProducts.map((sample) => (
                  <div key={sample.id} className={styles.discountPreviewRow}>
                    <span className={styles.discountPreviewName}>
                      {getProductLabel(sample)}
                    </span>
                    <span className={styles.discountPreviewPrices}>
                      <s>{sample.originalPrice.toLocaleString()}</s>
                      <strong>{sample.newDiscountPrice.toLocaleString()} AMD</strong>
                      <span className={styles.discountPctPill}>-{sample.effectivePercent}%</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.discountPreviewEmpty}>{t('livePreviewEmpty')}</div>
            )}
          </div>

          <div style={{ marginTop: '1.1rem' }}>
            <button type="submit" className={styles.submitBtn} disabled={isSaving}>
              {isSaving ? t('saving') : editingRuleId ? t('updateDiscount') : t('saveDiscount')}
            </button>
          </div>
        </form>
      )}

      {/* Existing Campaigns List */}
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#7c645c' }}>
          {t('loadingDiscounts')}
        </div>
      ) : error ? (
        <div className={styles.errorText}>{error}</div>
      ) : rules.length === 0 ? (
        <div className={styles.discountEmptyState}>
          <Percent size={28} />
          <p>{t('noDiscounts')}</p>
        </div>
      ) : (
        <div className={styles.discountRuleGrid}>
          {rules.map((rule) => (
            <div key={rule.id} className={styles.discountRuleCard}>
              <div className={styles.discountRuleTop}>
                <div className={styles.discountRuleTitleRow}>
                  <span className={styles.discountValueBadge}>
                    {rule.discountType === 'PERCENT'
                      ? `-${rule.value}%`
                      : `-${rule.value.toLocaleString()} AMD`}
                  </span>
                  <h3>{rule.name}</h3>
                </div>
                {renderStatusBadge(rule.status)}
              </div>

              <div className={styles.discountRuleMeta}>
                <span>
                  <Tag size={13} /> <strong>{renderScopeSummary(rule)}</strong>
                </span>
                <span>
                  {rule.matchedCount} {t('matchedProducts')}
                </span>
                {rule.roundingStep > 0 && (
                  <span>
                    {t('discountRounding')}: {rule.roundingStep} AMD
                  </span>
                )}
              </div>

              {(rule.startsAt || rule.endsAt) && (
                <div className={styles.discountRuleSchedule}>
                  <Calendar size={13} />
                  <span>
                    {rule.startsAt ? new Date(rule.startsAt).toLocaleString() : '—'} →{' '}
                    {rule.endsAt ? new Date(rule.endsAt).toLocaleString() : '∞'}
                  </span>
                </div>
              )}

              <div className={styles.discountRuleActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  disabled={busyId === rule.id}
                  onClick={() => handleToggleRule(rule)}
                >
                  <Power size={14} />
                  {rule.isActive ? t('statusPaused') : t('statusActive')}
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => openEditForm(rule)}
                >
                  <Edit2 size={14} />
                  {t('edit')}
                </button>

                {confirmDeleteId === rule.id ? (
                  <div style={{ display: 'inline-flex', gap: '0.35rem', marginLeft: 'auto' }}>
                    <button
                      type="button"
                      className={styles.dangerSolidBtn}
                      disabled={busyId === rule.id}
                      onClick={() => handleDeleteRule(rule.id)}
                    >
                      <Check size={14} /> {t('delete')}
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.actionDangerBtn}
                    style={{ marginLeft: 'auto' }}
                    onClick={() => setConfirmDeleteId(rule.id)}
                    title={t('delete')}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
