import { ConflictException } from '@nestjs/common';
import {
  ArmsoftSyncService,
  computeProductSyncDiff,
  isArmsoftOfflineError,
  msUntilNextAlignedTick,
  LocalProductForSync,
} from './armsoft-sync.service';
import { ArmsoftProductSnapshot } from './armsoft-sql.client';

describe('ArmsoftSyncService & diff calculation', () => {
  const baseProduct: LocalProductForSync = {
    id: 61163,
    name: { en: 'Karl Lagerfeld Bois D Ambre' },
    price: 14000,
    discountPrice: 12000,
    quantity: 3,
    armsoftId: 101,
    armsoftStock: 3,
  };

  const baseSnapshot: ArmsoftProductSnapshot = {
    mtId: 101,
    code: '61163',
    caption: 'Օծանելիք KARL LAGERFELD',
    captionEn: null,
    captionRu: null,
    unit: '001',
    isShown: true,
    price: 14000,
    currency: 'AMD',
    priceType: '01',
    quantity: 5,
  };

  describe('computeProductSyncDiff', () => {
    it('subtracts pending online order reservations from ArmSoft stock', () => {
      const result = computeProductSyncDiff(baseProduct, baseSnapshot, 2, true);
      expect(result.armsoftStock).toBe(5);
      expect(result.nextQuantity).toBe(3); // 5 - 2 = 3 (matches current quantity 3)
      expect(result.changed).toBe(true); // armsoftStock metadata changed 3 -> 5
      expect(result.changeSummary).toBeUndefined(); // storefront qty/price unchanged
    });

    it('clamps storefront quantity to 0 when pending orders exceed ArmSoft stock', () => {
      const result = computeProductSyncDiff(
        baseProduct,
        { ...baseSnapshot, quantity: 1.8 },
        4,
        true,
      );
      expect(result.armsoftStock).toBe(1);
      expect(result.nextQuantity).toBe(0);
      expect(result.changeSummary?.pendingReserved).toBe(4);
      expect(result.changeSummary?.nextQuantity).toBe(0);
    });

    it('never clears discountPrice when ArmSoft drops price below it, and emits a clear warning', () => {
      const result = computeProductSyncDiff(
        baseProduct,
        { ...baseSnapshot, quantity: 3, price: 11500 },
        0,
        true,
      );
      expect(result.nextPrice).toBe(11500);
      expect(result.priceChangeWarning).toBeDefined();
      expect(result.priceChangeWarning?.manualDiscountPrice).toBe(12000);
      expect(result.priceChangeWarning?.exceedsNewPrice).toBe(true);
      expect(result.priceChangeWarning?.message).toContain('remained 12,000 AMD');
    });

    it('preserves discountPrice and emits an informational warning when ArmSoft raises original price', () => {
      const result = computeProductSyncDiff(
        baseProduct,
        { ...baseSnapshot, quantity: 3, price: 15000 },
        0,
        true,
      );
      expect(result.nextPrice).toBe(15000);
      expect(result.priceChangeWarning).toBeDefined();
      expect(result.priceChangeWarning?.exceedsNewPrice).toBe(false);
      expect(result.priceChangeWarning?.manualDiscountPrice).toBe(12000);
    });

    it('does not update price when syncPrices is false', () => {
      const result = computeProductSyncDiff(
        baseProduct,
        { ...baseSnapshot, quantity: 4, price: 19000 },
        0,
        false,
      );
      expect(result.nextPrice).toBe(14000);
      expect(result.nextQuantity).toBe(4);
    });
  });

  describe('ArmsoftSyncService.runSync', () => {
    const makeMocks = () => {
      const prisma: any = {
        product: {
          findMany: jest.fn().mockResolvedValue([
            baseProduct,
            { ...baseProduct, id: 99999, name: { en: 'Unmatched SKU' }, quantity: 2 },
          ]),
          update: jest.fn().mockImplementation((args) => args),
          updateMany: jest.fn().mockImplementation((args) => args),
        },
        orderItem: {
          groupBy: jest.fn().mockResolvedValue([
            { productId: 61163, _sum: { quantity: 1 } },
          ]),
        },
        armsoftSyncRun: {
          create: jest.fn().mockResolvedValue({ id: 'run-1' }),
          findMany: jest.fn().mockResolvedValue([]),
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        $transaction: jest.fn().mockResolvedValue([]),
      };

      const redis: any = {
        acquireLock: jest.fn().mockResolvedValue(true),
        releaseLock: jest.fn().mockResolvedValue(undefined),
      };

      const sqlClient: any = {
        getConfig: jest.fn().mockReturnValue({
          enabled: false,
          syncPrices: true,
          syncIntervalMs: 180000,
          batchSize: 400,
        }),
        isConfigured: jest.fn().mockReturnValue(true),
        fetchStockAndPricesByCodes: jest.fn().mockResolvedValue({
          snapshots: new Map([
            ['61163', { ...baseSnapshot, quantity: 6, price: 14500 }],
          ]),
          stockPlan: {
            strategy: 'snapshot_sum',
            tableName: 'PARTREMLIST',
            mtIdColumn: 'fMTID',
            qtyColumn: 'fQTY',
            storageColumn: 'fSTORAGE',
            dbcrColumn: null,
            note: 'Using remainder table [dbo].[PARTREMLIST]',
          },
          resolvedPriceType: '01',
        }),
      };

      return { prisma, redis, sqlClient };
    };

    it('performs dry-run without acquiring Redis lock or mutating products', async () => {
      const { prisma, redis, sqlClient } = makeMocks();
      const service = new ArmsoftSyncService(prisma, redis, sqlClient);

      const result = await service.runSync({ trigger: 'dry_run', dryRun: true });

      expect(redis.acquireLock).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(result.status).toBe('SUCCESS');
      expect(result.checkedCount).toBe(2);
      expect(result.matchedCount).toBe(1);
      expect(result.missingCount).toBe(1);
      expect(result.missingCodes).toEqual([99999]);
      expect(result.updatedCount).toBe(1);
      expect(result.changes[0].nextQuantity).toBe(5); // 6 - 1 pending
      expect(result.changes[0].nextPrice).toBe(14500);
      expect(result.priceChangeWarnings).toHaveLength(1);
      expect(result.priceChangeWarnings[0].manualDiscountPrice).toBe(12000);
    });

    it('acquires & releases lock and writes changes transactionally without touching discountPrice', async () => {
      const { prisma, redis, sqlClient } = makeMocks();
      const service = new ArmsoftSyncService(prisma, redis, sqlClient);

      const result = await service.runSync({ trigger: 'manual', dryRun: false });

      expect(redis.acquireLock).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 61163 },
          data: expect.not.objectContaining({ discountPrice: expect.anything() }),
        }),
      );
      expect(redis.releaseLock).toHaveBeenCalledTimes(1);
      expect(result.updatedCount).toBe(1);
      expect(result.priceChangeWarnings).toHaveLength(1);
      expect(result.runId).toBe('run-1');
    });

    it('skips scheduled sync cleanly when lock is held, and throws ConflictException for manual sync', async () => {
      const { prisma, redis, sqlClient } = makeMocks();
      redis.acquireLock.mockResolvedValue(false);
      const service = new ArmsoftSyncService(prisma, redis, sqlClient);

      const scheduled = await service.runSync({ trigger: 'scheduled', dryRun: false });
      expect(scheduled.status).toBe('SKIPPED');

      await expect(
        service.runSync({ trigger: 'manual', dryRun: false }),
      ).rejects.toThrow(ConflictException);
    });

    it('returns OFFLINE cleanly without throwing when the shop PC is powered off', async () => {
      const { prisma, redis, sqlClient } = makeMocks();
      const offlineErr: any = new Error('Failed to connect to 100.89.178.119:1433 - connect ETIMEDOUT');
      offlineErr.code = 'ESOCKET';
      sqlClient.fetchStockAndPricesByCodes.mockRejectedValue(offlineErr);

      const service = new ArmsoftSyncService(prisma, redis, sqlClient);
      const result = await service.runSync({ trigger: 'scheduled', dryRun: false });

      expect(result.status).toBe('OFFLINE');
      expect(result.offline).toBe(true);
      expect(prisma.armsoftSyncRun.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'OFFLINE' }),
        }),
      );
      expect(redis.releaseLock).toHaveBeenCalledTimes(1);
    });
  });

  describe('clock alignment & offline detection helpers', () => {
    it('aligns 1-hour syncs cleanly to top of the hour (e.g. 20:14 -> 21:00)', () => {
      const oneHour = 3600000;
      const t2014 = Date.UTC(2026, 11, 25, 20, 14, 0, 0);
      const delay = msUntilNextAlignedTick(t2014, oneHour);
      expect(new Date(t2014 + delay).toISOString()).toBe('2026-12-25T21:00:00.000Z');
    });

    it('skips to the next full hour if within 1.5s of boundary to avoid double-firing', () => {
      const oneHour = 3600000;
      const justBefore = Date.UTC(2026, 11, 25, 20, 59, 59, 500);
      const delay = msUntilNextAlignedTick(justBefore, oneHour);
      expect(new Date(justBefore + delay).toISOString()).toBe('2026-12-25T22:00:00.000Z');
    });

    it('distinguishes offline network errors from SQL auth/logic errors', () => {
      expect(isArmsoftOfflineError({ code: 'ESOCKET', message: 'connect EHOSTUNREACH' })).toBe(true);
      expect(isArmsoftOfflineError({ code: 'ETIMEOUT', message: 'Timeout' })).toBe(true);
      expect(isArmsoftOfflineError(new Error('Failed to connect to 100.89.178.119:1433'))).toBe(true);
      expect(isArmsoftOfflineError({ code: 'ELOGIN', message: 'Login failed for user' })).toBe(false);
    });
  });
});
