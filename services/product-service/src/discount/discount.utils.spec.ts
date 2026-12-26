import {
  DiscountRuleLike,
  computeRulePrice,
  doesRuleMatchProduct,
  getRuleStatus,
  resolveEffectiveProductPricing,
} from './discount.utils';

describe('discount.utils', () => {
  const baseRule: DiscountRuleLike = {
    id: 'rule-1',
    name: 'Perfume Sale -20%',
    scopeType: 'CATEGORY',
    categories: ['fragrance'],
    brands: [],
    productIds: [],
    discountType: 'PERCENT',
    value: 20,
    roundingStep: 100,
    isActive: true,
    startsAt: null,
    endsAt: null,
  };

  const samplePerfume = {
    id: 61163,
    price: 24500,
    discountPrice: null,
    category: 'Perfumes',
    subcategory1: 'Eau de Toilette',
    subcategory2: null,
    brand: 'KARL LAGERFELD',
  };

  describe('getRuleStatus', () => {
    it('identifies ACTIVE, PAUSED, SCHEDULED, and EXPIRED states accurately', () => {
      const now = new Date('2026-12-26T12:00:00.000Z');
      expect(getRuleStatus(baseRule, now)).toBe('ACTIVE');
      expect(getRuleStatus({ ...baseRule, isActive: false }, now)).toBe('PAUSED');
      expect(
        getRuleStatus({ ...baseRule, startsAt: '2026-12-27T00:00:00.000Z' }, now),
      ).toBe('SCHEDULED');
      expect(
        getRuleStatus({ ...baseRule, endsAt: '2026-12-25T23:59:59.000Z' }, now),
      ).toBe('EXPIRED');
    });
  });

  describe('doesRuleMatchProduct', () => {
    it('matches ALL, CATEGORY (including aliases), BRAND (case-insensitive), and PRODUCTS', () => {
      expect(doesRuleMatchProduct({ ...baseRule, scopeType: 'ALL' }, samplePerfume)).toBe(true);
      expect(doesRuleMatchProduct(baseRule, samplePerfume)).toBe(true); // 'fragrance' matches 'Perfumes'
      expect(
        doesRuleMatchProduct(
          { ...baseRule, scopeType: 'CATEGORY', categories: ['Օծանելիք'] },
          samplePerfume,
        ),
      ).toBe(true);
      expect(
        doesRuleMatchProduct(
          { ...baseRule, scopeType: 'BRAND', brands: ['karl lagerfeld'] },
          samplePerfume,
        ),
      ).toBe(true);
      expect(
        doesRuleMatchProduct(
          { ...baseRule, scopeType: 'BRAND', brands: ['Versace'] },
          samplePerfume,
        ),
      ).toBe(false);
      expect(
        doesRuleMatchProduct(
          { ...baseRule, scopeType: 'PRODUCTS', productIds: [61163] },
          samplePerfume,
        ),
      ).toBe(true);
      expect(
        doesRuleMatchProduct(
          { ...baseRule, scopeType: 'PRODUCTS', productIds: [99999] },
          samplePerfume,
        ),
      ).toBe(false);
    });
  });

  describe('computeRulePrice', () => {
    it('computes percentage and fixed AMD discounts with exact, 100, and 500 rounding', () => {
      // 24500 * 0.85 = 20825 -> nearest 100 = 20800, nearest 500 = 21000
      expect(computeRulePrice(24500, { ...baseRule, value: 15, roundingStep: 0 })).toBe(20825);
      expect(computeRulePrice(24500, { ...baseRule, value: 15, roundingStep: 100 })).toBe(20800);
      expect(computeRulePrice(24500, { ...baseRule, value: 15, roundingStep: 500 })).toBe(21000);
      expect(
        computeRulePrice(14000, { ...baseRule, discountType: 'FIXED', value: 2500, roundingStep: 0 }),
      ).toBe(11500);
      // Fixed discount >= base price safely returns null (never <= 0)
      expect(
        computeRulePrice(2000, { ...baseRule, discountType: 'FIXED', value: 3000, roundingStep: 0 }),
      ).toBeNull();
    });
  });

  describe('resolveEffectiveProductPricing', () => {
    it('picks the single lowest valid price without double-stacking across rules and manual discounts', () => {
      const brandRule: DiscountRuleLike = {
        ...baseRule,
        id: 'rule-brand',
        name: 'Karl -10%',
        scopeType: 'BRAND',
        brands: ['KARL LAGERFELD'],
        value: 10,
        roundingStep: 0,
      };
      const perfumeRule: DiscountRuleLike = {
        ...baseRule,
        id: 'rule-cat',
        name: 'Perfumes -20%',
        scopeType: 'CATEGORY',
        categories: ['fragrance'],
        value: 20,
        roundingStep: 0,
      };

      // 24500 - 20% = 19600 beats -10% (22050) and manual (21000)
      const res = resolveEffectiveProductPricing(
        { ...samplePerfume, discountPrice: 21000 },
        [brandRule, perfumeRule],
      );
      expect(res.effectiveDiscountPrice).toBe(19600);
      expect(res.effectivePrice).toBe(19600);
      expect(res.manualDiscountPrice).toBe(21000); // untouched raw manual value!
      expect(res.discountSource).toBe('RULE');
      expect(res.appliedDiscountRule?.id).toBe('rule-cat');
      expect(res.matchingRules).toHaveLength(2);

      // When manual discount is cheaper (18000 < 19600), manual wins
      const resManual = resolveEffectiveProductPricing(
        { ...samplePerfume, discountPrice: 18000 },
        [brandRule, perfumeRule],
      );
      expect(resManual.effectiveDiscountPrice).toBe(18000);
      expect(resManual.discountSource).toBe('MANUAL');
      expect(resManual.appliedDiscountRule).toBeNull();
    });

    it('flags invalid manual discount (>= original price) without displaying a higher sale price', () => {
      const res = resolveEffectiveProductPricing(
        { ...samplePerfume, price: 11000, discountPrice: 12000 },
        [],
      );
      expect(res.effectiveDiscountPrice).toBeNull();
      expect(res.effectivePrice).toBe(11000);
      expect(res.manualDiscountPrice).toBe(12000);
      expect(res.hasInvalidManualDiscount).toBe(true);
    });
  });
});
