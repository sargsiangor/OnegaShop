import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { ProductRedisService } from './product-redis.service';
import { DiscountService } from '../discount/discount.service';

const RESTOCK_DEDUP_TTL_SECONDS = 24 * 60 * 60; // 24 hours per user per product

@Injectable()
export class ProductService {
  constructor(
    private prisma: PrismaService,
    private productRedis: ProductRedisService,
    private discountService: DiscountService,
  ) {}

  private mapProductLikes<T extends { _count?: { likedBy?: number } }>(product: T) {
    const { _count, ...rest } = product;
    return {
      ...rest,
      likesCount: _count?.likedBy ?? 0,
    };
  }

  async getAllProducts() {
    const products = await this.prisma.product.findMany({
      where: { isAvailable: true },
      include: { _count: { select: { likedBy: true } } },
    });
    return this.discountService.applyDiscountsToProducts(
      products.map((p) => this.mapProductLikes(p)),
    );
  }

  async getProductsByCategory(categoryName: string) {
    const products = await this.prisma.product.findMany({
      where: {
        category: categoryName,
        isAvailable: true,
      },
      include: { _count: { select: { likedBy: true } } },
    });
    return this.discountService.applyDiscountsToProducts(
      products.map((p) => this.mapProductLikes(p)),
    );
  }

  async getProductById(id: number) {
    const product = await this.prisma.product.findFirst({
      where: { id, isAvailable: true },
      include: { _count: { select: { likedBy: true } } },
    });
    return product
      ? this.discountService.applyDiscountsToProduct(this.mapProductLikes(product))
      : null;
  }

  async getBlogs() {
    return this.prisma.blogPost.findMany({
      orderBy: { date: 'desc' },
    });
  }

  async getCollections() {
    const collections = await this.prisma.featuredCollection.findMany({
      include: {
        products: {
          where: { isAvailable: true },
          include: { _count: { select: { likedBy: true } } },
        },
      },
    });
    return Promise.all(
      collections.map(async (col) => ({
        ...col,
        products: await this.discountService.applyDiscountsToProducts(
          col.products.map((p) => this.mapProductLikes(p)),
        ),
      })),
    );
  }

  async toggleLike(productId: number, userId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, isAvailable: true },
      select: {
        id: true,
        likedBy: { where: { id: userId }, select: { id: true } },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    const alreadyLiked = product.likedBy.length > 0;
    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        likedBy: alreadyLiked
          ? { disconnect: { id: userId } }
          : { connect: { id: userId } },
      },
      include: { _count: { select: { likedBy: true } } },
    });

    return {
      liked: !alreadyLiked,
      likesCount: updated._count?.likedBy ?? 0,
    };
  }

  async requestRestock(id: number, userId: string) {
    const existing = await this.prisma.product.findFirst({
      where: { id, isAvailable: true },
    });
    if (!existing) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    const isFirstRequestInWindow = await this.productRedis.claimOnce(
      `restock_req:${userId}:${id}`,
      RESTOCK_DEDUP_TTL_SECONDS,
    );

    if (!isFirstRequestInWindow) {
      return existing;
    }

    return this.prisma.product.update({
      where: { id },
      data: {
        requestsCount: {
          increment: 1,
        },
      },
    });
  }
}
