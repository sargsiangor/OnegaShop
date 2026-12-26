'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  HERO_THEMES,
  HERO_ROTATION_INTERVAL_MS,
  HeroTheme,
  applyColorThemeOnly,
  applyMainPageTheme,
} from '@/config/heroThemes';

const STORAGE_THEME_KEY = 'onega_theme_id';
const STORAGE_LOCKED_KEY = 'onega_theme_locked';

interface ThemeContextValue {
  themeIndex: number;
  activeTheme: HeroTheme;
  activeHeroInk: 'dark' | 'light';
  isMobileHero: boolean;
  isThemeLocked: boolean;
  selectTheme: (index: number) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeIndex: 0,
  activeTheme: HERO_THEMES[0],
  activeHeroInk: HERO_THEMES[0].headerInk,
  isMobileHero: false,
  isThemeLocked: false,
  selectTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [themeIndex, setThemeIndex] = useState(0);
  const [isThemeLocked, setIsThemeLocked] = useState(false);
  const [isMobileHero, setIsMobileHero] = useState(false);

  const hasMountedRef = useRef(false);
  const transitionDurationRef = useRef(0);
  const lastPathnameRef = useRef<string | null>(null);

  // Track mobile breakpoint (<= 768px) to match <source media="(max-width: 768px)" />
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 768px)');
    const sync = () => setIsMobileHero(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Hydrate previously selected theme from sessionStorage so navigating pages keeps your color
  useEffect(() => {
    try {
      const savedId = window.sessionStorage.getItem(STORAGE_THEME_KEY);
      const savedLocked = window.sessionStorage.getItem(STORAGE_LOCKED_KEY) === '1';
      if (savedId) {
        const idx = HERO_THEMES.findIndex((t) => t.id === savedId);
        if (idx >= 0) {
          transitionDurationRef.current = 0;
          setThemeIndex(idx);
        }
      }
      if (savedLocked) {
        setIsThemeLocked(true);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const activeTheme = HERO_THEMES[themeIndex] || HERO_THEMES[0];
  const activeHeroInk: 'dark' | 'light' = isMobileHero
    ? activeTheme.mobileHeaderInk
    : activeTheme.headerInk;

  // Apply site-wide CSS accent variables; also toggle adaptive hero ink on /
  useEffect(() => {
    const isRouteChangeOnly =
      lastPathnameRef.current !== null && lastPathnameRef.current !== pathname;
    lastPathnameRef.current = pathname;

    const duration =
      !hasMountedRef.current || isRouteChangeOnly ? 0 : transitionDurationRef.current;
    hasMountedRef.current = true;
    transitionDurationRef.current = 0;

    if (pathname === '/') {
      applyMainPageTheme(activeTheme, duration, activeHeroInk);
    } else {
      applyColorThemeOnly(activeTheme, duration);
    }

    try {
      window.sessionStorage.setItem(STORAGE_THEME_KEY, activeTheme.id);
    } catch {
      // Ignore storage restrictions
    }
  }, [activeTheme, activeHeroInk, pathname]);

  // Smooth auto-rotation every 30s across the whole website until the user picks a color
  useEffect(() => {
    if (isThemeLocked) return;
    const timer = setInterval(() => {
      transitionDurationRef.current = 2200;
      setThemeIndex((prev) => (prev + 1) % HERO_THEMES.length);
    }, HERO_ROTATION_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isThemeLocked, themeIndex]);

  const selectTheme = useCallback((idx: number) => {
    const safeIdx = ((idx % HERO_THEMES.length) + HERO_THEMES.length) % HERO_THEMES.length;
    transitionDurationRef.current = 900;
    setThemeIndex(safeIdx);
    setIsThemeLocked(true);
    try {
      window.sessionStorage.setItem(STORAGE_THEME_KEY, HERO_THEMES[safeIdx].id);
      window.sessionStorage.setItem(STORAGE_LOCKED_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{ themeIndex, activeTheme, activeHeroInk, isMobileHero, isThemeLocked, selectTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
