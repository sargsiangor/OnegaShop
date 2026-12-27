'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  User,
  ShoppingBag,
  ChevronDown,
  Package,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import styles from './Header.module.css';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import MegaMenu from '../MegaMenu/MegaMenu';
import { HERO_THEME_EVENT } from '@/config/heroThemes';
import { resolveMediaUrl } from '@/utils/mediaUrl';

const Header = () => {
  const pathname = usePathname();
  const { lang, setLang } = useLanguage();
  const {
    isAuthenticated,
    openLoginModal,
    logout,
    openFavoritesDrawer,
    closeFavoritesDrawer,
    userEmail,
    userName,
    userAvatar,
    userRole,
  } = useAuth();
  const { openCartDrawer, openOrdersDrawer, closeCartDrawer, totalItems } = useCart();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isPastHero, setIsPastHero] = useState(false);
  const [heroInk, setHeroInk] = useState<'dark' | 'light'>('dark');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 70);
      setIsPastHero(window.scrollY > Math.max(240, window.innerHeight - 120));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    const syncInk = () => {
      const current = document.documentElement.dataset.heroInk;
      setHeroInk(current === 'light' ? 'light' : 'dark');
    };
    syncInk();
    const handleThemeEvent = (e: Event) => {
      const detail = (e as CustomEvent<'dark' | 'light'>).detail;
      setHeroInk(detail === 'light' ? 'light' : 'dark');
    };
    window.addEventListener(HERO_THEME_EVENT, handleThemeEvent);
    return () => window.removeEventListener(HERO_THEME_EVENT, handleThemeEvent);
  }, []);

  useEffect(() => {
    if (!isProfileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isProfileOpen]);

  const languages = [
    { code: 'arm', label: '🇦🇲 arm' },
    { code: 'en', label: '🇺🇸 en' },
    { code: 'ru', label: '🇷🇺 ru' },
  ];

  const handleFavoritesClick = () => {
    closeCartDrawer();
    if (isAuthenticated) {
      openFavoritesDrawer();
    } else {
      openLoginModal();
    }
  };

  const handleCartClick = () => {
    closeFavoritesDrawer();
    openCartDrawer();
  };

  const getTranslation = (key: string) => {
    const translations: Record<string, Record<string, string>> = {
      en: {
        login: 'Log in',
        logout: 'Log out',
        myProfile: 'My Profile',
        myOrders: 'My Orders',
        wishlist: 'Wishlist',
        adminPanel: 'Admin Dashboard',
        adminBadge: 'Admin',
      },
      ru: {
        login: 'Войти',
        logout: 'Выйти',
        myProfile: 'Мой профиль',
        myOrders: 'Мои заказы',
        wishlist: 'Избранное',
        adminPanel: 'Панель админа',
        adminBadge: 'Админ',
      },
      arm: {
        login: 'Մուտք',
        logout: 'Ելք',
        myProfile: 'Իմ պրոֆիլը',
        myOrders: 'Իմ պատվերները',
        wishlist: 'Նախընտրածներ',
        adminPanel: 'Ադմինի վահանակ',
        adminBadge: 'Ադմին',
      },
    };
    return translations[lang]?.[key] || translations.en[key];
  };

  const displayName = userName || (userEmail ? userEmail.split('@')[0] : '');
  const useLightInk = pathname === '/' && !isPastHero && heroInk === 'light';

  return (
    <header
      className={`${styles.header} ${isScrolled ? styles.headerScrolled : ''} ${
        useLightInk ? styles.headerLightInk : ''
      }`}
      data-header-ink={useLightInk ? 'light' : 'dark'}
    >
      <div className={styles.leftSection}>
        <Link href="/" className={styles.logo} aria-label="OnegaShop Home">
          <span className={styles.logoMark}>
            <img
              src="/logo.png"
              alt="OnegaShop"
              className={`${styles.logoImage} ${styles.logoBase}`}
            />
            <img
              src="/logo_hovered.png"
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className={`${styles.logoImage} ${styles.logoHover}`}
            />
          </span>
        </Link>
      </div>

      <MegaMenu />

      <div className={styles.rightSection}>
        <div className={styles.actionIcons}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={handleFavoritesClick}
            aria-label="Wishlist"
          >
            <Heart size={20} />
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={handleCartClick}
            style={{ position: 'relative' }}
            aria-label="Cart"
          >
            <ShoppingBag size={20} />
            {totalItems > 0 && <span className={styles.cartBadge}>{totalItems}</span>}
          </button>
        </div>

        {isAuthenticated ? (
          <div className={styles.profileMenuWrap} ref={profileRef}>
            <button
              type="button"
              className={styles.profilePill}
              onClick={() => setIsProfileOpen((prev) => !prev)}
              aria-expanded={isProfileOpen}
              aria-haspopup="menu"
            >
              {userAvatar ? (
                <img
                  src={resolveMediaUrl(userAvatar)}
                  alt={displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className={styles.avatarImg}
                />
              ) : (
                <span className={styles.avatarFallback}>
                  <User size={15} />
                </span>
              )}
              <span className={styles.profileName}>{displayName}</span>
              <ChevronDown
                size={14}
                className={`${styles.profileChevron} ${isProfileOpen ? styles.profileChevronOpen : ''}`}
              />
            </button>

            <AnimatePresence>
              {isProfileOpen && (
                <motion.div
                  className={styles.profileDropdown}
                  role="menu"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                >
                  <div className={styles.profileDropdownHeader}>
                    <div className={styles.profileHeaderRow}>
                      <span className={styles.profileDropdownName}>{userName || displayName}</span>
                      {userRole === 'ADMIN' && (
                        <span className={styles.adminPillBadge}>{getTranslation('adminBadge')}</span>
                      )}
                    </div>
                    {userEmail && <span className={styles.profileDropdownEmail}>{userEmail}</span>}
                  </div>

                  <div className={styles.profileMenuList}>
                    <Link
                      href="/profile"
                      className={styles.profileMenuItem}
                      onClick={() => setIsProfileOpen(false)}
                    >
                      <User size={16} />
                      <span>{getTranslation('myProfile')}</span>
                    </Link>

                    <button
                      type="button"
                      className={styles.profileMenuItem}
                      onClick={() => {
                        setIsProfileOpen(false);
                        closeFavoritesDrawer();
                        openOrdersDrawer();
                      }}
                    >
                      <Package size={16} />
                      <span>{getTranslation('myOrders')}</span>
                    </button>

                    <button
                      type="button"
                      className={styles.profileMenuItem}
                      onClick={() => {
                        setIsProfileOpen(false);
                        closeCartDrawer();
                        openFavoritesDrawer();
                      }}
                    >
                      <Heart size={16} />
                      <span>{getTranslation('wishlist')}</span>
                    </button>

                    {userRole === 'ADMIN' && (
                      <Link
                        href="/admin"
                        className={styles.profileMenuItem}
                        onClick={() => setIsProfileOpen(false)}
                      >
                        <ShieldCheck size={16} />
                        <span>{getTranslation('adminPanel')}</span>
                      </Link>
                    )}

                    <div className={styles.profileDivider} />

                    <button
                      type="button"
                      className={`${styles.profileMenuItem} ${styles.profileLogoutItem}`}
                      onClick={() => {
                        setIsProfileOpen(false);
                        logout();
                      }}
                    >
                      <LogOut size={16} />
                      <span>{getTranslation('logout')}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <button
            type="button"
            className={styles.loginBtn}
            onClick={openLoginModal}
            aria-label={getTranslation('login')}
          >
            <User size={18} className={styles.loginBtnIcon} />
            <span className={styles.loginBtnLabel}>{getTranslation('login')}</span>
          </button>
        )}

        <div className={styles.languagePicker}>
          {languages.map((l) => (
            <span
              key={l.code}
              className={`${styles.langBtn} ${lang === l.code ? styles.activeLang : ''}`}
              onClick={() => setLang(l.code)}
            >
              {l.label}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
};

export default Header;
