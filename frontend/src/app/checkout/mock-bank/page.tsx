'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Ban,
  CreditCard,
  AlertTriangle,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import PaymentBadges from '@/components/PaymentBadges/PaymentBadges';
import styles from '../checkout.module.css';

const COPY = {
  en: {
    badge: 'Simulated Test Gateway · Mock Mode',
    title: 'Fast Bank vPOS Simulator',
    subtitle:
      'Local test environment (PAYMENT_PROVIDER=mock). Choose a simulated card outcome to test the full OnegaShop verification and stock workflow.',
    merchantLabel: 'Merchant',
    orderIdLabel: 'Order ID',
    providerIdLabel: 'Bank Session ID',
    amountLabel: 'Amount to Pay',
    btnSuccess: 'Simulate Successful Payment',
    btnFail: 'Simulate Failed Payment',
    btnCancel: 'Simulate Canceled Payment',
    missingParams: 'Missing payment session parameters. Please start checkout from your cart.',
    backToShop: 'Back to Shop',
    note: 'No real card is charged in mock mode.',
  },
  ru: {
    badge: 'Тестовый платёжный шлюз · Mock Mode',
    title: 'Симулятор Fast Bank vPOS',
    subtitle:
      'Локальная тестовая среда (PAYMENT_PROVIDER=mock). Выберите результат оплаты, чтобы проверить подтверждение заказа и возврат остатков.',
    merchantLabel: 'Магазин',
    orderIdLabel: 'Номер заказа',
    providerIdLabel: 'ID сессии банка',
    amountLabel: 'Сумма к оплате',
    btnSuccess: 'Симулировать успешную оплату',
    btnFail: 'Симулировать ошибку оплаты',
    btnCancel: 'Симулировать отмену оплаты',
    missingParams: 'Отсутствуют параметры платёжной сессии. Начните оформление из корзины.',
    backToShop: 'Вернуться в магазин',
    note: 'В тестовом режиме реальные средства не списываются.',
  },
  arm: {
    badge: 'Փորձնական վճարային համակարգ · Mock Mode',
    title: 'Fast Bank vPOS Սիմուլյատոր',
    subtitle:
      'Տեղային փորձնական միջավայր (PAYMENT_PROVIDER=mock)։ Ընտրեք քարտային վճարման արդյունքը՝ պատվերի հաստատումը և պահեստի թարմացումը ստուգելու համար։',
    merchantLabel: 'Խանութ',
    orderIdLabel: 'Պատվերի համար',
    providerIdLabel: 'Բանկային գործարքի ID',
    amountLabel: 'Վճարման ենթակա գումար',
    btnSuccess: 'Սիմուլացնել հաջող վճարում',
    btnFail: 'Սիմուլացնել ձախողված վճարում',
    btnCancel: 'Սիմուլացնել չեղարկված վճարում',
    missingParams: 'Վճարման տվյալները բացակայում են։ Խնդրում ենք սկսել զամբյուղից։',
    backToShop: 'Վերադառնալ խանութ',
    note: 'Փորձնական ռեժիմում իրական գումար չի գանձվում։',
  },
} as const;

function MockBankContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const safeLang: 'en' | 'ru' | 'arm' =
    lang === 'ru' || lang === 'arm' || lang === 'en' ? lang : 'arm';
  const t = COPY[safeLang];

  const [redirecting, setRedirecting] = useState(false);

  const orderId = searchParams.get('orderId') || '';
  const providerOrderId = searchParams.get('providerOrderId') || '';
  const rawAmount = searchParams.get('amount') || '';
  const currency = searchParams.get('currency') || 'AMD';
  const parsedAmount = Number(rawAmount);

  const handleSimulate = (outcome: 'success' | 'fail' | 'cancel') => {
    if (redirecting) return;
    setRedirecting(true);
    const params = new URLSearchParams({
      orderId,
      providerOrderId,
      mockStatus: outcome,
    });
    router.push(`/checkout/result?${params.toString()}`);
  };

  if (!orderId || !providerOrderId) {
    return (
      <div className={`${styles.card} ${styles.centerCard}`}>
        <div className={`${styles.statusIconRing} ${styles.statusIconFail}`}>
          <AlertTriangle size={38} />
        </div>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.subtitle}>{t.missingParams}</p>
        <Link href="/products" className={styles.primaryBtn}>
          {t.backToShop}
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <span className={styles.mockBanner}>
        <AlertTriangle size={14} />
        {t.badge}
      </span>

      <div className={styles.bankHeader}>
        <div className={styles.bankBrand}>
          <span className={styles.bankIcon}>
            <CreditCard size={22} />
          </span>
          <h1 className={styles.title}>{t.title}</h1>
        </div>
        <PaymentBadges compact />
      </div>

      <p className={styles.subtitle}>{t.subtitle}</p>

      <div className={styles.detailsBox}>
        <div className={styles.detailRow}>
          <span>{t.merchantLabel}</span>
          <strong>OnegaShop (onega.am)</strong>
        </div>
        <div className={styles.detailRow}>
          <span>{t.orderIdLabel}</span>
          <strong>#{orderId.slice(0, 8)}</strong>
        </div>
        <div className={styles.detailRow}>
          <span>{t.providerIdLabel}</span>
          <strong>{providerOrderId}</strong>
        </div>
        {Number.isFinite(parsedAmount) && parsedAmount > 0 && (
          <div className={styles.detailRow}>
            <span>{t.amountLabel}</span>
            <strong className={styles.amountHighlight}>
              {parsedAmount.toLocaleString()} {currency}
            </strong>
          </div>
        )}
      </div>

      <div className={styles.actionStack}>
        <button
          type="button"
          className={styles.successBtn}
          disabled={redirecting}
          onClick={() => handleSimulate('success')}
        >
          <CheckCircle2 size={18} />
          <span>{t.btnSuccess}</span>
        </button>

        <button
          type="button"
          className={styles.dangerBtn}
          disabled={redirecting}
          onClick={() => handleSimulate('fail')}
        >
          <XCircle size={18} />
          <span>{t.btnFail}</span>
        </button>

        <button
          type="button"
          className={styles.ghostBtn}
          disabled={redirecting}
          onClick={() => handleSimulate('cancel')}
        >
          <Ban size={18} />
          <span>{t.btnCancel}</span>
        </button>
      </div>

      <p className={styles.noteText}>
        <ShieldCheck size={15} />
        <span>{t.note}</span>
      </p>
    </div>
  );
}

export default function MockBankPage() {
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
        <MockBankContent />
      </Suspense>
    </div>
  );
}
