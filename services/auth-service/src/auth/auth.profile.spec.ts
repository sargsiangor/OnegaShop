import { BadRequestException } from '@nestjs/common';
import { AuthService, detectAvatarExtension } from './auth.service';

describe('AuthService profile management & avatar validation', () => {
  describe('detectAvatarExtension', () => {
    it('detects JPEG, PNG, WebP, and GIF magic bytes', () => {
      expect(detectAvatarExtension(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('jpg');
      expect(
        detectAvatarExtension(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])),
      ).toBe('png');
      expect(detectAvatarExtension(Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary'))).toBe('webp');
      expect(detectAvatarExtension(Buffer.from('GIF89a000000', 'ascii'))).toBe('gif');
    });

    it('rejects non-image buffers and spoofed text files', () => {
      expect(detectAvatarExtension(Buffer.from('<svg onload=alert(1)>', 'utf8'))).toBeNull();
      expect(detectAvatarExtension(Buffer.from('short'))).toBeNull();
    });
  });

  describe('updateProfile', () => {
    const createService = () => {
      const prisma: any = {
        user: {
          findUnique: jest.fn(),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      const service = new AuthService(prisma, {} as any, {} as any, {} as any);
      return { service, prisma };
    };

    it('trims and updates name, phone, deliveryCity, and deliveryAddress', async () => {
      const { service, prisma } = createService();
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'u1', avatarUrl: null })
        .mockResolvedValueOnce({
          id: 'u1',
          email: 'user@onega.am',
          name: 'Ani Hakobyan',
          avatarUrl: null,
          phone: '+374 99 123456',
          deliveryCity: 'Yerevan',
          deliveryAddress: 'Northern Ave 5, apt 12',
          role: 'USER',
          isVerified: true,
          googleId: null,
          facebookId: null,
          password: 'hash',
          createdAt: new Date(),
          likedProducts: [],
          _count: { orders: 2 },
        });

      const updated = await service.updateProfile('u1', {
        name: '  Ani Hakobyan  ',
        phone: ' +374 99 123456 ',
        deliveryCity: ' Yerevan ',
        deliveryAddress: ' Northern Ave 5, apt 12 ',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: {
          name: 'Ani Hakobyan',
          phone: '+374 99 123456',
          deliveryCity: 'Yerevan',
          deliveryAddress: 'Northern Ave 5, apt 12',
        },
      });
      expect(updated.phone).toBe('+374 99 123456');
      expect(updated.deliveryCity).toBe('Yerevan');
      expect(updated.deliveryAddress).toBe('Northern Ave 5, apt 12');
      expect(updated.ordersCount).toBe(2);
    });

    it('rejects invalid phone formats', async () => {
      const { service, prisma } = createService();
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', avatarUrl: null });

      await expect(service.updateProfile('u1', { phone: 'abc!!' })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('clears phone when empty string is submitted', async () => {
      const { service, prisma } = createService();
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'u1', avatarUrl: null })
        .mockResolvedValueOnce({
          id: 'u1',
          email: 'user@onega.am',
          name: 'Ani',
          avatarUrl: null,
          phone: null,
          deliveryCity: null,
          deliveryAddress: null,
          role: 'USER',
          isVerified: true,
          googleId: null,
          facebookId: null,
          password: 'hash',
          createdAt: new Date(),
          likedProducts: [],
          _count: { orders: 0 },
        });

      await service.updateProfile('u1', { phone: '   ' });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { phone: null },
      });
    });
  });
});
