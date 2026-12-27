import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { MockVposProvider } from './providers/mock-vpos.provider';
import { FastbankVposProvider } from './providers/fastbank-vpos.provider';

describe('PaymentService', () => {
  const originalProvider = process.env.PAYMENT_PROVIDER;

  beforeEach(() => {
    process.env.PAYMENT_PROVIDER = 'mock';
  });

  afterAll(() => {
    if (originalProvider === undefined) {
      delete process.env.PAYMENT_PROVIDER;
    } else {
      process.env.PAYMENT_PROVIDER = originalProvider;
    }
  });

  it('initializes a mock vPOS payment for a PENDING CARD order belonging to the user', async () => {
    const prisma: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          userId: 'user-1',
          status: 'PENDING',
          paymentMethod: 'CARD',
          paymentStatus: 'PENDING',
          total: 18500,
          items: [{ productId: 101, quantity: 1 }],
        }),
      },
      payment: {
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'pay-1', ...data }),
        ),
      },
    };

    const mockProvider = new MockVposProvider();
    const service = new PaymentService(prisma, mockProvider, new FastbankVposProvider());

    const result = await service.initPayment('user-1', { orderId: 'order-1', lang: 'arm' });

    expect(result.provider).toBe('MOCK');
    expect(result.providerOrderId).toMatch(/^mock_/);
    expect(result.paymentUrl).toContain('/checkout/mock-bank?');
    expect(result.paymentUrl).toContain('orderId=order-1');
    expect(result.paymentUrl).toContain(`providerOrderId=${result.providerOrderId}`);
    expect(result.amount).toBe(18500);
    expect(prisma.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: 'order-1',
          provider: 'MOCK',
          amount: 18500,
          currency: 'AMD',
          status: 'PENDING',
        }),
      }),
    );
  });

  it('rejects initPayment when order belongs to a different user or is CASH_ON_DELIVERY', async () => {
    const prisma: any = {
      order: {
        findUnique: jest.fn().mockResolvedValueOnce({
          id: 'order-1',
          userId: 'other-user',
          status: 'PENDING',
          paymentMethod: 'CARD',
          paymentStatus: 'PENDING',
          total: 10000,
        }).mockResolvedValueOnce({
          id: 'order-2',
          userId: 'user-1',
          status: 'PENDING',
          paymentMethod: 'CASH_ON_DELIVERY',
          paymentStatus: 'PENDING',
          total: 10000,
        }),
      },
    };

    const service = new PaymentService(
      prisma,
      new MockVposProvider(),
      new FastbankVposProvider(),
    );

    await expect(service.initPayment('user-1', { orderId: 'order-1' })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.initPayment('user-1', { orderId: 'order-2' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('atomically marks Payment PAID and Order CONFIRMED/PAID when verification succeeds and total matches', async () => {
    const mockProvider = new MockVposProvider();
    const init = await mockProvider.initPayment({
      id: 'order-paid',
      total: 24000,
      currency: 'AMD',
      returnUrl: 'http://localhost:3005/checkout/result',
    });

    const tx: any = {
      order: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment: {
        update: jest.fn().mockResolvedValue({ id: 'pay-paid', status: 'PAID' }),
      },
      product: {
        updateMany: jest.fn(),
      },
    };

    const prisma: any = {
      payment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pay-paid',
          orderId: 'order-paid',
          provider: 'MOCK',
          providerOrderId: init.providerOrderId,
          amount: 24000,
          currency: 'AMD',
          status: 'PENDING',
          order: {
            id: 'order-paid',
            userId: 'user-1',
            status: 'PENDING',
            paymentMethod: 'CARD',
            paymentStatus: 'PENDING',
            total: 24000,
            items: [{ productId: 61163, quantity: 2 }],
          },
        }),
      },
      $transaction: jest.fn().mockImplementation((cb) => cb(tx)),
    };

    const service = new PaymentService(prisma, mockProvider, new FastbankVposProvider());
    const result = await service.verifyPayment('user-1', {
      providerOrderId: init.providerOrderId,
      orderId: 'order-paid',
      mockStatus: 'success',
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe('PAID');
    expect(result.orderStatus).toBe('CONFIRMED');
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-paid', status: 'PENDING' },
      data: { status: 'CONFIRMED', paymentStatus: 'PAID' },
    });
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pay-paid' },
        data: expect.objectContaining({ status: 'PAID' }),
      }),
    );
    expect(tx.product.updateMany).not.toHaveBeenCalled();
  });

  it('cancels order and releases reserved stock when payment fails or amount mismatches', async () => {
    const mockProvider = new MockVposProvider();
    // Initialize with mismatched amount (tampered/incorrect amount)
    const init = await mockProvider.initPayment({
      id: 'order-mismatch',
      total: 1000,
      currency: 'AMD',
      returnUrl: 'http://localhost:3005/checkout/result',
    });

    const tx: any = {
      order: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment: {
        update: jest.fn().mockResolvedValue({ id: 'pay-mismatch', status: 'FAILED' }),
      },
      product: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const prisma: any = {
      payment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pay-mismatch',
          orderId: 'order-mismatch',
          provider: 'MOCK',
          providerOrderId: init.providerOrderId,
          amount: 15000,
          currency: 'AMD',
          status: 'PENDING',
          order: {
            id: 'order-mismatch',
            userId: 'user-1',
            status: 'PENDING',
            paymentMethod: 'CARD',
            paymentStatus: 'PENDING',
            total: 15000,
            items: [
              { productId: 61163, quantity: 2 },
              { productId: 61164, quantity: 1 },
            ],
          },
        }),
      },
      $transaction: jest.fn().mockImplementation((cb) => cb(tx)),
    };

    const service = new PaymentService(prisma, mockProvider, new FastbankVposProvider());
    const result = await service.verifyPayment('user-1', {
      providerOrderId: init.providerOrderId,
      mockStatus: 'success',
    });

    expect(result.success).toBe(false);
    expect(result.orderStatus).toBe('CANCELED');
    expect(result.paymentStatus).toBe('FAILED');
    expect(tx.product.updateMany).toHaveBeenCalledTimes(2);
    expect(tx.product.updateMany).toHaveBeenCalledWith({
      where: { id: 61163 },
      data: { quantity: { increment: 2 } },
    });
    expect(tx.product.updateMany).toHaveBeenCalledWith({
      where: { id: 61164 },
      data: { quantity: { increment: 1 } },
    });
  });

  it('cancels abandoned PENDING CARD orders older than 30 minutes and restores stock', async () => {
    const tx: any = {
      order: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      product: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const prisma: any = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'abandoned-1',
            status: 'PENDING',
            paymentMethod: 'CARD',
            paymentStatus: 'PENDING',
            items: [{ productId: 500, quantity: 3 }],
          },
        ]),
      },
      $transaction: jest.fn().mockImplementation((cb) => cb(tx)),
    };

    const service = new PaymentService(
      prisma,
      new MockVposProvider(),
      new FastbankVposProvider(),
    );

    const canceled = await service.cancelAbandonedCardOrders(30);

    expect(canceled).toBe(1);
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'abandoned-1',
        status: 'PENDING',
        paymentMethod: 'CARD',
        paymentStatus: 'PENDING',
      },
      data: {
        status: 'CANCELED',
        paymentStatus: 'FAILED',
      },
    });
    expect(tx.product.updateMany).toHaveBeenCalledWith({
      where: { id: 500 },
      data: { quantity: { increment: 3 } },
    });
  });
});
