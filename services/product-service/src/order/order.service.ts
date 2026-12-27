import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateOrderDto } from './dto/order.dto';
import { resolveEffectiveProductPricing } from '../discount/discount.utils';

@Injectable()
export class OrderService {
  constructor(private prisma: PrismaService) {}

  async createOrder(userId: string, data: CreateOrderDto) {
    const { items, phone, deliveryAddress, paymentMethod } = data;
    const resolvedPaymentMethod =
      paymentMethod === 'CARD' ? 'CARD' : 'CASH_ON_DELIVERY';

    if (!items || !items.length) {
      throw new BadRequestException('Order must contain at least one item');
    }

    const trimmedPhone = phone?.trim();
    if (!trimmedPhone) {
      throw new BadRequestException('Phone number is required');
    }
    const trimmedAddress = deliveryAddress?.trim() || null;

    // Deduplicate productIds and sum quantities
    const quantityByProductId = new Map<number, number>();
    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException(`Invalid quantity for product ${item.productId}`);
      }
      quantityByProductId.set(
        item.productId,
        (quantityByProductId.get(item.productId) || 0) + item.quantity,
      );
    }

    const productIds = Array.from(quantityByProductId.keys());

    return this.prisma.$transaction(async (tx) => {
      const [products, activeDiscountRules] = await Promise.all([
        tx.product.findMany({
          where: { id: { in: productIds } },
        }),
        tx.discountRule?.findMany
          ? tx.discountRule.findMany({ where: { isActive: true } })
          : Promise.resolve([]),
      ]);

      const now = new Date();
      const productMap = new Map(products.map((p) => [p.id, p]));

      let serverTotal = 0;
      const orderItemsPrepared: Array<{
        productId: number;
        quantity: number;
        price: number;
      }> = [];

      for (const [productId, quantity] of quantityByProductId.entries()) {
        const product = productMap.get(productId);
        if (!product) {
          throw new BadRequestException(`Product ${productId} not found`);
        }
        if (!product.isAvailable) {
          throw new BadRequestException(`Product ${productId} is currently unavailable`);
        }
        const reserved = await tx.product.updateMany({
          where: {
            id: product.id,
            isAvailable: true,
            quantity: { gte: quantity },
          },
          data: {
            quantity: { decrement: quantity },
          },
        });

        if (reserved.count === 0) {
          throw new BadRequestException(`Insufficient stock for product ${productId}`);
        }

        const resolvedPricing = resolveEffectiveProductPricing(
          product,
          activeDiscountRules,
          now,
        );
        const activePrice = resolvedPricing.effectivePrice;

        serverTotal += activePrice * quantity;
        orderItemsPrepared.push({
          productId: product.id,
          quantity,
          price: activePrice,
        });
      }

      const order = await tx.order.create({
        data: {
          userId,
          phone: trimmedPhone,
          ...(trimmedAddress ? { deliveryAddress: trimmedAddress } : {}),
          total: serverTotal,
          status: 'PENDING',
          paymentMethod: resolvedPaymentMethod,
          paymentStatus: 'PENDING',
        },
      });

      await tx.orderItem.createMany({
        data: orderItemsPrepared.map((item) => ({
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
        })),
      });

      return order;
    });
  }

  async getUserOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        payments: {
          select: {
            id: true,
            provider: true,
            status: true,
            amount: true,
            currency: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
