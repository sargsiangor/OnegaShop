'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import styles from './blog.module.css';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { HERO_THEMES } from '@/config/heroThemes';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export default function BlogPostPage() {
  const params = useParams();
  const id = params?.id as string;
  const { lang } = useLanguage();
  const { themeIndex, selectTheme } = useTheme();

  const [post, setPost] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchPost = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/products/blogs`,
        );
        if (res.ok) {
          const blogs = await res.json();
          const found = blogs.find((b: any) => b.id === id);
          setPost(found || null);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPost();
  }, [id]);

  const blogCopy = (() => {
    switch (lang) {
      case 'arm':
        return { loading: 'Բեռնվում է...', notFound: 'Հրապարակումը չի գտնվել։', gallery: 'Պատկերասրահ' };
      case 'ru':
        return { loading: 'Загрузка...', notFound: 'Публикация не найдена.', gallery: 'Галерея' };
      default:
        return { loading: 'Loading post...', notFound: 'Blog post not found.', gallery: 'Gallery' };
    }
  })();

  if (isLoading) return <div style={{ color: 'var(--foreground)', textAlign: 'center', marginTop: '10rem' }}>{blogCopy.loading}</div>;
  if (!post) return <div style={{ color: 'var(--foreground)', textAlign: 'center', marginTop: '10rem' }}>{blogCopy.notFound}</div>;

  const title = post.title[lang] || post.title.en;
  const subtitle = post.subtitle ? (post.subtitle[lang] || post.subtitle.en) : null;
  const content = post.content[lang] || post.content.en;
  const images = post.images || [];

  const mainImage = images.length > 0 ? images[0] : null;
  const secondaryImages = images.slice(1);
  const showMore = secondaryImages.length > 3;
  const displayedImages = showMore ? secondaryImages.slice(0, 3) : secondaryImages;

  const resolveImg = (url: string) => url.startsWith('/uploads') ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}${url}` : url;

  return (
    <>
      <div className={styles.pageOverlay} />
      <div className={styles.container}>
        <motion.div 
          className={styles.glassCard}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {mainImage && (
            <div className={styles.mainImageContainer}>
              <img src={resolveImg(mainImage)} alt={title} className={styles.mainImage} />
            </div>
          )}

          <div className={styles.header}>
            <div className={styles.headerTopRow}>
              <div className={styles.date}>{new Date(post.date).toLocaleDateString()}</div>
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
            <h1 className={styles.title}>{title}</h1>
            {subtitle && <h3 className={styles.subtitle}>{subtitle}</h3>}
          </div>

          <div className={styles.content}>
            {content}
          </div>

          {secondaryImages.length > 0 && (
            <div>
              <h3 className={styles.galleryHeading}>{blogCopy.gallery}</h3>
              <div className={styles.galleryGrid}>
                {displayedImages.map((img: string, idx: number) => {
                  const isLast = idx === 2 && showMore;
                  return (
                    <div 
                      key={idx} 
                      className={styles.galleryItem} 
                      onClick={() => isLast ? setIsModalOpen(true) : setIsModalOpen(true)}
                    >
                      <img src={resolveImg(img)} alt={`gallery-${idx}`} />
                      {isLast && (
                        <div className={styles.moreOverlay}>
                          +{secondaryImages.length - 3}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsModalOpen(false)}
          >
            <motion.div 
              className={styles.modalContent}
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              onClick={e => e.stopPropagation()}
            >
              <button className={styles.closeBtn} onClick={() => setIsModalOpen(false)}>
                <X size={24} />
              </button>
              
              <h2 style={{ color: 'white', textAlign: 'center' }}>{title} - {blogCopy.gallery}</h2>
              
              {images.map((img: string, idx: number) => (
                <img key={idx} src={resolveImg(img)} alt={`full-${idx}`} className={styles.modalImage} />
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
