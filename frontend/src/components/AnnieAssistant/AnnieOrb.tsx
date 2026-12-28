'use client';

import React from 'react';
import styles from './AnnieAssistant.module.css';

interface AnnieOrbProps {
  /** 'launcher' = 64px orb with icon + name; 'avatar' = 42px chat header orb */
  size?: 'launcher' | 'avatar';
  /** Visual accent tweak for Admin Ops */
  variant?: 'storefront' | 'admin';
  children?: React.ReactNode;
}

/**
 * 3D Liquid-Glass AI Plasma Orb:
 * Uses 4 independently drifting soft radial plasma clouds on prime-ratio orbits
 * + top-left glass specular reflection + opposite Fresnel caustic refraction.
 * Avoids flat spinning conic-gradient wheels and muddy color intersections.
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
      {/* 4 organic drifting plasma clouds (prime-ratio durations -> non-repeating fluid motion) */}
      <span className={styles.plasmaBlob1} aria-hidden="true" />
      <span className={styles.plasmaBlob2} aria-hidden="true" />
      <span className={styles.plasmaBlob3} aria-hidden="true" />
      <span className={styles.plasmaBlob4} aria-hidden="true" />

      {/* 3D crystal glass lighting: specular highlight + Fresnel rim + caustic bounce */}
      <span className={styles.orbSpecular} aria-hidden="true" />
      <span className={styles.orbFresnel} aria-hidden="true" />

      {/* Crisp foreground content (icon / Annie label) */}
      {children && <span className={styles.orbContent}>{children}</span>}
    </span>
  );
}
