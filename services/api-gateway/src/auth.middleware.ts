import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { GatewayRedisService } from './gateway-redis.service';

export function extractCookieToken(cookieHeader?: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === 'onega_token') {
      const value = pair.slice(idx + 1).trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    private readonly gatewayRedis: GatewayRedisService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    if (req.method === 'OPTIONS') {
      return next();
    }

    let token: string | null = null;

    // 1. Check Authorization: Bearer <token> (for API/CLI clients)
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const candidate = authHeader.slice(7).trim();
      if (candidate && candidate !== 'null' && candidate !== 'undefined') {
        token = candidate;
      }
    }

    // 2. Fall back to HttpOnly session cookie (browser sessions)
    if (!token) {
      token = extractCookieToken(req.headers.cookie);
    }

    if (!token) {
      return res.status(401).json({
        statusCode: 401,
        message: 'Missing or invalid authentication credentials',
      });
    }

    try {
      const payload = this.jwtService.verify(token);
      const userId = payload.sub || payload.id;
      if (!userId) {
        return res.status(401).json({
          statusCode: 401,
          message: 'Invalid token payload',
        });
      }

      // Check Redis revocation (logged-out jti or password-reset/role-change timestamp)
      const issuedAtMs =
        typeof payload.issuedAtMs === 'number'
          ? payload.issuedAtMs
          : typeof payload.iat === 'number'
            ? payload.iat * 1000
            : 0;

      const revoked = await this.gatewayRedis.isTokenRevoked(
        typeof payload.jti === 'string' ? payload.jti : undefined,
        String(userId),
        issuedAtMs,
      );

      if (revoked) {
        return res.status(401).json({
          statusCode: 401,
          message: 'Session has expired or been revoked. Please sign in again.',
        });
      }

      // Inject verified X-User-Id and X-User-Role for downstream services
      req.headers['x-user-id'] = String(userId);
      req.headers['x-user-role'] = String(payload.role || 'USER');

      // Normalize URL to prevent case/slash bypasses on /api/admin and /api/ai/admin
      const rawUrl = (req.originalUrl || req.path || '').split('?')[0];
      const normalizedUrl = rawUrl.replace(/\/+/g, '/').toLowerCase();
      const isAdminRoute =
        normalizedUrl === '/api/admin' ||
        normalizedUrl.startsWith('/api/admin/') ||
        normalizedUrl === '/api/ai/admin' ||
        normalizedUrl.startsWith('/api/ai/admin/');

      if (isAdminRoute && payload.role !== 'ADMIN') {
        return res.status(403).json({
          statusCode: 403,
          message: 'Admin access required',
        });
      }

      // Strip credentials so downstream services only trust verified gateway headers
      delete req.headers.authorization;
      return next();
    } catch {
      return res.status(401).json({
        statusCode: 401,
        message: 'Invalid or expired token',
      });
    }
  }
}
