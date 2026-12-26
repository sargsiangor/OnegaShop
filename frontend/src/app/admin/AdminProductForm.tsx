'use client';

import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, Smile, Trash2, Loader2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCategories } from '@/context/CategoriesContext';
import { normalizeLang } from '@/utils/categoryTranslations';
import { isMediaUrl, resolveMediaUrl } from '@/utils/mediaUrl';
import { useAdminText, extractApiError } from './adminI18n';
import styles from './admin.module.css';

interface I18nString {
  en: string;
  ru: string;
  arm: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const EMOJI_LIST = [
  '💄', '💅', '🧴', '🌸', '🧼', '🧖‍♀️', '💇‍♀️', '✨', '🌿', '💧',
  '🎀', '🎁', '🛍️', '🍓', '🥥', '🍊', '🌹', '🍯', '💎', '🎨',
];

const LANG_OPTIONS: Array<{ code: 'en' | 'ru' | 'arm'; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
  { code: 'arm', label: 'Հայերեն' },
];

export default function AdminProductForm({
  initialData = null,
  onSuccess,
  onNotify,
}: {
  initialData?: any;
  onSuccess?: (message: string) => void;
  onNotify?: (message: string, type: 'success' | 'error') => void;
}) {
  const { lang } = useLanguage();
  const { categories } = useCategories();
  const safeLang = normalizeLang(lang);
  const t = useAdminText(lang);

  const [activeLang, setActiveLang] = useState<'en' | 'ru' | 'arm'>('en');

  const [id, setId] = useState(initialData?.id?.toString() || '');
  const [name, setName] = useState<I18nString>(
    initialData?.name || { en: '', ru: '', arm: '' },
  );
  const [description, setDescription] = useState<I18nString>(
    initialData?.description || { en: '', ru: '', arm: '' },
  );
  const resolveInitialManualDiscount = (item: any): string => {
    if (!item) return '';
    if (item.manualDiscountPrice !== undefined) {
      return item.manualDiscountPrice != null ? String(item.manualDiscountPrice) : '';
    }
    return item.discountPrice != null ? String(item.discountPrice) : '';
  };

  const [price, setPrice] = useState(initialData?.price?.toString() || '');
  const [discountPrice, setDiscountPrice] = useState(
    resolveInitialManualDiscount(initialData),
  );
  const [quantity, setQuantity] = useState(initialData?.quantity?.toString() || '0');
  const [isAvailable, setIsAvailable] = useState(initialData?.isAvailable ?? true);
  const [isNew, setIsNew] = useState(initialData?.isNew ?? false);
  const [brand, setBrand] = useState(initialData?.brand || '');

  const [category, setCategory] = useState(initialData?.category || '');
  const [subcategory1, setSubcategory1] = useState(initialData?.subcategory1 || '');
  const [subcategory2, setSubcategory2] = useState(initialData?.subcategory2 || '');
  const [image, setImage] = useState<string | null>(initialData?.image || null);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(false);

  const notify = (message: string, type: 'success' | 'error') => {
    if (onNotify) onNotify(message, type);
  };

  const handleReset = () => {
    setId('');
    setName({ en: '', ru: '', arm: '' });
    setDescription({ en: '', ru: '', arm: '' });
    setPrice('');
    setDiscountPrice('');
    setQuantity('0');
    setIsAvailable(true);
    setIsNew(false);
    setBrand('');
    setCategory('');
    setSubcategory1('');
    setSubcategory2('');
    setImage(null);
    setShowEmojiPicker(false);
  };

  useEffect(() => {
    if (initialData) {
      setId(initialData.id?.toString() || '');
      setName({
        en: initialData.name?.en || '',
        ru: initialData.name?.ru || '',
        arm: initialData.name?.arm || '',
      });
      setDescription({
        en: initialData.description?.en || '',
        ru: initialData.description?.ru || '',
        arm: initialData.description?.arm || '',
      });
      setPrice(initialData.price != null ? String(initialData.price) : '');
      setDiscountPrice(resolveInitialManualDiscount(initialData));
      setQuantity(initialData.quantity != null ? String(initialData.quantity) : '0');
      setIsAvailable(initialData.isAvailable ?? true);
      setIsNew(initialData.isNew ?? false);
      setBrand(initialData.brand || '');
      setCategory(initialData.category || '');
      setSubcategory1(initialData.subcategory1 || '');
      setSubcategory2(initialData.subcategory2 || '');
      setImage(initialData.image || null);
      setShowEmojiPicker(false);
    } else {
      handleReset();
    }
  }, [initialData]);

  const uploadImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      notify('Please upload a valid image file (JPG, PNG, WebP, or GIF).', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Image size must be 5 MB or less.', 'error');
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_URL}/api/admin/upload`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setImage(data.url);
        setShowEmojiPicker(false);
      } else {
        notify(extractApiError(data, 'Failed to upload image.'), 'error');
      }
    } catch {
      notify('Network error while uploading image.', 'error');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedPrice = parseFloat(price);
    if (!name.en.trim() || !category || !subcategory1 || isNaN(parsedPrice) || parsedPrice < 0) {
      notify(t('fillRequired'), 'error');
      return;
    }

    let parsedDiscount: number | null = null;
    if (discountPrice.trim() !== '') {
      parsedDiscount = parseFloat(discountPrice);
      if (isNaN(parsedDiscount) || parsedDiscount <= 0 || parsedDiscount >= parsedPrice) {
        notify(t('invalidDiscount'), 'error');
        return;
      }
    }

    const parsedQty = Math.max(0, parseInt(quantity || '0', 10) || 0);

    setIsLoading(true);
    try {
      const url = initialData
        ? `${API_URL}/api/admin/products/${initialData.id}`
        : `${API_URL}/api/admin/products`;
      const method = initialData ? 'PATCH' : 'POST';

      const payload: Record<string, any> = {
        name: {
          en: name.en.trim(),
          ru: name.ru.trim(),
          arm: name.arm.trim(),
        },
        description: {
          en: description.en.trim(),
          ru: description.ru.trim(),
          arm: description.arm.trim(),
        },
        price: parsedPrice,
        discountPrice: parsedDiscount,
        quantity: parsedQty,
        isAvailable,
        isNew,
        brand: brand.trim() || undefined,
        category,
        subcategory1,
        subcategory2: subcategory2 || undefined,
        image: image || undefined,
      };

      if (!initialData && id.trim()) {
        const parsedId = parseInt(id.trim(), 10);
        if (!isNaN(parsedId) && parsedId > 0) {
          payload.id = parsedId;
        }
      }

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const msg = initialData ? t('productUpdated') : t('productSaved');
        if (!initialData) handleReset();
        if (onSuccess) onSuccess(msg);
        else notify(msg, 'success');
      } else {
        notify(extractApiError(data, 'Failed to save product.'), 'error');
      }
    } catch {
      notify('An unexpected error occurred.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const selectedCatObj = categories.find((c) => c.id === category);
  const selectedSub1Obj = selectedCatObj?.subcategories?.find((s) => s.id === subcategory1);

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.formGrid}>
      {/* Media Upload Area */}
      <div className={`${styles.formGroup} ${styles.fullWidth}`}>
        <label>{t('mediaLabel')}</label>
        <div
          className={`${styles.dropZone} ${isDragging ? styles.dragging : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
              uploadImageFile(e.dataTransfer.files[0]);
            }
          }}
          onClick={() => !isUploadingImage && !showEmojiPicker && fileInputRef.current?.click()}
        >
          {isUploadingImage ? (
            <div className={styles.dropZoneContent}>
              <Loader2 size={36} color="var(--salmon)" className="animate-spin" />
              <p>{t('uploading')}</p>
            </div>
          ) : image ? (
            <div className={styles.imagePreviewContainer}>
              {isMediaUrl(image) ? (
                <img
                  src={resolveMediaUrl(image)}
                  alt="Preview"
                  className={styles.imagePreview}
                />
              ) : (
                <span className={styles.emojiPreview}>{image}</span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setImage(null);
                }}
                className={styles.actionDangerBtn}
              >
                <Trash2 size={14} /> {t('clear')}
              </button>
            </div>
          ) : (
            <div className={styles.dropZoneContent}>
              <UploadCloud size={42} color="var(--salmon)" />
              <p>{t('dropHint')}</p>
              <div className={styles.dropZoneDivider}>
                <span>{t('or')}</span>
              </div>
              <button
                type="button"
                className={styles.emojiToggleBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowEmojiPicker((prev) => !prev);
                }}
              >
                <Smile size={16} /> {t('chooseEmoji')}
              </button>
            </div>
          )}

          <input
            type="file"
            ref={fileInputRef}
            style={{ display: 'none' }}
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                uploadImageFile(e.target.files[0]);
              }
            }}
          />
        </div>

        {showEmojiPicker && !image && (
          <div className={styles.emojiPicker}>
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className={styles.emojiBtn}
                onClick={() => {
                  setImage(emoji);
                  setShowEmojiPicker(false);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Multilingual Tabs with completion indicator dots */}
      <div className={`${styles.formGroup} ${styles.fullWidth}`}>
        <div className={styles.langTabs}>
          {LANG_OPTIONS.map((opt) => {
            const filled = Boolean(name[opt.code]?.trim());
            return (
              <button
                key={opt.code}
                type="button"
                className={`${styles.langTab} ${activeLang === opt.code ? styles.active : ''}`}
                onClick={() => setActiveLang(opt.code)}
              >
                <span className={`${styles.langDot} ${filled ? styles.langDotFilled : ''}`} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.formGroup}>
        <label>
          {t('productName')} ({activeLang.toUpperCase()}) {activeLang === 'en' ? '*' : ''}
        </label>
        <input
          type="text"
          value={name[activeLang]}
          onChange={(e) => setName({ ...name, [activeLang]: e.target.value })}
          placeholder={`${t('productName')} (${activeLang.toUpperCase()})`}
        />
      </div>

      <div className={styles.formGroup}>
        <label>
          {t('description')} ({activeLang.toUpperCase()})
        </label>
        <textarea
          value={description[activeLang]}
          onChange={(e) => setDescription({ ...description, [activeLang]: e.target.value })}
          placeholder={`${t('description')} (${activeLang.toUpperCase()})`}
          rows={3}
        />
      </div>

      {/* Category Hierarchy */}
      <div className={styles.formGroup}>
        <label>{t('category')} *</label>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setSubcategory1('');
            setSubcategory2('');
          }}
        >
          <option value="">{t('selectCategory')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name[safeLang] || c.name.en}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.formGroup}>
        <label>{t('subcategory1')} *</label>
        <select
          value={subcategory1}
          onChange={(e) => {
            setSubcategory1(e.target.value);
            setSubcategory2('');
          }}
          disabled={!category}
        >
          <option value="">{t('selectSubcategory')}</option>
          {selectedCatObj?.subcategories?.map((s: any) => (
            <option key={s.id} value={s.id}>
              {s.name[safeLang] || s.name.en}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.formGroup}>
        <label>{t('subcategory2')}</label>
        <select
          value={subcategory2}
          onChange={(e) => setSubcategory2(e.target.value)}
          disabled={!subcategory1 || !selectedSub1Obj?.subcategories}
        >
          <option value="">{t('none')}</option>
          {selectedSub1Obj?.subcategories?.map((s: any) => (
            <option key={s.id} value={s.id}>
              {s.name[safeLang] || s.name.en}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.formGroup}>
        <label>{t('brand')}</label>
        <input
          type="text"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="e.g. L'Oreal"
        />
      </div>

      {/* Pricing & Inventory */}
      <div className={styles.formGroup}>
        <label>{t('priceAmd')} *</label>
        <input
          type="number"
          min="0"
          step="1"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="8500"
        />
      </div>

      <div className={styles.formGroup}>
        <label>{t('discountPrice')}</label>
        <input
          type="number"
          min="0"
          step="1"
          value={discountPrice}
          onChange={(e) => setDiscountPrice(e.target.value)}
          placeholder="e.g. 6900"
        />
      </div>

      <div className={styles.formGroup}>
        <label>{t('quantityStock')}</label>
        <input
          type="number"
          min="0"
          step="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
      </div>

      <div className={styles.formGroup}>
        <label>{t('customId')}</label>
        <input
          type="number"
          min="1"
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder={t('autoGenerated')}
          disabled={!!initialData}
        />
      </div>

      <label className={styles.toggleSwitchRow}>
        <input
          type="checkbox"
          checked={isAvailable}
          onChange={(e) => setIsAvailable(e.target.checked)}
        />
        <span>{t('availableForSale')}</span>
      </label>

      <label className={styles.toggleSwitchRow}>
        <input
          type="checkbox"
          checked={isNew}
          onChange={(e) => setIsNew(e.target.checked)}
        />
        <span>{t('markAsNew')}</span>
      </label>

      <div className={`${styles.formGroup} ${styles.fullWidth}`}>
        <button
          type="submit"
          className={styles.submitBtn}
          disabled={isLoading || isUploadingImage}
        >
          {isLoading
            ? t('saving')
            : initialData
              ? t('updateProduct')
              : t('saveProduct')}
        </button>
      </div>
    </form>
  );
}
