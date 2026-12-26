import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma.service';
import { ProductRedisService } from '../product/product-redis.service';
import {
  ArmsoftProductSnapshot,
  ArmsoftSqlClient,
  StockQueryPlan,
} from './armsoft-sql.client';
import {
  DiscountRuleLike,
  doesRuleMatchProduct,
  isRuleCurrentlyActive,
} from '../discount/discount.utils';

const SYNC_LOCK_KEY = 'armsoft:sync:lock';
const SYNC_LOCK_TTL_SECONDS = 120;
const MAX_STORED_RUNS = 50;
const MAX_STORED_DIFF_DETAILS = 100;

export interface LocalProductForSync {
  id: number;
  name: any;
  price: number;
  discountPrice: any;
  quantity: number;
  armsoftId: number | null;
  armsoftStock: number | null;
  category?: string | null;
  subcategory1?: string | null;
  subcategory2?: string | null;
  brand?: string | null;
}

export interface PriceChangeDiscountWarning {
  productId: number;
  name: string;
  previousPrice: number;
  nextPrice: number;
  manualDiscountPrice: number | null;
  exceedsNewPrice: boolean;
  activeRuleNames: string[];
  message: string;
}

export interface ProductSyncChange {
  productId: number;
  name: string;
  armsoftId: number;
  previousQuantity: number;
  armsoftStock: number | null;
  pendingReserved: number;
  nextQuantity: number;
  previousPrice: number;
  nextPrice: number;
  discountPreservedWarning?: PriceChangeDiscountWarning;
}

export interface ComputedSyncUpdate {
  productId: number;
  armsoftId: number;
  armsoftStock: number | null;
  nextQuantity: number;
  nextPrice: number;
  changed: boolean;
  priceChangeWarning?: PriceChangeDiscountWarning;
  changeSummary?: ProductSyncChange;
}

export interface ArmsoftSyncOptions {
  trigger: 'manual' | 'scheduled' | 'dry_run';
  dryRun?: boolean;
  syncPrices?: boolean;
}

export interface ArmsoftSyncResult {
  runId: string | null;
  trigger: 'manual' | 'scheduled' | 'dry_run';
  dryRun: boolean;
  status: 'SUCCESS' | 'PARTIAL' | 'OFFLINE' | 'FAILED' | 'SKIPPED';
  offline?: boolean;
  checkedCount: number;
  matchedCount: number;
  updatedCount: number;
  missingCount: number;
  durationMs: number;
  stockPlan?: StockQueryPlan;
  resolvedPriceType?: string | null;
  changes: ProductSyncChange[];
  priceChangeWarnings: PriceChangeDiscountWarning[];
  missingCodes: number[];
  errorMessage?: string;
}

const OFFLINE_ERROR_CODES = new Set([
  'ESOCKET',
  'ETIMEOUT',
  'ECONNREFUSED',
  'ECONNRESET',
  'ECONNCLOSED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EPIPE',
]);

/**
 * Returns true when an error indicates the shop PC / SQL Server is simply offline or powered off.
 * These are treated as normal business-hours closures rather than server errors.
 */
export function isArmsoftOfflineError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || err.originalError?.code || '').toUpperCase();
  if (OFFLINE_ERROR_CODES.has(code)) return true;

  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('failed to connect') ||
    msg.includes('connection lost') ||
    msg.includes('connection is closed') ||
    msg.includes('could not connect') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnrefused') ||
    msg.includes('ehostunreach') ||
    msg.includes('enetunreach') ||
    msg.includes('socket hang up')
  );
}

/**
 * Computes milliseconds until the next clean wall-clock boundary (e.g. 01:00, 02:00, 03:00 for 1h).
 * Adds a tiny 1s cushion when already within 1s of the boundary so timer jitter never double-fires.
 */
export function msUntilNextAlignedTick(nowMs: number, intervalMs: number): number {
  const safeInterval = Math.max(30000, intervalMs);
  const remainder = nowMs % safeInterval;
  const delay = remainder === 0 ? safeInterval : safeInterval - remainder;
  return delay < 1500 ? delay + safeInterval : delay;
}

function extractDisplayName(nameField: any, fallbackId: number): string {
  if (typeof nameField === 'string' && nameField.trim()) return nameField.trim();
  if (nameField && typeof nameField === 'object') {
    const candidate = nameField.en || nameField.arm || nameField.ru;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return `#${fallbackId}`;
}

/**
 * Pure diff calculator so stock reservation, price updates, and discount preservation
 * warnings can be thoroughly unit-tested without touching external databases.
 *
 * Business policy:
 * - ArmSoft holds only the real/original retail price (never website discounts).
 * - When ArmSoft changes a product's original price, NEVER modify or clear `discountPrice`.
 * - Instead, emit a clear warning explaining that the original price changed while the
 *   website discount remained untouched for the admin to review manually.
 */
export function computeProductSyncDiff(
  product: LocalProductForSync,
  snapshot: ArmsoftProductSnapshot,
  pendingReservedQty: number,
  syncPrices: boolean,
  activeDiscountRules: DiscountRuleLike[] = [],
  now: Date = new Date(),
): ComputedSyncUpdate {
  const safeReserved = Math.max(0, Math.floor(pendingReservedQty || 0));

  let nextArmsoftStock = product.armsoftStock;
  let nextQuantity = product.quantity;

  if (snapshot.quantity !== null && Number.isFinite(snapshot.quantity)) {
    nextArmsoftStock = Math.max(0, Math.floor(snapshot.quantity));
    nextQuantity = Math.max(0, nextArmsoftStock - safeReserved);
  }

  let nextPrice = product.price;
  if (
    syncPrices &&
    snapshot.price !== null &&
    Number.isFinite(snapshot.price) &&
    snapshot.price > 0
  ) {
    nextPrice = Math.round(snapshot.price);
  }

  const rawDiscount =
    product.discountPrice !== null && product.discountPrice !== undefined
      ? Number(product.discountPrice)
      : null;
  const manualDiscountPrice =
    rawDiscount !== null && Number.isFinite(rawDiscount) && rawDiscount > 0 ? rawDiscount : null;

  const priceChanged = nextPrice !== product.price;
  const displayName = extractDisplayName(product.name, product.id);

  let priceChangeWarning: PriceChangeDiscountWarning | undefined;
  if (priceChanged) {
    const matchingRuleNames = activeDiscountRules
      .filter((r) => isRuleCurrentlyActive(r, now) && doesRuleMatchProduct(r, product))
      .map((r) => r.name);

    if (manualDiscountPrice !== null || matchingRuleNames.length > 0) {
      const exceedsNewPrice = manualDiscountPrice !== null && manualDiscountPrice >= nextPrice;
      const parts: string[] = [
        `Original price changed in ArmSoft (${product.price.toLocaleString()} -> ${nextPrice.toLocaleString()} AMD),`,
      ];
      if (manualDiscountPrice !== null) {
        parts.push(
          `while the website discount price remained ${manualDiscountPrice.toLocaleString()} AMD${
            exceedsNewPrice ? ' (now >= original price)' : ''
          }.`,
        );
      }
      if (matchingRuleNames.length > 0) {
        parts.push(`Active discount campaign(s) [${matchingRuleNames.join(', ')}] remain unchanged.`);
      }
      parts.push('Please review and update the discount manually if needed.');

      priceChangeWarning = {
        productId: product.id,
        name: displayName,
        previousPrice: product.price,
        nextPrice,
        manualDiscountPrice,
        exceedsNewPrice,
        activeRuleNames: matchingRuleNames,
        message: parts.join(' '),
      };
    }
  }

  const businessDataChanged = nextQuantity !== product.quantity || priceChanged;
  const metadataChanged =
    product.armsoftId !== snapshot.mtId || product.armsoftStock !== nextArmsoftStock;

  return {
    productId: product.id,
    armsoftId: snapshot.mtId,
    armsoftStock: nextArmsoftStock,
    nextQuantity,
    nextPrice,
    changed: businessDataChanged || metadataChanged,
    priceChangeWarning,
    changeSummary: businessDataChanged
      ? {
          productId: product.id,
          name: displayName,
          armsoftId: snapshot.mtId,
          previousQuantity: product.quantity,
          armsoftStock: nextArmsoftStock,
          pendingReserved: safeReserved,
          nextQuantity,
          previousPrice: product.price,
          nextPrice,
          ...(priceChangeWarning ? { discountPreservedWarning: priceChangeWarning } : {}),
        }
      : undefined,
  };
}

@Injectable()
export class ArmsoftSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ArmsoftSyncService.name);
  private schedulerTimer: NodeJS.Timeout | null = null;
  private nextScheduledSyncAt: Date | null = null;
  private isSyncInProgress = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: ProductRedisService,
    private readonly sqlClient: ArmsoftSqlClient,
  ) {}

  onModuleInit() {
    const cfg = this.sqlClient.getConfig();
    if (!cfg.enabled) {
      this.logger.log(
        'ArmSoft automatic background sync is disabled (ARMSOFT_SYNC_ENABLED=false). Manual admin sync remains available once configured.',
      );
      return;
    }
    if (!this.sqlClient.isConfigured()) {
      this.logger.warn(
        'ARMSOFT_SYNC_ENABLED=true but ARMSOFT_DB_HOST/USER/PASSWORD are incomplete. Background sync paused until configured.',
      );
      return;
    }

    const delayMs = cfg.alignToClock
      ? msUntilNextAlignedTick(Date.now(), cfg.syncIntervalMs)
      : cfg.syncIntervalMs;
    const nextAt = new Date(Date.now() + delayMs);

    this.logger.log(
      `Starting ArmSoft read-only background sync scheduler (interval: ${Math.round(cfg.syncIntervalMs / 1000)}s, next run: ${nextAt.toISOString()}, db: ${cfg.database}).`,
    );
    this.scheduleNextTick(delayMs);
  }

  onModuleDestroy() {
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.nextScheduledSyncAt = null;
  }

  private scheduleNextTick(delayMs: number) {
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
    }
    this.nextScheduledSyncAt = new Date(Date.now() + delayMs);
    this.schedulerTimer = setTimeout(async () => {
      try {
        await this.runSync({ trigger: 'scheduled', dryRun: false });
      } catch (err: any) {
        if (isArmsoftOfflineError(err)) {
          this.logger.log('Scheduled ArmSoft sync skipped: shop PC is currently offline.');
        } else {
          this.logger.warn(`Scheduled ArmSoft sync encountered an issue: ${err?.message || err}`);
        }
      } finally {
        const cfg = this.sqlClient.getConfig();
        if (cfg.enabled && this.sqlClient.isConfigured()) {
          const nextDelay = cfg.alignToClock
            ? msUntilNextAlignedTick(Date.now(), cfg.syncIntervalMs)
            : cfg.syncIntervalMs;
          this.scheduleNextTick(nextDelay);
        } else {
          this.nextScheduledSyncAt = null;
        }
      }
    }, delayMs);
    this.schedulerTimer.unref?.();
  }

  async getStatus() {
    const cfg = this.sqlClient.getConfig();
    const configured = this.sqlClient.isConfigured();

    const [recentRuns, lastSuccessfulRun, syncedProductCount, totalProductCount] =
      await Promise.all([
        this.prisma.armsoftSyncRun.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        this.prisma.armsoftSyncRun.findFirst({
          where: {
            status: { in: ['SUCCESS', 'PARTIAL'] },
            trigger: { not: 'dry_run' },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.product.count({ where: { armsoftSyncedAt: { not: null } } }),
        this.prisma.product.count(),
      ]);

    const lastRun = recentRuns[0] || null;

    // Surface the latest unacknowledged price-change discount warnings from the most recent live sync
    const latestWarningRun = recentRuns.find(
      (r) =>
        r.trigger !== 'dry_run' &&
        !(r.details as any)?.warningsDismissed &&
        Array.isArray((r.details as any)?.priceChangeWarnings) &&
        (r.details as any).priceChangeWarnings.length > 0,
    );
    const priceChangeWarnings: PriceChangeDiscountWarning[] = latestWarningRun
      ? ((latestWarningRun.details as any).priceChangeWarnings as PriceChangeDiscountWarning[])
      : [];

    return {
      configured,
      autoSyncEnabled: cfg.enabled,
      syncInProgress: this.isSyncInProgress,
      shopOffline: lastRun?.status === 'OFFLINE',
      nextScheduledSyncAt: this.nextScheduledSyncAt
        ? this.nextScheduledSyncAt.toISOString()
        : null,
      priceChangeWarnings,
      priceChangeWarningsAt: latestWarningRun?.createdAt
        ? new Date(latestWarningRun.createdAt).toISOString()
        : null,
      priceChangeWarningsRunId: latestWarningRun?.id || null,
      config: {
        host: cfg.host || null,
        port: cfg.port,
        database: cfg.database,
        syncIntervalSeconds: Math.round(cfg.syncIntervalMs / 1000),
        alignToClock: cfg.alignToClock,
        syncPrices: cfg.syncPrices,
        priceType: cfg.priceType,
        storageCode: cfg.storageCode,
        stockTableOverride: cfg.stockTableOverride,
        batchSize: cfg.batchSize,
      },
      catalogStats: {
        totalProducts: totalProductCount,
        armsoftLinkedProducts: syncedProductCount,
      },
      lastSuccessfulRun: lastSuccessfulRun || null,
      lastRun,
      recentRuns,
    };
  }

  async getHistory(limit = 25) {
    const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
    return this.prisma.armsoftSyncRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
  }

  async dismissPriceChangeWarnings() {
    const recentRuns = await this.prisma.armsoftSyncRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
    });
    const toUpdate = recentRuns.filter(
      (r) =>
        !(r.details as any)?.warningsDismissed &&
        Array.isArray((r.details as any)?.priceChangeWarnings) &&
        (r.details as any).priceChangeWarnings.length > 0,
    );
    await Promise.all(
      toUpdate.map((r) =>
        this.prisma.armsoftSyncRun.update({
          where: { id: r.id },
          data: {
            details: {
              ...((r.details as Record<string, any>) || {}),
              warningsDismissed: true,
            } as any,
          },
        }),
      ),
    );
    return { dismissedCount: toUpdate.length };
  }

  async testConnection() {
    return this.sqlClient.testConnection();
  }

  async discoverSchema(forceRefresh = true) {
    if (!this.sqlClient.isConfigured()) {
      throw new BadRequestException(
        'ArmSoft SQL Server is not configured yet. Set ARMSOFT_DB_HOST, ARMSOFT_DB_USER, and ARMSOFT_DB_PASSWORD in .env.',
      );
    }
    return this.sqlClient.discoverSchema(forceRefresh);
  }

  async lookupMaterials(query: string, limit = 20) {
    if (!this.sqlClient.isConfigured()) {
      throw new BadRequestException(
        'ArmSoft SQL Server is not configured yet. Set ARMSOFT_DB_HOST, ARMSOFT_DB_USER, and ARMSOFT_DB_PASSWORD in .env.',
      );
    }
    return this.sqlClient.lookupMaterials(query, limit);
  }

  async runSync(options: ArmsoftSyncOptions): Promise<ArmsoftSyncResult> {
    const cfg = this.sqlClient.getConfig();
    const dryRun = Boolean(options.dryRun) || options.trigger === 'dry_run';
    const syncPrices =
      options.syncPrices !== undefined ? Boolean(options.syncPrices) : cfg.syncPrices;
    const trigger = dryRun ? 'dry_run' : options.trigger;
    const startedAt = Date.now();

    if (!this.sqlClient.isConfigured()) {
      throw new BadRequestException(
        'ArmSoft SQL Server is not configured. Add ARMSOFT_DB_HOST, ARMSOFT_DB_USER, and ARMSOFT_DB_PASSWORD to .env and restart product-service.',
      );
    }

    const lockToken = crypto.randomUUID();
    let lockAcquired = false;

    if (!dryRun) {
      lockAcquired = await this.redis.acquireLock(
        SYNC_LOCK_KEY,
        lockToken,
        SYNC_LOCK_TTL_SECONDS,
      );
      if (!lockAcquired) {
        if (options.trigger === 'scheduled') {
          return {
            runId: null,
            trigger,
            dryRun,
            status: 'SKIPPED',
            checkedCount: 0,
            matchedCount: 0,
            updatedCount: 0,
            missingCount: 0,
            durationMs: Date.now() - startedAt,
            changes: [],
            priceChangeWarnings: [],
            missingCodes: [],
            errorMessage: 'Another ArmSoft sync is already running.',
          };
        }
        throw new ConflictException('An ArmSoft sync is already in progress. Please wait a moment.');
      }
    }

    this.isSyncInProgress = true;
    try {
      const [products, pendingOrderItems, activeDiscountRules] = await Promise.all([
        this.prisma.product.findMany({
          select: {
            id: true,
            name: true,
            price: true,
            discountPrice: true,
            quantity: true,
            armsoftId: true,
            armsoftStock: true,
            category: true,
            subcategory1: true,
            subcategory2: true,
            brand: true,
          },
          orderBy: { id: 'asc' },
        }),
        this.prisma.orderItem.groupBy({
          by: ['productId'],
          where: {
            order: { status: 'PENDING' },
          },
          _sum: { quantity: true },
        }),
        this.prisma.discountRule?.findMany
          ? this.prisma.discountRule.findMany({ where: { isActive: true } })
          : Promise.resolve([]),
      ]);

      const pendingQtyMap = new Map<number, number>();
      for (const row of pendingOrderItems) {
        pendingQtyMap.set(row.productId, Number(row._sum?.quantity ?? 0));
      }

      const codes = products.map((p) => String(p.id));
      const { snapshots, stockPlan, resolvedPriceType } =
        await this.sqlClient.fetchStockAndPricesByCodes(codes);

      const updates: ComputedSyncUpdate[] = [];
      const changes: ProductSyncChange[] = [];
      const priceChangeWarnings: PriceChangeDiscountWarning[] = [];
      const matchedIds: number[] = [];
      const missingCodes: number[] = [];
      const now = new Date();

      for (const product of products) {
        const snapshot = snapshots.get(String(product.id));
        if (!snapshot) {
          missingCodes.push(product.id);
          continue;
        }
        matchedIds.push(product.id);

        const pendingQty = pendingQtyMap.get(product.id) ?? 0;
        const computed = computeProductSyncDiff(
          product,
          snapshot,
          pendingQty,
          syncPrices,
          activeDiscountRules,
          now,
        );

        if (computed.changed) {
          updates.push(computed);
        }
        if (computed.changeSummary) {
          changes.push(computed.changeSummary);
        }
        if (computed.priceChangeWarning) {
          priceChangeWarnings.push(computed.priceChangeWarning);
        }
      }

      const syncTimestamp = new Date();
      if (!dryRun && matchedIds.length > 0) {
        // Apply changed rows + stamp armsoftSyncedAt inside a single atomic transaction
        // Note: discountPrice is intentionally NEVER touched by ArmSoft sync
        const txOps: any[] = updates.map((u) =>
          this.prisma.product.update({
            where: { id: u.productId },
            data: {
              quantity: u.nextQuantity,
              price: u.nextPrice,
              armsoftId: u.armsoftId,
              armsoftStock: u.armsoftStock,
              armsoftSyncedAt: syncTimestamp,
            },
          }),
        );

        const updatedIdSet = new Set(updates.map((u) => u.productId));
        const unchangedMatchedIds = matchedIds.filter((id) => !updatedIdSet.has(id));
        if (unchangedMatchedIds.length > 0) {
          txOps.push(
            this.prisma.product.updateMany({
              where: { id: { in: unchangedMatchedIds } },
              data: { armsoftSyncedAt: syncTimestamp },
            }),
          );
        }

        await this.prisma.$transaction(txOps);
      }

      const durationMs = Date.now() - startedAt;
      const status: 'SUCCESS' | 'PARTIAL' =
        stockPlan.strategy === 'unavailable' ? 'PARTIAL' : 'SUCCESS';

      const runRecord = await this.recordSyncRun({
        trigger,
        status,
        checkedCount: products.length,
        matchedCount: matchedIds.length,
        updatedCount: changes.length,
        missingCount: missingCodes.length,
        durationMs,
        errorMessage:
          stockPlan.strategy === 'unavailable' ? stockPlan.note : null,
        details: {
          dryRun,
          syncPrices,
          stockTable: stockPlan.tableName,
          stockStrategy: stockPlan.strategy,
          resolvedPriceType,
          changes: changes.slice(0, MAX_STORED_DIFF_DETAILS),
          priceChangeWarnings: priceChangeWarnings.slice(0, MAX_STORED_DIFF_DETAILS),
          missingCodes: missingCodes.slice(0, MAX_STORED_DIFF_DETAILS),
        },
      });

      this.logger.log(
        `ArmSoft ${trigger} sync ${status}: checked=${products.length}, matched=${matchedIds.length}, updated=${changes.length}, missing=${missingCodes.length}, discountWarnings=${priceChangeWarnings.length} (${durationMs}ms)`,
      );

      if (priceChangeWarnings.length > 0) {
        this.logger.warn(
          `ArmSoft price change warning: ${priceChangeWarnings.length} discounted product(s) had their original price updated while website discounts remained unchanged.`,
        );
      }

      return {
        runId: runRecord?.id ?? null,
        trigger,
        dryRun,
        status,
        checkedCount: products.length,
        matchedCount: matchedIds.length,
        updatedCount: changes.length,
        missingCount: missingCodes.length,
        durationMs,
        stockPlan,
        resolvedPriceType,
        changes,
        priceChangeWarnings,
        missingCodes,
        ...(stockPlan.strategy === 'unavailable' ? { errorMessage: stockPlan.note } : {}),
      };
    } catch (err: any) {
      const durationMs = Date.now() - startedAt;

      // Shop PC shuts down after business hours — treat offline/unreachable cleanly with no error
      if (isArmsoftOfflineError(err)) {
        const offlineMsg =
          'ArmSoft server is currently offline (shop PC is shut down). Sync will resume automatically when it comes back online.';
        this.logger.log(`ArmSoft ${trigger} sync skipped (shop PC offline, ${durationMs}ms).`);

        const offlineRecord = await this.recordSyncRun({
          trigger,
          status: 'OFFLINE',
          checkedCount: 0,
          matchedCount: 0,
          updatedCount: 0,
          missingCount: 0,
          durationMs,
          errorMessage: offlineMsg,
          details: { dryRun, syncPrices, offline: true },
        });

        return {
          runId: offlineRecord?.id ?? null,
          trigger,
          dryRun,
          status: 'OFFLINE',
          offline: true,
          checkedCount: 0,
          matchedCount: 0,
          updatedCount: 0,
          missingCount: 0,
          durationMs,
          changes: [],
          priceChangeWarnings: [],
          missingCodes: [],
          errorMessage: offlineMsg,
        };
      }

      const message = err?.message || 'Unexpected ArmSoft sync error';
      this.logger.error(`ArmSoft ${trigger} sync FAILED (${durationMs}ms): ${message}`);

      await this.recordSyncRun({
        trigger,
        status: 'FAILED',
        checkedCount: 0,
        matchedCount: 0,
        updatedCount: 0,
        missingCount: 0,
        durationMs,
        errorMessage: message,
        details: { dryRun, syncPrices },
      });

      throw err;
    } finally {
      this.isSyncInProgress = false;
      if (lockAcquired) {
        try {
          await this.redis.releaseLock(SYNC_LOCK_KEY, lockToken);
        } catch (err: any) {
          this.logger.warn(`Failed to release ArmSoft sync lock: ${err?.message}`);
        }
      }
    }
  }

  private async recordSyncRun(data: {
    trigger: string;
    status: string;
    checkedCount: number;
    matchedCount: number;
    updatedCount: number;
    missingCount: number;
    durationMs: number;
    errorMessage: string | null;
    details: any;
  }) {
    try {
      const created = await this.prisma.armsoftSyncRun.create({ data });

      // Keep audit table compact (latest MAX_STORED_RUNS runs)
      const oldRuns = await this.prisma.armsoftSyncRun.findMany({
        orderBy: { createdAt: 'desc' },
        skip: MAX_STORED_RUNS,
        select: { id: true },
      });
      if (oldRuns.length > 0) {
        await this.prisma.armsoftSyncRun.deleteMany({
          where: { id: { in: oldRuns.map((r) => r.id) } },
        });
      }
      return created;
    } catch (err: any) {
      this.logger.warn(`Failed to persist ArmsoftSyncRun record: ${err?.message}`);
      return null;
    }
  }
}
