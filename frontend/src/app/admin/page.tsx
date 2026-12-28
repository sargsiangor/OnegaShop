'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Package,
  ShoppingBag,
  Percent,
  FolderTree,
  BarChart3,
  Layers,
  BookOpen,
  Plus,
  FileSpreadsheet,
  RefreshCw,
  HardDrive,
  X,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { HERO_THEMES } from '@/config/heroThemes';
import { useAdminText, formatArmsoftSyncAgo } from './adminI18n';
import AdminProductForm from './AdminProductForm';
import AdminProductList from './AdminProductList';
import AdminImportModal from './AdminImportModal';
import AdminArmsoftModal from './AdminArmsoftModal';
import AdminBackupModal from './AdminBackupModal';
import AdminOrdersTable from './AdminOrdersTable';
import AdminDiscountManager from './AdminDiscountManager';
import AdminCategoryManager from './AdminCategoryManager';
import AdminAnalyticsDashboard from './AdminAnalyticsDashboard';
import AdminCollectionsList from './AdminCollectionsList';
import AdminBlogList from './AdminBlogList';
import AdminAnnie from '@/components/AnnieAssistant/AdminAnnie';
import styles from './admin.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DISMISSED_WARNING_RUN_KEY = 'onega_dismissed_armsoft_warning_run';

interface PriceChangeDiscountWarning {
  productId: number;
  name: string;
  previousPrice: number;
  nextPrice: number;
  manualDiscountPrice: number | null;
  exceedsNewPrice: boolean;
  activeRuleNames: string[];
  message: string;
}

interface SummaryMetrics {
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  pendingOrders: number;
  confirmedOrders: number;
  confirmedRevenue: number;
  totalOrders: number;
  totalCollections: number;
  totalBlogs: number;
  activeDiscounts: number;
}

export default function AdminDashboard() {
  const { lang } = useLanguage();
  const { isAuthenticated } = useAuth();
  const t = useAdminText(lang);

  const [activeTab, setActiveTab] = useState<
    'products' | 'orders' | 'discounts' | 'categories' | 'analytics' | 'collections' | 'blog'
  >('products');
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isArmsoftOpen, setIsArmsoftOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [catalogCache, setCatalogCache] = useState<any[]>([]);
  const [dismissedWarningRunId, setDismissedWarningRunId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(DISMISSED_WARNING_RUN_KEY);
    } catch {
      return null;
    }
  });
  const [armsoftSummary, setArmsoftSummary] = useState<{
    configured: boolean;
    autoSyncEnabled: boolean;
    shopOffline: boolean;
    lastSyncedAt: string | null;
    nextScheduledSyncAt: string | null;
    priceChangeWarnings: PriceChangeDiscountWarning[];
    priceChangeWarningsRunId: string | null;
  } | null>(null);
  const [backupSummary, setBackupSummary] = useState<{
    count: number;
    maxKeep: number;
    latestAt: string | null;
  } | null>(null);

  const [metrics, setMetrics] = useState<SummaryMetrics>({
    totalProducts: 0,
    lowStockProducts: 0,
    outOfStockProducts: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    confirmedRevenue: 0,
    totalOrders: 0,
    totalCollections: 0,
    totalBlogs: 0,
    activeDiscounts: 0,
  });

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(
    null,
  );
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Shared site-wide color theme synced across all pages
  const { themeIndex, selectTheme } = useTheme();

  const handleSelectTheme = (idx: number) => {
    selectTheme(idx);
  };

  const notify = useCallback((message: string, type: 'success' | 'error') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => {
    const ticker = setInterval(() => setNowMs(Date.now()), 30000);
    return () => {
      clearInterval(ticker);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchMetrics = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [productsRes, ordersRes, colsRes, blogsRes, armsoftRes, backupRes, discountsRes] =
        await Promise.all([
          fetch(`${API_URL}/api/admin/products`, { credentials: 'include' }),
          fetch(`${API_URL}/api/admin/orders`, { credentials: 'include' }),
          fetch(`${API_URL}/api/admin/collections`, { credentials: 'include' }),
          fetch(`${API_URL}/api/admin/blogs`, { credentials: 'include' }),
          fetch(`${API_URL}/api/admin/armsoft/status`, { credentials: 'include' }),
          fetch(`${API_URL}/api/admin/backups`, { credentials: 'include' }),
          fetch(`${API_URL}/api/admin/discounts`, { credentials: 'include' }),
        ]);

      const products = productsRes.ok ? await productsRes.json() : [];
      const orders = ordersRes.ok ? await ordersRes.json() : [];
      const collections = colsRes.ok ? await colsRes.json() : [];
      const blogs = blogsRes.ok ? await blogsRes.json() : [];
      const discountsData = discountsRes.ok ? await discountsRes.json() : null;

      if (armsoftRes.ok) {
        const asData = await armsoftRes.json();
        setArmsoftSummary({
          configured: Boolean(asData?.configured),
          autoSyncEnabled: Boolean(asData?.autoSyncEnabled),
          shopOffline: Boolean(asData?.shopOffline),
          lastSyncedAt: asData?.lastSuccessfulRun?.createdAt || null,
          nextScheduledSyncAt: asData?.nextScheduledSyncAt || null,
          priceChangeWarnings: Array.isArray(asData?.priceChangeWarnings)
            ? asData.priceChangeWarnings
            : [],
          priceChangeWarningsRunId: asData?.priceChangeWarningsRunId || null,
        });
        setNowMs(Date.now());
      }

      if (backupRes.ok) {
        const bkData = await backupRes.json();
        setBackupSummary({
          count: Number(bkData?.count ?? 0),
          maxKeep: Number(bkData?.maxKeep ?? 100),
          latestAt: bkData?.latestBackup?.createdAt || null,
        });
      }

      const safeProducts = Array.isArray(products) ? products : [];
      setCatalogCache(safeProducts);
      const safeOrders = Array.isArray(orders) ? orders : [];
      const safeCollections = Array.isArray(collections) ? collections : [];
      const safeBlogs = Array.isArray(blogs) ? blogs : [];
      const activeDiscounts = Array.isArray(discountsData?.rules)
        ? discountsData.rules.filter((r: any) => r.status === 'ACTIVE').length
        : 0;

      const lowStockProducts = safeProducts.filter(
        (p: any) => p.quantity > 0 && p.quantity <= 5,
      ).length;
      const outOfStockProducts = safeProducts.filter((p: any) => p.quantity <= 0).length;

      const pendingOrders = safeOrders.filter((o: any) => o.status === 'PENDING').length;
      const confirmedOrdersList = safeOrders.filter((o: any) => o.status === 'APPLIED');
      const confirmedRevenue = confirmedOrdersList.reduce(
        (sum: number, o: any) => sum + Number(o.total ?? o.totalPrice ?? 0),
        0,
      );

      setMetrics({
        totalProducts: safeProducts.length,
        lowStockProducts,
        outOfStockProducts,
        pendingOrders,
        confirmedOrders: confirmedOrdersList.length,
        confirmedRevenue,
        totalOrders: safeOrders.length,
        totalCollections: safeCollections.length,
        totalBlogs: safeBlogs.length,
        activeDiscounts,
      });
    } catch {
      // Silently ignore metrics refresh errors; tab views report their own errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics, refreshKey]);

  const handleEditProduct = (product: any) => {
    setEditingProduct(product);
    setIsProductFormOpen(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleToggleAddProduct = () => {
    if (isProductFormOpen && !editingProduct) {
      setIsProductFormOpen(false);
    } else {
      setEditingProduct(null);
      setIsProductFormOpen(true);
    }
  };

  return (
    <>
      <div className={styles.dashboardHeader}>
        <div>
          <span className={styles.dashboardEyebrow}>ONEGA BEAUTY ATELIER</span>
          <h1>{t('title')}</h1>
          <p>{t('subtitle')}</p>
        </div>

        <div className={styles.headerTools}>
          {/* Color Theme Picker (rotates every 30s until manually selected, matching /products & /) */}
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

          {armsoftSummary && (
            <button
              type="button"
              className={styles.armsoftHeaderPill}
              onClick={() => setIsArmsoftOpen(true)}
              title={
                armsoftSummary.lastSyncedAt
                  ? new Date(armsoftSummary.lastSyncedAt).toLocaleString()
                  : t('armsoftNotSyncedYet')
              }
            >
              <span
                className={`${styles.armsoftDot} ${
                  !armsoftSummary.configured || armsoftSummary.shopOffline
                    ? styles.armsoftDotOffline
                    : armsoftSummary.lastSyncedAt
                      ? styles.armsoftDotOk
                      : styles.armsoftDotIdle
                }`}
              />
              <div className={styles.armsoftHeaderPillText}>
                <span className={styles.armsoftHeaderPillPrimary}>
                  {armsoftSummary.configured
                    ? formatArmsoftSyncAgo(armsoftSummary.lastSyncedAt, lang, nowMs)
                    : t('armsoftBtn')}
                </span>
                <span className={styles.armsoftHeaderPillSub}>
                  {!armsoftSummary.configured
                    ? t('armsoftNotConfigured')
                    : armsoftSummary.shopOffline
                      ? t('armsoftOfflineBadge')
                      : armsoftSummary.nextScheduledSyncAt
                        ? `${t('armsoftNextSync')}: ${new Date(
                            armsoftSummary.nextScheduledSyncAt,
                          ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : t('armsoftBtn')}
                </span>
              </div>
              <RefreshCw size={15} className={styles.armsoftHeaderPillIcon} />
            </button>
          )}

          <button
            type="button"
            className={styles.armsoftHeaderPill}
            onClick={() => setIsBackupOpen(true)}
            title={
              backupSummary?.latestAt
                ? new Date(backupSummary.latestAt).toLocaleString()
                : t('backupsTitle')
            }
          >
            <HardDrive size={16} className={styles.armsoftHeaderPillIcon} />
            <div className={styles.armsoftHeaderPillText}>
              <span className={styles.armsoftHeaderPillPrimary}>{t('backupsBtn')}</span>
              <span className={styles.armsoftHeaderPillSub}>
                {backupSummary
                  ? `${backupSummary.count}/${backupSummary.maxKeep}`
                  : '—'}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className={styles.kpiGrid}>
        <button
          type="button"
          className={styles.kpiCard}
          onClick={() => setActiveTab('products')}
        >
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>{t('kpiProducts')}</span>
            <span className={styles.kpiIconBadge}>
              <Package size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>{metrics.totalProducts}</div>
          <div
            className={`${styles.kpiMeta} ${
              metrics.lowStockProducts > 0 || metrics.outOfStockProducts > 0
                ? styles.kpiMetaWarn
                : ''
            }`}
          >
            {metrics.lowStockProducts} {t('kpiLowStock')} · {metrics.outOfStockProducts}{' '}
            {t('kpiOutOfStock')}
          </div>
        </button>

        <button
          type="button"
          className={`${styles.kpiCard} ${
            metrics.pendingOrders > 0 ? styles.kpiCardAlert : ''
          }`}
          onClick={() => setActiveTab('orders')}
        >
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>{t('kpiPendingOrders')}</span>
            <span className={styles.kpiIconBadge}>
              <ShoppingBag size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>{metrics.pendingOrders}</div>
          <div
            className={`${styles.kpiMeta} ${
              metrics.pendingOrders > 0 ? styles.kpiMetaWarn : ''
            }`}
          >
            {metrics.pendingOrders > 0
              ? `${metrics.totalOrders} ${t('tabOrders').toLowerCase()}`
              : t('kpiAllClear')}
          </div>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() => setActiveTab('orders')}
        >
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>{t('kpiRevenue')}</span>
            <span className={styles.kpiIconBadge}>
              <TrendingUp size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>
            {metrics.confirmedRevenue.toLocaleString()} <span style={{ fontSize: '0.95rem' }}>AMD</span>
          </div>
          <div className={styles.kpiMeta}>
            {metrics.confirmedOrders} {t('kpiConfirmedCount')}
          </div>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() => setActiveTab('collections')}
        >
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>{t('kpiContent')}</span>
            <span className={styles.kpiIconBadge}>
              <Layers size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>
            {metrics.totalCollections + metrics.totalBlogs}
          </div>
          <div className={styles.kpiMeta}>
            {metrics.totalCollections} {t('kpiCollections')} · {metrics.totalBlogs}{' '}
            {t('kpiPosts')}
          </div>
        </button>
      </div>

      {/* ArmSoft Price-Change Warning Banner (when original price changed on discounted products) */}
      {armsoftSummary &&
        armsoftSummary.priceChangeWarnings.length > 0 &&
        armsoftSummary.priceChangeWarningsRunId !== dismissedWarningRunId && (
          <div className={styles.armsoftPriceWarningBanner} role="alert">
            <div className={styles.armsoftPriceWarningHeader}>
              <div className={styles.armsoftPriceWarningTitleWrap}>
                <AlertTriangle size={18} />
                <div>
                  <strong>{t('armsoftPriceWarningTitle')}</strong>
                  <p>{t('armsoftPriceWarningSubtitle')}</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  const rid = armsoftSummary.priceChangeWarningsRunId;
                  setDismissedWarningRunId(rid);
                  if (rid) {
                    try {
                      window.localStorage.setItem(DISMISSED_WARNING_RUN_KEY, rid);
                    } catch {
                      // Ignore storage restrictions
                    }
                  }
                }}
              >
                <X size={14} /> {t('armsoftPriceWarningDismiss')}
              </button>
            </div>

            <div className={styles.armsoftPriceWarningList}>
              {armsoftSummary.priceChangeWarnings.map((w) => (
                <div key={w.productId} className={styles.armsoftPriceWarningRow}>
                  <div className={styles.armsoftPriceWarningInfo}>
                    <strong>
                      #{w.productId} · {w.name}
                    </strong>
                    <span>
                      {w.previousPrice.toLocaleString()} → {w.nextPrice.toLocaleString()} AMD
                      {w.manualDiscountPrice !== null && (
                        <>
                          {' '}
                          · {t('armsoftPriceWarningManualKept')}:{' '}
                          <b>{w.manualDiscountPrice.toLocaleString()} AMD</b>
                        </>
                      )}
                      {w.activeRuleNames.length > 0 && (
                        <>
                          {' '}
                          · {t('armsoftPriceWarningRulesKept')}: {w.activeRuleNames.join(', ')}
                        </>
                      )}
                    </span>
                    {w.exceedsNewPrice && (
                      <span className={styles.armsoftPriceWarningExceedsText}>
                        {t('armsoftPriceWarningExceeds')}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => {
                      const found = catalogCache.find((p) => p.id === w.productId);
                      setActiveTab('products');
                      if (found) {
                        handleEditProduct(found);
                      }
                    }}
                  >
                    {t('armsoftPriceWarningEditProduct')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Segmented Glass Pill Tabs */}
      <div className={styles.tabsBar}>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'products' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('products')}
        >
          <Package size={16} />
          {t('tabProducts')}
          <span className={styles.tabBadge}>{metrics.totalProducts}</span>
        </button>

        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'orders' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <ShoppingBag size={16} />
          {t('tabOrders')}
          {metrics.pendingOrders > 0 ? (
            <span className={`${styles.tabBadge} ${styles.tabBadgeAlert}`}>
              {metrics.pendingOrders}
            </span>
          ) : (
            <span className={styles.tabBadge}>{metrics.totalOrders}</span>
          )}
        </button>

        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'discounts' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('discounts')}
        >
          <Percent size={16} />
          {t('tabDiscounts')}
          {metrics.activeDiscounts > 0 && (
            <span className={styles.tabBadge}>{metrics.activeDiscounts}</span>
          )}
        </button>

        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'categories' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('categories')}
        >
          <FolderTree size={16} />
          {t('tabCategories')}
        </button>

        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'analytics' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <BarChart3 size={16} />
          {t('tabAnalytics')}
        </button>

        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'collections' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('collections')}
        >
          <Layers size={16} />
          {t('tabCollections')}
          <span className={styles.tabBadge}>{metrics.totalCollections}</span>
        </button>

        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'blog' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('blog')}
        >
          <BookOpen size={16} />
          {t('tabBlog')}
          <span className={styles.tabBadge}>{metrics.totalBlogs}</span>
        </button>
      </div>

      {/* Main Blush-Ivory Frosted Glass Surface */}
      <div className={styles.glassCard}>
        <AnimatePresence mode="wait">
          {activeTab === 'products' && (
            <motion.div
              key="products"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <div className={styles.sectionToolbar}>
                <h2 className={styles.sectionHeading}>{t('productsHeading')}</h2>
                <div className={styles.toolbarActions}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setIsImportOpen(true)}
                  >
                    <FileSpreadsheet size={16} />
                    {t('importBtn')}
                  </button>
                  <button
                    type="button"
                    className={isProductFormOpen ? styles.secondaryBtn : styles.primaryBtn}
                    onClick={handleToggleAddProduct}
                  >
                    {isProductFormOpen ? (
                      <>
                        <X size={16} /> {t('cancel')}
                      </>
                    ) : (
                      <>
                        <Plus size={16} /> {t('addProduct')}
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div ref={formRef}>
                <AnimatePresence>
                  {isProductFormOpen && (
                    <motion.div
                      key="product-form-drawer"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className={styles.subGlassPanel}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '1.15rem',
                        }}
                      >
                        <h3 className={styles.sectionHeading} style={{ fontSize: '1.3rem' }}>
                          {editingProduct ? t('editProduct') : t('addProduct')}
                        </h3>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={() => {
                            setIsProductFormOpen(false);
                            setEditingProduct(null);
                          }}
                        >
                          <X size={15} /> {t('cancel')}
                        </button>
                      </div>
                      <AdminProductForm
                        initialData={editingProduct}
                        onNotify={notify}
                        onSuccess={(msg) => {
                          notify(msg, 'success');
                          setEditingProduct(null);
                          setIsProductFormOpen(false);
                          setRefreshKey((prev) => prev + 1);
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <AdminProductList
                refreshKey={refreshKey}
                onEdit={handleEditProduct}
                onDataChange={fetchMetrics}
                onNotify={notify}
              />
            </motion.div>
          )}

          {activeTab === 'orders' && (
            <motion.div
              key="orders"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <AdminOrdersTable onDataChange={fetchMetrics} onNotify={notify} />
            </motion.div>
          )}

          {activeTab === 'discounts' && (
            <motion.div
              key="discounts"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <AdminDiscountManager
                onNotify={notify}
                onDataChange={() => {
                  fetchMetrics();
                  setRefreshKey((prev) => prev + 1);
                }}
              />
            </motion.div>
          )}

          {activeTab === 'categories' && (
            <motion.div
              key="categories"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <AdminCategoryManager onNotify={notify} />
            </motion.div>
          )}

          {activeTab === 'analytics' && (
            <motion.div
              key="analytics"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <AdminAnalyticsDashboard />
            </motion.div>
          )}

          {activeTab === 'collections' && (
            <motion.div
              key="collections"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <AdminCollectionsList onDataChange={fetchMetrics} onNotify={notify} />
            </motion.div>
          )}

          {activeTab === 'blog' && (
            <motion.div
              key="blog"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
            >
              <AdminBlogList onDataChange={fetchMetrics} onNotify={notify} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AdminImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={(msg) => {
          notify(msg, 'success');
          setRefreshKey((prev) => prev + 1);
        }}
      />

      <AdminArmsoftModal
        isOpen={isArmsoftOpen}
        onClose={() => setIsArmsoftOpen(false)}
        onSynced={(msg) => {
          notify(msg, 'success');
          setRefreshKey((prev) => prev + 1);
        }}
      />

      <AdminBackupModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        onChanged={(msg) => {
          notify(msg, 'success');
          setRefreshKey((prev) => prev + 1);
        }}
      />

      <AdminAnnie
        onActionExecuted={(summary) => {
          notify(summary, 'success');
          setRefreshKey((prev) => prev + 1);
          void fetchMetrics();
        }}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            key="admin-toast"
            className={`${styles.toast} ${
              toast.type === 'success' ? styles.toastSuccess : styles.toastError
            }`}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 size={17} />
            ) : (
              <AlertCircle size={17} />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
