import { Injectable, Logger, Optional } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  PaymentInitOrder,
  PaymentInitResult,
  PaymentProvider,
  PaymentVerifyContext,
  PaymentVerifyResult,
  VerifiedPaymentOutcome,
} from '../payment-provider.interface';
import { ProductRedisService } from '../../product/product-redis.service';

interface MockSessionRecord {
  orderId: string;
  amount: number;
  currency: string;
  createdAt: string;
}

const MOCK_SESSION_TTL_SECONDS = 3600;
const MOCK_SESSION_PREFIX = 'payment:mock:session:';

/**
 * Local simulated vPOS provider used when PAYMENT_PROVIDER=mock.
 * Redirects the browser to /checkout/mock-bank so developers and QA can
 * test Success, Fail, and Cancel flows end-to-end without live bank credentials.
 */
@Injectable()
export class MockVposProvider implements PaymentProvider {
  readonly providerName = 'MOCK';
  private readonly logger = new Logger(MockVposProvider.name);
  private readonly memorySessions = new Map<string, MockSessionRecord>();

  constructor(@Optional() private readonly redis?: ProductRedisService) {}

  async initPayment(order: PaymentInitOrder): Promise<PaymentInitResult> {
    const providerOrderId = `mock_${crypto.randomBytes(12).toString('hex')}`;
    const record: MockSessionRecord = {
      orderId: order.id,
      amount: order.total,
      currency: order.currency || 'AMD',
      createdAt: new Date().toISOString(),
    };

    this.memorySessions.set(providerOrderId, record);
    try {
      await this.redis?.setJson(
        `${MOCK_SESSION_PREFIX}${providerOrderId}`,
        record,
        MOCK_SESSION_TTL_SECONDS,
      );
    } catch (err: any) {
      this.logger.warn(`Failed to cache mock payment session in Redis: ${err?.message}`);
    }

    const params = new URLSearchParams({
      orderId: order.id,
      providerOrderId,
      amount: String(order.total),
      currency: record.currency,
    });
    if (order.language) {
      params.set('lang', order.language);
    }

    const paymentUrl = `/checkout/mock-bank?${params.toString()}`;

    return {
      provider: this.providerName,
      providerOrderId,
      paymentUrl,
      rawResponse: {
        mode: 'mock',
        simulated: true,
        returnUrl: order.returnUrl,
        createdAt: record.createdAt,
      },
    };
  }

  async verifyPayment(
    providerOrderId: string,
    context?: PaymentVerifyContext,
  ): Promise<PaymentVerifyResult> {
    let record: MockSessionRecord | null = this.memorySessions.get(providerOrderId) ?? null;

    if (!record && this.redis) {
      try {
        record = await this.redis.getJson<MockSessionRecord>(
          `${MOCK_SESSION_PREFIX}${providerOrderId}`,
        );
      } catch (err: any) {
        this.logger.warn(`Failed to read mock payment session from Redis: ${err?.message}`);
      }
    }

    const resolvedAmount =
      record?.amount ??
      (typeof context?.expectedAmount === 'number' && providerOrderId.startsWith('mock_')
        ? context.expectedAmount
        : 0);
    const resolvedCurrency = record?.currency || 'AMD';

    if (!record && !providerOrderId.startsWith('mock_')) {
      return {
        provider: this.providerName,
        providerOrderId,
        status: 'FAILED',
        amount: 0,
        currency: resolvedCurrency,
        message: 'Mock payment session not found',
        rawResponse: {
          mode: 'mock',
          simulated: true,
          error: 'SESSION_NOT_FOUND',
          verifiedAt: new Date().toISOString(),
        },
      };
    }

    let status: VerifiedPaymentOutcome = 'FAILED';
    let message = 'Simulated bank payment declined';

    if (context?.mockOutcome === 'success') {
      status = 'PAID';
      message = 'Simulated bank payment approved';
    } else if (context?.mockOutcome === 'cancel') {
      status = 'CANCELED';
      message = 'Simulated bank payment canceled by cardholder';
    } else {
      status = 'FAILED';
      message = 'Simulated bank payment failed';
    }

    return {
      provider: this.providerName,
      providerOrderId,
      status,
      amount: resolvedAmount,
      currency: resolvedCurrency,
      message,
      rawResponse: {
        mode: 'mock',
        simulated: true,
        outcome: context?.mockOutcome || 'fail',
        orderId: record?.orderId ?? null,
        amount: resolvedAmount,
        currency: resolvedCurrency,
        verifiedAt: new Date().toISOString(),
      },
    };
  }
}
