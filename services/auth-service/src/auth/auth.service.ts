import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as bcrypt from 'bcrypt';
import {
  LoginDto,
  RegisterRequestDto,
  VerifyOtpDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const PHONE_REGEX = /^[+\d\s()-]{6,32}$/;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

export function detectAvatarExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // GIF: GIF87a or GIF89a
  const gifHead = buffer.subarray(0, 6).toString('ascii');
  if (gifHead === 'GIF87a' || gifHead === 'GIF89a') return 'gif';
  return null;
}

const OTP_TTL_SECONDS = 300;
const OAUTH_STATE_TTL_SECONDS = 300;
const OAUTH_TICKET_TTL_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;

// Valid dummy bcrypt hash used to equalize login response timing when user doesn't exist
const DUMMY_BCRYPT_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKxGhu6S9uW4vY0P3J8mN7e6Q1rK9vZ4fW8iG';

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

interface FacebookUserInfo {
  id?: string;
  email?: string;
  name?: string;
  picture?: {
    data?: {
      url?: string;
    };
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private redisService: RedisService,
    private mailService: MailService,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private generateOtp(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  private isOtpEqual(expected: string, provided: string): boolean {
    const a = Buffer.from(expected);
    const b = Buffer.from(provided);
    if (a.length !== b.length) {
      return false;
    }
    return crypto.timingSafeEqual(a, b);
  }

  private signUserToken(user: {
    id: string;
    role: string;
    email: string;
    name?: string | null;
    avatarUrl?: string | null;
  }) {
    const payload = {
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name || undefined,
      avatarUrl: user.avatarUrl || undefined,
      jti: crypto.randomUUID(),
      issuedAtMs: Date.now(),
    };
    return this.jwtService.sign(payload);
  }

  async revokeToken(rawToken?: string | null): Promise<void> {
    if (!rawToken) return;
    try {
      const payload = this.jwtService.verify(rawToken) as {
        jti?: string;
        exp?: number;
      };
      if (payload?.jti) {
        const nowSec = Math.floor(Date.now() / 1000);
        const ttl =
          typeof payload.exp === 'number' && payload.exp > nowSec
            ? payload.exp - nowSec
            : 86400;
        await this.redisService.set(`auth:revoked_jti:${payload.jti}`, '1', ttl);
      }
    } catch {
      // Token is already expired or invalid — nothing to revoke
    }
  }

  async invalidateUserSessions(userId: string): Promise<void> {
    // Any token issued before Date.now() is rejected at api-gateway for up to max token TTL (24h)
    await this.redisService.set(`auth:valid_after:${userId}`, String(Date.now()), 86400);
  }

  isGoogleOAuthConfigured(): boolean {
    return Boolean(
      process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_CALLBACK_URL,
    );
  }

  isFacebookOAuthConfigured(): boolean {
    return Boolean(
      process.env.FACEBOOK_APP_ID &&
        process.env.FACEBOOK_APP_SECRET &&
        process.env.FACEBOOK_CALLBACK_URL,
    );
  }

  getEnabledProviders() {
    return {
      google: this.isGoogleOAuthConfigured(),
      facebook: this.isFacebookOAuthConfigured(),
    };
  }

  getFrontendBaseUrl(): string {
    return (process.env.FRONTEND_URL || 'http://localhost:3005').replace(/\/+$/, '');
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        phone: true,
        deliveryCity: true,
        deliveryAddress: true,
        role: true,
        isVerified: true,
        googleId: true,
        facebookId: true,
        password: true,
        createdAt: true,
        likedProducts: { select: { id: true } },
        _count: { select: { orders: true } },
      },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      deliveryCity: user.deliveryCity,
      deliveryAddress: user.deliveryAddress,
      role: user.role,
      isVerified: user.isVerified,
      hasPassword: Boolean(user.password),
      googleLinked: Boolean(user.googleId),
      facebookLinked: Boolean(user.facebookId),
      likedProductIds: user.likedProducts.map((p) => p.id),
      ordersCount: user._count?.orders ?? 0,
      createdAt: user.createdAt,
    };
  }

  private getAvatarsDir(): string {
    const baseUploads = process.env.UPLOADS_DIR || '/app/uploads';
    const avatarsDir = path.join(baseUploads, 'avatars');
    if (!fs.existsSync(avatarsDir)) {
      fs.mkdirSync(avatarsDir, { recursive: true });
    }
    return avatarsDir;
  }

  private removeLocalAvatarIfOwned(avatarUrl: string | null | undefined) {
    if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
    const filename = path.basename(avatarUrl);
    if (!filename || filename.includes('..') || filename.includes('/')) return;
    const fullPath = path.join(this.getAvatarsDir(), filename);
    try {
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch (err: any) {
      this.logger.warn(`Failed to remove previous avatar file ${filename}: ${err?.message}`);
    }
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarUrl: true },
    });
    if (!existing) {
      throw new UnauthorizedException('User not found');
    }

    const updateData: Record<string, any> = {};

    if (dto.name !== undefined) {
      const trimmed = typeof dto.name === 'string' ? dto.name.trim() : '';
      updateData.name = trimmed ? trimmed.slice(0, 80) : null;
    }

    if (dto.phone !== undefined) {
      const trimmed = typeof dto.phone === 'string' ? dto.phone.trim() : '';
      if (trimmed && !PHONE_REGEX.test(trimmed)) {
        throw new BadRequestException(
          'Phone number must be 6–32 characters and contain only digits, spaces, +, -, or parentheses.',
        );
      }
      updateData.phone = trimmed || null;
    }

    if (dto.deliveryCity !== undefined) {
      const trimmed = typeof dto.deliveryCity === 'string' ? dto.deliveryCity.trim() : '';
      updateData.deliveryCity = trimmed ? trimmed.slice(0, 80) : null;
    }

    if (dto.deliveryAddress !== undefined) {
      const trimmed = typeof dto.deliveryAddress === 'string' ? dto.deliveryAddress.trim() : '';
      updateData.deliveryAddress = trimmed ? trimmed.slice(0, 240) : null;
    }

    if (dto.removeAvatar) {
      this.removeLocalAvatarIfOwned(existing.avatarUrl);
      updateData.avatarUrl = null;
    }

    if (Object.keys(updateData).length > 0) {
      await this.prisma.user.update({
        where: { id: userId },
        data: updateData,
      });
    }

    return this.getCurrentUser(userId);
  }

  async uploadAvatar(
    userId: string,
    file: { buffer?: Buffer; size?: number; originalname?: string } | undefined,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select an image file to upload.');
    }
    if (file.buffer.length > MAX_AVATAR_BYTES) {
      throw new BadRequestException('Profile image must be 5 MB or smaller.');
    }

    const ext = detectAvatarExtension(file.buffer);
    if (!ext) {
      throw new BadRequestException('Unsupported image format. Please use JPG, PNG, WebP, or GIF.');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarUrl: true },
    });
    if (!existing) {
      throw new UnauthorizedException('User not found');
    }

    const avatarsDir = this.getAvatarsDir();
    const filename = `${crypto.randomUUID()}.${ext}`;
    const fullPath = path.join(avatarsDir, filename);
    fs.writeFileSync(fullPath, file.buffer);

    const nextAvatarUrl = `/uploads/avatars/${filename}`;
    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: nextAvatarUrl },
    });

    this.removeLocalAvatarIfOwned(existing.avatarUrl);
    return this.getCurrentUser(userId);
  }

  async login(dto: LoginDto) {
    const email = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.password) {
      // Equalize response timing to mitigate email enumeration
      await bcrypt.compare(dto.password, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = this.signUserToken(user);

    return {
      message: 'Login successful',
      userId: user.id,
      accessToken,
    };
  }

  async registerRequest(dto: RegisterRequestDto) {
    const email = this.normalizeEmail(dto.email);
    // Always hash upfront to equalize response timing regardless of whether the email exists
    const hashedPassword = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      // Prevent account enumeration while still notifying the real owner
      await this.mailService.sendAlreadyRegisteredNotice(email);
      return { message: 'OTP sent to email' };
    }

    const code = this.generateOtp();

    const state = JSON.stringify({ code, password: hashedPassword });
    await this.redisService.set(`otp_register:${email}`, state, OTP_TTL_SECONDS);
    await this.redisService.del(`otp_register_attempts:${email}`);

    await this.mailService.sendOtpEmail(email, 'Registration', code);

    return { message: 'OTP sent to email' };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const email = this.normalizeEmail(dto.email);
    const stateKey = `otp_register:${email}`;
    const attemptsKey = `otp_register_attempts:${email}`;

    const stateStr = await this.redisService.get(stateKey);
    if (!stateStr) {
      throw new BadRequestException('OTP expired or invalid');
    }

    const state = JSON.parse(stateStr);
    if (!this.isOtpEqual(String(state.code), dto.code.trim())) {
      const attempts = await this.redisService.incrementWithTtl(attemptsKey, OTP_TTL_SECONDS);
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await this.redisService.del(stateKey);
        await this.redisService.del(attemptsKey);
        throw new UnauthorizedException('Too many invalid OTP attempts. Please request a new code.');
      }
      throw new UnauthorizedException('Invalid OTP code');
    }

    let user;
    try {
      user = await this.prisma.user.create({
        data: {
          email,
          password: state.password,
          isVerified: true,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException('Email already in use');
      }
      throw err;
    }

    await this.redisService.del(stateKey);
    await this.redisService.del(attemptsKey);

    const accessToken = this.signUserToken(user);

    return {
      message: 'Registration successful',
      userId: user.id,
      accessToken,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Return success anyway to prevent email enumeration
      return { message: 'If that email exists, an OTP has been sent' };
    }

    const code = this.generateOtp();
    await this.redisService.set(`otp_reset:${email}`, code, OTP_TTL_SECONDS);
    await this.redisService.del(`otp_reset_attempts:${email}`);
    await this.mailService.sendOtpEmail(email, 'Password Reset', code);

    return { message: 'If that email exists, an OTP has been sent' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const email = this.normalizeEmail(dto.email);
    const codeKey = `otp_reset:${email}`;
    const attemptsKey = `otp_reset_attempts:${email}`;

    const code = await this.redisService.get(codeKey);
    if (!code) {
      throw new BadRequestException('OTP expired or invalid');
    }

    if (!this.isOtpEqual(code, dto.code.trim())) {
      const attempts = await this.redisService.incrementWithTtl(attemptsKey, OTP_TTL_SECONDS);
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await this.redisService.del(codeKey);
        await this.redisService.del(attemptsKey);
        throw new UnauthorizedException('Too many invalid OTP attempts. Please request a new code.');
      }
      throw new UnauthorizedException('Invalid OTP code');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    const updatedUser = await this.prisma.user.update({
      where: { email },
      data: { password: hashedPassword, isVerified: true },
    });

    await this.invalidateUserSessions(updatedUser.id);
    await this.redisService.del(codeKey);
    await this.redisService.del(attemptsKey);

    return { message: 'Password reset successfully' };
  }

  // --- Google OAuth 2.0 (Authorization Code + PKCE S256 + Single-Use Ticket) ---

  async buildGoogleAuthUrl(returnTo?: string): Promise<string> {
    if (!this.isGoogleOAuthConfigured()) {
      throw new ServiceUnavailableException(
        'Google OAuth is not configured yet. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_CALLBACK_URL in .env.',
      );
    }

    const state = crypto.randomBytes(32).toString('base64url');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');

    // Only allow safe relative return paths (prevent open redirects)
    const safeReturnTo =
      returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';

    await this.redisService.set(
      `oauth_state:${state}`,
      JSON.stringify({ codeVerifier, returnTo: safeReturnTo }),
      OAUTH_STATE_TTL_SECONDS,
    );

    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: process.env.GOOGLE_CALLBACK_URL!,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleGoogleCallback(
    code: string,
    state: string,
  ): Promise<{ ticket: string; returnTo: string }> {
    if (!this.isGoogleOAuthConfigured()) {
      throw new ServiceUnavailableException('Google OAuth is not configured');
    }

    const stateKey = `oauth_state:${state}`;
    const stateRaw = await this.redisService.get(stateKey);
    // Immediately consume state to prevent replay
    await this.redisService.del(stateKey);

    if (!stateRaw) {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }

    const { codeVerifier, returnTo } = JSON.parse(stateRaw) as {
      codeVerifier: string;
      returnTo: string;
    };

    // Exchange authorization code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: process.env.GOOGLE_CALLBACK_URL!,
        grant_type: 'authorization_code',
        code_verifier: codeVerifier,
      }).toString(),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      this.logger.error(`Google token exchange failed (${tokenRes.status}): ${errBody}`);
      throw new UnauthorizedException('Google authentication failed');
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new UnauthorizedException('Missing Google access token');
    }

    // Fetch verified OpenID profile
    const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      this.logger.error(`Google userinfo request failed (${userInfoRes.status})`);
      throw new UnauthorizedException('Could not retrieve Google profile');
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      throw new UnauthorizedException('Google account email is not verified');
    }

    const email = this.normalizeEmail(profile.email);

    // Find by googleId first, then safely link by verified email
    let user = await this.prisma.user.findUnique({ where: { googleId: profile.sub } });
    if (!user) {
      const existingByEmail = await this.prisma.user.findUnique({ where: { email } });
      if (existingByEmail) {
        user = await this.prisma.user.update({
          where: { id: existingByEmail.id },
          data: {
            googleId: profile.sub,
            isVerified: true,
            name: existingByEmail.name || profile.name || null,
            avatarUrl: existingByEmail.avatarUrl || profile.picture || null,
          },
        });
      } else {
        user = await this.prisma.user.create({
          data: {
            email,
            googleId: profile.sub,
            name: profile.name || null,
            avatarUrl: profile.picture || null,
            password: null,
            isVerified: true,
          },
        });
      }
    }

    const accessToken = this.signUserToken(user);

    // Store single-use 60s exchange ticket in Redis so JWT is never exposed in URL history/logs
    const ticket = crypto.randomBytes(32).toString('base64url');
    await this.redisService.set(
      `oauth_ticket:${ticket}`,
      JSON.stringify({ accessToken, userId: user.id }),
      OAUTH_TICKET_TTL_SECONDS,
    );

    return { ticket, returnTo: returnTo || '/' };
  }

  // --- Facebook OAuth 2.0 (Authorization Code + State + AppSecret Proof + Single-Use Ticket) ---

  async buildFacebookAuthUrl(returnTo?: string): Promise<string> {
    if (!this.isFacebookOAuthConfigured()) {
      throw new ServiceUnavailableException(
        'Facebook OAuth is not configured yet. Please set FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, and FACEBOOK_CALLBACK_URL in .env.',
      );
    }

    const state = crypto.randomBytes(32).toString('base64url');
    const safeReturnTo =
      returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';

    await this.redisService.set(
      `oauth_fb_state:${state}`,
      JSON.stringify({ returnTo: safeReturnTo }),
      OAUTH_STATE_TTL_SECONDS,
    );

    const params = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID!,
      redirect_uri: process.env.FACEBOOK_CALLBACK_URL!,
      response_type: 'code',
      scope: 'email,public_profile',
      state,
    });

    return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
  }

  async handleFacebookCallback(
    code: string,
    state: string,
  ): Promise<{ ticket: string; returnTo: string }> {
    if (!this.isFacebookOAuthConfigured()) {
      throw new ServiceUnavailableException('Facebook OAuth is not configured');
    }

    const stateKey = `oauth_fb_state:${state}`;
    const stateRaw = await this.redisService.get(stateKey);
    // Immediately consume state to prevent replay
    await this.redisService.del(stateKey);

    if (!stateRaw) {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }

    const { returnTo } = JSON.parse(stateRaw) as { returnTo: string };

    // Exchange authorization code for access token via POST body (keeps secret out of URLs)
    const tokenRes = await fetch('https://graph.facebook.com/v21.0/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.FACEBOOK_APP_ID!,
        client_secret: process.env.FACEBOOK_APP_SECRET!,
        redirect_uri: process.env.FACEBOOK_CALLBACK_URL!,
        code,
      }).toString(),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      this.logger.error(`Facebook token exchange failed (${tokenRes.status}): ${errBody}`);
      throw new UnauthorizedException('Facebook authentication failed');
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new UnauthorizedException('Missing Facebook access token');
    }

    // Attach HMAC-SHA256 appsecret_proof for hardened server-side Graph API verification
    const appSecretProof = crypto
      .createHmac('sha256', process.env.FACEBOOK_APP_SECRET!)
      .update(tokenData.access_token)
      .digest('hex');

    const profileParams = new URLSearchParams({
      fields: 'id,name,email,picture.type(large)',
      appsecret_proof: appSecretProof,
    });

    const userInfoRes = await fetch(
      `https://graph.facebook.com/v21.0/me?${profileParams.toString()}`,
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      },
    );

    if (!userInfoRes.ok) {
      const errBody = await userInfoRes.text();
      this.logger.error(`Facebook profile request failed (${userInfoRes.status}): ${errBody}`);
      throw new UnauthorizedException('Could not retrieve Facebook profile');
    }

    const profile = (await userInfoRes.json()) as FacebookUserInfo;
    if (!profile.id) {
      throw new UnauthorizedException('Invalid Facebook profile response');
    }
    if (!profile.email) {
      throw new BadRequestException('OAUTH_NO_EMAIL');
    }

    const email = this.normalizeEmail(profile.email);
    const avatarUrl = profile.picture?.data?.url || null;

    // Find by facebookId first, then safely link by email
    let user = await this.prisma.user.findUnique({ where: { facebookId: profile.id } });
    if (!user) {
      const existingByEmail = await this.prisma.user.findUnique({ where: { email } });
      if (existingByEmail) {
        user = await this.prisma.user.update({
          where: { id: existingByEmail.id },
          data: {
            facebookId: profile.id,
            isVerified: true,
            name: existingByEmail.name || profile.name || null,
            avatarUrl: existingByEmail.avatarUrl || avatarUrl,
          },
        });
      } else {
        user = await this.prisma.user.create({
          data: {
            email,
            facebookId: profile.id,
            name: profile.name || null,
            avatarUrl,
            password: null,
            isVerified: true,
          },
        });
      }
    }

    const accessToken = this.signUserToken(user);

    const ticket = crypto.randomBytes(32).toString('base64url');
    await this.redisService.set(
      `oauth_ticket:${ticket}`,
      JSON.stringify({ accessToken, userId: user.id }),
      OAUTH_TICKET_TTL_SECONDS,
    );

    return { ticket, returnTo: returnTo || '/' };
  }

  async exchangeOAuthTicket(ticket: string) {
    const key = `oauth_ticket:${ticket}`;
    const raw = await this.redisService.get(key);
    await this.redisService.del(key);

    if (!raw) {
      throw new UnauthorizedException('OAuth login ticket is invalid or expired');
    }

    const { accessToken, userId } = JSON.parse(raw) as {
      accessToken: string;
      userId: string;
    };

    return {
      message: 'Login successful',
      userId,
      accessToken,
    };
  }
}
