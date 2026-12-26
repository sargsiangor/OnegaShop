export type DiscountScopeType = 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCTS';
export type DiscountValueType = 'PERCENT' | 'FIXED';
export type DiscountRuleStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED';

export interface DiscountRuleLike {
  id: string;
  name: string;
  scopeType: string;
  categories: string[];
  brands: string[];
  productIds: number[];
  discountType: string;
  value: number;
  roundingStep: number;
  isActive: boolean;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
}

export interface ProductForDiscount {
  id: number;
  price: number;
  discountPrice?: any;
  category?: string | null;
  subcategory1?: string | null;
  subcategory2?: string | null;
  brand?: string | null;
}

export interface AppliedDiscountRuleInfo {
  id: string;
  name: string;
  discountType: string;
  value: number;
}

export interface ResolvedProductPricing {
  /** Effective discountPrice to show on storefront / charge at checkout, or null if none */
  effectiveDiscountPrice: number | null;
  /** Effective active selling price (either effectiveDiscountPrice or product.price) */
  effectivePrice: number;
  /** Raw manual discountPrice stored on Product row (preserved untouched for admin editing) */
  manualDiscountPrice: number | null;
  /** True when a manual discountPrice exists on the product but is >= original price */
  hasInvalidManualDiscount: boolean;
  /** Whether the winning discount came from a manual product override or a campaign rule */
  discountSource: 'MANUAL' | 'RULE' | null;
  /** Details of the winning DiscountRule if discountSource === 'RULE' */
  appliedDiscountRule: AppliedDiscountRuleInfo | null;
  /** All active rules that match this product (helpful for ArmSoft warnings & admin audits) */
  matchingRules: AppliedDiscountRuleInfo[];
}

const CATEGORY_ALIASES: Record<string, string> = {
  fragrance: 'fragrance',
  perfume: 'fragrance',
  perfumes: 'fragrance',
  parfume: 'fragrance',
  parfumes: 'fragrance',
  парфюмерия: 'fragrance',
  օծանելիք: 'fragrance',
  makeup: 'makeup',
  макияж: 'makeup',
  դիմահարդարում: 'makeup',
  care: 'care',
  skincare: 'care',
  уход: 'care',
  'մաշկի խնամք': 'care',
  խնամք: 'care',
  hair: 'hair',
  haircare: 'hair',
  волосы: 'hair',
  'մազերի խնամք': 'hair',
  մազեր: 'hair',
  nails: 'nails',
  ногти: 'nails',
  եղունգներ: 'nails',
  body: 'body',
  тело: 'body',
  մարմին: 'body',
  men: 'men',
  мужчинам: 'men',
  տղամարդկանց: 'men',
};

export function normalizeCategoryToken(raw: string | null | undefined): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return CATEGORY_ALIASES[cleaned] || cleaned;
}

export function normalizeBrandToken(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function toTimestamp(val: Date | string | null | undefined): number | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  const t = d.getTime();
  return Number.isFinite(t) ? t : null;
}

export function getRuleStatus(rule: DiscountRuleLike, now: Date = new Date()): DiscountRuleStatus {
  if (!rule.isActive) return 'PAUSED';
  const nowMs = now.getTime();
  const startMs = toTimestamp(rule.startsAt);
  const endMs = toTimestamp(rule.endsAt);

  if (startMs !== null && nowMs < startMs) return 'SCHEDULED';
  if (endMs !== null && nowMs > endMs) return 'EXPIRED';
  return 'ACTIVE';
}

export function isRuleCurrentlyActive(rule: DiscountRuleLike, now: Date = new Date()): boolean {
  return getRuleStatus(rule, now) === 'ACTIVE';
}

export function doesRuleMatchProduct(
  rule: DiscountRuleLike,
  product: ProductForDiscount,
): boolean {
  const scope = String(rule.scopeType || '').toUpperCase();
  if (scope === 'ALL') return true;

  if (scope === 'PRODUCTS') {
    if (!Array.isArray(rule.productIds) || rule.productIds.length === 0) return false;
    return rule.productIds.includes(product.id);
  }

  if (scope === 'BRAND') {
    if (!Array.isArray(rule.brands) || rule.brands.length === 0) return false;
    const productBrand = normalizeBrandToken(product.brand);
    if (!productBrand) return false;
    return rule.brands.some((b) => normalizeBrandToken(b) === productBrand);
  }

  if (scope === 'CATEGORY') {
    if (!Array.isArray(rule.categories) || rule.categories.length === 0) return false;
    const prodTokens = [
      normalizeCategoryToken(product.category),
      normalizeCategoryToken(product.subcategory1),
      normalizeCategoryToken(product.subcategory2),
    ].filter(Boolean);
    if (prodTokens.length === 0) return false;
    return rule.categories.some((c) => {
      const target = normalizeCategoryToken(c);
      return target !== '' && prodTokens.includes(target);
    });
  }

  return false;
}

/**
 * Computes the discounted AMD price for a single rule against a base retail price.
 * Returns null if the rule produces an invalid or non-discounted price.
 */
export function computeRulePrice(basePrice: number, rule: DiscountRuleLike): number | null {
  if (!Number.isFinite(basePrice) || basePrice <= 1) return null;
  if (!Number.isFinite(rule.value) || rule.value <= 0) return null;

  let raw: number;
  if (String(rule.discountType).toUpperCase() === 'PERCENT') {
    if (rule.value >= 100) return null;
    raw = basePrice * (1 - rule.value / 100);
  } else if (String(rule.discountType).toUpperCase() === 'FIXED') {
    raw = basePrice - rule.value;
  } else {
    return null;
  }

  let computed = Math.round(raw);
  const step = Number(rule.roundingStep) || 0;
  if (step === 100 || step === 500) {
    const rounded = Math.round(raw / step) * step;
    // Only use rounded value if it stays strictly > 0 and strictly < basePrice
    if (rounded > 0 && rounded < basePrice) {
      computed = rounded;
    }
  }

  if (computed <= 0 || computed >= basePrice) {
    return null;
  }
  return computed;
}

/**
 * Resolves the effective selling price for a product given its manual discountPrice
 * and all currently active DiscountRules.
 *
 * Policy:
 * - Never stacks discounts.
 * - Compares any valid manual discountPrice (< price) with all matching active rules
 *   and selects the single lowest valid price (best price for the customer).
 * - Preserves raw manualDiscountPrice separately so admin edits never overwrite it.
 */
export function resolveEffectiveProductPricing(
  product: ProductForDiscount,
  activeRules: DiscountRuleLike[],
  now: Date = new Date(),
): ResolvedProductPricing {
  const basePrice = Number(product.price);
  const rawManual =
    product.discountPrice !== null && product.discountPrice !== undefined
      ? Number(product.discountPrice)
      : null;

  const hasNumericManual = rawManual !== null && Number.isFinite(rawManual) && rawManual > 0;
  const validManual = hasNumericManual && rawManual! < basePrice ? rawManual! : null;
  const hasInvalidManualDiscount = hasNumericManual && rawManual! >= basePrice;

  let bestPrice: number | null = validManual;
  let discountSource: 'MANUAL' | 'RULE' | null = validManual !== null ? 'MANUAL' : null;
  let appliedDiscountRule: AppliedDiscountRuleInfo | null = null;
  const matchingRules: AppliedDiscountRuleInfo[] = [];

  for (const rule of activeRules) {
    if (!isRuleCurrentlyActive(rule, now)) continue;
    if (!doesRuleMatchProduct(rule, product)) continue;

    const ruleInfo: AppliedDiscountRuleInfo = {
      id: rule.id,
      name: rule.name,
      discountType: rule.discountType,
      value: rule.value,
    };
    matchingRules.push(ruleInfo);

    const candidate = computeRulePrice(basePrice, rule);
    if (candidate !== null && (bestPrice === null || candidate < bestPrice)) {
      bestPrice = candidate;
      discountSource = 'RULE';
      appliedDiscountRule = ruleInfo;
    }
  }

  return {
    effectiveDiscountPrice: bestPrice,
    effectivePrice: bestPrice !== null ? bestPrice : basePrice,
    manualDiscountPrice: hasNumericManual ? rawManual : null,
    hasInvalidManualDiscount,
    discountSource,
    appliedDiscountRule,
    matchingRules,
  };
}
