export interface HeroTheme {
  id: string;
  label: string;
  image: string;
  /** Portrait-optimized image displayed exclusively on mobile viewports (<= 768px) */
  mobileImage: string;
  /** CSS object-position to keep portrait focal points (eyes/face) framed on desktop */
  imagePosition: string;
  /** CSS object-position for mobile portrait image framing */
  mobileImagePosition: string;
  /** Adaptive ink tone for transparent glass header & hero card over the desktop photo */
  headerInk: 'dark' | 'light';
  /** Adaptive ink tone for transparent glass header & hero card over the mobile photo */
  mobileHeaderInk: 'dark' | 'light';
  /** Primary accent color replacing --salmon site-wide */
  salmon: string;
  salmonRgb: string;
  /** Deeper shade for gradients & hover states */
  salmonDeep: string;
  salmonDeepRgb: string;
  /** Soft luminous highlight shade for glows, sparkles & dark-backdrop hovers */
  salmonSoft: string;
  salmonSoftRgb: string;
  /** High-contrast editorial text tint (eyebrow, links) */
  salmonInk: string;
  /** Throw-sparkle colors matching this theme */
  sparkleColors: [string, string, string, string];
}

/**
 * Configurable rotation interval (in milliseconds) for the main-page hero
 * background image and its synchronized accent color theme.
 */
export const HERO_ROTATION_INTERVAL_MS = 30_000;

export const HERO_THEME_EVENT = 'onega-hero-theme-change';

const HERO_ASSET_VERSION = 'v=2';

/**
 * Main-page hero themes paired with images in /public/hero_background/.
 * Starts with salmon_default.jpg and cycles every HERO_ROTATION_INTERVAL_MS.
 * Edit colors or order here anytime to customize the main-page theme rotation.
 */
export const HERO_THEMES: HeroTheme[] = [
  {
    id: 'salmon',
    label: 'Soft Salmon',
    image: `/hero_background/salmon_default.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/salmon_default_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 24%',
    mobileImagePosition: 'center 35%',
    headerInk: 'dark',
    mobileHeaderInk: 'dark',
    salmon: '#E87A6A',
    salmonRgb: '232, 122, 106',
    salmonDeep: '#D4655C',
    salmonDeepRgb: '212, 101, 92',
    salmonSoft: '#F5A495',
    salmonSoftRgb: '245, 164, 149',
    salmonInk: '#7A3229',
    sparkleColors: ['#F7D9A8', '#F49D8F', '#FFF7EC', '#E87A6A'],
  },
  {
    id: 'light_red',
    label: 'Crimson Velvet',
    image: `/hero_background/light_red.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_red_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 38%',
    mobileImagePosition: 'center 22%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#C43642',
    salmonRgb: '196, 54, 66',
    salmonDeep: '#9E232E',
    salmonDeepRgb: '158, 35, 46',
    salmonSoft: '#F29BA3',
    salmonSoftRgb: '242, 155, 163',
    salmonInk: '#751620',
    sparkleColors: ['#F8BEC4', '#F29BA3', '#FFF5F6', '#C43642'],
  },
  {
    id: 'magenta',
    label: 'Velvet Rose Magenta',
    image: `/hero_background/magenta.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/magenta_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 26%',
    mobileImagePosition: 'center 26%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#D15B82',
    salmonRgb: '209, 91, 130',
    salmonDeep: '#B44369',
    salmonDeepRgb: '180, 67, 105',
    salmonSoft: '#F2A3BE',
    salmonSoftRgb: '242, 163, 190',
    salmonInk: '#6E1E3E',
    sparkleColors: ['#F7C5D6', '#F2A3BE', '#FFF5F8', '#D15B82'],
  },
  {
    id: 'light_purple',
    label: 'Lavender Iris',
    image: `/hero_background/light_purple.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_purple_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 24%',
    mobileImagePosition: 'center 26%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#8659B8',
    salmonRgb: '134, 89, 184',
    salmonDeep: '#693F99',
    salmonDeepRgb: '105, 63, 153',
    salmonSoft: '#CBB0EB',
    salmonSoftRgb: '203, 176, 235',
    salmonInk: '#4E2A75',
    sparkleColors: ['#DFC9F7', '#CBB0EB', '#FAF5FF', '#8659B8'],
  },
  {
    id: 'light_blue',
    label: 'Azure Lagoon',
    image: `/hero_background/light_blue.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_blue_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 42%',
    mobileImagePosition: 'center 35%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#2B9EB3',
    salmonRgb: '43, 158, 179',
    salmonDeep: '#1C7C91',
    salmonDeepRgb: '28, 124, 145',
    salmonSoft: '#7FD6E6',
    salmonSoftRgb: '127, 214, 230',
    salmonInk: '#125061',
    sparkleColors: ['#B8F0FA', '#7FD6E6', '#F4FEFF', '#2B9EB3'],
  },
  {
    id: 'light_green',
    label: 'Botanical Sage',
    image: `/hero_background/light_green.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_green_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 32%',
    mobileImagePosition: 'center 32%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#4F9A6E',
    salmonRgb: '79, 154, 110',
    salmonDeep: '#3B7D56',
    salmonDeepRgb: '59, 125, 86',
    salmonSoft: '#9FE0B8',
    salmonSoftRgb: '159, 224, 184',
    salmonInk: '#2F6B48',
    sparkleColors: ['#B7E5C6', '#9FE0B8', '#F5FFF8', '#4F9A6E'],
  },
  {
    id: 'light_yellow',
    label: 'Sunlit Amber',
    image: `/hero_background/light_yellow.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_yellow_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 42%',
    mobileImagePosition: 'center 24%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#C9931E',
    salmonRgb: '201, 147, 30',
    salmonDeep: '#A67612',
    salmonDeepRgb: '166, 118, 18',
    salmonSoft: '#F5D678',
    salmonSoftRgb: '245, 214, 120',
    salmonInk: '#6E4C08',
    sparkleColors: ['#FCE597', '#F5D678', '#FFFBF0', '#C9931E'],
  },
  {
    id: 'light_brown',
    label: 'Warm Caramel',
    image: `/hero_background/light_brown.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_brown_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 35%',
    mobileImagePosition: 'center 30%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#B67A4B',
    salmonRgb: '182, 122, 75',
    salmonDeep: '#996136',
    salmonDeepRgb: '153, 97, 54',
    salmonSoft: '#ECC29B',
    salmonSoftRgb: '236, 194, 155',
    salmonInk: '#855029',
    sparkleColors: ['#F2D3B1', '#ECC29B', '#FFF9F2', '#B67A4B'],
  },
  {
    id: 'light_gray',
    label: 'Pearl Slate',
    image: `/hero_background/light_gray.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/light_gray_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 42%',
    mobileImagePosition: 'center 30%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#7E8791',
    salmonRgb: '126, 135, 145',
    salmonDeep: '#636C76',
    salmonDeepRgb: '99, 108, 118',
    salmonSoft: '#CED7E0',
    salmonSoftRgb: '206, 215, 224',
    salmonInk: '#535C66',
    sparkleColors: ['#E6ECF2', '#CED7E0', '#FFFFFF', '#8D97A2'],
  },
  {
    id: 'black',
    label: 'Velvet Obsidian',
    image: `/hero_background/black.jpg?${HERO_ASSET_VERSION}`,
    mobileImage: `/hero_background/black_mobile.jpg?${HERO_ASSET_VERSION}`,
    imagePosition: 'center 26%',
    mobileImagePosition: 'center 24%',
    headerInk: 'light',
    mobileHeaderInk: 'light',
    salmon: '#2F343A',
    salmonRgb: '47, 52, 58',
    salmonDeep: '#1E2226',
    salmonDeepRgb: '30, 34, 38',
    salmonSoft: '#C8D1DB',
    salmonSoftRgb: '200, 209, 219',
    salmonInk: '#24282E',
    sparkleColors: ['#E2E8F0', '#C8D1DB', '#FFFFFF', '#7D8794'],
  },
];

const THEME_CSS_KEYS = [
  '--salmon',
  '--salmon-rgb',
  '--salmon-deep',
  '--salmon-deep-rgb',
  '--salmon-soft',
  '--salmon-soft-rgb',
  '--salmon-ink',
] as const;

type RgbTuple = [number, number, number];

interface ThemeRgbState {
  salmon: RgbTuple;
  salmonDeep: RgbTuple;
  salmonSoft: RgbTuple;
  salmonInk: RgbTuple;
}

function parseHexToRgb(hex: string): RgbTuple {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex([r, g, b]: RgbTuple): string {
  const toHex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToCssTriplet([r, g, b]: RgbTuple): string {
  return `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
}

/** Gamma-corrected sRGB interpolation keeps mid-transition tones luminous instead of muddy */
function lerpRgbPerceptual(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const blend = (c1: number, c2: number) => {
    const l1 = Math.pow(c1 / 255, 2.2);
    const l2 = Math.pow(c2 / 255, 2.2);
    const mixed = l1 + (l2 - l1) * t;
    return Math.pow(Math.max(0, mixed), 1 / 2.2) * 255;
  };
  return [blend(a[0], b[0]), blend(a[1], b[1]), blend(a[2], b[2])];
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function themeToRgbState(theme: HeroTheme): ThemeRgbState {
  return {
    salmon: parseHexToRgb(theme.salmon),
    salmonDeep: parseHexToRgb(theme.salmonDeep),
    salmonSoft: parseHexToRgb(theme.salmonSoft),
    salmonInk: parseHexToRgb(theme.salmonInk),
  };
}

let activeThemeRaf: number | null = null;
let currentRgbState: ThemeRgbState | null = null;

function cancelThemeTransition(): void {
  if (activeThemeRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeThemeRaf);
    activeThemeRaf = null;
  }
}

function writeRgbStateToRoot(state: ThemeRgbState): void {
  const root = document.documentElement.style;
  root.setProperty('--salmon', rgbToHex(state.salmon));
  root.setProperty('--salmon-rgb', rgbToCssTriplet(state.salmon));
  root.setProperty('--salmon-deep', rgbToHex(state.salmonDeep));
  root.setProperty('--salmon-deep-rgb', rgbToCssTriplet(state.salmonDeep));
  root.setProperty('--salmon-soft', rgbToHex(state.salmonSoft));
  root.setProperty('--salmon-soft-rgb', rgbToCssTriplet(state.salmonSoft));
  root.setProperty('--salmon-ink', rgbToHex(state.salmonInk));
  currentRgbState = state;
}

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth <= 900 ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
  );
}

function transitionToThemeColors(theme: HeroTheme, durationMs: number): void {
  cancelThemeTransition();
  const target = themeToRgbState(theme);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const mobile = isMobileViewport();
  // On mobile, stepping root CSS variables across multiple rAF ticks invalidates
  // compositor tiles and fights CSS transitions, causing visible color blinking and
  // frame drops. Apply the target tokens in ONE clean atomic write on mobile so
  // native CSS transitions handle borders/colors/shadows smoothly with zero flicker.
  if (mobile || durationMs <= 0 || prefersReducedMotion || !currentRgbState) {
    writeRgbStateToRoot(target);
    return;
  }

  const effectiveDuration = Math.min(durationMs, 1800);
  const minFrameIntervalMs = 32;

  const startState: ThemeRgbState = {
    salmon: [...currentRgbState.salmon] as RgbTuple,
    salmonDeep: [...currentRgbState.salmonDeep] as RgbTuple,
    salmonSoft: [...currentRgbState.salmonSoft] as RgbTuple,
    salmonInk: [...currentRgbState.salmonInk] as RgbTuple,
  };
  const startTime = performance.now();
  let lastWriteTime = startTime;

  const step = (now: number) => {
    const rawT = Math.min(1, Math.max(0, (now - startTime) / effectiveDuration));

    if (rawT >= 1) {
      activeThemeRaf = null;
      writeRgbStateToRoot(target);
      return;
    }

    if (now - lastWriteTime >= minFrameIntervalMs) {
      lastWriteTime = now;
      const eased = easeInOutSine(rawT);
      writeRgbStateToRoot({
        salmon: lerpRgbPerceptual(startState.salmon, target.salmon, eased),
        salmonDeep: lerpRgbPerceptual(startState.salmonDeep, target.salmonDeep, eased),
        salmonSoft: lerpRgbPerceptual(startState.salmonSoft, target.salmonSoft, eased),
        salmonInk: lerpRgbPerceptual(startState.salmonInk, target.salmonInk, eased),
      });
    }

    activeThemeRaf = requestAnimationFrame(step);
  };

  activeThemeRaf = requestAnimationFrame(step);
}

export function applyMainPageTheme(
  theme: HeroTheme,
  durationMs = 0,
  inkOverride?: 'dark' | 'light',
): void {
  if (typeof document === 'undefined') return;
  const ink = inkOverride ?? theme.headerInk;
  transitionToThemeColors(theme, durationMs);
  document.documentElement.dataset.heroInk = ink;
  window.dispatchEvent(new CustomEvent<'dark' | 'light'>(HERO_THEME_EVENT, { detail: ink }));
}

/**
 * Applies only the theme's accent color variables (used on /products, where the
 * bright video background stays unchanged and header ink remains dark).
 * Pass durationMs > 0 for silky perceptual RGB blending across all gradients,
 * borders, glows, and text tokens.
 */
export function applyColorThemeOnly(theme: HeroTheme, durationMs = 0): void {
  if (typeof document === 'undefined') return;
  transitionToThemeColors(theme, durationMs);
  delete document.documentElement.dataset.heroInk;
  window.dispatchEvent(new CustomEvent<'dark' | 'light'>(HERO_THEME_EVENT, { detail: 'dark' }));
}

export function resetMainPageTheme(): void {
  if (typeof document === 'undefined') return;
  cancelThemeTransition();
  currentRgbState = null;
  const root = document.documentElement.style;
  for (const key of THEME_CSS_KEYS) {
    root.removeProperty(key);
  }
  delete document.documentElement.dataset.heroInk;
  window.dispatchEvent(new CustomEvent<'dark' | 'light'>(HERO_THEME_EVENT, { detail: 'dark' }));
}
