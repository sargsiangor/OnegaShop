'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Camera,
  Phone,
  MapPin,
  Mail,
  Edit3,
  Check,
  X,
  Package,
  Heart,
  ShieldCheck,
  LogOut,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { HERO_THEMES } from '@/config/heroThemes';
import { resolveMediaUrl } from '@/utils/mediaUrl';
import styles from './profile.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const QUICK_CITIES: Record<'en' | 'ru' | 'arm', string[]> = {
  en: ['Yerevan', 'Kajaran', 'Kapan', 'Meghri', 'Goris', 'Sisian', 'Gyumri'],
  ru: ['Ереван', 'Каджаран', 'Капан', 'Мегри', 'Горис', 'Сисиан', 'Гюмри'],
  arm: ['Երևան', 'Քաջարան', 'Կապան', 'Մեղրի', 'Գորիս', 'Սիսիան', 'Գյումրի'],
};

const COPY = {
  en: {
    eyebrow: 'ONEGA MEMBER ATELIER',
    title: 'My Profile',
    subtitle: 'Manage your photo, contact number, and delivery address for faster checkout.',
    signInTitle: 'Sign In to View Your Profile',
    signInDesc: 'Save your phone number and delivery address for effortless one-tap ordering.',
    signInBtn: 'Sign In',
    editProfile: 'Edit Profile',
    cancel: 'Cancel',
    saveChanges: 'Save Changes',
    saving: 'Saving...',
    changePhoto: 'Change Photo',
    uploadingPhoto: 'Uploading...',
    removePhoto: 'Remove Photo',
    photoHint: 'JPG, PNG, WebP or GIF · up to 5 MB',
    memberSince: 'Member since',
    ordersStat: 'Orders',
    wishlistStat: 'Wishlist',
    contactSection: 'Personal & Delivery Details',
    nameLabel: 'Full Name',
    namePlaceholder: 'Your full name',
    emailLabel: 'Email Address',
    phoneLabel: 'Phone Number',
    phonePlaceholder: '+374 XX XXXXXX',
    phoneHint: 'Automatically pre-filled when placing orders in your cart.',
    cityLabel: 'City / Region',
    cityPlaceholder: 'e.g. Yerevan',
    addressLabel: 'Delivery Address',
    addressPlaceholder: 'Street, building, apartment, entrance...',
    addressHint: 'Used as your default delivery destination at checkout.',
    notSet: 'Not set yet',
    savedSuccess: 'Profile updated successfully!',
    avatarSuccess: 'Profile picture updated!',
    avatarRemoved: 'Profile picture removed.',
    invalidFile: 'Please select a valid image (JPG, PNG, WebP, or GIF up to 5 MB).',
    genericError: 'Could not update profile. Please check your details and try again.',
    quickActions: 'Quick Access',
    myOrders: 'My Orders',
    wishlist: 'Wishlist',
    adminPanel: 'Admin Dashboard',
    logout: 'Log Out',
    connectedWith: 'Sign-in methods',
    emailAuth: 'Email',
  },
  ru: {
    eyebrow: 'ЛИЧНЫЙ КАБИНЕТ ONEGA',
    title: 'Мой профиль',
    subtitle: 'Управляйте фото, номером телефона и адресом доставки для быстрого оформления заказов.',
    signInTitle: 'Войдите, чтобы открыть профиль',
    signInDesc: 'Сохраните номер телефона и адрес доставки, чтобы оформлять заказы в один клик.',
    signInBtn: 'Войти',
    editProfile: 'Редактировать профиль',
    cancel: 'Отмена',
    saveChanges: 'Сохранить изменения',
    saving: 'Сохранение...',
    changePhoto: 'Изменить фото',
    uploadingPhoto: 'Загрузка...',
    removePhoto: 'Удалить фото',
    photoHint: 'JPG, PNG, WebP или GIF · до 5 МБ',
    memberSince: 'С нами с',
    ordersStat: 'Заказы',
    wishlistStat: 'Избранное',
    contactSection: 'Личные данные и доставка',
    nameLabel: 'Имя и фамилия',
    namePlaceholder: 'Ваше имя',
    emailLabel: 'Эл. почта',
    phoneLabel: 'Номер телефона',
    phonePlaceholder: '+374 XX XXXXXX',
    phoneHint: 'Автоматически подставляется при оформлении заказа в корзине.',
    cityLabel: 'Город / регион',
    cityPlaceholder: 'Например: Ереван',
    addressLabel: 'Адрес доставки',
    addressPlaceholder: 'Улица, дом, квартира, подъезд...',
    addressHint: 'Используется как адрес доставки по умолчанию в корзине.',
    notSet: 'Не указано',
    savedSuccess: 'Профиль успешно обновлён!',
    avatarSuccess: 'Фото профиля обновлено!',
    avatarRemoved: 'Фото профиля удалено.',
    invalidFile: 'Выберите изображение JPG, PNG, WebP или GIF размером до 5 МБ.',
    genericError: 'Не удалось обновить профиль. Проверьте данные и попробуйте снова.',
    quickActions: 'Быстрый доступ',
    myOrders: 'Мои заказы',
    wishlist: 'Избранное',
    adminPanel: 'Панель админа',
    logout: 'Выйти',
    connectedWith: 'Способы входа',
    emailAuth: 'Почта',
  },
  arm: {
    eyebrow: 'ONEGA ԱՆՁՆԱԿԱՆ ԷՋ',
    title: 'Իմ պրոֆիլը',
    subtitle: 'Կառավարեք ձեր նկարը, հեռախոսահամարը և առաքման հասցեն՝ ավելի արագ պատվերների համար։',
    signInTitle: 'Մուտք գործեք՝ պրոֆիլը բացելու համար',
    signInDesc: 'Պահպանեք ձեր հեռախոսահամարը և առաքման հասցեն՝ զամբյուղում ավտոմատ լրացման համար։',
    signInBtn: 'Մուտք գործել',
    editProfile: 'Խմբագրել պրոֆիլը',
    cancel: 'Չեղարկել',
    saveChanges: 'Պահպանել փոփոխությունները',
    saving: 'Պահպանվում է...',
    changePhoto: 'Փոխել նկարը',
    uploadingPhoto: 'Վերբեռնվում է...',
    removePhoto: 'Հեռացնել նկարը',
    photoHint: 'JPG, PNG, WebP կամ GIF · մինչև 5 ՄԲ',
    memberSince: 'Միացել է',
    ordersStat: 'Պատվերներ',
    wishlistStat: 'Նախընտրածներ',
    contactSection: 'Անձնական և առաքման տվյալներ',
    nameLabel: 'Անուն Ազգանուն',
    namePlaceholder: 'Ձեր անունը',
    emailLabel: 'Էլ․ փոստ',
    phoneLabel: 'Հեռախոսահամար',
    phonePlaceholder: '+374 XX XXXXXX',
    phoneHint: 'Ավտոմատ կլրացվի զամբյուղում պատվեր ձևակերպելիս։',
    cityLabel: 'Քաղաք / մարզ',
    cityPlaceholder: 'Օր․՝ Երևան',
    addressLabel: 'Առաքման հասցե',
    addressPlaceholder: 'Փողոց, շենք, բնակարան, մուտք...',
    addressHint: 'Օգտագործվում է որպես առաքման հիմնական հասցե պատվերների ժամանակ։',
    notSet: 'Դեռ նշված չէ',
    savedSuccess: 'Պրոֆիլը հաջողությամբ թարմացվեց։',
    avatarSuccess: 'Պրոֆիլի նկարը թարմացվեց։',
    avatarRemoved: 'Պրոֆիլի նկարը հեռացվեց։',
    invalidFile: 'Ընտրեք JPG, PNG, WebP կամ GIF նկար (մինչև 5 ՄԲ)։',
    genericError: 'Չհաջողվեց պահպանել պրոֆիլը։ Ստուգեք տվյալները և փորձեք կրկին։',
    quickActions: 'Արագ անցում',
    myOrders: 'Իմ պատվերները',
    wishlist: 'Նախընտրածներ',
    adminPanel: 'Ադմինի վահանակ',
    logout: 'Ելք',
    connectedWith: 'Մուտքի եղանակներ',
    emailAuth: 'Էլ․ փոստ',
  },
} as const;

export default function ProfilePage() {
  const { lang } = useLanguage();
  const safeLang: 'en' | 'ru' | 'arm' = lang === 'ru' || lang === 'arm' ? lang : 'en';
  const t = COPY[safeLang];

  const {
    isAuthenticated,
    isAuthLoading,
    userRole,
    userEmail,
    userName,
    userAvatar,
    userPhone,
    userDeliveryCity,
    userDeliveryAddress,
    userCreatedAt,
    userOrdersCount,
    authProviders,
    favorites,
    refreshSession,
    openLoginModal,
    openFavoritesDrawer,
    closeFavoritesDrawer,
    logout,
  } = useAuth();
  const { openOrdersDrawer, closeCartDrawer } = useCart();
  const { themeIndex, selectTheme } = useTheme();

  const [isEditing, setIsEditing] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [cityInput, setCityInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setNameInput(userName || '');
    setPhoneInput(userPhone || '');
    setCityInput(userDeliveryCity || '');
    setAddressInput(userDeliveryAddress || '');
    setAvatarBroken(false);
  }, [userName, userPhone, userDeliveryCity, userDeliveryAddress, userAvatar]);

  const resolvedAvatar = userAvatar && !avatarBroken ? resolveMediaUrl(userAvatar) : null;
  const displayName = userName || (userEmail ? userEmail.split('@')[0] : '');
  const formattedLocation = [userDeliveryCity, userDeliveryAddress].filter(Boolean).join(', ');

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      showToast(t.invalidFile, 'error');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_URL}/api/auth/profile/avatar`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
        showToast(msg || t.invalidFile, 'error');
        return;
      }
      setAvatarBroken(false);
      await refreshSession();
      showToast(t.avatarSuccess, 'success');
    } catch {
      showToast(t.genericError, 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (isUploadingAvatar) return;
    setIsUploadingAvatar(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/profile`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ removeAvatar: true }),
      });
      if (res.ok) {
        await refreshSession();
        showToast(t.avatarRemoved, 'success');
      } else {
        showToast(t.genericError, 'error');
      }
    } catch {
      showToast(t.genericError, 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/profile`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.trim(),
          phone: phoneInput.trim(),
          deliveryCity: cityInput.trim(),
          deliveryAddress: addressInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
        showToast(msg || t.genericError, 'error');
        return;
      }
      await refreshSession();
      setIsEditing(false);
      showToast(t.savedSuccess, 'success');
    } catch {
      showToast(t.genericError, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setNameInput(userName || '');
    setPhoneInput(userPhone || '');
    setCityInput(userDeliveryCity || '');
    setAddressInput(userDeliveryAddress || '');
    setIsEditing(false);
  };

  if (isAuthLoading) {
    return (
      <>
        <div className={styles.pageOverlay} />
        <div className={styles.centerState}>
          <div className={styles.spinner} />
        </div>
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <div className={styles.pageOverlay} />
        <div className={styles.centerState}>
          <motion.div
            className={styles.guestCard}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <div className={styles.guestIcon}>
              <User size={28} />
            </div>
            <h1>{t.signInTitle}</h1>
            <p>{t.signInDesc}</p>
            <button type="button" className={styles.primaryBtn} onClick={openLoginModal}>
              <Sparkles size={16} />
              {t.signInBtn}
            </button>
          </motion.div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={styles.pageOverlay} />
      <div className={styles.container}>
        {/* Top Page Header + Global Color Theme Picker */}
        <div className={styles.pageHeader}>
          <div>
            <span className={styles.eyebrow}>{t.eyebrow}</span>
            <h1 className={styles.pageTitle}>{t.title}</h1>
            <p className={styles.pageSubtitle}>{t.subtitle}</p>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.themeDots} role="group" aria-label="Color theme selector">
              {HERO_THEMES.map((theme, idx) => (
                <button
                  key={theme.id}
                  type="button"
                  className={`${styles.themeDot} ${
                    idx === themeIndex ? styles.themeDotActive : ''
                  }`}
                  style={{ backgroundColor: theme.salmon }}
                  onClick={() => selectTheme(idx)}
                  aria-label={`Select ${theme.label} theme`}
                  title={theme.label}
                />
              ))}
            </div>
          </div>
        </div>

        <div className={styles.grid}>
          {/* Left Column: Identity Card + Quick Actions */}
          <div className={styles.sideColumn}>
            <motion.div
              className={styles.glassCard}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className={styles.identityTop}>
                <div className={styles.avatarStage}>
                  <div className={styles.avatarRing}>
                    {resolvedAvatar ? (
                      <img
                        src={resolvedAvatar}
                        alt={displayName || 'Profile'}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarBroken(true)}
                        className={styles.avatarImg}
                      />
                    ) : (
                      <div className={styles.avatarFallback}>
                        <User size={38} />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className={styles.cameraBtn}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    aria-label={t.changePhoto}
                    title={t.changePhoto}
                  >
                    <Camera size={16} />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAvatarFileChange}
                    style={{ display: 'none' }}
                  />
                </div>

                <div className={styles.identityMeta}>
                  <h2 className={styles.identityName}>{displayName}</h2>
                  {userEmail && <p className={styles.identityEmail}>{userEmail}</p>}
                  {userCreatedAt && (
                    <span className={styles.memberChip}>
                      <Calendar size={12} />
                      {t.memberSince} {new Date(userCreatedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div className={styles.photoBtnRow}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                  >
                    <Camera size={14} />
                    {isUploadingAvatar ? t.uploadingPhoto : t.changePhoto}
                  </button>
                  {resolvedAvatar && (
                    <button
                      type="button"
                      className={styles.ghostDangerBtn}
                      onClick={handleRemoveAvatar}
                      disabled={isUploadingAvatar}
                      title={t.removePhoto}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <span className={styles.photoHint}>{t.photoHint}</span>
              </div>

              {/* Compact Stats Strip */}
              <div className={styles.statsRow}>
                <button
                  type="button"
                  className={styles.statBox}
                  onClick={() => {
                    closeFavoritesDrawer();
                    openOrdersDrawer();
                  }}
                >
                  <Package size={16} />
                  <strong>{userOrdersCount}</strong>
                  <span>{t.ordersStat}</span>
                </button>
                <button
                  type="button"
                  className={styles.statBox}
                  onClick={() => {
                    closeCartDrawer();
                    openFavoritesDrawer();
                  }}
                >
                  <Heart size={16} />
                  <strong>{favorites.length}</strong>
                  <span>{t.wishlistStat}</span>
                </button>
              </div>

              {/* Connected Sign-in Methods */}
              <div className={styles.providerStrip}>
                <span className={styles.providerLabel}>{t.connectedWith}</span>
                <div className={styles.providerPills}>
                  {authProviders.hasPassword && (
                    <span className={styles.providerPill}>{t.emailAuth}</span>
                  )}
                  {authProviders.googleLinked && (
                    <span className={styles.providerPill}>Google</span>
                  )}
                  {authProviders.facebookLinked && (
                    <span className={styles.providerPill}>Facebook</span>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Quick Access Card */}
            <div className={styles.glassCard}>
              <h3 className={styles.cardHeading}>{t.quickActions}</h3>
              <div className={styles.quickList}>
                <button
                  type="button"
                  className={styles.quickItem}
                  onClick={() => {
                    closeFavoritesDrawer();
                    openOrdersDrawer();
                  }}
                >
                  <Package size={17} />
                  <span>{t.myOrders}</span>
                </button>
                <button
                  type="button"
                  className={styles.quickItem}
                  onClick={() => {
                    closeCartDrawer();
                    openFavoritesDrawer();
                  }}
                >
                  <Heart size={17} />
                  <span>{t.wishlist}</span>
                </button>
                {userRole === 'ADMIN' && (
                  <Link href="/admin" className={styles.quickItem}>
                    <ShieldCheck size={17} />
                    <span>{t.adminPanel}</span>
                  </Link>
                )}
                <button
                  type="button"
                  className={`${styles.quickItem} ${styles.quickItemDanger}`}
                  onClick={logout}
                >
                  <LogOut size={17} />
                  <span>{t.logout}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Personal & Delivery Details (View + Edit Mode) */}
          <motion.div
            className={`${styles.glassCard} ${styles.detailsCard}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34 }}
          >
            <div className={styles.detailsHeader}>
              <h2 className={styles.cardHeading}>{t.contactSection}</h2>
              {!isEditing ? (
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setIsEditing(true)}
                >
                  <Edit3 size={15} />
                  {t.editProfile}
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handleCancelEdit}
                >
                  <X size={15} />
                  {t.cancel}
                </button>
              )}
            </div>

            {!isEditing ? (
              <div className={styles.infoList}>
                <div className={styles.infoRow}>
                  <span className={styles.infoIcon}>
                    <User size={17} />
                  </span>
                  <div className={styles.infoBody}>
                    <span className={styles.infoLabel}>{t.nameLabel}</span>
                    <strong className={styles.infoValue}>
                      {userName || <em className={styles.notSetText}>{t.notSet}</em>}
                    </strong>
                  </div>
                </div>

                <div className={styles.infoRow}>
                  <span className={styles.infoIcon}>
                    <Mail size={17} />
                  </span>
                  <div className={styles.infoBody}>
                    <span className={styles.infoLabel}>{t.emailLabel}</span>
                    <strong className={styles.infoValue}>{userEmail || '—'}</strong>
                  </div>
                </div>

                <div className={styles.infoRow}>
                  <span className={styles.infoIcon}>
                    <Phone size={17} />
                  </span>
                  <div className={styles.infoBody}>
                    <span className={styles.infoLabel}>{t.phoneLabel}</span>
                    <strong className={styles.infoValue}>
                      {userPhone || <em className={styles.notSetText}>{t.notSet}</em>}
                    </strong>
                    <span className={styles.infoHint}>{t.phoneHint}</span>
                  </div>
                </div>

                <div className={styles.infoRow}>
                  <span className={styles.infoIcon}>
                    <MapPin size={17} />
                  </span>
                  <div className={styles.infoBody}>
                    <span className={styles.infoLabel}>{t.addressLabel}</span>
                    <strong className={styles.infoValue}>
                      {formattedLocation || <em className={styles.notSetText}>{t.notSet}</em>}
                    </strong>
                    <span className={styles.infoHint}>{t.addressHint}</span>
                  </div>
                </div>
              </div>
            ) : (
              <form className={styles.editForm} onSubmit={handleSaveProfile}>
                <div className={styles.formField}>
                  <label htmlFor="profile-name">{t.nameLabel}</label>
                  <div className={styles.inputWrap}>
                    <User size={16} className={styles.inputIcon} />
                    <input
                      id="profile-name"
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder={t.namePlaceholder}
                      maxLength={80}
                      autoComplete="name"
                    />
                  </div>
                </div>

                <div className={styles.formField}>
                  <label htmlFor="profile-phone">{t.phoneLabel}</label>
                  <div className={styles.inputWrap}>
                    <Phone size={16} className={styles.inputIcon} />
                    <input
                      id="profile-phone"
                      type="tel"
                      inputMode="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder={t.phonePlaceholder}
                      maxLength={32}
                      autoComplete="tel"
                    />
                  </div>
                  <span className={styles.fieldHint}>{t.phoneHint}</span>
                </div>

                <div className={styles.formField}>
                  <label htmlFor="profile-city">{t.cityLabel}</label>
                  <div className={styles.cityChips}>
                    {QUICK_CITIES[safeLang].map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`${styles.cityChip} ${
                          cityInput.trim().toLowerCase() === c.toLowerCase()
                            ? styles.cityChipActive
                            : ''
                        }`}
                        onClick={() => setCityInput(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className={styles.inputWrap}>
                    <MapPin size={16} className={styles.inputIcon} />
                    <input
                      id="profile-city"
                      type="text"
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      placeholder={t.cityPlaceholder}
                      maxLength={80}
                      autoComplete="address-level2"
                    />
                  </div>
                </div>

                <div className={styles.formField}>
                  <label htmlFor="profile-address">{t.addressLabel}</label>
                  <div className={styles.inputWrap}>
                    <MapPin size={16} className={styles.inputIcon} />
                    <input
                      id="profile-address"
                      type="text"
                      value={addressInput}
                      onChange={(e) => setAddressInput(e.target.value)}
                      placeholder={t.addressPlaceholder}
                      maxLength={240}
                      autoComplete="street-address"
                    />
                  </div>
                  <span className={styles.fieldHint}>{t.addressHint}</span>
                </div>

                <div className={styles.formActions}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={handleCancelEdit}
                    disabled={isSaving}
                  >
                    {t.cancel}
                  </button>
                  <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
                    <Check size={16} />
                    {isSaving ? t.saving : t.saveChanges}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </div>

      {/* Floating Glass Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className={`${styles.toast} ${
              toast.type === 'error' ? styles.toastError : styles.toastSuccess
            }`}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
          >
            {toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
