'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  RotateCcw,
  ShoppingBag,
  Globe,
  Check,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { isMediaUrl, resolveMediaUrl } from '@/utils/mediaUrl';
import AnnieMessageText from './AnnieMessageText';
import styles from './AnnieAssistant.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const STORAGE_KEY = 'onega_annie_storefront_v1';
const GREETING_DISMISSED_KEY = 'onega_annie_greeting_dismissed';

interface RecommendedProduct {
  id: number;
  name: { en: string; ru: string; arm: string };
  price: number;
  discountPrice: number | null;
  quantity: number;
  isAvailable: boolean;
  category: string;
  subcategory1: string;
  brand: string | null;
  image: string | null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedProducts?: RecommendedProduct[];
  usedWebSearch?: boolean;
}

const COPY = {
  en: {
    pillGreeting: "Hi! I'm Annie ✨ Need beauty help?",
    badge: 'Beauty Advisor',
    subtitle: 'Your personal cosmetics & fragrance assistant',
    welcome:
      "Hello! I'm **Annie**, your personal OnegaShop beauty consultant ✨ Ask me about perfumes, skincare, makeup, ingredients, gift ideas, or today's discounts — I'll be happy to help!",
    placeholder: 'Ask Annie about products, scents, or skincare...',
    starters: [
      "What's on sale today?",
      'Gift perfume under 20,000 AMD',
      'Best skincare for dry skin',
      'Show popular fragrances',
    ],
    addToCart: 'Add',
    added: 'Added',
    outOfStock: 'Out of stock',
    viewBtn: 'View',
    webBadge: 'Includes web beauty info',
    resetTitle: 'Start new conversation',
    errorMsg: 'Sorry, I had trouble answering just now. Please try again in a moment!',
  },
  ru: {
    pillGreeting: 'Привет! Я Энни ✨ Помочь с выбором?',
    badge: 'Бьюти-консультант',
    subtitle: 'Ваш персональный помощник по косметике и парфюмерии',
    welcome:
      'Привет! Я **Энни**, ваш бьюти-консультант OnegaShop ✨ Спросите меня о парфюмерии, уходе, макияже, составе, подарках или скидках — с радостью помогу подобрать идеальный вариант!',
    placeholder: 'Спросите Энни о товарах, ароматах или уходе...',
    starters: [
      'Какие сейчас есть скидки?',
      'Подарок-парфюм до 20 000 AMD',
      'Уход для сухой кожи',
      'Популярные ароматы в наличии',
    ],
    addToCart: 'В корзину',
    added: 'Добавлено',
    outOfStock: 'Нет в наличии',
    viewBtn: 'Смотреть',
    webBadge: 'Дополнено инфо из интернета',
    resetTitle: 'Начать новый чат',
    errorMsg: 'Извините, произошла временная ошибка. Попробуйте отправить сообщение ещё раз!',
  },
  arm: {
    pillGreeting: 'Բարև, ես Էնին եմ ✨ Օգնե՞մ ընտրել',
    badge: 'Գեղեցկության խորհրդատու',
    subtitle: 'Ձեր անձնական կոսմետիկայի և օծանելիքի օգնականը',
    welcome:
      'Բարև Ձեզ։ Ես **Էնին** եմ՝ OnegaShop-ի ձեր գեղեցկության խորհրդատուն ✨ Հարցրեք ինձ օծանելիքների, մաշկի խնամքի, դիմահարդարման, բաղադրության, նվերների կամ զեղչերի մասին՝ սիրով կօգնեմ ընտրել լավագույնը։',
    placeholder: 'Հարցրեք Էնիին ապրանքների, բույրերի կամ խնամքի մասին...',
    starters: [
      'Ի՞նչ զեղչեր կան այսօր',
      'Նվեր օծանելիք մինչև 20,000 դրամ',
      'Խնամք չոր մաշկի համար',
      'Հայտնի օծանելիքներ առկայությամբ',
    ],
    addToCart: 'Զամբյուղ',
    added: 'Ավելացվեց',
    outOfStock: 'Առկա չէ',
    viewBtn: 'Դիտել',
    webBadge: 'Լրացված է առցանց տեղեկությամբ',
    resetTitle: 'Սկսել նոր զրույց',
    errorMsg: 'Ներողություն, ժամանակավոր սխալ տեղի ունեցավ։ Խնդրում ենք կրկին փորձել։',
  },
} as const;

export default function StorefrontAnnie() {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const { addToCart, isCartDrawerOpen } = useCart();
  const { isFavoritesDrawerOpen, isLoginModalOpen } = useAuth();

  const safeLang: 'en' | 'ru' | 'arm' =
    lang === 'en' || lang === 'ru' || lang === 'arm' ? lang : 'arm';
  const t = COPY[safeLang];

  // Storefront Annie is available ONLY on the main page (/) and products page (/products)
  const isAllowedPage = pathname === '/' || pathname === '/products';
  const isOverlayBlocking = isCartDrawerOpen || isFavoritesDrawerOpen || isLoginModalOpen;

  const [isOpen, setIsOpen] = useState(false);
  const [showGreetingPill, setShowGreetingPill] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasHydrated, setHasHydrated] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed.slice(-20));
        }
      }
      const dismissed = window.sessionStorage.getItem(GREETING_DISMISSED_KEY);
      if (!dismissed) {
        const timer = setTimeout(() => setShowGreetingPill(true), 2400);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage restrictions
    } finally {
      setHasHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-20)));
    } catch {
      // ignore
    }
  }, [messages, hasHydrated]);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  if (!isAllowedPage) return null;

  const handleDismissPill = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowGreetingPill(false);
    try {
      window.sessionStorage.setItem(GREETING_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleReset = () => {
    setMessages([]);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historyPayload = messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text.slice(0, 2000),
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/ai/storefront/chat`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          lang: safeLang,
          pagePath: pathname,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'REQUEST_FAILED');
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || t.errorMsg,
        recommendedProducts: Array.isArray(data.recommendedProducts)
          ? data.recommendedProducts
          : [],
        usedWebSearch: Boolean(data.usedWebSearch),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: t.errorMsg,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddRecommended = (prod: RecommendedProduct) => {
    if (!prod.isAvailable || prod.quantity <= 0) return;
    addToCart(
      {
        id: prod.id,
        name: prod.name,
        price: prod.price,
        discountPrice: prod.discountPrice ?? undefined,
        quantity: prod.quantity,
        isAvailable: prod.isAvailable,
        category: prod.category,
        subcategory1: prod.subcategory1,
        brand: prod.brand ?? undefined,
        image: prod.image ?? undefined,
        images: prod.image ? [prod.image] : [],
      } as any,
      1,
    );
    setAddedIds((prev) => ({ ...prev, [prod.id]: true }));
    setIsOpen(false);
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && !isOverlayBlocking && (
          <motion.div
            key="storefront-annie-launcher"
            className={styles.launcherAnchor}
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 12 }}
            transition={{ duration: 0.24 }}
          >
            {showGreetingPill && (
              <div
                className={styles.greetingPill}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setShowGreetingPill(false);
                  setIsOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setShowGreetingPill(false);
                    setIsOpen(true);
                  }
                }}
              >
                <span>{t.pillGreeting}</span>
                <button
                  type="button"
                  className={styles.greetingDismiss}
                  onClick={handleDismissPill}
                  aria-label="Dismiss greeting"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            <button
              type="button"
              className={styles.circleLauncher}
              onClick={() => {
                setShowGreetingPill(false);
                setIsOpen(true);
              }}
              aria-label="Open Annie beauty assistant"
              title="Annie — OnegaShop Beauty Advisor"
            >
              <span className={styles.onlineDot} aria-hidden="true" />
              <Sparkles size={22} />
              <span className={styles.launcherNameTag}>Annie</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="storefront-annie-window"
            className={styles.chatWindow}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="Annie Beauty Assistant"
          >
            <div className={styles.header}>
              <div className={styles.headerIdentity}>
                <span className={styles.avatarCircle}>
                  <Sparkles size={19} />
                </span>
                <div className={styles.headerText}>
                  <div className={styles.headerTitleRow}>
                    <span className={styles.agentName}>Annie</span>
                    <span className={styles.modeBadge}>{t.badge}</span>
                  </div>
                  <span className={styles.agentSub}>{t.subtitle}</span>
                </div>
              </div>

              <div className={styles.headerActions}>
                {messages.length > 0 && (
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={handleReset}
                    title={t.resetTitle}
                    aria-label={t.resetTitle}
                  >
                    <RotateCcw size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => setIsOpen(false)}
                  aria-label="Close Annie chat"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className={styles.messages}>
              {/* Welcoming Message */}
              <div className={`${styles.msgRow} ${styles.msgRowAssistant}`}>
                <div className={`${styles.bubble} ${styles.bubbleAssistant}`}>
                  <AnnieMessageText text={t.welcome} />
                </div>

                {messages.length === 0 && (
                  <div className={styles.starterSection}>
                    {t.starters.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className={styles.starterChip}
                        onClick={() => sendMessage(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Conversation History */}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`${styles.msgRow} ${
                    msg.role === 'user' ? styles.msgRowUser : styles.msgRowAssistant
                  }`}
                >
                  <div
                    className={`${styles.bubble} ${
                      msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant
                    }`}
                  >
                    <AnnieMessageText text={msg.text} />
                  </div>

                  {msg.usedWebSearch && (
                    <span className={styles.webSourcePill}>
                      <Globe size={11} />
                      {t.webBadge}
                    </span>
                  )}

                  {msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                    <div className={styles.productCardsList}>
                      {msg.recommendedProducts.map((prod) => {
                        const displayName =
                          prod.name?.[safeLang] || prod.name?.en || `#${prod.id}`;
                        const hasDiscount =
                          prod.discountPrice !== null &&
                          prod.discountPrice > 0 &&
                          prod.discountPrice < prod.price;
                        const activePrice = hasDiscount ? prod.discountPrice! : prod.price;
                        const inStock = prod.isAvailable && prod.quantity > 0;
                        const isAdded = Boolean(addedIds[prod.id]);

                        return (
                          <div key={prod.id} className={styles.productCard}>
                            <div className={styles.productThumb}>
                              {prod.image && isMediaUrl(prod.image) ? (
                                <img
                                  src={resolveMediaUrl(prod.image)}
                                  alt={displayName}
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <span>{prod.image || '✨'}</span>
                              )}
                            </div>

                            <div className={styles.productCardInfo}>
                              {prod.brand && (
                                <span className={styles.productCardBrand}>{prod.brand}</span>
                              )}
                              <span className={styles.productCardName} title={displayName}>
                                {displayName}
                              </span>
                              <div className={styles.productPriceRow}>
                                <span className={styles.productPriceActive}>
                                  {activePrice.toLocaleString()} AMD
                                </span>
                                {hasDiscount && (
                                  <span className={styles.productPriceOld}>
                                    {prod.price.toLocaleString()} AMD
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className={styles.productCardActions}>
                              <button
                                type="button"
                                className={styles.addCartMiniBtn}
                                disabled={!inStock}
                                onClick={() => handleAddRecommended(prod)}
                              >
                                {isAdded ? <Check size={12} /> : <ShoppingBag size={12} />}
                                <span>
                                  {!inStock
                                    ? t.outOfStock
                                    : isAdded
                                      ? t.added
                                      : t.addToCart}
                                </span>
                              </button>
                              <Link
                                href={`/products?search=${encodeURIComponent(prod.name?.en || displayName)}`}
                                className={styles.viewProductMiniLink}
                                onClick={() => setIsOpen(false)}
                              >
                                {t.viewBtn}
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className={`${styles.msgRow} ${styles.msgRowAssistant}`}>
                  <div className={styles.typingDots} aria-label="Annie is typing">
                    <span className={styles.typingDot} />
                    <span className={styles.typingDot} />
                    <span className={styles.typingDot} />
                  </div>
                </div>
              )}

              <div ref={listEndRef} />
            </div>

            <form
              className={styles.composer}
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
            >
              <input
                ref={inputRef}
                type="text"
                className={styles.composerInput}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.placeholder}
                maxLength={600}
                disabled={isLoading}
              />
              <button
                type="submit"
                className={styles.sendBtn}
                disabled={isLoading || !input.trim()}
                aria-label="Send message"
              >
                <Send size={16} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
