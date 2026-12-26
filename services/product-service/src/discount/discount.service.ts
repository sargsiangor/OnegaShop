import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import {
  CreateDiscountRuleDto,
  PreviewDiscountRuleDto,
  UpdateDiscountRuleDto,
} from './dto/discount.dto';
import {
  DiscountRuleLike,
  ProductForDiscount,
  computeRulePrice,
  doesRuleMatchProduct,
  getRuleStatus,
  isRuleCurrentlyActive,
  resolveEffectiveProductPricing,
} from './discount.utils';

@Injectable()
export class DiscountService {
  constructor(private readonly prisma: PrismaService) {}

  private parseOptionalDate(raw: string | null | undefined, fieldLabel: string): Date | null {
    if (raw === null || raw === undefined || raw === '') return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException(`Invalid ${fieldLabel} date`);
    }
    return d;
  }

  private sanitizeRuleFields(dto: {
    scopeType: string;
    categories?: string[];
    brands?: string[];
    productIds?: number[];
    discountType: string;
    value: number;
    roundingStep?: number;
    startsAt?: string | null;
    endsAt?: string | null;
  }) {
    if (dto.discountType === 'PERCENT' && (dto.value < 1 || dto.value > 95)) {
      throw new BadRequestException('Percentage discount must be between 1% and 95%');
    }
    if (dto.discountType === 'FIXED' && dto.value < 1) {
      throw new BadRequestException('Fixed AMD discount must be greater than 0');
    }

    const categories =
      dto.scopeType === 'CATEGORY'
        ? Array.from(new Set((dto.categories || []).map((c) => c.trim()).filter(Boolean)))
        : [];
    const brands =
      dto.scopeType === 'BRAND'
        ? Array.from(new Set((dto.brands || []).map((b) => b.trim()).filter(Boolean)))
        : [];
    const productIds =
      dto.scopeType === 'PRODUCTS'
        ? Array.from(
            new Set(
              (dto.productIds || [])
                .map((id) => Number(id))
                .filter((id) => Number.isInteger(id) && id > 0),
            ),
          )
        : [];

    if (dto.scopeType === 'CATEGORY' && categories.length === 0) {
      throw new BadRequestException('Please select at least one category for a category discount');
    }
    if (dto.scopeType === 'BRAND' && brands.length === 0) {
      throw new BadRequestException('Please select at least one brand for a brand discount');
    }
    if (dto.scopeType === 'PRODUCTS' && productIds.length === 0) {
      throw new BadRequestException('Please select at least one product for a product discount');
    }

    const startsAt = this.parseOptionalDate(dto.startsAt, 'startsAt');
    const endsAt = this.parseOptionalDate(dto.endsAt, 'endsAt');
    if (startsAt && endsAt && endsAt <= startsAt) {
      throw new BadRequestException('End date must be after start date');
    }

    const roundingStep =
      dto.roundingStep === 100 || dto.roundingStep === 500 ? dto.roundingStep : 0;

    return { categories, brands, productIds, roundingStep, startsAt, endsAt };
  }

  async getAllRules(): Promise<DiscountRuleLike[]> {
    return this.prisma.discountRule.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getActiveRules(now: Date = new Date()): Promise<DiscountRuleLike[]> {
    const enabled = await this.prisma.discountRule.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    return enabled.filter((r) => isRuleCurrentlyActive(r, now));
  }

  /**
   * Enriches products with effective discountPrice resolved across manual
   * Product.discountPrice and all active DiscountRules (lowest valid price wins).
   * When includeAdminMeta is true, also returns untouched raw manualDiscountPrice
   * and applied rule metadata for the Admin Console.
   */
  async applyDiscountsToProducts<T extends ProductForDiscount>(
    products: T[],
    options?: { includeAdminMeta?: boolean },
  ): Promise<any[]> {
    if (!products.length) return products;
    const activeRules = await this.getActiveRules();
    const now = new Date();
    const includeAdminMeta = Boolean(options?.includeAdminMeta);

    return products.map((product) => {
      const resolved = resolveEffectiveProductPricing(product, activeRules, now);
      if (!includeAdminMeta) {
        return {
          ...product,
          discountPrice: resolved.effectiveDiscountPrice,
        };
      }
      return {
        ...product,
        discountPrice: resolved.effectiveDiscountPrice,
        manualDiscountPrice: resolved.manualDiscountPrice,
        hasInvalidManualDiscount: resolved.hasInvalidManualDiscount,
        discountSource: resolved.discountSource,
        appliedDiscountRule: resolved.appliedDiscountRule,
      };
    });
  }

  async applyDiscountsToProduct<T extends ProductForDiscount>(
    product: T,
    options?: { includeAdminMeta?: boolean },
  ): Promise<any> {
    const [enriched] = await this.applyDiscountsToProducts([product], options);
    return enriched;
  }

  async listRulesForAdmin() {
    const [rules, products] = await Promise.all([
      this.getAllRules(),
      this.prisma.product.findMany({
        select: {
          id: true,
          price: true,
          discountPrice: true,
          category: true,
          subcategory1: true,
          subcategory2: true,
          brand: true,
        },
      }),
    ]);

    const now = new Date();
    const availableBrands = Array.from(
      new Set(
        products
          .map((p) => (p.brand || '').trim())
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b));

    const availableCategories = Array.from(
      new Set(
        products
          .map((p) => (p.category || '').trim())
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b));

    const enrichedRules = rules.map((rule) => {
      let matchedCount = 0;
      for (const p of products) {
        if (doesRuleMatchProduct(rule, p) && computeRulePrice(p.price, rule) !== null) {
          matchedCount += 1;
        }
      }
      return {
        ...rule,
        status: getRuleStatus(rule, now),
        matchedCount,
      };
    });

    return {
      rules: enrichedRules,
      availableBrands,
      availableCategories,
      totalCatalogProducts: products.length,
    };
  }

  async previewRule(dto: PreviewDiscountRuleDto) {
    if (dto.discountType === 'PERCENT' && (dto.value < 1 || dto.value > 95)) {
      throw new BadRequestException('Percentage discount must be between 1% and 95%');
    }

    const fakeRule: DiscountRuleLike = {
      id: 'preview',
      name: 'Preview',
      scopeType: dto.scopeType,
      categories: (dto.categories || []).map((c) => c.trim()).filter(Boolean),
      brands: (dto.brands || []).map((b) => b.trim()).filter(Boolean),
      productIds: (dto.productIds || []).map(Number).filter((n) => Number.isInteger(n) && n > 0),
      discountType: dto.discountType,
      value: dto.value,
      roundingStep: dto.roundingStep === 100 || dto.roundingStep === 500 ? dto.roundingStep : 0,
      isActive: true,
    };

    const products = await this.prisma.product.findMany({
      select: {
        id: true,
        name: true,
        price: true,
        discountPrice: true,
        category: true,
        subcategory1: true,
        subcategory2: true,
        brand: true,
        image: true,
      },
      orderBy: { id: 'asc' },
    });

    const matched: Array<{
      id: number;
      name: any;
      brand: string | null;
      category: string;
      originalPrice: number;
      newDiscountPrice: number;
      effectivePercent: number;
      hasManualDiscount: boolean;
    }> = [];

    for (const p of products) {
      if (!doesRuleMatchProduct(fakeRule, p)) continue;
      const computed = computeRulePrice(p.price, fakeRule);
      if (computed === null) continue;
      const effectivePercent = Math.max(1, Math.round(((p.price - computed) / p.price) * 100));
      matched.push({
        id: p.id,
        name: p.name,
        brand: p.brand,
        category: p.category,
        originalPrice: p.price,
        newDiscountPrice: computed,
        effectivePercent,
        hasManualDiscount: p.discountPrice !== null && Number(p.discountPrice) > 0,
      });
    }

    return {
      matchedCount: matched.length,
      sampleProducts: matched.slice(0, 6),
    };
  }

  async createRule(dto: CreateDiscountRuleDto) {
    const cleanName = dto.name.trim();
    if (!cleanName) {
      throw new BadRequestException('Campaign name is required');
    }

    const sanitized = this.sanitizeRuleFields(dto);
    return this.prisma.discountRule.create({
      data: {
        name: cleanName,
        scopeType: dto.scopeType,
        categories: sanitized.categories,
        brands: sanitized.brands,
        productIds: sanitized.productIds,
        discountType: dto.discountType,
        value: Math.round(dto.value),
        roundingStep: sanitized.roundingStep,
        isActive: dto.isActive ?? true,
        startsAt: sanitized.startsAt,
        endsAt: sanitized.endsAt,
      },
    });
  }

  async updateRule(id: string, dto: UpdateDiscountRuleDto) {
    const existing = await this.prisma.discountRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Discount rule ${id} not found`);
    }

    const merged = {
      scopeType: dto.scopeType ?? existing.scopeType,
      categories: dto.categories !== undefined ? dto.categories : existing.categories,
      brands: dto.brands !== undefined ? dto.brands : existing.brands,
      productIds: dto.productIds !== undefined ? dto.productIds : existing.productIds,
      discountType: dto.discountType ?? existing.discountType,
      value: dto.value ?? existing.value,
      roundingStep: dto.roundingStep !== undefined ? dto.roundingStep : existing.roundingStep,
      startsAt:
        dto.startsAt !== undefined
          ? dto.startsAt
          : existing.startsAt
            ? existing.startsAt.toISOString()
            : null,
      endsAt:
        dto.endsAt !== undefined
          ? dto.endsAt
          : existing.endsAt
            ? existing.endsAt.toISOString()
            : null,
    };

    const sanitized = this.sanitizeRuleFields(merged);
    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    if (!nextName) {
      throw new BadRequestException('Campaign name is required');
    }

    return this.prisma.discountRule.update({
      where: { id },
      data: {
        name: nextName,
        scopeType: merged.scopeType,
        categories: sanitized.categories,
        brands: sanitized.brands,
        productIds: sanitized.productIds,
        discountType: merged.discountType,
        value: Math.round(merged.value),
        roundingStep: sanitized.roundingStep,
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        startsAt: sanitized.startsAt,
        endsAt: sanitized.endsAt,
      },
    });
  }

  async toggleRule(id: string) {
    const existing = await this.prisma.discountRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Discount rule ${id} not found`);
    }
    return this.prisma.discountRule.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });
  }

  async deleteRule(id: string) {
    const existing = await this.prisma.discountRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Discount rule ${id} not found`);
    }
    await this.prisma.discountRule.delete({ where: { id } });
    return { deleted: true, id };
  }
}
