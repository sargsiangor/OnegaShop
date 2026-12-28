import { ForbiddenException, HttpException, NotFoundException } from '@nestjs/common';
import {
  StorefrontAiService,
  isClearlyOffTopicForBeautyStore,
} from './storefront-ai.service';
import { AdminAiService } from './admin-ai.service';

describe('Annie AI Agents (Storefront & Admin Security)', () => {
  describe('StorefrontAiService', () => {
    it('searches catalog read-only and extracts structured Product Cards from [[products:...]] marker', async () => {
      const gemini: any = {
        generateWithTools: jest
          .fn()
          .mockResolvedValueOnce({
            text: '',
            functionCalls: [{ name: 'search_catalog', args: { query: 'Lattafa', maxPrice: 20000 } }],
            rawParts: [{ functionCall: { name: 'search_catalog', args: { query: 'Lattafa', maxPrice: 20000 } } }],
          })
          .mockResolvedValueOnce({
            text: 'I recommend **Lattafa Khamrah** — currently on sale for 14,500 AMD! [[products:61163]]',
            functionCalls: [],
            rawParts: [{ text: 'I recommend **Lattafa Khamrah** — currently on sale for 14,500 AMD! [[products:61163]]' }],
          }),
        groundedBeautySearch: jest.fn(),
      };

      const productService: any = {
        getAllProducts: jest.fn().mockResolvedValue([
          {
            id: 61163,
            name: { en: 'Lattafa Khamrah', ru: 'Lattafa Khamrah', arm: 'Lattafa Khamrah' },
            price: 18000,
            discountPrice: 14500,
            quantity: 4,
            isAvailable: true,
            category: 'perfumes',
            subcategory1: 'unisex',
            brand: 'LATTAFA',
            image: '/uploads/khamrah.jpg',
          },
        ]),
      };

      const service = new StorefrontAiService(
        gemini,
        productService,
        {} as any,
        {} as any,
      );

      const res = await service.chat({ message: 'Any Lattafa under 20000 AMD?', lang: 'en' });

      expect(res.reply).toBe('I recommend **Lattafa Khamrah** — currently on sale for 14,500 AMD!');
      expect(res.reply).not.toContain('[[products:');
      expect(res.recommendedProducts).toHaveLength(1);
      expect(res.recommendedProducts[0].id).toBe(61163);
      expect(res.recommendedProducts[0].discountPrice).toBe(14500);
      expect(res.usedWebSearch).toBe(false);
    });

    it('blocks requests gracefully when daily storefront budget is exceeded', async () => {
      const gemini: any = { generateWithTools: jest.fn() };
      const redis: any = { incrWithTtl: jest.fn().mockResolvedValue(5000) };

      const service = new StorefrontAiService(
        gemini,
        {} as any,
        {} as any,
        {} as any,
        redis,
      );

      const res = await service.chat({ message: 'Hi Annie', lang: 'en' });
      expect(res.budgetExceeded).toBe(true);
      expect(gemini.generateWithTools).not.toHaveBeenCalled();
    });

    it('redirects clearly off-topic queries with 0 Gemini tokens while allowing beauty queries', async () => {
      expect(isClearlyOffTopicForBeautyStore('what is the best way to lose belly fat?')).toBe(true);
      expect(isClearlyOffTopicForBeautyStore('Write me a Python script to sort an array')).toBe(true);
      expect(isClearlyOffTopicForBeautyStore('Ինչպես նիհարել և հեռացնել փորի ճարպը')).toBe(true);
      expect(isClearlyOffTopicForBeautyStore('Как быстро похудеть и убрать живот?')).toBe(true);
      // Beauty & store questions MUST NOT be blocked
      expect(isClearlyOffTopicForBeautyStore('Recommend a sweet vanilla perfume under 20000 AMD')).toBe(false);
      expect(isClearlyOffTopicForBeautyStore('What cream helps dry sensitive skin?')).toBe(false);

      const gemini: any = { generateWithTools: jest.fn() };
      const service = new StorefrontAiService(gemini, {} as any, {} as any, {} as any);

      const res = await service.chat({
        message: 'what is the best way to lose belly fat?',
        lang: 'en',
      });

      expect(res.offTopicRedirect).toBe(true);
      expect(gemini.generateWithTools).not.toHaveBeenCalled();
      expect(res.reply).toContain('OnegaShop');
    });

    it('compresses older turns into rolling shopper memory once history exceeds 8 messages', async () => {
      const gemini: any = {
        compressShopperMemory: jest
          .fn()
          .mockResolvedValue('Customer wants a gift perfume for mom under 20,000 AMD; dislikes vanilla.'),
        generateWithTools: jest.fn().mockResolvedValue({
          text: 'Based on your preferences, I suggest a fresh floral scent!',
          functionCalls: [],
          rawParts: [{ text: 'Based on your preferences, I suggest a fresh floral scent!' }],
        }),
      };

      const longHistory = Array.from({ length: 10 }, (_, idx) => ({
        role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
        text: `Turn message #${idx + 1}`,
      }));

      const service = new StorefrontAiService(gemini, {} as any, {} as any, {} as any);
      const res = await service.chat({
        message: 'Show me one more floral option',
        history: longHistory,
        lang: 'en',
      });

      expect(gemini.compressShopperMemory).toHaveBeenCalledWith(
        undefined,
        longHistory.slice(0, 4),
      );
      expect(res.compressedTurnsCount).toBe(4);
      expect(res.conversationSummary).toContain('20,000 AMD');
      // Only recent 6 history turns + 1 current user turn = 7 contents passed to Gemini
      const callArg = gemini.generateWithTools.mock.calls[0][0];
      expect(callArg.contents).toHaveLength(7);
      expect(callArg.systemInstruction).toContain('<shopper_memory>');
    });
  });

  describe('AdminAiService 2-Tier Confirmation & Security', () => {
    const origPin = process.env.ADMIN_AI_PIN;
    const origHash = process.env.ADMIN_AI_PIN_HASH;

    beforeEach(() => {
      delete process.env.ADMIN_AI_PIN_HASH;
      process.env.ADMIN_AI_PIN = '246810';
    });

    afterAll(() => {
      if (origPin === undefined) delete process.env.ADMIN_AI_PIN;
      else process.env.ADMIN_AI_PIN = origPin;
      if (origHash === undefined) delete process.env.ADMIN_AI_PIN_HASH;
      else process.env.ADMIN_AI_PIN_HASH = origHash;
    });

    function createHarness() {
      const auditLogs: any[] = [];
      const prisma: any = {
        product: {
          findUnique: jest.fn().mockResolvedValue({
            id: 101,
            name: { en: 'Velvet Rose', ru: 'Velvet Rose', arm: 'Velvet Rose' },
            price: 15000,
            discountPrice: null,
            quantity: 5,
            category: 'perfumes',
            subcategory1: 'women',
            brand: 'Onega',
            isAvailable: true,
            isNew: false,
          }),
        },
        aiAuditLog: {
          create: jest.fn().mockImplementation(({ data }) => {
            auditLogs.push(data);
            return Promise.resolve({ id: `log-${auditLogs.length}`, ...data });
          }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({ password: null, role: 'ADMIN' }),
        },
      };

      const adminService: any = {
        updateProduct: jest.fn().mockResolvedValue({ id: 101, price: 16500 }),
        deleteProduct: jest.fn().mockResolvedValue({ success: true }),
      };

      const backupService: any = {
        restoreBackup: jest.fn().mockResolvedValue({
          restoredFrom: 'onegashop_20261228_100500.sql.gz',
          preRestoreBackup: { filename: 'onegashop_pre_restore_20261228_150000.sql.gz' },
        }),
      };

      const gemini: any = {
        isConfigured: () => true,
        getModel: () => 'gemini-2.5-flash',
        generateWithTools: jest.fn(),
      };

      const service = new AdminAiService(
        gemini,
        prisma,
        adminService,
        {} as any,
        {} as any,
        backupService,
        {} as any,
        {} as any,
      );

      return { service, gemini, prisma, adminService, backupService, auditLogs };
    }

    it('queues Tier-1 writes without executing, blocks other admins, and executes only on explicit confirm', async () => {
      const { service, gemini, adminService, auditLogs } = createHarness();

      gemini.generateWithTools
        .mockResolvedValueOnce({
          text: '',
          functionCalls: [{ name: 'update_product', args: { productId: 101, price: 16500 } }],
          rawParts: [{ functionCall: { name: 'update_product', args: { productId: 101, price: 16500 } } }],
        })
        .mockResolvedValueOnce({
          text: 'I prepared the price change for Product #101. Please confirm below.',
          functionCalls: [],
          rawParts: [{ text: 'I prepared the price change for Product #101. Please confirm below.' }],
        });

      const chatRes = await service.chat('admin-1', {
        message: 'Change price of product 101 to 16500 AMD',
        lang: 'en',
      });

      // MUST NOT have mutated DB during chat turn!
      expect(adminService.updateProduct).not.toHaveBeenCalled();
      expect(chatRes.pendingActions).toHaveLength(1);
      expect(chatRes.pendingActions[0].tier).toBe(1);
      expect(chatRes.pendingActions[0].requiresPin).toBe(false);

      const actionId = chatRes.pendingActions[0].actionId;

      // Another admin cannot hijack this pending action
      await expect(
        service.confirmAction('admin-2', { actionId, decision: 'confirm' }),
      ).rejects.toThrow(ForbiddenException);
      expect(adminService.updateProduct).not.toHaveBeenCalled();

      // Original admin confirms -> executes once & prevents replay
      const confirmed = await service.confirmAction('admin-1', {
        actionId,
        decision: 'confirm',
      });
      expect(confirmed.success).toBe(true);
      expect(confirmed.status).toBe('CONFIRMED');
      expect(adminService.updateProduct).toHaveBeenCalledTimes(1);

      // Replay must fail
      await expect(
        service.confirmAction('admin-1', { actionId, decision: 'confirm' }),
      ).rejects.toThrow(NotFoundException);

      expect(auditLogs.map((l) => l.status)).toEqual(['PROPOSED', 'CONFIRMED']);
    });

    it('enforces Tier-2 Action PIN on destructive backup restore, logs failures, and locks after 5 attempts', async () => {
      const { service, gemini, backupService, auditLogs } = createHarness();

      gemini.generateWithTools
        .mockResolvedValueOnce({
          text: '',
          functionCalls: [
            { name: 'restore_backup', args: { filename: 'onegashop_20261228_100500.sql.gz' } },
          ],
          rawParts: [
            {
              functionCall: {
                name: 'restore_backup',
                args: { filename: 'onegashop_20261228_100500.sql.gz' },
              },
            },
          ],
        })
        .mockResolvedValueOnce({
          text: 'Backup restore prepared. Enter your Action PIN to confirm.',
          functionCalls: [],
          rawParts: [{ text: 'Backup restore prepared. Enter your Action PIN to confirm.' }],
        });

      const chatRes = await service.chat('admin-1', {
        message: 'Restore backup onegashop_20261228_100500.sql.gz',
        lang: 'en',
      });

      expect(backupService.restoreBackup).not.toHaveBeenCalled();
      expect(chatRes.pendingActions[0].tier).toBe(2);
      expect(chatRes.pendingActions[0].requiresPin).toBe(true);

      const actionId = chatRes.pendingActions[0].actionId;

      // 5 wrong PIN attempts -> locked out on 6th even with correct PIN
      for (let i = 0; i < 5; i++) {
        await expect(
          service.confirmAction('admin-1', { actionId, decision: 'confirm', pin: '000000' }),
        ).rejects.toThrow(ForbiddenException);
      }

      expect(backupService.restoreBackup).not.toHaveBeenCalled();

      // 6th attempt is rate-limited (429) even with the real PIN
      await expect(
        service.confirmAction('admin-1', { actionId, decision: 'confirm', pin: '246810' }),
      ).rejects.toThrow(HttpException);
      expect(backupService.restoreBackup).not.toHaveBeenCalled();
      expect(auditLogs.filter((l) => l.status === 'PIN_FAILED')).toHaveLength(5);
    });

    it('executes Tier-2 restore_backup when valid Action PIN is provided', async () => {
      const { service, gemini, backupService } = createHarness();

      gemini.generateWithTools
        .mockResolvedValueOnce({
          text: '',
          functionCalls: [
            { name: 'restore_backup', args: { filename: 'onegashop_20261228_100500.sql.gz' } },
          ],
          rawParts: [
            {
              functionCall: {
                name: 'restore_backup',
                args: { filename: 'onegashop_20261228_100500.sql.gz' },
              },
            },
          ],
        })
        .mockResolvedValueOnce({
          text: 'Ready to restore.',
          functionCalls: [],
          rawParts: [{ text: 'Ready to restore.' }],
        });

      const chatRes = await service.chat('admin-9', {
        message: 'Restore backup onegashop_20261228_100500.sql.gz',
        lang: 'en',
      });

      const res = await service.confirmAction('admin-9', {
        actionId: chatRes.pendingActions[0].actionId,
        decision: 'confirm',
        pin: '246810',
      });

      expect(res.success).toBe(true);
      expect(backupService.restoreBackup).toHaveBeenCalledWith(
        'onegashop_20261228_100500.sql.gz',
      );
    });
  });
});
