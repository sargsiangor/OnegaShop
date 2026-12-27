'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Trash2,
  CheckCircle2,
  ShoppingBag,
  Package,
  Minus,
  Plus,
  User,
  Phone,
  MapPin,
  ArrowRight,
  Sparkles,
  CreditCard,
  Banknote,
} from 'lucide-react';
import styles from './CartDrawer.module.css';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { translateCategory } from '@/utils/categoryTranslations';
import { isMediaUrl, resolveMediaUrl } from '@/utils/mediaUrl';
import { trackStoreEvent } from '@/utils/analytics';
import PaymentBadges from '@/components/PaymentBadges/PaymentBadges';

const getDiscountInfo = (priceRaw: unknown, discountRaw: unknown) => {
  const orig = Number(priceRaw ?? 0);
  const safeOrig = Number.isFinite(orig) && orig >= 0 ? orig : 0;
  const disc =
    discountRaw !== undefined && discountRaw !== null && discountRaw !== ''
      ? Number(discountRaw)
      : NaN;
  const hasDiscount = Number.isFinite(disc) && disc > 0 && disc < safeOrig;
  return {
    origPrice: safeOrig,
    unitPrice: hasDiscount ? disc : safeOrig,
    hasDiscount,
  };
};

const CartDrawer = () => {
  const { lang } = useLanguage();
  const {
    isCartDrawerOpen,
    drawerInitialTab,
    closeCartDrawer,
    cartItems,
    removeFromCart,
    updateQuantity,
    totalPrice,
    totalItems,
    clearCart,
  } = useCart();
  const {
    isAuthenticated,
    openLoginModal,
    userName,
    userPhone,
    userDeliveryCity,
    userDeliveryAddress,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'cart' | 'orders'>('cart');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'CASH_ON_DELIVERY'>('CARD');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  const handleClose = useCallback(() => {
    closeCartDrawer();
  }, [closeCartDrawer]);

  const savedProfileLocation = [userDeliveryCity, userDeliveryAddress].filter(Boolean).join(', ');

  useEffect(() => {
    if (userName) setName(userName);
  }, [userName]);

  useEffect(() => {
    if (userPhone) setPhone(userPhone);
  }, [userPhone]);

  useEffect(() => {
    if (savedProfileLocation) setDeliveryAddress(savedProfileLocation);
  }, [savedProfileLocation]);

  useEffect(() => {
    if (isCartDrawerOpen) {
      setActiveTab(drawerInitialTab);
      setIsSuccess(false);
      setError('');
      setOrdersError('');
      if (userName && !name) {
        setName(userName);
      }
      if (userPhone && !phone) {
        setPhone(userPhone);
      }
      if (savedProfileLocation && !deliveryAddress) {
        setDeliveryAddress(savedProfileLocation);
      }
    }
  }, [
    isCartDrawerOpen,
    drawerInitialTab,
    userName,
    userPhone,
    savedProfileLocation,
  ]);

  useEffect(() => {
    if (!isCartDrawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isCartDrawerOpen, handleClose]);

  const fetchMyOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    setOrdersError('');
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/orders/me`,
        {
          credentials: 'include',
        },
      );
      if (res.ok) {
        const data = await res.json();
        setMyOrders(Array.isArray(data) ? data : []);
      } else {
        setMyOrders([]);
        if (res.status !== 401) {
          setOrdersError('Failed to load orders.');
        }
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
      setMyOrders([]);
      setOrdersError('Failed to load orders.');
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (isCartDrawerOpen && activeTab === 'orders' && isAuthenticated) {
      fetchMyOrders();
    }
  }, [isCartDrawerOpen, activeTab, isAuthenticated, fetchMyOrders]);

  const getTranslation = (key: string) => {
    const translations: Record<string, Record<string, string>> = {
      en: {
        cart: 'Your Cart',
        orders: 'My Orders',
        items: 'items',
        item: 'item',
        empty: 'Your cart is empty',
        emptySub: 'Explore our curated makeup and skincare essentials to fill your bag.',
        exploreBtn: 'Explore Products',
        emptyOrders: 'No orders yet',
        emptyOrdersSub: 'Once you place an order, you can track its confirmation status here.',
        total: 'Total',
        savings: 'You save',
        paymentMethodLabel: 'Payment Method',
        payCard: 'Bank Card',
        payCardSub: 'ArCa / Visa / Mastercard',
        payCash: 'Cash on Delivery',
        payCashSub: 'Pay in AMD upon receipt',
        checkout: 'Complete Order',
        checkoutCard: 'Pay by Card',
        submitting: 'Submitting...',
        redirectingBank: 'Redirecting to bank...',
        name: 'Full Name',
        namePlaceholder: 'Your name',
        phone: 'Phone Number',
        address: 'Delivery Address',
        addressPlaceholder: 'City, street, building, apt (optional)',
        phoneError:
          'Please provide a valid phone number; we will call you to confirm your order before processing.',
        successTitle: 'Order Submitted!',
        successMsg: 'We will call you shortly to confirm your order and arrange delivery.',
        continue: 'Continue Shopping',
        loading: 'Loading your orders...',
        orderError: 'An error occurred while submitting your order.',
        paymentInitError: 'Could not initialize card payment. Please try again.',
        statusPENDING: 'Pending',
        statusCONFIRMED: 'Confirmed (Paid)',
        statusAPPLIED: 'Confirmed',
        statusCANCELED: 'Canceled',
        badgeCardPaid: 'Card · Paid',
        badgeCardPending: 'Card · Unpaid',
        badgeCardFailed: 'Card · Failed',
        badgeCod: 'Cash on Delivery',
        orderLabel: 'Order',
        termsPrefix: 'I agree to the ',
        termsLink: 'Terms & Conditions',
        termsAnd: ' and ',
        refundLink: 'Refund Policy',
        termsSuffix: '',
      },
      ru: {
        cart: 'Ваша корзина',
        orders: 'Мои заказы',
        items: 'шт.',
        item: 'шт.',
        empty: 'Ваша корзина пуста',
        emptySub: 'Откройте нашу коллекцию макияжа и ухода, чтобы добавить любимые средства.',
        exploreBtn: 'Перейти в каталог',
        emptyOrders: 'Заказов пока нет',
        emptyOrdersSub: 'После оформления заказа вы сможете отслеживать его статус здесь.',
        total: 'Итого',
        savings: 'Вы экономите',
        paymentMethodLabel: 'Способ оплаты',
        payCard: 'Банковской картой',
        payCardSub: 'ArCa / Visa / Mastercard',
        payCash: 'Наличными курьеру',
        payCashSub: 'Оплата в AMD при получении',
        checkout: 'Оформить заказ',
        checkoutCard: 'Оплатить картой',
        submitting: 'Отправка...',
        redirectingBank: 'Переход в банк...',
        name: 'Полное имя',
        namePlaceholder: 'Ваше имя',
        phone: 'Номер телефона',
        address: 'Адрес доставки',
        addressPlaceholder: 'Город, улица, дом, кв. (опц.)',
        phoneError:
          'Пожалуйста, введите корректный номер телефона; мы позвоним вам для подтверждения заказа.',
        successTitle: 'Заказ оформлен!',
        successMsg: 'Мы скоро позвоним вам для подтверждения заказа и доставки.',
        continue: 'Продолжить покупки',
        loading: 'Загрузка заказов...',
        orderError: 'Произошла ошибка при оформлении заказа.',
        paymentInitError: 'Не удалось перейти к оплате картой. Попробуйте ещё раз.',
        statusPENDING: 'В обработке',
        statusCONFIRMED: 'Оплачен и подтверждён',
        statusAPPLIED: 'Подтверждён',
        statusCANCELED: 'Отменён',
        badgeCardPaid: 'Карта · Оплачено',
        badgeCardPending: 'Карта · Ожидает',
        badgeCardFailed: 'Карта · Отклонено',
        badgeCod: 'Наличными',
        orderLabel: 'Заказ',
        termsPrefix: 'Я соглашаюсь с ',
        termsLink: 'Условиями и положениями',
        termsAnd: ' и ',
        refundLink: 'Политикой возврата',
        termsSuffix: '',
      },
      arm: {
        cart: 'Ձեր զամբյուղը',
        orders: 'Իմ պատվերները',
        items: 'ապրանք',
        item: 'ապրանք',
        empty: 'Ձեր զամբյուղը դատարկ է',
        emptySub: 'Բացահայտեք մեր խնամքով ընտրված դիմահարդարման և խնամքի միջոցները։',
        exploreBtn: 'Դիտել ապրանքները',
        emptyOrders: 'Դեռ պատվերներ չկան',
        emptyOrdersSub: 'Պատվեր գրանցելուց հետո կարող եք հետևել կարգավիճակին այստեղ։',
        total: 'Ընդհանուր',
        savings: 'Խնայողություն',
        paymentMethodLabel: 'Վճարման եղանակ',
        payCard: 'Բանկային քարտով',
        payCardSub: 'ArCa / Visa / Mastercard',
        payCash: 'Կանխիկ առաքման պահին',
        payCashSub: 'Վճարում դրամով՝ ստանալիս',
        checkout: 'Հաստատել պատվերը',
        checkoutCard: 'Վճարել քարտով',
        submitting: 'Ուղարկվում է...',
        redirectingBank: 'Անցում բանկի էջ...',
        name: 'Անուն Ազգանուն',
        namePlaceholder: 'Ձեր անունը',
        phone: 'Հեռախոսահամար',
        address: 'Առաքման հասցե',
        addressPlaceholder: 'Քաղաք, փողոց, շենք, բն․ (ըստ ցանկության)',
        phoneError:
          'Խնդրում ենք մուտքագրել վավեր հեռախոսահամար, մենք կզանգահարենք ձեզ հաստատելու համար:',
        successTitle: 'Պատվերը Գրանցված է!',
        successMsg: 'Մենք շուտով կզանգահարենք ձեզ պատվերը և առաքումը հաստատելու համար:',
        continue: 'Շարունակել գնումները',
        loading: 'Բեռնվում է...',
        orderError: 'Պատվերը գրանցելիս սխալ է տեղի ունեցել։',
        paymentInitError: 'Չհաջողվեց սկսել քարտային վճարումը։ Խնդրում ենք փորձել կրկին։',
        statusPENDING: 'Սպասման մեջ',
        statusCONFIRMED: 'Հաստատված (Վճարված)',
        statusAPPLIED: 'Հաստատված',
        statusCANCELED: 'Չեղարկված',
        badgeCardPaid: 'Քարտ · Վճարված',
        badgeCardPending: 'Քարտ · Սպասման մեջ',
        badgeCardFailed: 'Քարտ · Չվճարված',
        badgeCod: 'Կանխիկ առաքում',
        orderLabel: 'Պատվեր',
        termsPrefix: 'Ես համաձայն եմ ',
        termsLink: 'Պայմաններին և դրույթներին',
        termsAnd: ' և ',
        refundLink: 'Վերադարձի քաղաքականությանը',
        termsSuffix: '',
      },
    };
    return translations[lang]?.[key] || translations.en[key];
  };

  const validatePhone = (p: string) => {
    const trimmed = p.trim();
    const digits = trimmed.replace(/\D/g, '');
    return /^[+\d\s()-]{6,32}$/.test(trimmed) && digits.length >= 6;
  };

  const totalSavings = cartItems.reduce((sum, item) => {
    const { origPrice, unitPrice, hasDiscount } = getDiscountInfo(
      item.product.price,
      item.product.discountPrice,
    );
    return hasDiscount ? sum + (origPrice - unitPrice) * item.quantity : sum;
  }, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    trackStoreEvent({ type: 'checkout_start' });

    if (!isAuthenticated) {
      closeCartDrawer();
      openLoginModal();
      return;
    }

    if (!acceptedTerms) {
      return;
    }

    if (!validatePhone(phone)) {
      setError(getTranslation('phoneError'));
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const items = cartItems.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
      }));

      const res = await fetch(`${apiBase}/api/orders`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items,
          phone: phone.trim(),
          paymentMethod,
          ...(deliveryAddress.trim() ? { deliveryAddress: deliveryAddress.trim() } : {}),
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to submit order');
      }

      const createdOrder = await res.json();

      if (paymentMethod === 'CARD') {
        const initRes = await fetch(`${apiBase}/api/payments/init`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            orderId: createdOrder.id,
            lang: lang === 'en' || lang === 'ru' || lang === 'arm' ? lang : 'arm',
          }),
        });

        const initData = await initRes.json().catch(() => ({}));
        if (!initRes.ok || !initData?.paymentUrl) {
          throw new Error(initData?.message || 'PAYMENT_INIT_FAILED');
        }

        // Keep cart until /checkout/result confirms PAID so user can retry on cancel/fail
        closeCartDrawer();
        window.location.href = initData.paymentUrl;
        return;
      }

      setIsSuccess(true);
      clearCart();
      setPhone(userPhone || '');
      setName(userName || '');
      setDeliveryAddress(savedProfileLocation);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message === 'PAYMENT_INIT_FAILED'
          ? getTranslation('paymentInitError')
          : getTranslation('orderError'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence
      onExitComplete={() => {
        setIsSuccess(false);
        setActiveTab('cart');
      }}
    >
      {isCartDrawerOpen && (
        <motion.div
          key="cart-overlay"
          className={styles.overlay}
          style={{ pointerEvents: isCartDrawerOpen ? 'auto' : 'none' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.22 }}
          onClick={handleClose}
        />
      )}

      {isCartDrawerOpen && (
        <motion.aside
          key="cart-panel"
          className={styles.drawer}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={getTranslation('cart')}
        >
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerTitleGroup}>
              <span className={styles.headerIcon}>
                {activeTab === 'cart' ? <ShoppingBag size={18} /> : <Package size={18} />}
              </span>
              <div>
                <h2 className={styles.title}>
                  {activeTab === 'cart' ? getTranslation('cart') : getTranslation('orders')}
                </h2>
                {activeTab === 'cart' && totalItems > 0 && (
                  <span className={styles.subtitleCount}>
                    {totalItems}{' '}
                    {totalItems === 1 ? getTranslation('item') : getTranslation('items')}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              className={styles.closeBtn}
              onClick={handleClose}
              aria-label="Close cart"
            >
              <X size={18} />
            </button>
          </div>

          {/* Segmented Pill Tabs (CSS transform indicator — never stalls Framer exit) */}
          <div className={styles.tabsWrapper}>
            <div className={styles.tabs}>
              <span
                className={`${styles.tabSlider} ${
                  activeTab === 'orders' ? styles.tabSliderRight : ''
                }`}
                aria-hidden="true"
              />
              <button
                type="button"
                className={`${styles.tab} ${activeTab === 'cart' ? styles.activeTab : ''}`}
                onClick={() => {
                  setActiveTab('cart');
                  setIsSuccess(false);
                }}
              >
                <span className={styles.tabLabel}>
                  {getTranslation('cart')}
                  {totalItems > 0 && <span className={styles.tabBadge}>{totalItems}</span>}
                </span>
              </button>

              <button
                type="button"
                className={`${styles.tab} ${activeTab === 'orders' ? styles.activeTab : ''}`}
                onClick={() => {
                  if (!isAuthenticated) {
                    closeCartDrawer();
                    openLoginModal();
                  } else {
                    setActiveTab('orders');
                  }
                }}
              >
                <span className={styles.tabLabel}>{getTranslation('orders')}</span>
              </button>
            </div>
          </div>

          {/* Main Scroll Area */}
          <div className={styles.content}>
            {isSuccess ? (
              <div className={styles.successContainer}>
                <div className={styles.successIconRing}>
                  <CheckCircle2 size={46} className={styles.successIcon} />
                </div>
                <h3>{getTranslation('successTitle')}</h3>
                <p>{getTranslation('successMsg')}</p>
                <button
                  type="button"
                  className={styles.primaryPillBtn}
                  onClick={handleClose}
                >
                  {getTranslation('continue')}
                </button>
              </div>
            ) : activeTab === 'cart' ? (
              <div className={styles.listStack}>
                {cartItems.length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIconCircle}>
                      <ShoppingBag size={28} />
                    </div>
                    <h3 className={styles.emptyTitle}>{getTranslation('empty')}</h3>
                    <p className={styles.emptySub}>{getTranslation('emptySub')}</p>
                    <Link
                      href="/products"
                      className={styles.emptyCtaBtn}
                      onClick={handleClose}
                    >
                      <span>{getTranslation('exploreBtn')}</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                ) : (
                  cartItems.map((item) => {
                    const { origPrice, unitPrice, hasDiscount } = getDiscountInfo(
                      item.product.price,
                      item.product.discountPrice,
                    );
                    const rawImg = (item.product as any).image;
                    const media = rawImg || item.product.images?.[0] || '✨';

                    return (
                      <div key={item.product.id} className={styles.cartItem}>
                        <div className={styles.itemImagePlaceholder}>
                          {isMediaUrl(media) ? (
                            <img
                              src={resolveMediaUrl(media)}
                              alt={
                                item.product.name?.[lang as keyof typeof item.product.name] ||
                                item.product.name?.en ||
                                'Product'
                              }
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className={styles.itemImg}
                            />
                          ) : (
                            <span className={styles.itemEmoji}>{media}</span>
                          )}
                        </div>

                        <div className={styles.itemBody}>
                          <div className={styles.itemTopRow}>
                            <div className={styles.itemTextGroup}>
                              <span className={styles.itemCategory}>
                                {translateCategory(item.product.category, lang)}
                              </span>
                              <h4 className={styles.itemName}>
                                {item.product.name?.[lang as keyof typeof item.product.name] ||
                                  item.product.name?.en ||
                                  'Product'}
                              </h4>
                            </div>
                            <button
                              type="button"
                              className={styles.removeBtn}
                              onClick={() => removeFromCart(item.product.id)}
                              aria-label="Remove item"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>

                          <div className={styles.itemBottomRow}>
                            <div className={styles.priceGroup}>
                              <span
                                className={
                                  hasDiscount ? styles.discountPrice : styles.itemPrice
                                }
                              >
                                {(unitPrice * item.quantity).toLocaleString()} AMD
                              </span>
                              {hasDiscount && (
                                <span className={styles.originalPrice}>
                                  {(origPrice * item.quantity).toLocaleString()} AMD
                                </span>
                              )}
                            </div>

                            <div className={styles.quantityControl}>
                              <button
                                type="button"
                                className={styles.qtyBtn}
                                onClick={() =>
                                  item.quantity > 1
                                    ? updateQuantity(item.product.id, item.quantity - 1)
                                    : removeFromCart(item.product.id)
                                }
                                aria-label="Decrease quantity"
                              >
                                <Minus size={12} />
                              </button>
                              <span className={styles.qtyCount}>{item.quantity}</span>
                              <button
                                type="button"
                                className={styles.qtyBtn}
                                onClick={() =>
                                  updateQuantity(item.product.id, item.quantity + 1)
                                }
                                aria-label="Increase quantity"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className={styles.listStack}>
                {isLoadingOrders ? (
                  <div className={styles.emptyState}>
                    <div className={styles.loadingSpinner} />
                    <p className={styles.emptySub}>{getTranslation('loading')}</p>
                  </div>
                ) : ordersError ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIconCircle}>
                      <Package size={28} />
                    </div>
                    <p className={styles.emptySub}>{ordersError}</p>
                  </div>
                ) : myOrders.length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIconCircle}>
                      <Package size={28} />
                    </div>
                    <h3 className={styles.emptyTitle}>{getTranslation('emptyOrders')}</h3>
                    <p className={styles.emptySub}>{getTranslation('emptyOrdersSub')}</p>
                  </div>
                ) : (
                  myOrders.map((order) => (
                    <div key={order.id} className={styles.orderCard}>
                      <div className={styles.orderHeader}>
                        <div className={styles.orderMeta}>
                          <span className={styles.orderIdTag}>
                            {getTranslation('orderLabel')} #{String(order.id).slice(0, 6)}
                          </span>
                          <span className={styles.orderDate}>
                            {order.createdAt
                              ? new Date(order.createdAt).toLocaleDateString()
                              : ''}
                          </span>
                        </div>
                        <span
                          className={`${styles.orderStatus} ${
                            order.status === 'APPLIED' || order.status === 'CONFIRMED'
                              ? styles.statusAPPLIED
                              : order.status === 'CANCELED'
                                ? styles.statusCANCELED
                                : styles.statusPENDING
                          }`}
                        >
                          {order.status === 'CONFIRMED'
                            ? getTranslation('statusCONFIRMED')
                            : order.status === 'APPLIED'
                              ? getTranslation('statusAPPLIED')
                              : order.status === 'CANCELED'
                                ? getTranslation('statusCANCELED')
                                : getTranslation('statusPENDING')}
                        </span>
                      </div>

                      {order.paymentMethod && (
                        <div className={styles.orderPaymentRow}>
                          <span className={styles.orderPaymentBadge}>
                            {order.paymentMethod === 'CARD' ? (
                              <>
                                <CreditCard size={12} />
                                {order.paymentStatus === 'PAID'
                                  ? getTranslation('badgeCardPaid')
                                  : order.paymentStatus === 'FAILED'
                                    ? getTranslation('badgeCardFailed')
                                    : getTranslation('badgeCardPending')}
                              </>
                            ) : (
                              <>
                                <Banknote size={12} />
                                {getTranslation('badgeCod')}
                              </>
                            )}
                          </span>
                        </div>
                      )}

                      <div className={styles.orderItemsList}>
                        {(order.items || []).map((item: any) => (
                          <div key={item.id} className={styles.orderItemRow}>
                            <span className={styles.orderQtyBadge}>{item.quantity}×</span>
                            <span className={styles.orderItemName}>
                              {item.product?.name?.[lang as 'en' | 'ru' | 'arm'] ||
                                item.product?.name?.en ||
                                `#${item.productId}`}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className={styles.orderFooterRow}>
                        <span className={styles.orderTotalLabel}>
                          {getTranslation('total')}
                        </span>
                        <span className={styles.orderTotal}>
                          {Number(order.total ?? 0).toLocaleString()} AMD
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Checkout Footer */}
          {activeTab === 'cart' && cartItems.length > 0 && !isSuccess && (
            <div className={styles.footer}>
              <div className={styles.summaryBox}>
                {totalSavings > 0 && (
                  <div className={styles.savingsRow}>
                    <span className={styles.savingsLabel}>
                      <Sparkles size={13} />
                      {getTranslation('savings')}
                    </span>
                    <span className={styles.savingsAmount}>
                      -{totalSavings.toLocaleString()} AMD
                    </span>
                  </div>
                )}
                <div className={styles.totalRow}>
                  <span className={styles.totalLabel}>{getTranslation('total')}</span>
                  <span className={styles.totalAmount}>
                    {totalPrice.toLocaleString()} AMD
                  </span>
                </div>
              </div>

              <form className={styles.checkoutForm} onSubmit={handleCheckout}>
                <div className={styles.inputRow}>
                  <div className={styles.inputGroup}>
                    <label>{getTranslation('name')}</label>
                    <div className={styles.inputFieldWrap}>
                      <User size={15} className={styles.inputIcon} />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={getTranslation('namePlaceholder')}
                      />
                    </div>
                  </div>

                  <div className={styles.inputGroup}>
                    <label>{getTranslation('phone')} *</label>
                    <div className={styles.inputFieldWrap}>
                      <Phone size={15} className={styles.inputIcon} />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="+374 __ ___ ___"
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label>{getTranslation('address')}</label>
                  <div className={styles.inputFieldWrap}>
                    <MapPin size={15} className={styles.inputIcon} />
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={getTranslation('addressPlaceholder')}
                      maxLength={300}
                    />
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className={styles.paymentMethodGroup}>
                  <label className={styles.paymentMethodLabel}>
                    {getTranslation('paymentMethodLabel')}
                  </label>
                  <div className={styles.paymentOptions} role="radiogroup">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'CARD'}
                      className={`${styles.paymentOptionBtn} ${
                        paymentMethod === 'CARD' ? styles.paymentOptionActive : ''
                      }`}
                      onClick={() => setPaymentMethod('CARD')}
                    >
                      <span className={styles.paymentOptionTop}>
                        <CreditCard size={15} />
                        <strong>{getTranslation('payCard')}</strong>
                      </span>
                      <span className={styles.paymentOptionSub}>
                        {getTranslation('payCardSub')}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'CASH_ON_DELIVERY'}
                      className={`${styles.paymentOptionBtn} ${
                        paymentMethod === 'CASH_ON_DELIVERY' ? styles.paymentOptionActive : ''
                      }`}
                      onClick={() => setPaymentMethod('CASH_ON_DELIVERY')}
                    >
                      <span className={styles.paymentOptionTop}>
                        <Banknote size={15} />
                        <strong>{getTranslation('payCash')}</strong>
                      </span>
                      <span className={styles.paymentOptionSub}>
                        {getTranslation('payCashSub')}
                      </span>
                    </button>
                  </div>
                  {paymentMethod === 'CARD' && (
                    <div className={styles.checkoutBadgesRow}>
                      <PaymentBadges compact />
                    </div>
                  )}
                </div>

                <label className={styles.termsCheckboxRow}>
                  <input
                    type="checkbox"
                    className={styles.termsCheckboxInput}
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    required
                  />
                  <span className={styles.termsCheckboxText}>
                    {getTranslation('termsPrefix')}
                    <Link
                      href="/terms"
                      className={styles.termsLink}
                      onClick={handleClose}
                    >
                      {getTranslation('termsLink')}
                    </Link>
                    {getTranslation('termsAnd')}
                    <Link
                      href="/refund-policy"
                      className={styles.termsLink}
                      onClick={handleClose}
                    >
                      {getTranslation('refundLink')}
                    </Link>
                    {getTranslation('termsSuffix')}
                  </span>
                </label>

                {error && <span className={styles.errorText}>{error}</span>}

                <motion.button
                  type="submit"
                  className={styles.checkoutBtn}
                  disabled={isSubmitting || !acceptedTerms}
                  whileTap={!isSubmitting && acceptedTerms ? { scale: 0.985 } : undefined}
                >
                  <span>
                    {isSubmitting
                      ? paymentMethod === 'CARD'
                        ? getTranslation('redirectingBank')
                        : getTranslation('submitting')
                      : paymentMethod === 'CARD'
                        ? getTranslation('checkoutCard')
                        : getTranslation('checkout')}
                  </span>
                  {!isSubmitting && <ArrowRight size={17} />}
                </motion.button>
              </form>
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

export default CartDrawer;
