'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  ShoppingBag,
  Package,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import PaymentBadges from '@/components/PaymentBadges/PaymentBadges';
import styles from '../checkout.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const COPY = {
  en: {
    verifyingTitle: 'Verifying your payment...',
    verifyingSub: 'Please wait while we confirm the transaction with the bank.',
    successTitle: 'Payment Confirmed!',
    successSub:
      'Thank you for shopping at OnegaShop. Your card payment succeeded and your order is confirmed. We will contact you shortly regarding delivery.',
    failedTitle: 'Payment Not Completed',
    canceledTitle: 'Payment Canceled',
    failedSub:
      'Your card was not charged. The pending order has been canceled and your items remain in your cart so you can try again.',
    authRequiredTitle: 'Sign In to Verify Payment',
    authRequiredSub: 'Please sign in to your account to complete payment verification.',
    missingTitle: 'Invalid Payment Link',
    missingSub: 'We could not find a payment reference in this URL.',
    orderIdLabel: 'Order ID',
    amountLabel: 'Total Paid',
    statusLabel: 'Status',
    statusPaid: 'Paid & Confirmed',
    statusFailed: 'Failed / Canceled',
    viewOrders: 'View My Orders',
    retryBtn: 'Retry Payment',
    backToShop: 'Back to Shop',
    signInBtn: 'Sign In',
  },
  ru: {
    verifyingTitle: 'Проверяем ваш платёж...',
    verifyingSub: 'Пожалуйста, подождите — подтверждаем статус транзакции в банке.',
    successTitle: 'Оплата прошла успешно!',
    successSub:
      'Спасибо за покупку в OnegaShop. Платёж подтверждён, заказ принят в обработку. Мы скоро свяжемся с вами для доставки.',
    failedTitle: 'Оплата не завершена',
    canceledTitle: 'Оплата отменена',
    failedSub:
      'Средства не списаны. Незавершённый заказ отменён, а товары остались в корзине — вы можете повторить попытку.',
    authRequiredTitle: 'Войдите для проверки оплаты',
    authRequiredSub: 'Пожалуйста, войдите в аккаунт для завершения проверки платежа.',
    missingTitle: 'Некорректная ссылка оплаты',
    missingSub: 'В адресе страницы отсутствует идентификатор платежа.',
    orderIdLabel: 'Номер заказа',
    amountLabel: 'Оплачено',
    statusLabel: 'Статус',
    statusPaid: 'Оплачен и подтверждён',
    statusFailed: 'Отклонён / Отменён',
    viewOrders: 'Мои заказы',
    retryBtn: 'Повторить оплату',
    backToShop: 'Вернуться в магазин',
    signInBtn: 'Войти',
  },
  arm: {
    verifyingTitle: 'Ստուգում ենք ձեր վճարումը...',
    verifyingSub: 'Խնդրում ենք սպասել մինչև բանկից ստանանք գործարքի հաստատումը։',
    successTitle: 'Վճարումը հաջողությամբ կատարվեց',
    successSub:
      'Շնորհակալություն OnegaShop-ից գնումներ կատարելու համար։ Ձեր քարտային վճարումը հաստատված է, և մենք շուտով կկապվենք ձեզ հետ առաքման համար։',
    failedTitle: 'Վճարումը չի կատարվել',
    canceledTitle: 'Վճարումը չեղարկվել է',
    failedSub:
      'Ձեր քարտից գումար չի գանձվել։ Պատվերը չեղարկվել է, իսկ ապրանքները մնացել են զամբյուղում՝ կրկին փորձելու համար։',
    authRequiredTitle: 'Մուտք գործեք վճարումը ստուգելու համար',
    authRequiredSub: 'Խնդրում ենք մուտք գործել ձեր հաշիվ՝ վճարման կարգավիճակը հաստատելու համար։',
    missingTitle: 'Սխալ վճարման հղում',
    missingSub: 'Այս հղման մեջ վճարման գործարքի համար չի գտնվել։',
    orderIdLabel: 'Պատվերի համար',
    amountLabel: 'Վճարված գումար',
    statusLabel: 'Կարգավիճակ',
    statusPaid: 'Վճարված և հաստատված',
    statusFailed: 'Ձախողված / Չեղարկված',
    viewOrders: 'Իմ պատվերները',
    retryBtn: 'Կրկին փորձել',
    backToShop: 'Վերադառնալ խանութ',
    signInBtn: 'Մուտք գործել',
  },
} as const;

type VerifyState =
  | { phase: 'loading' }
  | { phase: 'missing' }
  | { phase: 'auth_required' }
  | { phase: 'success'; orderId: string; amount: number; currency: string }
  | { phase: 'failed'; canceled: boolean; orderId?: string; message?: string };

function CheckoutResultContent() {
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const { clearCart, openCartDrawer, openOrdersDrawer } = useCart();
  const { isAuthenticated, isAuthLoading, openLoginModal } = useAuth();

  const safeLang: 'en' | 'ru' | 'arm' =
    lang === 'ru' || lang === 'arm' || lang === 'en' ? lang : 'arm';
  const t = COPY[safeLang];

  // Support both our providerOrderId param and ArCa/Fast Bank standard mdOrder param
  const providerOrderId =
    searchParams.get('providerOrderId') || searchParams.get('mdOrder') || '';
  const orderId = searchParams.get('orderId') || '';
  const mockStatus = searchParams.get('mockStatus') || undefined;

  const [state, setState] = useState<VerifyState>({ phase: 'loading' });
  const verifiedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!providerOrderId) {
      setState({ phase: 'missing' });
      return;
    }
    if (isAuthLoading) {
      return;
    }
    if (!isAuthenticated) {
      setState({ phase: 'auth_required' });
      return;
    }

    const requestKey = `${providerOrderId}:${orderId}:${mockStatus || ''}`;
    if (verifiedRef.current === requestKey) {
      return;
    }
    verifiedRef.current = requestKey;

    let cancelled = false;
    setState({ phase: 'loading' });

    const verify = async () => {
      try {
        const res = await fetch(`${API_URL}/api/payments/verify`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            providerOrderId,
            ...(orderId ? { orderId } : {}),
            ...(mockStatus === 'success' || mockStatus === 'fail' || mockStatus === 'cancel'
              ? { mockStatus }
              : {}),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (res.status === 401) {
          verifiedRef.current = null;
          setState({ phase: 'auth_required' });
          return;
        }

        if (res.ok && data?.success && data?.status === 'PAID') {
          clearCart();
          setState({
            phase: 'success',
            orderId: data.orderId || orderId,
            amount: Number(data.amount ?? 0),
            currency: data.currency || 'AMD',
          });
        } else {
          setState({
            phase: 'failed',
            canceled: data?.status === 'CANCELED' || mockStatus === 'cancel',
            orderId: data?.orderId || orderId || undefined,
            message: typeof data?.message === 'string' ? data.message : undefined,
          });
        }
      } catch {
        if (!cancelled) {
          setState({
            phase: 'failed',
            canceled: false,
            orderId: orderId || undefined,
          });
        }
      }
    };

    void verify();

    return () => {
      cancelled = true;
    };
  }, [providerOrderId, orderId, mockStatus, isAuthenticated, isAuthLoading, clearCart]);

  if (state.phase === 'loading') {
    return (
      <div className={`${styles.card} ${styles.centerCard}`}>
        <div className={styles.spinner} />
        <h1 className={styles.title}>{t.verifyingTitle}</h1>
        <p className={styles.subtitle}>{t.verifyingSub}</p>
        <PaymentBadges compact />
      </div>
    );
  }

  if (state.phase === 'auth_required') {
    return (
      <div className={`${styles.card} ${styles.centerCard}`}>
        <div className={`${styles.statusIconRing} ${styles.statusIconFail}`}>
          <ShieldCheck size={38} />
        </div>
        <h1 className={styles.title}>{t.authRequiredTitle}</h1>
        <p className={styles.subtitle}>{t.authRequiredSub}</p>
        <div className={styles.actionStack}>
          <button type="button" className={styles.primaryBtn} onClick={openLoginModal}>
            {t.signInBtn}
          </button>
          <Link href="/products" className={styles.ghostBtn}>
            {t.backToShop}
          </Link>
        </div>
      </div>
    );
  }

  if (state.phase === 'missing') {
    return (
      <div className={`${styles.card} ${styles.centerCard}`}>
        <div className={`${styles.statusIconRing} ${styles.statusIconFail}`}>
          <XCircle size={40} />
        </div>
        <h1 className={styles.title}>{t.missingTitle}</h1>
        <p className={styles.subtitle}>{t.missingSub}</p>
        <Link href="/products" className={styles.primaryBtn}>
          <ShoppingBag size={17} />
          <span>{t.backToShop}</span>
        </Link>
      </div>
    );
  }

  if (state.phase === 'success') {
    return (
      <div className={`${styles.card} ${styles.centerCard}`}>
        <div className={`${styles.statusIconRing} ${styles.statusIconSuccess}`}>
          <CheckCircle2 size={44} />
        </div>
        <h1 className={styles.title}>{t.successTitle}</h1>
        <p className={styles.subtitle}>{t.successSub}</p>

        <div className={styles.detailsBox}>
          {state.orderId && (
            <div className={styles.detailRow}>
              <span>{t.orderIdLabel}</span>
              <strong>#{state.orderId.slice(0, 8)}</strong>
            </div>
          )}
          <div className={styles.detailRow}>
            <span>{t.statusLabel}</span>
            <strong>{t.statusPaid}</strong>
          </div>
          {state.amount > 0 && (
            <div className={styles.detailRow}>
              <span>{t.amountLabel}</span>
              <strong className={styles.amountHighlight}>
                {state.amount.toLocaleString()} {state.currency}
              </strong>
            </div>
          )}
        </div>

        <div className={styles.actionStack}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={openOrdersDrawer}
          >
            <Package size={17} />
            <span>{t.viewOrders}</span>
          </button>
          <Link href="/products" className={styles.ghostBtn}>
            <ShoppingBag size={17} />
            <span>{t.backToShop}</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.card} ${styles.centerCard}`}>
      <div className={`${styles.statusIconRing} ${styles.statusIconFail}`}>
        <XCircle size={44} />
      </div>
      <h1 className={styles.title}>
        {state.canceled ? t.canceledTitle : t.failedTitle}
      </h1>
      <p className={styles.subtitle}>{t.failedSub}</p>

      {state.orderId && (
        <div className={styles.detailsBox}>
          <div className={styles.detailRow}>
            <span>{t.orderIdLabel}</span>
            <strong>#{state.orderId.slice(0, 8)}</strong>
          </div>
          <div className={styles.detailRow}>
            <span>{t.statusLabel}</span>
            <strong>{t.statusFailed}</strong>
          </div>
        </div>
      )}

      <div className={styles.actionStack}>
        <button type="button" className={styles.primaryBtn} onClick={openCartDrawer}>
          <RefreshCw size={17} />
          <span>{t.retryBtn}</span>
        </button>
        <Link href="/products" className={styles.ghostBtn}>
          <ShoppingBag size={17} />
          <span>{t.backToShop}</span>
        </Link>
      </div>
    </div>
  );
}

export default function CheckoutResultPage() {
  return (
    <div className={styles.pageRoot}>
      <div className={styles.pageOverlay} aria-hidden="true" />
      <Suspense
        fallback={
          <div className={`${styles.card} ${styles.centerCard}`}>
            <div className={styles.spinner} />
          </div>
        }
      >
        <CheckoutResultContent />
      </Suspense>
    </div>
  );
}
