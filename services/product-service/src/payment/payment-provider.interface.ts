export interface PaymentInitOrder {
  id: string;
  total: number;
  currency: string;
  description?: string;
  returnUrl: string;
  language?: 'en' | 'ru' | 'arm';
}

export interface PaymentInitResult {
  provider: string;
  providerOrderId: string;
  paymentUrl: string;
  rawResponse?: Record<string, any>;
}

export type VerifiedPaymentOutcome = 'PAID' | 'FAILED' | 'CANCELED' | 'PENDING';

export interface PaymentVerifyContext {
  /** Only honored by MockVposProvider when PAYMENT_PROVIDER=mock */
  mockOutcome?: 'success' | 'fail' | 'cancel';
  expectedAmount?: number;
}

export interface PaymentVerifyResult {
  provider: string;
  providerOrderId: string;
  status: VerifiedPaymentOutcome;
  amount: number;
  currency: string;
  message?: string;
  rawResponse?: Record<string, any>;
}

export interface PaymentProvider {
  readonly providerName: string;
  initPayment(order: PaymentInitOrder): Promise<PaymentInitResult>;
  verifyPayment(
    providerOrderId: string,
    context?: PaymentVerifyContext,
  ): Promise<PaymentVerifyResult>;
}
