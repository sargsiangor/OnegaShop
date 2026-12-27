import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma.service';
import { ProductRedisService } from '../product/product-redis.service';
import { PaymentProvider } from './payment-provider.interface';
import { MockVposProvider } from './providers/mock-vpos.provider';
import { FastbankVposProvider } from './providers/fastbank-vpos.provider';
import { InitPaymentDto, VerifyPaymentDto } from './dto/payment.dto';

const ABANDONED_ORDER_TIMEOUT_MINUTES = 30;
const DEFAULT_CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // Every 5 minutes
const CLEANUP_LOCK_KEY = 'payment:abandoned_cleanup:lock';
const CLEANUP_LOCK_TTL_SECONDS = 90;

@Injectable()
export class PaymentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentService.name);
  private cleanupInterval: NodeJS.Timeout | null = null;
  private startupTimeout: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mockProvider: MockVposProvider,
    private readonly fastbankProvider: FastbankVposProvider,
    @Optional() private readonly redis?: ProductRedisService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    const configuredInterval = parseInt(
      process.env.PAYMENT_CLEANUP_INTERVAL_MS || String(DEFAULT_CLEANUP_INTERVAL_MS),
      10,
    );
    const intervalMs =
      Number.isFinite(configuredInterval) && configuredInterval >= 30_000
        ? configuredInterval
        : DEFAULT_CLEANUP_INTERVAL_MS;

    // Run once shortly after boot, then periodically every 5 minutes
    this.startupTimeout = setTimeout(() => {
      void this.runScheduledCleanup();
    }, 15_000);
    this.startupTimeout.unref?.();

    this.cleanupInterval = setInterval(() => {
      void this.runScheduledCleanup();
    }, intervalMs);
    this.cleanupInterval.unref?.();

    this.logger.log(
      `PaymentModule initialized (provider=${this.getConfiguredProviderKey()}, abandoned card order cleanup every ${Math.round(intervalMs / 1000)}s, timeout=${ABANDONED_ORDER_TIMEOUT_MINUTES}m)`,
    );
  }

  onModuleDestroy() {
    if (this.startupTimeout) {
      clearTimeout(this.startupTimeout);
      this.startupTimeout = null;
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  getConfiguredProviderKey(): 'mock' | 'fastbank' {
    const raw = (process.env.PAYMENT_PROVIDER || 'mock').trim().toLowerCase();
    if (raw === 'fastbank' || raw === 'fastbank_vpos') {
      return 'fastbank';
    }
    return 'mock';
  }

  private getActiveProvider(): PaymentProvider {
    return this.getConfiguredProviderKey() === 'fastbank'
      ? this.fastbankProvider
      : this.mockProvider;
  }

  private getProviderByName(providerName: string): PaymentProvider {
    if (providerName.toUpperCase() === 'MOCK') {
      return this.mockProvider;
    }
    return this.fastbankProvider;
  }

  private getReturnUrl(): string {
    return (
      (process.env.PAYMENT_RETURN_URL || '').trim() ||
      'http://localhost:3005/checkout/result'
    );
  }

  async initPayment(userId: string, dto: InitPaymentDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.userId !== userId) {
      throw new ForbiddenException('You do not have access to this order');
    }

    if (order.status !== 'PENDING') {
      throw new BadRequestException(`Order cannot be paid because its status is ${order.status}`);
    }

    if (order.paymentMethod !== 'CARD') {
      throw new BadRequestException('Online card payment is only available for CARD orders');
    }

    if (order.paymentStatus === 'PAID') {
      throw new BadRequestException('This order has already been paid');
    }

    const serverAmountAmd = Number(order.total);
    if (!Number.isFinite(serverAmountAmd) || serverAmountAmd <= 0) {
      throw new BadRequestException('Order total must be greater than zero');
    }

    const provider = this.getActiveProvider();
    const initResult = await provider.initPayment({
      id: order.id,
      total: serverAmountAmd,
      currency: 'AMD',
      description: `OnegaShop Order #${order.id.slice(0, 8)}`,
      returnUrl: this.getReturnUrl(),
      language: dto.lang,
    });

    const payment = await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: initResult.provider,
        providerOrderId: initResult.providerOrderId,
        amount: serverAmountAmd,
        currency: 'AMD',
        status: 'PENDING',
        rawResponse: (initResult.rawResponse ?? undefined) as any,
      },
    });

    return {
      paymentId: payment.id,
      orderId: order.id,
      provider: payment.provider,
      providerOrderId: payment.providerOrderId,
      paymentUrl: initResult.paymentUrl,
      amount: serverAmountAmd,
      currency: payment.currency,
    };
  }

  async verifyPayment(userId: string, dto: VerifyPaymentDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerOrderId: dto.providerOrderId },
      include: {
        order: {
          include: {
            items: true,
          },
        },
      },
    });

    if (!payment || !payment.order) {
      throw new NotFoundException('Payment session not found');
    }

    if (payment.order.userId !== userId) {
      throw new ForbiddenException('You do not have access to this payment');
    }

    if (dto.orderId && dto.orderId !== payment.orderId) {
      throw new BadRequestException('Payment session does not match the specified order');
    }

    const expectedTotal = Number(payment.order.total);

    // Idempotency: already verified as PAID
    if (payment.status === 'PAID' && payment.order.paymentStatus === 'PAID') {
      return {
        success: true,
        status: 'PAID',
        orderId: payment.orderId,
        orderStatus: payment.order.status,
        paymentStatus: payment.order.paymentStatus,
        provider: payment.provider,
        providerOrderId: payment.providerOrderId,
        amount: expectedTotal,
        currency: payment.currency,
        alreadyProcessed: true,
      };
    }

    // Idempotency: already finalized as FAILED / CANCELED (never double-release stock)
    if (payment.status === 'FAILED' || payment.order.status === 'CANCELED') {
      return {
        success: false,
        status: 'FAILED',
        orderId: payment.orderId,
        orderStatus: payment.order.status,
        paymentStatus: payment.order.paymentStatus,
        provider: payment.provider,
        providerOrderId: payment.providerOrderId,
        amount: expectedTotal,
        currency: payment.currency,
        alreadyProcessed: true,
      };
    }

    const provider = this.getProviderByName(payment.provider);
    const verification = await provider.verifyPayment(dto.providerOrderId, {
      mockOutcome: payment.provider === 'MOCK' ? dto.mockStatus : undefined,
      expectedAmount: expectedTotal,
    });

    if (verification.status === 'PENDING') {
      return {
        success: false,
        status: 'PENDING',
        orderId: payment.orderId,
        orderStatus: payment.order.status,
        paymentStatus: payment.order.paymentStatus,
        provider: payment.provider,
        providerOrderId: payment.providerOrderId,
        amount: expectedTotal,
        currency: payment.currency,
        message: verification.message || 'Payment is still being processed',
      };
    }

    const amountMatches =
      Number.isFinite(verification.amount) &&
      Math.abs(Number(verification.amount) - expectedTotal) < 0.01;
    const currencyMatches = (verification.currency || '').toUpperCase() === 'AMD';

    if (verification.status === 'PAID' && amountMatches && currencyMatches) {
      return this.prisma.$transaction(async (tx) => {
        const transitioned = await tx.order.updateMany({
          where: { id: payment.orderId, status: 'PENDING' },
          data: {
            status: 'CONFIRMED',
            paymentStatus: 'PAID',
          },
        });

        if (transitioned.count === 0) {
          const currentOrder = await tx.order.findUnique({
            where: { id: payment.orderId },
          });
          if (currentOrder?.paymentStatus === 'PAID') {
            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: 'PAID',
                rawResponse: (verification.rawResponse ?? undefined) as any,
              },
            });
            return {
              success: true,
              status: 'PAID',
              orderId: payment.orderId,
              orderStatus: currentOrder.status,
              paymentStatus: currentOrder.paymentStatus,
              provider: payment.provider,
              providerOrderId: payment.providerOrderId,
              amount: expectedTotal,
              currency: payment.currency,
              alreadyProcessed: true,
            };
          }

          throw new ConflictException(
            `Order ${payment.orderId} is no longer PENDING (current status: ${currentOrder?.status ?? 'UNKNOWN'})`,
          );
        }

        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'PAID',
            rawResponse: (verification.rawResponse ?? undefined) as any,
          },
        });

        return {
          success: true,
          status: 'PAID',
          orderId: payment.orderId,
          orderStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          provider: payment.provider,
          providerOrderId: payment.providerOrderId,
          amount: expectedTotal,
          currency: payment.currency,
        };
      });
    }

    // Payment failed, canceled, or failed amount/currency integrity verification
    const failureReason =
      verification.status === 'PAID' && (!amountMatches || !currencyMatches)
        ? `Payment integrity check failed (expected ${expectedTotal} AMD, received ${verification.amount} ${verification.currency})`
        : verification.message || 'Payment was declined or canceled';

    if (verification.status === 'PAID' && (!amountMatches || !currencyMatches)) {
      this.logger.error(
        `Security alert: Payment ${payment.id} for order ${payment.orderId} reported PAID with mismatched total (${verification.amount} ${verification.currency} vs ${expectedTotal} AMD)`,
      );
    }

    const finalOutcome =
      verification.status === 'CANCELED' ? 'CANCELED' : 'FAILED';

    await this.prisma.$transaction(async (tx) => {
      const transitioned = await tx.order.updateMany({
        where: { id: payment.orderId, status: 'PENDING' },
        data: {
          status: 'CANCELED',
          paymentStatus: 'FAILED',
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'FAILED',
          rawResponse: {
            ...(verification.rawResponse || {}),
            failureReason,
            verifiedOutcome: finalOutcome,
          } as any,
        },
      });

      // Only release reserved stock when THIS transaction transitioned PENDING -> CANCELED
      if (transitioned.count === 1 && payment.order.items?.length) {
        for (const item of payment.order.items) {
          if (item.quantity > 0) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { quantity: { increment: item.quantity } },
            });
          }
        }
      }
    });

    return {
      success: false,
      status: finalOutcome,
      orderId: payment.orderId,
      orderStatus: 'CANCELED',
      paymentStatus: 'FAILED',
      provider: payment.provider,
      providerOrderId: payment.providerOrderId,
      amount: expectedTotal,
      currency: payment.currency,
      message: failureReason,
    };
  }

  private async runScheduledCleanup() {
    const lockToken = crypto.randomBytes(8).toString('hex');
    let acquired = true;

    if (this.redis) {
      try {
        acquired = await this.redis.acquireLock(
          CLEANUP_LOCK_KEY,
          lockToken,
          CLEANUP_LOCK_TTL_SECONDS,
        );
      } catch (err: any) {
        this.logger.warn(`Could not acquire payment cleanup lock: ${err?.message}`);
      }
    }

    if (!acquired) return;

    try {
      const canceledCount = await this.cancelAbandonedCardOrders(
        ABANDONED_ORDER_TIMEOUT_MINUTES,
      );
      if (canceledCount > 0) {
        this.logger.log(
          `Canceled ${canceledCount} abandoned PENDING card order(s) older than ${ABANDONED_ORDER_TIMEOUT_MINUTES} minutes and released reserved stock.`,
        );
      }
    } catch (err: any) {
      this.logger.error(`Abandoned card order cleanup failed: ${err?.message}`);
    } finally {
      if (this.redis) {
        try {
          await this.redis.releaseLock(CLEANUP_LOCK_KEY, lockToken);
        } catch {
          // Ignore lock release errors on transient Redis disconnect
        }
      }
    }
  }

  async cancelAbandonedCardOrders(cutoffMinutes = ABANDONED_ORDER_TIMEOUT_MINUTES): Promise<number> {
    const cutoff = new Date(Date.now() - cutoffMinutes * 60 * 1000);

    const abandonedOrders = await this.prisma.order.findMany({
      where: {
        status: 'PENDING',
        paymentMethod: 'CARD',
        paymentStatus: 'PENDING',
        createdAt: { lt: cutoff },
      },
      include: {
        items: true,
      },
      take: 100,
    });

    let canceledCount = 0;

    for (const order of abandonedOrders) {
      const wasCanceled = await this.prisma.$transaction(async (tx) => {
        const transitioned = await tx.order.updateMany({
          where: {
            id: order.id,
            status: 'PENDING',
            paymentMethod: 'CARD',
            paymentStatus: 'PENDING',
          },
          data: {
            status: 'CANCELED',
            paymentStatus: 'FAILED',
          },
        });

        if (transitioned.count === 0) {
          return false;
        }

        await tx.payment.updateMany({
          where: {
            orderId: order.id,
            status: 'PENDING',
          },
          data: {
            status: 'FAILED',
            rawResponse: {
              reason: 'ABANDONED_TIMEOUT',
              timeoutMinutes: cutoffMinutes,
              canceledAt: new Date().toISOString(),
            } as any,
          },
        });

        // Release reserved stock cleanly (order is no longer PENDING, preserving ArmSoft sync integrity)
        for (const item of order.items || []) {
          if (item.quantity > 0) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { quantity: { increment: item.quantity } },
            });
          }
        }

        return true;
      });

      if (wasCanceled) {
        canceledCount += 1;
      }
    }

    return canceledCount;
  }
}
