import { Module, MiddlewareConsumer, NestModule, RequestMethod } from '@nestjs/common';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { JwtModule } from '@nestjs/jwt';
import { Request, Response, NextFunction } from 'express';
import { AuthMiddleware, extractCookieToken } from './auth.middleware';
import { GatewayRedisService } from './gateway-redis.service';

function getRequiredSecret(envVar: string): string {
  const value = process.env[envVar];
  if (!value || value === 'supersecret' || value.length < 16) {
    throw new Error(
      `${envVar} must be set to a strong secret (at least 16 characters, not a default placeholder).`,
    );
  }
  return value;
}

function normalizeOrigin(raw: string): string {
  return raw.trim().replace(/\/+$/, '').toLowerCase();
}

const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: getRequiredSecret('JWT_SECRET'),
        signOptions: { expiresIn: '1d' },
      }),
    }),
  ],
  controllers: [],
  providers: [GatewayRedisService],
})
export class AppModule implements NestModule {
  constructor(private readonly gatewayRedis: GatewayRedisService) {}

  configure(consumer: MiddlewareConsumer) {
    const internalSecret = getRequiredSecret('INTERNAL_API_SECRET');
    const allowedOrigins = new Set(
      (process.env.CORS_ORIGIN || 'http://localhost:3005')
        .split(',')
        .map(normalizeOrigin)
        .filter(Boolean),
    );

    // 1. Strip client-supplied internal headers, attach gateway secret, and enforce CSRF Origin checks
    consumer
      .apply((req: Request, res: Response, next: NextFunction) => {
        delete req.headers['x-user-id'];
        delete req.headers['x-user-role'];
        delete req.headers['x-internal-secret'];
        req.headers['x-internal-secret'] = internalSecret;

        if (MUTATION_METHODS.has(req.method.toUpperCase())) {
          const originHeader =
            typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
          const refererHeader =
            typeof req.headers.referer === 'string' ? req.headers.referer : undefined;

          if (originHeader) {
            if (!allowedOrigins.has(normalizeOrigin(originHeader))) {
              return res.status(403).json({
                statusCode: 403,
                message: 'Cross-origin state-changing request blocked',
              });
            }
          } else if (refererHeader) {
            try {
              const refOrigin = normalizeOrigin(new URL(refererHeader).origin);
              if (!allowedOrigins.has(refOrigin)) {
                return res.status(403).json({
                  statusCode: 403,
                  message: 'Cross-origin state-changing request blocked',
                });
              }
            } catch {
              return res.status(403).json({
                statusCode: 403,
                message: 'Invalid Referer header',
              });
            }
          } else if (extractCookieToken(req.headers.cookie)) {
            return res.status(403).json({
              statusCode: 403,
              message: 'Origin header is required for cookie-authenticated mutations',
            });
          }
        }

        next();
      })
      .forRoutes('*');

    // 2. Edge Redis Rate-Limiting across all /api routes
    consumer
      .apply(async (req: Request, res: Response, next: NextFunction) => {
        if (req.method === 'OPTIONS') {
          return next();
        }

        const clientIp = (req.ip || req.socket?.remoteAddress || 'unknown').replace(
          /^::ffff:/,
          '',
        );
        const rawPath = (req.originalUrl || req.path || '').split('?')[0].toLowerCase();
        const method = req.method.toUpperCase();

        let bucket = 'read';
        let limit = 300;
        const windowSec = 60;

        if (method === 'POST' && (rawPath === '/api/orders' || rawPath.startsWith('/api/orders/'))) {
          bucket = 'orders';
          limit = 10;
        } else if (
          method === 'POST' &&
          (rawPath === '/api/payments' || rawPath.startsWith('/api/payments/'))
        ) {
          bucket = 'payments';
          limit = 15;
        } else if (method === 'POST' && /^\/api\/products\/\d+\/request$/.test(rawPath)) {
          bucket = 'restock';
          limit = 10;
        } else if (
          method === 'POST' &&
          (rawPath === '/api/admin/upload' || rawPath === '/api/admin/import-products')
        ) {
          bucket = 'admin_upload';
          limit = 20;
        } else if (
          method === 'POST' &&
          (rawPath === '/api/admin/armsoft/sync' || rawPath === '/api/admin/armsoft/test-connection')
        ) {
          bucket = 'admin_armsoft';
          limit = 15;
        } else if (
          method === 'POST' &&
          (rawPath === '/api/admin/backups' || rawPath.startsWith('/api/admin/backups/'))
        ) {
          bucket = 'admin_backup';
          limit = 10;
        } else if (
          method === 'POST' &&
          rawPath === '/api/ai/storefront/chat'
        ) {
          bucket = 'ai_storefront';
          limit = 10;
        } else if (
          method === 'POST' &&
          rawPath === '/api/ai/admin/confirm'
        ) {
          bucket = 'ai_admin_confirm';
          limit = 10;
        } else if (
          method === 'POST' &&
          rawPath.startsWith('/api/ai/admin/')
        ) {
          bucket = 'ai_admin';
          limit = 25;
        } else if (
          method === 'POST' &&
          rawPath === '/api/products/analytics/track'
        ) {
          bucket = 'analytics';
          limit = 120;
        } else if (MUTATION_METHODS.has(method)) {
          bucket = 'mut';
          limit = 60;
        }

        const { allowed, retryAfter } = await this.gatewayRedis.checkRateLimit(
          `rl:${bucket}:${clientIp}`,
          limit,
          windowSec,
        );

        if (!allowed) {
          res.setHeader('Retry-After', String(retryAfter));
          return res.status(429).json({
            statusCode: 429,
            message: 'Too many requests. Please try again shortly.',
          });
        }

        return next();
      })
      .forRoutes('/api');

    // 3. Apply auth middleware to all routes except public ones
    consumer
      .apply(AuthMiddleware)
      .exclude(
        { path: '/api/auth/providers', method: RequestMethod.GET },
        { path: '/api/auth/google', method: RequestMethod.GET },
        { path: '/api/auth/google/callback', method: RequestMethod.GET },
        { path: '/api/auth/facebook', method: RequestMethod.GET },
        { path: '/api/auth/facebook/callback', method: RequestMethod.GET },
        { path: '/api/auth/oauth/exchange', method: RequestMethod.POST },
        { path: '/api/auth/logout', method: RequestMethod.POST },
        { path: '/api/auth/login', method: RequestMethod.POST },
        { path: '/api/auth/register-request', method: RequestMethod.POST },
        { path: '/api/auth/verify-otp', method: RequestMethod.POST },
        { path: '/api/auth/forgot-password', method: RequestMethod.POST },
        { path: '/api/auth/reset-password', method: RequestMethod.POST },
        { path: '/api/products', method: RequestMethod.GET },
        { path: '/api/products/*path', method: RequestMethod.GET },
        { path: '/api/products/analytics/track', method: RequestMethod.POST },
        { path: '/api/ai/storefront/chat', method: RequestMethod.POST },
        { path: '/uploads/*path', method: RequestMethod.GET },
        { path: '/', method: RequestMethod.GET },
      )
      .forRoutes('*');

    // Proxy to auth-service
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.AUTH_SERVICE_URL || 'http://auth-service:3001',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/auth${path}`,
        }),
      )
      .forRoutes('/api/auth');

    // Proxy to product-service
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/products${path}`,
        }),
      )
      .forRoutes('/api/products');

    // Proxy orders to product-service
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/orders${path}`,
        }),
      )
      .forRoutes('/api/orders');

    // Proxy payments to product-service (authenticated via AuthMiddleware + rate-limited)
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/payments${path}`,
        }),
      )
      .forRoutes('/api/payments');

    // Proxy admin routes to product-service
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/admin${path}`,
        }),
      )
      .forRoutes('/api/admin');

    // Proxy AI agents (/api/ai/storefront public read-only; /api/ai/admin ADMIN-only via AuthMiddleware)
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/ai${path}`,
        }),
      )
      .forRoutes('/api/ai');

    // Proxy uploads to product-service
    consumer
      .apply(
        createProxyMiddleware({
          target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
          changeOrigin: true,
          xfwd: true,
          pathRewrite: (path) => `/uploads${path}`,
        }),
      )
      .forRoutes('/uploads');
  }
}
