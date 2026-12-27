import { BadRequestException } from '@nestjs/common';
import { OrderService } from './order.service';

describe('OrderService stock reservation', () => {
  it('atomically decrements product stock on checkout and computes server total', async () => {
    const tx: any = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          { id: 61163, price: 14000, discountPrice: 12000, quantity: 3, isAvailable: true },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      order: {
        create: jest.fn().mockResolvedValue({ id: 'ord-1', total: 24000, status: 'PENDING' }),
      },
      orderItem: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const prisma: any = {
      $transaction: jest.fn().mockImplementation((cb) => cb(tx)),
    };

    const service = new OrderService(prisma);
    const order = await service.createOrder('user-1', {
      phone: '+37491000000',
      items: [{ productId: 61163, quantity: 2 }],
    });

    expect(tx.product.updateMany).toHaveBeenCalledWith({
      where: { id: 61163, isAvailable: true, quantity: { gte: 2 } },
      data: { quantity: { decrement: 2 } },
    });
    expect(tx.order.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        phone: '+37491000000',
        total: 24000,
        status: 'PENDING',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
      },
    });
    expect(order.id).toBe('ord-1');
  });

  it('rejects checkout if atomic stock reservation loses a concurrent race', async () => {
    const tx: any = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          { id: 61163, price: 14000, discountPrice: null, quantity: 1, isAvailable: true },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      order: { create: jest.fn() },
      orderItem: { createMany: jest.fn() },
    };

    const prisma: any = {
      $transaction: jest.fn().mockImplementation((cb) => cb(tx)),
    };

    const service = new OrderService(prisma);
    await expect(
      service.createOrder('user-1', {
        phone: '+37491000000',
        items: [{ productId: 61163, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(tx.order.create).not.toHaveBeenCalled();
  });
});
