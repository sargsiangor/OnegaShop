'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  RefreshCw,
  Database,
  CheckCircle2,
  AlertCircle,
  Search,
  Eye,
  X,
  Clock,
  Layers,
  Wifi,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useAdminText, extractApiError, formatArmsoftSyncAgo } from './adminI18n';
import styles from './admin.module.css';

interface AdminArmsoftModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSynced: (message: string) => void;
}

interface ArmsoftStatus {
  configured: boolean;
  autoSyncEnabled: boolean;
  syncInProgress: boolean;
  shopOffline?: boolean;
  nextScheduledSyncAt?: string | null;
  config: {
    host: string | null;
    port: number;
    database: string;
    syncIntervalSeconds: number;
    syncPrices: boolean;
    priceType: string | null;
    storageCode: string | null;
    stockTableOverride: string | null;
    batchSize: number;
  };
  catalogStats: {
    totalProducts: number;
    armsoftLinkedProducts: number;
  };
  lastSuccessfulRun?: ArmsoftSyncRunRecord | null;
  lastRun: ArmsoftSyncRunRecord | null;
  recentRuns: ArmsoftSyncRunRecord[];
}

interface ArmsoftSyncRunRecord {
  id: string;
  trigger: string;
  status: string;
  checkedCount: number;
  matchedCount: number;
  updatedCount: number;
  missingCount: number;
  durationMs: number;
  errorMessage?: string | null;
  createdAt: string;
}

interface ProductSyncChange {
  productId: number;
  name: string;
  armsoftId: number;
  previousQuantity: number;
  armsoftStock: number | null;
  pendingReserved: number;
  nextQuantity: number;
  previousPrice: number;
  nextPrice: number;
  clearedInvalidDiscount: boolean;
}

interface SyncResponse {
  runId: string | null;
  dryRun: boolean;
  status: string;
  checkedCount: number;
  matchedCount: number;
  updatedCount: number;
  missingCount: number;
  durationMs: number;
  stockPlan?: {
    strategy: string;
    tableName: string | null;
    qtyColumn: string | null;
    note: string;
  };
  resolvedPriceType?: string | null;
  changes: ProductSyncChange[];
  missingCodes: number[];
  errorMessage?: string;
}

interface LookupItem {
  mtId: number;
  code: string;
  caption: string | null;
  captionEn: string | null;
  captionRu: string | null;
  price: number | null;
  currency: string | null;
  quantity: number | null;
  barcodes: string[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export default function AdminArmsoftModal({
  isOpen,
  onClose,
  onSynced,
}: AdminArmsoftModalProps) {
  const { lang } = useLanguage();
  const t = useAdminText(lang);

  const [innerTab, setInnerTab] = useState<'sync' | 'lookup' | 'history'>('sync');
  const [status, setStatus] = useState<ArmsoftStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [syncPrices, setSyncPrices] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    latencyMs: number;
    database: string;
    activeMaterialsCount?: number;
    error?: string;
  } | null>(null);

  const [isRunningSync, setIsRunningSync] = useState(false);
  const [runningMode, setRunningMode] = useState<'dry' | 'live' | null>(null);
  const [syncResult, setSyncResult] = useState<SyncResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<LookupItem[]>([]);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Schema discovery state
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discovery, setDiscovery] = useState<any | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/armsoft/status`, {
        credentials: 'include',
      });
      if (res.ok) {
        const data: ArmsoftStatus = await res.json();
        setStatus(data);
        setSyncPrices(data.config.syncPrices);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setErrorMsg(null);
      setTestResult(null);
      return;
    }
    fetchStatus();
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRunningSync) onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, isRunningSync, onClose, fetchStatus]);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setErrorMsg(null);
    setTestResult(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/armsoft/test-connection`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setTestResult(data);
      } else {
        setErrorMsg(extractApiError(data, 'Connection test failed.'));
      }
    } catch {
      setErrorMsg('Network error while testing ArmSoft connection.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleRunSync = async (dryRun: boolean) => {
    if (isRunningSync) return;
    setIsRunningSync(true);
    setRunningMode(dryRun ? 'dry' : 'live');
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/armsoft/sync`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun, syncPrices }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSyncResult(data);
        await fetchStatus();
        if (!dryRun && data.status !== 'OFFLINE') {
          onSynced(
            `${t('armsoftBtn')}: ${data.matchedCount}/${data.checkedCount} (${data.updatedCount} ${t('armsoftUpdated').toLowerCase()})`,
          );
        }
      } else {
        setErrorMsg(extractApiError(data, 'ArmSoft sync failed.'));
      }
    } catch {
      setErrorMsg('Network error during ArmSoft sync.');
    } finally {
      setIsRunningSync(false);
      setRunningMode(null);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = lookupQuery.trim();
    if (q.length < 2 || isLookingUp) return;
    setIsLookingUp(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `${API_URL}/api/admin/armsoft/lookup?q=${encodeURIComponent(q)}&limit=25`,
        { credentials: 'include' },
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setLookupResults(Array.isArray(data) ? data : []);
      } else {
        setErrorMsg(extractApiError(data, 'Lookup failed.'));
      }
    } catch {
      setErrorMsg('Network error during ArmSoft lookup.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleDiscover = async () => {
    if (isDiscovering) return;
    setIsDiscovering(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/armsoft/discover?refresh=true`, {
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDiscovery(data);
      } else {
        setErrorMsg(extractApiError(data, 'Schema discovery failed.'));
      }
    } catch {
      setErrorMsg('Network error while inspecting ArmSoft schema.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const isConfigured = Boolean(status?.configured);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="admin-armsoft-overlay"
          className={styles.modalOverlay}
          style={{ pointerEvents: isOpen ? 'auto' : 'none' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.2 }}
          onClick={() => !isRunningSync && onClose()}
        >
          <motion.div
            className={styles.armsoftModal}
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              className={styles.modalCloseBtn}
              onClick={onClose}
              disabled={isRunningSync}
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <div className={styles.armsoftHeaderRow}>
              <div>
                <h3 className={styles.confirmTitle} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Database size={20} color="var(--salmon)" />
                  {t('armsoftTitle')}
                </h3>
                <p className={styles.confirmMessage} style={{ marginBottom: 0 }}>
                  {t('armsoftSubtitle')}
                </p>
              </div>
              <div className={styles.armsoftBadges}>
                <span
                  className={`${styles.armsoftPill} ${
                    isConfigured ? styles.armsoftPillOk : styles.armsoftPillWarn
                  }`}
                >
                  {isConfigured ? t('armsoftConfigured') : t('armsoftNotConfigured')}
                </span>
                <span className={styles.armsoftPill}>
                  {status?.autoSyncEnabled ? t('armsoftAutoOn') : t('armsoftAutoOff')}
                </span>
              </div>
            </div>

            {/* Compact Status Strip */}
            <div className={styles.armsoftMetaStrip}>
              <div>
                <span className={styles.armsoftMetaLabel}>{t('armsoftHost')}</span>
                <strong>
                  {status?.config.host
                    ? `${status.config.host}:${status.config.port} / ${status.config.database}`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className={styles.armsoftMetaLabel}>{t('armsoftLinked')}</span>
                <strong>
                  {loadingStatus
                    ? '...'
                    : `${status?.catalogStats.armsoftLinkedProducts ?? 0} / ${status?.catalogStats.totalProducts ?? 0}`}
                </strong>
              </div>
              <div>
                <span className={styles.armsoftMetaLabel}>{t('armsoftLastSync')}</span>
                <strong
                  title={
                    status?.lastSuccessfulRun
                      ? new Date(status.lastSuccessfulRun.createdAt).toLocaleString()
                      : undefined
                  }
                >
                  {status?.lastSuccessfulRun
                    ? formatArmsoftSyncAgo(status.lastSuccessfulRun.createdAt, lang)
                    : t('armsoftNever')}
                </strong>
                {status?.nextScheduledSyncAt && (
                  <div style={{ fontSize: '0.73rem', color: '#7c645c', marginTop: '0.15rem' }}>
                    {t('armsoftNextSync')}:{' '}
                    {new Date(status.nextScheduledSyncAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                )}
              </div>
            </div>

            {status?.shopOffline && (
              <div className={styles.armsoftOfflineBanner}>{t('armsoftOfflineNotice')}</div>
            )}

            {!loadingStatus && status && !isConfigured && (
              <div className={styles.armsoftNoticeBox}>{t('armsoftNotConfiguredHint')}</div>
            )}

            {/* Inner Sub-tabs */}
            <div className={styles.armsoftSubTabs}>
              <button
                type="button"
                className={`${styles.armsoftSubTab} ${
                  innerTab === 'sync' ? styles.armsoftSubTabActive : ''
                }`}
                onClick={() => setInnerTab('sync')}
              >
                <RefreshCw size={14} /> {t('armsoftTabSync')}
              </button>
              <button
                type="button"
                className={`${styles.armsoftSubTab} ${
                  innerTab === 'lookup' ? styles.armsoftSubTabActive : ''
                }`}
                onClick={() => setInnerTab('lookup')}
              >
                <Search size={14} /> {t('armsoftTabLookup')}
              </button>
              <button
                type="button"
                className={`${styles.armsoftSubTab} ${
                  innerTab === 'history' ? styles.armsoftSubTabActive : ''
                }`}
                onClick={() => setInnerTab('history')}
              >
                <Clock size={14} /> {t('armsoftTabHistory')}
              </button>
            </div>

            {errorMsg && (
              <div className={styles.errorText} style={{ marginBottom: '0.9rem' }}>
                {errorMsg}
              </div>
            )}

            {/* TAB 1: SYNC & PREVIEW */}
            {innerTab === 'sync' && (
              <div className={styles.armsoftBodyScroll}>
                <label className={styles.toggleSwitchRow} style={{ marginBottom: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={syncPrices}
                    onChange={(e) => setSyncPrices(e.target.checked)}
                    disabled={isRunningSync}
                  />
                  <span>{t('armsoftSyncPrices')}</span>
                </label>

                <div className={styles.armsoftActionsRow}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={handleTestConnection}
                    disabled={isTesting || isRunningSync}
                  >
                    <Wifi size={15} />
                    {isTesting ? t('armsoftTesting') : t('armsoftTestBtn')}
                  </button>

                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => handleRunSync(true)}
                    disabled={!isConfigured || isRunningSync}
                  >
                    <Eye size={15} />
                    {runningMode === 'dry' ? t('armsoftPreviewing') : t('armsoftPreviewBtn')}
                  </button>

                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => handleRunSync(false)}
                    disabled={!isConfigured || isRunningSync}
                  >
                    <RefreshCw size={15} className={runningMode === 'live' ? styles.spinIcon : undefined} />
                    {runningMode === 'live' ? t('armsoftSyncing') : t('armsoftSyncNowBtn')}
                  </button>
                </div>

                {testResult && (
                  <div
                    className={
                      testResult.ok ? styles.armsoftSuccessBanner : styles.errorText
                    }
                    style={{ marginTop: '0.9rem' }}
                  >
                    {testResult.ok ? (
                      <>
                        <CheckCircle2 size={16} />
                        <span>
                          Connected to <strong>{testResult.database}</strong> in{' '}
                          <strong>{testResult.latencyMs}ms</strong>
                          {testResult.activeMaterialsCount !== undefined
                            ? ` · ${testResult.activeMaterialsCount.toLocaleString()} active items`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={16} />
                        <span>{testResult.error || 'Connection failed'}</span>
                      </>
                    )}
                  </div>
                )}

                {syncResult && syncResult.status === 'OFFLINE' && (
                  <div className={styles.armsoftOfflineBanner} style={{ marginTop: '0.9rem' }}>
                    {t('armsoftOfflineNotice')}
                  </div>
                )}

                {syncResult && syncResult.status !== 'OFFLINE' && (
                  <div style={{ marginTop: '1rem' }}>
                    <div className={styles.armsoftStatsGrid}>
                      <div className={styles.armsoftStatBox}>
                        <span>{t('armsoftChecked')}</span>
                        <strong>{syncResult.checkedCount}</strong>
                      </div>
                      <div className={styles.armsoftStatBox}>
                        <span>{t('armsoftMatched')}</span>
                        <strong>{syncResult.matchedCount}</strong>
                      </div>
                      <div className={styles.armsoftStatBox}>
                        <span>{t('armsoftUpdated')}</span>
                        <strong>{syncResult.updatedCount}</strong>
                      </div>
                      <div className={styles.armsoftStatBox}>
                        <span>{t('armsoftMissing')}</span>
                        <strong>{syncResult.missingCount}</strong>
                      </div>
                    </div>

                    {syncResult.errorMessage && (
                      <div className={styles.armsoftNoticeBox} style={{ marginTop: '0.75rem' }}>
                        {syncResult.errorMessage}
                      </div>
                    )}

                    {Array.isArray((syncResult as any).priceChangeWarnings) &&
                      (syncResult as any).priceChangeWarnings.length > 0 && (
                        <div
                          className={styles.armsoftWarningBanner}
                          style={{ marginTop: '0.85rem', marginBottom: '0.5rem' }}
                        >
                          <div className={styles.armsoftWarningTitleRow}>
                            <AlertCircle size={17} />
                            <div>
                              <strong>{t('armsoftPriceWarningTitle')}</strong>
                              <p>{t('armsoftPriceWarningSubtitle')}</p>
                            </div>
                          </div>
                          <div className={styles.armsoftWarningList}>
                            {(syncResult as any).priceChangeWarnings.map((w: any) => (
                              <div key={w.productId} className={styles.armsoftWarningItem}>
                                <div className={styles.armsoftWarningItemInfo}>
                                  <strong>
                                    #{w.productId} {w.name}
                                  </strong>
                                  <span>
                                    {Number(w.previousPrice).toLocaleString()} →{' '}
                                    <strong>{Number(w.nextPrice).toLocaleString()} AMD</strong>
                                  </span>
                                  {w.manualDiscountPrice !== null && (
                                    <span
                                      className={
                                        w.exceedsNewPrice
                                          ? styles.armsoftWarningDangerTag
                                          : styles.armsoftWarningMetaTag
                                      }
                                    >
                                      {t('armsoftPriceWarningManualKept')}:{' '}
                                      {Number(w.manualDiscountPrice).toLocaleString()} AMD
                                      {w.exceedsNewPrice
                                        ? ` — ${t('armsoftPriceWarningExceeds')}`
                                        : ''}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    {syncResult.changes.length === 0 ? (
                      <div className={styles.importHelperText} style={{ marginTop: '0.75rem' }}>
                        {t('armsoftNoChanges')} ({syncResult.durationMs}ms)
                      </div>
                    ) : (
                      <div className={styles.armsoftDiffTableWrap}>
                        <table className={styles.dataTable}>
                          <thead>
                            <tr>
                              <th>{t('sku')}</th>
                              <th>{t('name')}</th>
                              <th>{t('stock')}</th>
                              <th>{t('price')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {syncResult.changes.map((chg) => (
                              <tr key={chg.productId}>
                                <td style={{ fontWeight: 600 }}>#{chg.productId}</td>
                                <td>{chg.name}</td>
                                <td>
                                  <span>
                                    {chg.previousQuantity} → <strong>{chg.nextQuantity}</strong>
                                  </span>
                                  {chg.pendingReserved > 0 && (
                                    <span className={styles.armsoftReservedChip}>
                                      -{chg.pendingReserved} {t('armsoftReservedTag')}
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {chg.previousPrice !== chg.nextPrice ? (
                                    <span>
                                      {chg.previousPrice.toLocaleString()} →{' '}
                                      <strong>{chg.nextPrice.toLocaleString()} AMD</strong>
                                    </span>
                                  ) : (
                                    <span style={{ color: '#7c645c' }}>
                                      {chg.nextPrice.toLocaleString()} AMD
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ARMSOFT LIVE SKU / BARCODE LOOKUP */}
            {innerTab === 'lookup' && (
              <div className={styles.armsoftBodyScroll}>
                <form onSubmit={handleLookup} className={styles.armsoftLookupForm}>
                  <div className={styles.searchWrap} style={{ flex: 1 }}>
                    <Search size={16} />
                    <input
                      type="text"
                      placeholder={t('armsoftLookupPlaceholder')}
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      disabled={!isConfigured || isLookingUp}
                    />
                  </div>
                  <button
                    type="submit"
                    className={styles.primaryBtn}
                    disabled={!isConfigured || isLookingUp || lookupQuery.trim().length < 2}
                  >
                    {isLookingUp ? '...' : t('armsoftLookupBtn')}
                  </button>
                </form>

                {lookupResults.length === 0 ? (
                  <div className={styles.importHelperText}>{t('armsoftLookupEmpty')}</div>
                ) : (
                  <div className={styles.armsoftDiffTableWrap}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>{t('sku')}</th>
                          <th>{t('name')}</th>
                          <th>{t('stock')}</th>
                          <th>{t('price')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lookupResults.map((item) => (
                          <tr key={item.mtId}>
                            <td style={{ fontWeight: 600 }}>#{item.code}</td>
                            <td>
                              <div>{item.caption || item.captionEn || `#${item.code}`}</div>
                              {item.barcodes.length > 0 && (
                                <div style={{ fontSize: '0.75rem', color: '#7c645c' }}>
                                  {item.barcodes.join(', ')}
                                </div>
                              )}
                            </td>
                            <td>
                              <strong>
                                {item.quantity !== null ? Math.floor(item.quantity) : '—'}
                              </strong>
                            </td>
                            <td>
                              {item.price !== null
                                ? `${Math.round(item.price).toLocaleString()} ${item.currency || 'AMD'}`
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: HISTORY & SCHEMA DISCOVERY */}
            {innerTab === 'history' && (
              <div className={styles.armsoftBodyScroll}>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={handleDiscover}
                    disabled={!isConfigured || isDiscovering}
                  >
                    <Layers size={15} />
                    {isDiscovering ? t('armsoftDiscovering') : t('armsoftDiscoverBtn')}
                  </button>
                </div>

                {discovery && (
                  <div className={styles.importHelperText} style={{ marginBottom: '0.9rem' }}>
                    <div>
                      <strong>Stock Strategy:</strong> {discovery.stockPlan?.strategy} (
                      {discovery.stockPlan?.note})
                    </div>
                    <div>
                      <strong>Resolved PriceType:</strong> {discovery.resolvedPriceType || 'All (latest)'}
                    </div>
                    <div>
                      <strong>Discovered Tables:</strong>{' '}
                      {Object.keys(discovery.tables || {}).join(', ') || 'None'}
                    </div>
                  </div>
                )}

                {!status?.recentRuns?.length ? (
                  <div className={styles.importHelperText}>{t('armsoftNoHistory')}</div>
                ) : (
                  <div className={styles.armsoftDiffTableWrap}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>{t('date')}</th>
                          <th>{t('status')}</th>
                          <th>{t('armsoftMatched')}</th>
                          <th>{t('armsoftUpdated')}</th>
                          <th>ms</th>
                        </tr>
                      </thead>
                      <tbody>
                        {status.recentRuns.map((run) => (
                          <tr key={run.id}>
                            <td style={{ fontSize: '0.82rem' }}>
                              {new Date(run.createdAt).toLocaleString()}
                              <div style={{ fontSize: '0.72rem', color: '#7c645c' }}>
                                {run.trigger}
                              </div>
                            </td>
                            <td>
                              <span
                                className={`${styles.badge} ${
                                  run.status === 'SUCCESS'
                                    ? styles.badgeApplied
                                    : run.status === 'FAILED'
                                      ? styles.badgeCanceled
                                      : run.status === 'OFFLINE'
                                        ? styles.badgeOffline
                                        : styles.badgePending
                                }`}
                              >
                                {run.status}
                              </span>
                            </td>
                            <td>
                              {run.matchedCount}/{run.checkedCount}
                            </td>
                            <td>{run.updatedCount}</td>
                            <td>{run.durationMs}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
