'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Phone,
  Check,
  XCircle,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { normalizeLang } from '@/utils/categoryTranslations';
import { isMediaUrl, resolveMediaUrl } from '@/utils/mediaUrl';
import { useAdminText, extractApiError } from './adminI18n';
import AdminConfirmModal from './AdminConfirmModal';
import styles from './admin.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

interface OrderItem {
  id: string;
  productId: number;
  quantity: number;
  price: number;
  product?: {
    id: number;
    name: { en?: string; ru?: string; arm?: string };
    image?: string | null;
    price: number;
  };
}

interface Order {
  id: string;
  status: 'PENDING' | 'CONFIRMED' | 'APPLIED' | 'CANCELED' | string;
  paymentMethod?: 'CARD' | 'CASH_ON_DELIVERY' | string;
  paymentStatus?: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | string;
  total: number;
  totalPrice?: number;
  deliveryAddress?: string | null;
  phone?: string;
  phoneNumber?: string;
  createdAt: string;
  user?: {
    id: string;
    email: string;
    name?: string | null;
  } | null;
  items?: OrderItem[];
}

export default function AdminOrdersTable({
  onDataChange,
  onNotify,
}: {
  onDataChange?: () => void;
  onNotify?: (message: string, type: 'success' | 'error') => void;
}) {
  const { isAuthenticated } = useAuth();
  const { lang } = useLanguage();
  const safeLang = normalizeLang(lang);
  const t = useAdminText(lang);

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPLIED' | 'CANCELED'>(
    'ALL',
  );
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/orders`, {
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data) ? data : []);
        setError(null);
      } else {
        setError('Failed to fetch orders.');
      }
    } catch {
      setError('An error occurred while fetching orders.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchOrders();
    }
  }, [isAuthenticated]);

  const handleApplyOrder = async (orderId: string) => {
    if (busyId) return;
    setBusyId(orderId);
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/apply`, {
        method: 'PATCH',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify?.(t('orderConfirmed'), 'success');
        await fetchOrders();
        onDataChange?.();
      } else {
        onNotify?.(
          extractApiError(data, 'Failed to confirm order. Insufficient stock?'),
          'error',
        );
      }
    } catch {
      onNotify?.('An unexpected error occurred.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelTarget || busyId) return;
    setBusyId(cancelTarget.id);
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify?.(t('orderCanceled'), 'success');
        setCancelTarget(null);
        await fetchOrders();
        onDataChange?.();
      } else {
        onNotify?.(extractApiError(data, 'Failed to cancel order.'), 'error');
        setCancelTarget(null);
      }
    } catch {
      onNotify?.('An unexpected error occurred.', 'error');
      setCancelTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const counts = useMemo(() => {
    return {
      ALL: orders.length,
      PENDING: orders.filter((o) => o.status === 'PENDING').length,
      APPLIED: orders.filter((o) => o.status === 'APPLIED' || o.status === 'CONFIRMED').length,
      CANCELED: orders.filter((o) => o.status === 'CANCELED').length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'APPLIED') {
          if (order.status !== 'APPLIED' && order.status !== 'CONFIRMED') return false;
        } else if (order.status !== statusFilter) {
          return false;
        }
      }
      if (term) {
        const rawPhone = order.phone || order.phoneNumber || '';
        const matchesId = order.id.toLowerCase().includes(term);
        const matchesPhone = rawPhone.toLowerCase().includes(term);
        const matchesName = order.user?.name?.toLowerCase().includes(term) ?? false;
        const matchesEmail = order.user?.email?.toLowerCase().includes(term) ?? false;
        if (!matchesId && !matchesPhone && !matchesName && !matchesEmail) return false;
      }
      return true;
    });
  }, [orders, searchTerm, statusFilter]);

  const getStatusLabel = (status: string) => {
    if (status === 'PENDING') return t('filterPending');
    if (status === 'CONFIRMED') return `${t('filterApplied')} (PAID)`;
    if (status === 'APPLIED') return t('filterApplied');
    if (status === 'CANCELED') return t('filterCanceled');
    return status;
  };

  const getBadgeClass = (status: string) => {
    if (status === 'PENDING') return styles.badgePending;
    if (status === 'APPLIED' || status === 'CONFIRMED') return styles.badgeApplied;
    return styles.badgeCanceled;
  };

  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#7c645c' }}>
        {t('loadingOrders')}
      </div>
    );
  }
  if (error) return <div className={styles.errorText}>{error}</div>;

  return (
    <div>
      <div className={styles.sectionToolbar}>
        <h2 className={styles.sectionHeading}>{t('ordersHeading')}</h2>
      </div>

      <div className={styles.filterRow}>
        <div className={styles.searchWrap}>
          <Search size={16} />
          <input
            type="text"
            placeholder={t('searchOrders')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className={styles.statusPills}>
          {(
            [
              { key: 'ALL', label: t('filterAll') },
              { key: 'PENDING', label: t('filterPending') },
              { key: 'APPLIED', label: t('filterApplied') },
              { key: 'CANCELED', label: t('filterCanceled') },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              className={`${styles.statusFilterPill} ${
                statusFilter === pill.key ? styles.statusFilterPillActive : ''
              }`}
              onClick={() => setStatusFilter(pill.key)}
            >
              {pill.label} ({counts[pill.key]})
            </button>
          ))}
        </div>
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              <th>{t('orderId')}</th>
              <th>{t('customer')}</th>
              <th>{t('phone')}</th>
              <th>{t('items')}</th>
              <th>{t('total')}</th>
              <th>{t('status')}</th>
              <th>{t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.emptyCell}>
                  {t('noOrders')}
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => {
                const isExpanded = Boolean(expandedIds[order.id]);
                const orderItems = order.items || [];
                const totalItemsCount = orderItems.reduce(
                  (sum, it) => sum + (it.quantity || 0),
                  0,
                );
                const amount = Number(order.total ?? order.totalPrice ?? 0);
                const isRowBusy = busyId === order.id;

                return (
                  <React.Fragment key={order.id}>
                    <tr>
                      <td>
                        <span className={styles.productNamePrimary}>
                          #{order.id.substring(0, 8)}
                        </span>
                        <span className={styles.productMetaSub}>
                          {new Date(order.createdAt).toLocaleString()}
                        </span>
                      </td>
                      <td>
                        <span className={styles.productNamePrimary}>
                          {order.user?.name || '—'}
                        </span>
                        {order.user?.email && (
                          <span className={styles.productMetaSub}>{order.user.email}</span>
                        )}
                      </td>
                      <td>
                        {(() => {
                          const rawPhone = (order.phone || order.phoneNumber || '').trim();
                          const dialablePhone = rawPhone.replace(/[^+\d]/g, '');
                          if (!rawPhone) {
                            return <span style={{ color: '#9e8a83' }}>—</span>;
                          }
                          if (dialablePhone.length >= 3) {
                            return (
                              <>
                                <a
                                  href={`tel:${dialablePhone}`}
                                  className={styles.phoneLink}
                                >
                                  <Phone size={13} />
                                  {rawPhone}
                                </a>
                                {order.deliveryAddress && (
                                  <span
                                    className={styles.productMetaSub}
                                    style={{ display: 'block', marginTop: '0.25rem' }}
                                  >
                                    {order.deliveryAddress}
                                  </span>
                                )}
                              </>
                            );
                          }
                          return (
                            <>
                              <span>{rawPhone}</span>
                              {order.deliveryAddress && (
                                <span
                                  className={styles.productMetaSub}
                                  style={{ display: 'block', marginTop: '0.25rem' }}
                                >
                                  {order.deliveryAddress}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.orderExpandBtn}
                          onClick={() => toggleExpand(order.id)}
                        >
                          <Package size={13} />
                          {totalItemsCount || orderItems.length}
                          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                      </td>
                      <td>
                        <span className={styles.priceMain}>
                          {amount.toLocaleString()} AMD
                        </span>
                      </td>
                      <td>
                        <span className={`${styles.badge} ${getBadgeClass(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </span>
                        {order.paymentMethod && (
                          <span
                            className={styles.productMetaSub}
                            style={{ display: 'block', marginTop: '0.22rem' }}
                          >
                            {order.paymentMethod === 'CARD'
                              ? `CARD · ${order.paymentStatus || 'PENDING'}`
                              : 'COD'}
                          </span>
                        )}
                      </td>
                      <td>
                        {order.status === 'PENDING' ? (
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.actionConfirmBtn}
                              onClick={() => handleApplyOrder(order.id)}
                              disabled={isRowBusy}
                            >
                              <Check size={14} /> {t('apply')}
                            </button>
                            <button
                              type="button"
                              className={styles.actionDangerBtn}
                              onClick={() => setCancelTarget(order)}
                              disabled={isRowBusy}
                            >
                              <XCircle size={14} /> {t('cancelOrder')}
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: '#9e8a83', fontSize: '0.82rem' }}>—</span>
                        )}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className={styles.expandedRow}>
                        <td colSpan={7}>
                          {orderItems.length === 0 ? (
                            <span style={{ color: '#7c645c', fontSize: '0.84rem' }}>
                              No line items recorded.
                            </span>
                          ) : (
                            <div className={styles.orderItemsGrid}>
                              {orderItems.map((item) => {
                                const prodName =
                                  item.product?.name?.[safeLang] ||
                                  item.product?.name?.en ||
                                  `#${item.productId}`;
                                const img = item.product?.image;
                                return (
                                  <div key={item.id} className={styles.orderItemChip}>
                                    {img &&
                                      (isMediaUrl(img) ? (
                                        <img
                                          src={resolveMediaUrl(img)}
                                          alt={prodName}
                                          style={{
                                            width: 28,
                                            height: 28,
                                            borderRadius: 7,
                                            objectFit: 'cover',
                                          }}
                                        />
                                      ) : (
                                        <span style={{ fontSize: '1.1rem' }}>{img}</span>
                                      ))}
                                    <span>{prodName}</span>
                                    <span className={styles.orderItemQty}>
                                      ×{item.quantity}
                                    </span>
                                    <span style={{ color: '#7c645c', fontSize: '0.78rem' }}>
                                      ({Number(item.price).toLocaleString()} AMD)
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <AdminConfirmModal
        isOpen={Boolean(cancelTarget)}
        title={t('cancelOrderTitle')}
        message={
          cancelTarget
            ? `#${cancelTarget.id.substring(0, 8)} — ${t('cancelOrderMsg')}`
            : t('cancelOrderMsg')
        }
        confirmLabel={t('cancelOrder')}
        cancelLabel={t('cancel')}
        danger
        isBusy={Boolean(busyId)}
        onConfirm={confirmCancelOrder}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
