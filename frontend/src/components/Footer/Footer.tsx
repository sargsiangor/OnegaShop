'use client';

import React from 'react';
import Link from 'next/link';
import styles from './Footer.module.css';
import { useLanguage } from '@/context/LanguageContext';
import { Instagram, Facebook } from 'lucide-react';
import { trackStoreEvent } from '@/utils/analytics';
import PaymentBadges from '@/components/PaymentBadges/PaymentBadges';

const Footer = () => {
  const { lang } = useLanguage();

  const getTranslation = (key: string) => {
    const translations: Record<string, Record<string, string>> = {
      en: {
        desc: 'Discover your true aesthetic glow with our carefully curated cosmetics.',
        legalNameLabel: 'Legal Entity:',
        legalName: 'IE Ani Zakharyan',
        tinLabel: 'TIN / ՀՎՀՀ:',
        tin: '78648813',
        regNumberLabel: 'State Reg. Number:',
        regNumber: '72.714458',
        businessAddressLabel: 'Business Address:',
        businessAddress: '4/1 Shahumyan St., Kajaran 3309, Syunik, Armenia',
        contact: 'Contact Us',
        legalTitle: 'Legal & Policies',
        terms: 'Terms & Conditions',
        privacy: 'Privacy Policy',
        refundPolicy: 'Refund & Cancellation Policy',
        visit: 'Visit Our Store',
        phoneLabel: 'Phone:',
        emailLabel: 'Email:',
        addressLabel: 'Store Address:',
        address: 'Syunik, Kajaran, Lernagortsner 16/33',
        phone: '093 099 236',
        email: 'onegacosmetics@gmail.com',
        rights: '© 2026 OnegaShop',
      },
      ru: {
        desc: 'Откройте для себя истинное эстетическое сияние с нашей тщательно подобранной косметикой.',
        legalNameLabel: 'Юр. лицо (ИП / ԱՁ):',
        legalName: 'ИП Ани Захарян',
        tinLabel: 'ИНН / ՀՎՀՀ:',
        tin: '78648813',
        regNumberLabel: 'Гос. рег. номер:',
        regNumber: '72.714458',
        businessAddressLabel: 'Юридический адрес:',
        businessAddress: 'Армения, Сюникская область, г. Каджаран 3309, ул. Шаумяна 4/1',
        contact: 'Связаться с нами',
        legalTitle: 'Правовая информация',
        terms: 'Условия и положения',
        privacy: 'Политика конфиденциальности',
        refundPolicy: 'Возврат и отмена заказов',
        visit: 'Посетите наш магазин',
        phoneLabel: 'Телефон:',
        emailLabel: 'Эл. почта:',
        addressLabel: 'Адрес магазина:',
        address: 'Сюник, Каджаран, Лернагорцнер 16/33',
        phone: '093 099 236',
        email: 'onegacosmetics@gmail.com',
        rights: '© 2026 OnegaShop',
      },
      arm: {
        desc: 'Բացահայտեք ձեր իրական գեղեցկությունը մեր խնամքով ընտրված կոսմետիկայի միջոցով:',
        legalNameLabel: 'Իրավ․ անուն (ԱՁ)․',
        legalName: 'ԱՁ Անի Զախարյան',
        tinLabel: 'ՀՎՀՀ․',
        tin: '78648813',
        regNumberLabel: 'Պետ․ գրանցման համար․',
        regNumber: '72.714458',
        businessAddressLabel: 'Իրավաբանական հասցե․',
        businessAddress: 'ՀՀ, Սյունիքի մարզ, ք. Քաջարան 3309, Շահումյան փ. 4/1',
        contact: 'Կապ մեզ հետ',
        legalTitle: 'Իրավական էջեր',
        terms: 'Պայմաններ և դրույթներ',
        privacy: 'Գաղտնիության քաղաքականություն',
        refundPolicy: 'Վերադարձի և չեղարկման քաղաքականություն',
        visit: 'Այցելեք մեր խանութ',
        phoneLabel: 'Հեռախոս․',
        emailLabel: 'Էլ․ փոստ․',
        addressLabel: 'Խանութի հասցե․',
        address: 'Սյունիք, Քաջարան, Լեռնագործներ 16/33',
        phone: '093 099 236',
        email: 'onegacosmetics@gmail.com',
        rights: '© 2026 OnegaShop',
      },
    };
    return translations[lang]?.[key] || translations['en'][key];
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.brand}>
          <div className={styles.logo}>OnegaShop</div>
          <p className={styles.description}>{getTranslation('desc')}</p>

          <div className={styles.businessMeta}>
            <div className={styles.businessMetaRow}>
              <strong>{getTranslation('legalNameLabel')}</strong>{' '}
              <span>{getTranslation('legalName')}</span>
            </div>
            <div className={styles.businessMetaRow}>
              <strong>{getTranslation('tinLabel')}</strong>{' '}
              <span>{getTranslation('tin')}</span>
            </div>
            <div className={styles.businessMetaRow}>
              <strong>{getTranslation('regNumberLabel')}</strong>{' '}
              <span>{getTranslation('regNumber')}</span>
            </div>
            <div className={styles.businessMetaRow}>
              <strong>{getTranslation('businessAddressLabel')}</strong>{' '}
              <span>{getTranslation('businessAddress')}</span>
            </div>
          </div>

          <div className={styles.paymentBadgesWrap}>
            <PaymentBadges />
          </div>
        </div>

        <div className={styles.contact}>
          <h3 className={styles.contactTitle}>{getTranslation('contact')}</h3>
          <div className={styles.contactItem}>
            <strong>{getTranslation('phoneLabel')}</strong>
            <a
              href="tel:+37493099236"
              className={styles.contactLink}
              onClick={() => trackStoreEvent({ type: 'social_click', target: 'phone' })}
            >
              {getTranslation('phone')}
            </a>
          </div>
          <div className={styles.contactItem}>
            <strong>{getTranslation('emailLabel')}</strong>
            <a
              href="mailto:onegacosmetics@gmail.com"
              className={styles.contactLink}
              onClick={() => trackStoreEvent({ type: 'social_click', target: 'email' })}
            >
              {getTranslation('email')}
            </a>
          </div>
          <div className={styles.contactItem}>
            <strong>{getTranslation('addressLabel')}</strong>
            {getTranslation('address')}
          </div>
        </div>

        <div className={styles.legalCol}>
          <h3 className={styles.contactTitle}>{getTranslation('legalTitle')}</h3>
          <nav className={styles.legalLinks} aria-label={getTranslation('legalTitle')}>
            <Link href="/terms" className={styles.legalLink}>
              {getTranslation('terms')}
            </Link>
            <Link href="/privacy" className={styles.legalLink}>
              {getTranslation('privacy')}
            </Link>
            <Link href="/refund-policy" className={styles.legalLink}>
              {getTranslation('refundPolicy')}
            </Link>
          </nav>
        </div>

        <div className={styles.mapContainer}>
          <h3 className={styles.contactTitle}>{getTranslation('visit')}</h3>
          <div className={styles.mapWrapper}>
            <iframe
              className={styles.map}
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3106.8459424729357!2d46.1558!3d39.1509!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMznCsDA5JzAzLjIiTiA0NsKwMDknMjAuOSJF!5e0!3m2!1sen!2sus!4v1716630000000!5m2!1sen!2sus"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            ></iframe>
          </div>
        </div>
      </div>

      <div className={styles.bottom}>
        <div className={styles.bottomLeft}>
          <p>{getTranslation('rights')}</p>
          <span className={styles.bottomDot} aria-hidden="true">·</span>
          <div className={styles.bottomLegalInline}>
            <Link href="/terms">{getTranslation('terms')}</Link>
            <Link href="/privacy">{getTranslation('privacy')}</Link>
            <Link href="/refund-policy">{getTranslation('refundPolicy')}</Link>
          </div>
        </div>

        <div className={styles.bottomRight}>
          <PaymentBadges compact />
          <div className={styles.socials}>
            <a
              href="https://www.instagram.com/onega_cosmetics_shop"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.socialIcon}
              aria-label="Instagram"
              onClick={() => trackStoreEvent({ type: 'social_click', target: 'instagram' })}
            >
              <Instagram size={19} />
            </a>
            <a
              href="https://www.facebook.com/onegacosmetics"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.socialIcon}
              aria-label="Facebook"
              onClick={() => trackStoreEvent({ type: 'social_click', target: 'facebook' })}
            >
              <Facebook size={19} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
