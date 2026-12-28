'use client';

import React from 'react';
import styles from './AnnieAssistant.module.css';

interface AnnieOrbProps {
  /** 'launcher' = 66px organic morphing AI blob; 'avatar' = 42px chat header blob */
  size?: 'launcher' | 'avatar';
  variant?: 'storefront' | 'admin';
  children?: React.ReactNode;
}

/**
 * Modern Matte-Luminous Organic AI Blob (inspired by soft fluid AI assistants):
 * Gently morphing organic silhouette + airy theme-harmonized cloud gradients
 * without glossy/plastic reflections.
 */
export default function AnnieOrb({
  size = 'launcher',
  variant = 'storefront',
  children,
}: AnnieOrbProps) {
  const isAvatar = size === 'avatar';
  return (
    <span
      className={`${styles.liquidOrb} ${isAvatar ? styles.liquidOrbAvatar : styles.liquidOrbLauncher} ${
        variant === 'admin' ? styles.liquidOrbAdmin : ''
      }`}
    >
      {/* Soft drifting luminous pastel clouds */}
      <span className={styles.plasmaBlob1} aria-hidden="true" />
      <span className={styles.plasmaBlob2} aria-hidden="true" />
      <span className={styles.plasmaBlob3} aria-hidden="true" />
      <span className={styles.plasmaBlob4} aria-hidden="true" />

      {/* Crisp centered foreground icon / name */}
      {children && <span className={styles.orbContent}>{children}</span>}
    </span>
  );
}
