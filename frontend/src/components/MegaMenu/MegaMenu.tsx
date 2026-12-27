'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './MegaMenu.module.css';
import { useLanguage } from '@/context/LanguageContext';
import { useCategories, StoreCategoryNode } from '@/context/CategoriesContext';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import {
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  Sparkles,
  Heart,
  ShoppingBag,
  Package,
  User,
  ShieldCheck,
} from 'lucide-react';

interface CategoryTranslation {
  en: string;
  ru: string;
  arm: string;
}

type Category = StoreCategoryNode;
type Subcategory = StoreCategoryNode;
type SubSubcategory = StoreCategoryNode;

const LANGUAGES = [
  { code: 'arm', flag: '🇦🇲', label: 'Հայ' },
  { code: 'en', flag: '🇺🇸', label: 'Eng' },
  { code: 'ru', flag: '🇷🇺', label: 'Рус' },
];

const SubSubcategoryPanel = ({
  parentName,
  subcategories,
  lang,
  categoryParam,
  subcategoryParam,
  onNavigate,
}: {
  parentName: string;
  subcategories: SubSubcategory[];
  lang: string;
  categoryParam: string;
  subcategoryParam: string;
  onNavigate: () => void;
}) => {
  const gridClass =
    subcategories.length > 16
      ? styles.panelContentGrid3
      : subcategories.length > 8
        ? styles.panelContentGrid2
        : '';

  return (
    <motion.div
      initial={{ opacity: 0, x: -8, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: -6, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={`${styles.subSubcategoryPanel} ${
        subcategories.length > 16
          ? styles.panelWide3
          : subcategories.length > 8
            ? styles.panelWide2
            : ''
      }`}
    >
      <div className={styles.panelHeader}>
        <span className={styles.panelEyebrow}>{parentName}</span>
      </div>
      <div className={`${styles.panelContent} ${gridClass}`}>
        {subcategories.map((sub) => (
          <Link
            key={sub.id}
            href={
              sub.href ||
              `/products?category=${categoryParam}&subcategory=${subcategoryParam}&subsubcategory=${sub.id}`
            }
            className={styles.menuLink}
            onClick={onNavigate}
          >
            <span className={styles.itemDot} aria-hidden="true" />
            <span className={styles.itemText}>
              {sub.name[lang as keyof CategoryTranslation] || sub.name.en}
            </span>
          </Link>
        ))}
      </div>
    </motion.div>
  );
};

const SubcategoryPanel = ({
  category,
  lang,
  activeSubcategory,
  onHoverEntry,
  onNavigate,
}: {
  category: Category;
  lang: string;
  activeSubcategory: string | null;
  onHoverEntry: (id: string, isSub: boolean) => void;
  onNavigate: () => void;
}) => {
  const viewAllLabel =
    lang === 'arm' ? 'Տեսնել բոլորը' : lang === 'ru' ? 'Смотреть все' : 'View all';

  const items = category.subcategories || [];
  const hasAnyNested = items.some((s) => Boolean(s.subcategories && s.subcategories.length > 0));
  const useGrid3 = !hasAnyNested && items.length > 16;
  const useGrid2 = !hasAnyNested && items.length > 8 && items.length <= 16;
  const gridClass = useGrid3
    ? styles.panelContentGrid3
    : useGrid2
      ? styles.panelContentGrid2
      : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={styles.subcategoryPanelWrapper}
    >
      <div
        className={`${styles.subcategoryPanel} ${
          useGrid3 ? styles.panelWide3 : useGrid2 ? styles.panelWide2 : ''
        }`}
      >
        <div className={styles.panelHeader}>
          <span className={styles.panelEyebrow}>
            {category.name[lang as keyof CategoryTranslation] || category.name.en}
          </span>
          <Link
            href={category.href || `/products?category=${category.id}`}
            className={styles.viewAllLink}
            onClick={onNavigate}
          >
            <span>{viewAllLabel}</span>
            <ArrowUpRight size={13} />
          </Link>
        </div>

        <div className={`${styles.panelContent} ${gridClass}`}>
          {items.map((sub) => {
            const hasChildren = Boolean(sub.subcategories && sub.subcategories.length > 0);
            const isActive = activeSubcategory === sub.id;
            const subLabel = sub.name[lang as keyof CategoryTranslation] || sub.name.en;

            return (
              <div
                key={sub.id}
                className={`${styles.menuItem} ${isActive ? styles.active : ''}`}
                onMouseEnter={() => onHoverEntry(sub.id, true)}
              >
                <Link
                  href={sub.href || `/products?category=${category.id}&subcategory=${sub.id}`}
                  className={styles.menuLinkWithIcon}
                  onClick={onNavigate}
                >
                  <span className={styles.menuLinkMain}>
                    <span className={styles.itemDot} aria-hidden="true" />
                    <span className={styles.itemText}>{subLabel}</span>
                  </span>
                  {hasChildren && <ChevronRight size={14} className={styles.subChevron} />}
                </Link>

                <AnimatePresence>
                  {isActive && hasChildren && sub.subcategories && (
                    <SubSubcategoryPanel
                      key={sub.id}
                      parentName={subLabel}
                      subcategories={sub.subcategories}
                      lang={lang}
                      categoryParam={category.id}
                      subcategoryParam={sub.id}
                      onNavigate={onNavigate}
                    />
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};

export default function MegaMenu() {
  const { lang, setLang } = useLanguage();
  const { menuCategories } = useCategories();
  const {
    isAuthenticated,
    openLoginModal,
    openFavoritesDrawer,
    closeFavoritesDrawer,
    userRole,
  } = useAuth();
  const { openCartDrawer, openOrdersDrawer, closeCartDrawer, totalItems } = useCart();

  const [isMounted, setIsMounted] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleEsc);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMobileMenuOpen]);

  const drawerLabels = (() => {
    if (lang === 'arm') {
      return {
        allCatalog: 'Տեսականի',
        wishlist: 'Նախընտրած',
        bag: 'Զամբյուղ',
        profile: 'Պրոֆիլ',
        orders: 'Պատվերներ',
        login: 'Մուտք',
        admin: 'Ադմին',
        categories: 'Կատեգորիաներ',
        viewAll: 'Տեսնել բոլորը',
      };
    }
    if (lang === 'ru') {
      return {
        allCatalog: 'Каталог',
        wishlist: 'Избранное',
        bag: 'Корзина',
        profile: 'Профиль',
        orders: 'Заказы',
        login: 'Войти',
        admin: 'Админ',
        categories: 'Категории',
        viewAll: 'Смотреть все',
      };
    }
    return {
      allCatalog: 'All Catalog',
      wishlist: 'Wishlist',
      bag: 'Your Bag',
      profile: 'My Profile',
      orders: 'My Orders',
      login: 'Log in',
      admin: 'Admin',
      categories: 'Categories',
      viewAll: 'View all',
    };
  })();

  const closeDesktopMenu = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setActiveCategory(null);
    setActiveSubcategory(null);
  };

  const handleHoverEntry = (id: string, isSub: boolean) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }

    hoverTimeoutRef.current = setTimeout(() => {
      if (isSub) {
        setActiveSubcategory(id);
      } else if (activeCategory !== id) {
        setActiveCategory(id);
        setActiveSubcategory(null);
      }
    }, 90);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }

    hoverTimeoutRef.current = setTimeout(() => {
      setActiveCategory(null);
      setActiveSubcategory(null);
    }, 240);
  };

  const handleMouseEnterContainer = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
  };

  const [mobileExpandedCat, setMobileExpandedCat] = useState<string | null>(null);
  const [mobileExpandedSub, setMobileExpandedSub] = useState<string | null>(null);

  const toggleMobileCat = (id: string) => {
    setMobileExpandedCat((prev) => (prev === id ? null : id));
    setMobileExpandedSub(null);
  };

  const toggleMobileSub = (id: string) => {
    setMobileExpandedSub((prev) => (prev === id ? null : id));
  };

  const mobileDrawerPortal =
    isMounted &&
    createPortal(
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            key="mobile-menu-overlay"
            className={styles.mobileDrawerOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <motion.aside
              className={styles.mobileDrawer}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.drawerHeader}>
                <Link
                  href="/"
                  className={styles.drawerBrandLink}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <img src="/logo.png" alt="OnegaShop" className={styles.logoImage} />
                </Link>
                <button
                  type="button"
                  className={styles.drawerCloseBtn}
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Segmented Glass Language Switcher */}
              <div className={styles.drawerTopSection}>
                <div className={styles.mobileLangBar} role="group" aria-label="Language selector">
                  {LANGUAGES.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      className={`${styles.mobileLangBtn} ${
                        lang === item.code ? styles.mobileLangBtnActive : ''
                      }`}
                      onClick={() => setLang(item.code)}
                    >
                      <span>{item.flag}</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                {/* Quick Atelier Shortcuts */}
                <div className={styles.quickShortcutsGrid}>
                  <Link
                    href="/products"
                    className={styles.shortcutTile}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <Sparkles size={16} className={styles.shortcutIcon} />
                    <span>{drawerLabels.allCatalog}</span>
                  </Link>

                  <button
                    type="button"
                    className={styles.shortcutTile}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      closeCartDrawer();
                      if (isAuthenticated) {
                        openFavoritesDrawer();
                      } else {
                        openLoginModal();
                      }
                    }}
                  >
                    <Heart size={16} className={styles.shortcutIcon} />
                    <span>{drawerLabels.wishlist}</span>
                  </button>

                  <button
                    type="button"
                    className={styles.shortcutTile}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      closeFavoritesDrawer();
                      openCartDrawer();
                    }}
                  >
                    <ShoppingBag size={16} className={styles.shortcutIcon} />
                    <span>{drawerLabels.bag}</span>
                    {totalItems > 0 && <span className={styles.shortcutBadge}>{totalItems}</span>}
                  </button>

                  {isAuthenticated ? (
                    <>
                      <Link
                        href="/profile"
                        className={styles.shortcutTile}
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <User size={16} className={styles.shortcutIcon} />
                        <span>{drawerLabels.profile}</span>
                      </Link>
                      {userRole === 'ADMIN' ? (
                        <Link
                          href="/admin"
                          className={styles.shortcutTile}
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          <ShieldCheck size={16} className={styles.shortcutIcon} />
                          <span>{drawerLabels.admin}</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className={styles.shortcutTile}
                          onClick={() => {
                            setIsMobileMenuOpen(false);
                            closeFavoritesDrawer();
                            openOrdersDrawer();
                          }}
                        >
                          <Package size={16} className={styles.shortcutIcon} />
                          <span>{drawerLabels.orders}</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      className={styles.shortcutTile}
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        openLoginModal();
                      }}
                    >
                      <User size={16} className={styles.shortcutIcon} />
                      <span>{drawerLabels.login}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.drawerSectionEyebrow}>{drawerLabels.categories}</div>

              <div className={styles.drawerContent}>
                {menuCategories.map((category) => {
                  const hasSubs = Boolean(category.subcategories && category.subcategories.length > 0);
                  const isCatOpen = mobileExpandedCat === category.id;
                  const catTitle =
                    category.name[lang as keyof CategoryTranslation] || category.name.en;

                  return (
                    <div key={category.id} className={styles.mobileAccordionItem}>
                      <div className={styles.mobileAccordionHeader}>
                        <Link
                          href={category.href || `/products?category=${category.id}`}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={styles.mobileLink}
                        >
                          {catTitle}
                        </Link>
                        {hasSubs && (
                          <button
                            type="button"
                            className={`${styles.expandBtn} ${isCatOpen ? styles.expandBtnOpen : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleMobileCat(category.id);
                            }}
                            aria-expanded={isCatOpen}
                            aria-label="Toggle subcategories"
                          >
                            <ChevronDown size={17} />
                          </button>
                        )}
                      </div>

                      <AnimatePresence initial={false}>
                        {isCatOpen && category.subcategories && (
                          <motion.div
                            className={styles.mobileSubcategories}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.22, ease: 'easeOut' }}
                          >
                            <Link
                              href={category.href || `/products?category=${category.id}`}
                              onClick={() => setIsMobileMenuOpen(false)}
                              className={styles.mobileViewAllRow}
                            >
                              <span>
                                {drawerLabels.viewAll} · {catTitle}
                              </span>
                              <ArrowUpRight size={14} />
                            </Link>

                            {(() => {
                              const flatLeaves =
                                category.subcategories.length > 8 &&
                                !category.subcategories.some(
                                  (s) => s.subcategories && s.subcategories.length > 0,
                                );
                              if (flatLeaves) {
                                return (
                                  <div className={styles.mobileLeafGrid}>
                                    {category.subcategories.map((sub) => (
                                      <Link
                                        key={sub.id}
                                        href={
                                          sub.href ||
                                          `/products?category=${category.id}&subcategory=${sub.id}`
                                        }
                                        onClick={() => setIsMobileMenuOpen(false)}
                                        className={styles.mobileLeafChip}
                                      >
                                        {sub.name[lang as keyof CategoryTranslation] || sub.name.en}
                                      </Link>
                                    ))}
                                  </div>
                                );
                              }
                              return category.subcategories.map((sub) => {
                                const hasSubSubs = Boolean(
                                  sub.subcategories && sub.subcategories.length > 0,
                                );
                                const isSubOpen = mobileExpandedSub === sub.id;

                                return (
                                  <div key={sub.id} className={styles.mobileSubAccordionItem}>
                                    <div className={styles.mobileSubAccordionHeader}>
                                      <Link
                                        href={
                                          sub.href ||
                                          `/products?category=${category.id}&subcategory=${sub.id}`
                                        }
                                        onClick={() => setIsMobileMenuOpen(false)}
                                        className={styles.mobileSubLink}
                                      >
                                        {sub.name[lang as keyof CategoryTranslation] || sub.name.en}
                                      </Link>
                                      {hasSubSubs && (
                                        <button
                                          type="button"
                                          className={`${styles.expandBtn} ${styles.expandBtnSm} ${
                                            isSubOpen ? styles.expandBtnOpen : ''
                                          }`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleMobileSub(sub.id);
                                          }}
                                          aria-expanded={isSubOpen}
                                          aria-label="Toggle nested subcategories"
                                        >
                                          <ChevronDown size={15} />
                                        </button>
                                      )}
                                    </div>

                                    <AnimatePresence initial={false}>
                                      {isSubOpen && sub.subcategories && (
                                        <motion.div
                                          className={styles.mobileSubSubcategories}
                                          initial={{ height: 0, opacity: 0 }}
                                          animate={{ height: 'auto', opacity: 1 }}
                                          exit={{ height: 0, opacity: 0 }}
                                          transition={{ duration: 0.18, ease: 'easeOut' }}
                                        >
                                          {sub.subcategories.map((subsub) => (
                                            <Link
                                              key={subsub.id}
                                              href={
                                                subsub.href ||
                                                `/products?category=${category.id}&subcategory=${sub.id}&subsubcategory=${subsub.id}`
                                              }
                                              onClick={() => setIsMobileMenuOpen(false)}
                                              className={styles.mobileSubSubLink}
                                            >
                                              {subsub.name[lang as keyof CategoryTranslation] ||
                                                subsub.name.en}
                                            </Link>
                                          ))}
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </div>
                                );
                              });
                            })()}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
    );

  return (
    <>
      {/* Desktop MegaMenu */}
      <div
        className={styles.desktopMegaMenu}
        onMouseLeave={handleMouseLeave}
        onMouseEnter={handleMouseEnterContainer}
      >
        <div className={styles.categoryColumn}>
          {menuCategories.map((category) => (
            <div
              key={category.id}
              className={`${styles.categoryItem} ${activeCategory === category.id ? styles.active : ''}`}
              onMouseEnter={() => handleHoverEntry(category.id, false)}
            >
              <Link
                href={category.href || `/products?category=${category.id}`}
                className={styles.catLinkWithIcon}
                onClick={closeDesktopMenu}
              >
                <span>{category.name[lang as keyof CategoryTranslation] || category.name.en}</span>
              </Link>

              <AnimatePresence>
                {activeCategory === category.id &&
                  category.subcategories &&
                  category.subcategories.length > 0 && (
                    <div key={category.id} className={styles.panelContainer}>
                      <SubcategoryPanel
                        category={category}
                        lang={lang}
                        activeSubcategory={activeSubcategory}
                        onHoverEntry={handleHoverEntry}
                        onNavigate={closeDesktopMenu}
                      />
                    </div>
                  )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Drawer Trigger */}
      <div className={styles.mobileTrigger}>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
      </div>

      {mobileDrawerPortal}
    </>
  );
}
