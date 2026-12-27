import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  PaymentInitOrder,
  PaymentInitResult,
  PaymentProvider,
  PaymentVerifyContext,
  PaymentVerifyResult,
} from '../payment-provider.interface';

/**
 * Fast Bank Virtual POS (ArCa / Visa / Mastercard) provider scaffold.
 * Strictly reads FASTBANK_API_URL, FASTBANK_USERNAME, and FASTBANK_PASSWORD
 * from product-service's server environment (never exposed to frontend or api-gateway).
 *
 * Once Fast Bank issues the live/sandbox API documentation & credentials,
 * implement `initPayment` (e.g. POST register.do) and `verifyPayment`
 * (e.g. POST getOrderStatusExtended.do) directly in this class without touching
 * PaymentService, PaymentController, or the storefront.
 */
@Injectable()
export class FastbankVposProvider implements PaymentProvider {
  readonly providerName = 'FASTBANK_VPOS';

  private getConfig() {
    const apiUrl = (process.env.FASTBANK_API_URL || '').trim().replace(/\/+$/, '');
    const userName = (process.env.FASTBANK_USERNAME || '').trim();
    const password = (process.env.FASTBANK_PASSWORD || '').trim();
    return { apiUrl, userName, password };
  }

  private assertConfigured() {
    const { apiUrl, userName, password } = this.getConfig();
    if (!apiUrl || !userName || !password) {
      throw new ServiceUnavailableException(
        'Fast Bank vPOS credentials (FASTBANK_API_URL, FASTBANK_USERNAME, FASTBANK_PASSWORD) are not configured yet.',
      );
    }
  }

  async initPayment(_order: PaymentInitOrder): Promise<PaymentInitResult> {
    this.assertConfigured();
    throw new ServiceUnavailableException(
      'Fast Bank vPOS live integration is pending final bank API endpoint specification. Switch PAYMENT_PROVIDER=mock to test locally.',
    );
  }

  async verifyPayment(
    _providerOrderId: string,
    _context?: PaymentVerifyContext,
  ): Promise<PaymentVerifyResult> {
    this.assertConfigured();
    throw new ServiceUnavailableException(
      'Fast Bank vPOS live verification is pending final bank API endpoint specification. Switch PAYMENT_PROVIDER=mock to test locally.',
    );
  }
}
