'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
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
import { Product } from '@/data/mockProducts';
import { isMediaUrl, resolveMediaUrl } from '@/utils/mediaUrl';
import ProductDetailsModal from '@/components/ProductDetailsModal/ProductDetailsModal';
import AnnieMessageText from './AnnieMessageText';
import { useTypewriterPlaceholder } from './useTypewriterPlaceholder';
import styles from './AnnieAssistant.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const STORAGE_KEY = 'onega_annie_storefront_v2';
const LEGACY_SESSION_KEY = 'onega_annie_storefront_v1';
const GREETING_DISMISSED_KEY = 'onega_annie_greeting_dismissed_v2';
const CHAT_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours persistent memory for guests & signed-in shoppers
const MAX_STORED_MESSAGES = 60;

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
    displayName: 'Annie',
    pillGreeting: "Hi! I'm Annie ✨ Need beauty help?",
    badge: 'Assistant',
    welcome:
      "Hello! I'm **Annie**, your personal OnegaShop beauty consultant ✨ Ask me about perfumes, skincare, makeup, ingredients, gift ideas, or today's discounts — I'll be happy to help!",
    typingPrompts: [
      "What's on sale today?",
      'Gift perfume under 20,000 AMD',
      'Skincare for dry skin',
      'Best sweet evening perfume',
    ],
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
    displayName: 'Annie',
    pillGreeting: 'Привет! Я Энни ✨ Помочь с выбором?',
    badge: 'Ассистент',
    welcome:
      'Привет! Я **Энни**, ваш бьюти-консультант OnegaShop ✨ Спросите меня о парфюмерии, уходе, макияже, составе, подарках или скидках — с радостью помогу подобрать идеальный вариант!',
    typingPrompts: [
      'Какие скидки есть сегодня?',
      'Парфюм в подарок до 20 000 AMD',
      'Уход для сухой кожи',
      'Стойкий вечерний аромат',
    ],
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
    displayName: 'Անի',
    pillGreeting: 'Բարև, ես Անին եմ ✨ Օգնե՞մ ընտրել',
    badge: 'Խորհրդատու',
    welcome:
      'Բարև Ձեզ։ Ես **Անին** եմ՝ OnegaShop-ի ձեր գեղեցկության խորհրդատուն ✨ Հարցրեք ինձ օծանելիքների, մաշկի խնամքի, դիմահարդարման, բաղադրության, նվերների կամ զեղչերի մասին՝ սիրով կօգնեմ ընտրել լավագույնը։',
    typingPrompts: [
      'Ի՞նչ զեղչեր կան այսօր',
      'Նվեր օծանելիք մինչև 20,000 դրամ',
      'Խնամք չոր մաշկի համար',
      'Երեկոյան կայուն օծանելիք',
    ],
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
  const { cartItems, addToCart, isCartDrawerOpen } = useCart();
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
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationSummary, setConversationSummary] = useState('');
  const [summarizedCount, setSummarizedCount] = useState(0);
  const [hasHydrated, setHasHydrated] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const animatedPlaceholder = useTypewriterPlaceholder(
    t.typingPrompts,
    isOpen && !input && !isLoading,
  );

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [input]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const updatedAt = Number(parsed?.updatedAt || 0);
        if (updatedAt > 0 && Date.now() - updatedAt < CHAT_TTL_MS) {
          if (Array.isArray(parsed.messages)) {
            setMessages(parsed.messages.slice(-MAX_STORED_MESSAGES));
          }
          if (typeof parsed.conversationSummary === 'string') {
            setConversationSummary(parsed.conversationSummary);
          }
          if (typeof parsed.summarizedCount === 'number' && parsed.summarizedCount >= 0) {
            setSummarizedCount(parsed.summarizedCount);
          }
        } else {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      } else {
        // Migrate any existing sessionStorage chat cleanly
        const legacy = window.sessionStorage.getItem(LEGACY_SESSION_KEY);
        if (legacy) {
          const parsedLegacy = JSON.parse(legacy);
          if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
            setMessages(parsedLegacy.slice(-MAX_STORED_MESSAGES));
          }
        }
      }

      const dismissed = window.sessionStorage.getItem(GREETING_DISMISSED_KEY);
      if (!dismissed) {
        timer = setTimeout(() => setShowGreetingPill(true), 1800);
      }
    } catch {
      // ignore storage restrictions
    } finally {
      setHasHydrated(true);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      if (messages.length === 0 && !conversationSummary) {
        window.localStorage.removeItem(STORAGE_KEY);
        return;
      }
      const trimmedMessages = messages.slice(-MAX_STORED_MESSAGES);
      const dropped = Math.max(0, messages.length - trimmedMessages.length);
      const adjustedSummarizedCount = Math.max(0, summarizedCount - dropped);
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          messages: trimmedMessages,
          conversationSummary,
          summarizedCount: adjustedSummarizedCount,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [messages, conversationSummary, summarizedCount, hasHydrated]);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const isSmallScreen = typeof window !== 'undefined' && window.innerWidth <= 640;
    const prevOverflow = document.body.style.overflow;
    if (isSmallScreen) {
      document.body.style.overflow = 'hidden';
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !viewingProduct) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    const focusTimer = !isSmallScreen ? setTimeout(() => inputRef.current?.focus(), 120) : null;
    return () => {
      if (isSmallScreen) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener('keydown', handleEsc);
      if (focusTimer) clearTimeout(focusTimer);
    };
  }, [isOpen, viewingProduct]);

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
    setConversationSummary('');
    setSummarizedCount(0);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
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

    // Send only unsummarized recent turns + rolling shopper summary (keeps chat unlimited & fast)
    const safeOffset = Math.min(Math.max(0, summarizedCount), messages.length);
    const unsummarizedTurns = messages.slice(safeOffset).slice(-16);
    const historyPayload = unsummarizedTurns.map((m) => ({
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
          ...(conversationSummary ? { conversationSummary } : {}),
          lang: safeLang,
          pagePath: pathname,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'REQUEST_FAILED');
      }

      if (typeof data.conversationSummary === 'string' && data.conversationSummary.trim()) {
        setConversationSummary(data.conversationSummary.trim());
      }
      if (typeof data.compressedTurnsCount === 'number' && data.compressedTurnsCount > 0) {
        setSummarizedCount((prev) => prev + data.compressedTurnsCount);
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

  const toModalProduct = (prod: RecommendedProduct): Product =>
    ({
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
    }) as any;

  const handleViewRecommended = async (prod: RecommendedProduct) => {
    // Open the exact product modal immediately, then hydrate full description/likes from API
    setViewingProduct(toModalProduct(prod));
    try {
      const res = await fetch(`${API_URL}/api/products/${prod.id}`);
      if (res.ok) {
        const full = await res.json();
        if (full && full.id === prod.id) {
          setViewingProduct((curr) => (curr && curr.id === prod.id ? full : curr));
        }
      }
    } catch {
      // Keep immediate card data if network refresh fails
    }
  };

  const handleAddRecommended = (prod: RecommendedProduct) => {
    if (!prod.isAvailable || prod.quantity <= 0) return;
    addToCart(toModalProduct(prod), 1);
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
            <AnimatePresence>
              {showGreetingPill && (
                <motion.div
                  key="annie-speech-bubble"
                  className={styles.greetingBubble}
                  role="button"
                  tabIndex={0}
                  initial={{ opacity: 0, y: 10, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.94 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
                  <span className={styles.greetingText}>{t.pillGreeting}</span>
                  <button
                    type="button"
                    className={styles.greetingDismiss}
                    onClick={handleDismissPill}
                    aria-label="Dismiss greeting"
                  >
                    <X size={13} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className={styles.orbWrap}>
              <span className={styles.orbHalo} aria-hidden="true" />
              <span className={styles.onlineDot} aria-hidden="true" />
              <button
                type="button"
                className={styles.circleLauncher}
                onClick={() => {
                  setShowGreetingPill(false);
                  setIsOpen(true);
                }}
                aria-label="Open Annie beauty assistant"
                title={`${t.displayName} — OnegaShop`}
              >
                <span className={styles.orbPlasma} aria-hidden="true" />
                <span className={styles.orbPlasmaWave} aria-hidden="true" />
                <span className={styles.orbCore} aria-hidden="true" />
                <span className={styles.orbForeground}>
                  <Sparkles size={20} className={styles.orbIcon} />
                  <span className={styles.launcherNameTag}>{t.displayName}</span>
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="storefront-annie-backdrop"
            className={styles.mobileBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
          />
        )}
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
            <div className={styles.sheetHandle} aria-hidden="true" />
            <div className={styles.header}>
              <div className={styles.headerIdentity}>
                <span className={styles.avatarCircle}>
                  <Sparkles size={19} />
                </span>
                <div className={styles.headerText}>
                  <div className={styles.headerTitleRow}>
                    <span className={styles.agentName}>{t.displayName}</span>
                    <span className={styles.modeBadge}>{t.badge}</span>
                  </div>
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
                        const cartEntry = cartItems.find((ci) => ci.product.id === prod.id);
                        const cartQty = cartEntry?.quantity ?? 0;
                        const isInCart = cartQty > 0;

                        return (
                          <div key={prod.id} className={styles.productCard}>
                            <button
                              type="button"
                              className={styles.productThumbBtn}
                              onClick={() => void handleViewRecommended(prod)}
                              aria-label={displayName}
                            >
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
                            </button>

                            <div
                              className={styles.productCardInfo}
                              role="button"
                              tabIndex={0}
                              onClick={() => void handleViewRecommended(prod)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  void handleViewRecommended(prod);
                                }
                              }}
                              style={{ cursor: 'pointer' }}
                            >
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
                                {isInCart ? <Check size={12} /> : <ShoppingBag size={12} />}
                                <span>
                                  {!inStock
                                    ? t.outOfStock
                                    : isInCart
                                      ? cartQty > 1
                                        ? `${t.added} (${cartQty})`
                                        : t.added
                                      : t.addToCart}
                                </span>
                              </button>
                              <button
                                type="button"
                                className={styles.viewProductMiniLink}
                                onClick={() => void handleViewRecommended(prod)}
                              >
                                {t.viewBtn}
                              </button>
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
              <div className={styles.composerFieldWrap}>
                <textarea
                  ref={inputRef}
                  rows={1}
                  enterKeyHint="send"
                  className={styles.composerInput}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(input);
                    }
                  }}
                  aria-label={t.typingPrompts[0]}
                  maxLength={600}
                  disabled={isLoading}
                />
                {!input && !isLoading && (
                  <div className={styles.typewriterOverlay} aria-hidden="true">
                    <span className={styles.typewriterText}>
                      {animatedPlaceholder}
                      <span className={styles.typewriterCaret} />
                    </span>
                  </div>
                )}
              </div>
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

      <ProductDetailsModal
        product={viewingProduct}
        isOpen={Boolean(viewingProduct)}
        onClose={() => setViewingProduct(null)}
      />
    </>
  );
}
