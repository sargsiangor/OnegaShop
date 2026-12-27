'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, FileText, Lock, RotateCcw, Building2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { HERO_THEMES } from '@/config/heroThemes';
import {
  LEGAL_DOCUMENTS,
  LEGAL_NAV_LABELS,
  MERCHANT_INFO,
  LegalLang,
  LegalSlug,
} from '@/data/legalContent';
import PaymentBadges from '@/components/PaymentBadges/PaymentBadges';
import styles from './LegalPage.module.css';

interface LegalPageLayoutProps {
  slug: LegalSlug;
}

const SLUG_ICONS: Record<LegalSlug, React.ReactNode> = {
  terms: <FileText size={16} />,
  privacy: <Lock size={16} />,
  'refund-policy': <RotateCcw size={16} />,
};

export default function LegalPageLayout({ slug }: LegalPageLayoutProps) {
  const { lang } = useLanguage();
  const { themeIndex, selectTheme } = useTheme();

  const safeLang: LegalLang =
    lang === 'ru' || lang === 'arm' || lang === 'en' ? lang : 'arm';

  const doc = LEGAL_DOCUMENTS[slug][safeLang];
  const nav = LEGAL_NAV_LABELS[safeLang];
  const merchant = MERCHANT_INFO[safeLang];

  const tabs: { key: LegalSlug; href: string; label: string }[] = [
    { key: 'terms', href: '/terms', label: nav.terms },
    { key: 'privacy', href: '/privacy', label: nav.privacy },
    { key: 'refund-policy', href: '/refund-policy', label: nav['refund-policy'] },
  ];

  return (
    <div className={styles.pageRoot}>
      <div className={styles.pageOverlay} aria-hidden="true" />

      <div className={styles.container}>
        <div className={styles.topBar}>
          <Link href="/products" className={styles.backLink}>
            <ArrowLeft size={16} />
            <span>{nav.backToShop}</span>
          </Link>

          <div className={styles.themeDots} role="group" aria-label="Theme color">
            {HERO_THEMES.map((theme, idx) => (
              <button
                key={theme.id}
                type="button"
                className={`${styles.themeDot} ${
                  idx === themeIndex ? styles.themeDotActive : ''
                }`}
                style={{ backgroundColor: theme.salmon }}
                onClick={() => selectTheme(idx)}
                aria-label={theme.label}
                title={theme.label}
              />
            ))}
          </div>
        </div>

        {/* Hero Glass Card */}
        <header className={styles.heroCard}>
          <span className={styles.eyebrow}>{doc.eyebrow}</span>
          <h1 className={styles.title}>{doc.title}</h1>
          <p className={styles.subtitle}>{doc.subtitle}</p>
          <div className={styles.metaRow}>
            <span className={styles.updatedChip}>
              {doc.updatedLabel} <strong>{doc.updatedDate}</strong>
            </span>
          </div>

          <nav className={styles.legalTabs} aria-label="Legal documents">
            {tabs.map((tab) => (
              <Link
                key={tab.key}
                href={tab.href}
                className={`${styles.legalTab} ${
                  tab.key === slug ? styles.legalTabActive : ''
                }`}
              >
                {SLUG_ICONS[tab.key]}
                <span>{tab.label}</span>
              </Link>
            ))}
          </nav>
        </header>

        {/* Main Sections */}
        <article className={styles.documentCard}>
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} className={styles.section}>
              <h2 className={styles.sectionHeading}>{section.heading}</h2>
              {section.paragraphs.map((p, i) => (
                <p key={i} className={styles.paragraph}>
                  {p}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className={styles.bulletList}>
                  {section.bullets.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>

        {/* Merchant Identification & Payment Compliance Block */}
        <aside className={styles.merchantCard}>
          <div className={styles.merchantHeader}>
            <div className={styles.merchantTitleRow}>
              <span className={styles.merchantIcon}>
                <Building2 size={18} />
              </span>
              <h3>{merchant.heading}</h3>
            </div>
            <PaymentBadges />
          </div>

          <div className={styles.merchantGrid}>
            <div className={styles.merchantItem}>
              <span>{merchant.legalNameLabel}</span>
              <strong>{merchant.legalNameValue}</strong>
            </div>
            <div className={styles.merchantItem}>
              <span>{merchant.tinLabel}</span>
              <strong>{merchant.tinValue}</strong>
            </div>
            <div className={styles.merchantItem}>
              <span>{merchant.regNumberLabel}</span>
              <strong>{merchant.regNumberValue}</strong>
            </div>
            <div className={styles.merchantItem}>
              <span>{merchant.addressLabel}</span>
              <strong>{merchant.addressValue}</strong>
            </div>
            <div className={styles.merchantItem}>
              <span>{merchant.phoneLabel}</span>
              <a href="tel:+37493099236">{merchant.phoneValue}</a>
            </div>
            <div className={styles.merchantItem}>
              <span>{merchant.emailLabel}</span>
              <a href="mailto:onegacosmetics@gmail.com">{merchant.emailValue}</a>
            </div>
          </div>

          <div className={styles.securityNotice}>
            <ShieldCheck size={16} />
            <span>{nav.securePayments}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
