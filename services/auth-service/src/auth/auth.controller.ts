import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Query,
  Res,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { DownstreamAuthGuard } from '@onegashop/shared';
import { AuthService } from './auth.service';
import {
  LoginDto,
  RegisterRequestDto,
  VerifyOtpDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  OAuthExchangeDto,
  UpdateProfileDto,
} from './dto/auth.dto';

const AUTH_COOKIE_NAME = 'onega_token';
const AUTH_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 1 day

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function extractRequestToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate) return candidate;
  }

  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === AUTH_COOKIE_NAME) {
      const val = pair.slice(idx + 1).trim();
      return val ? decodeURIComponent(val) : null;
    }
  }
  return null;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setAuthCookie(res: Response, token: string) {
    res.cookie(AUTH_COOKIE_NAME, token, {
      ...getCookieOptions(),
      maxAge: AUTH_COOKIE_MAX_AGE_MS,
    });
  }

  @Get('providers')
  getProviders() {
    return this.authService.getEnabledProviders();
  }

  @Get('me')
  @UseGuards(DownstreamAuthGuard)
  async getMe(@Req() req: any) {
    return this.authService.getCurrentUser(req.user.id);
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Patch('profile')
  @UseGuards(DownstreamAuthGuard)
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(req.user.id, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('profile/avatar')
  @UseGuards(DownstreamAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async uploadAvatar(@Req() req: any, @UploadedFile() file: any) {
    return this.authService.uploadAvatar(req.user.id, file);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = extractRequestToken(req);
    await this.authService.revokeToken(token);
    res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
    return { message: 'Logged out' };
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('google')
  async googleLogin(@Query('returnTo') returnTo: string | undefined, @Res() res: Response) {
    const frontendUrl = this.authService.getFrontendBaseUrl();
    try {
      const authUrl = await this.authService.buildGoogleAuthUrl(returnTo);
      return res.redirect(authUrl);
    } catch {
      return res.redirect(`${frontendUrl}/auth/callback?provider=google&error=oauth_not_configured`);
    }
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Res() res: Response,
  ) {
    const frontendUrl = this.authService.getFrontendBaseUrl();
    if (oauthError || !code || !state) {
      return res.redirect(`${frontendUrl}/auth/callback?provider=google&error=oauth_cancelled`);
    }

    try {
      const { ticket, returnTo } = await this.authService.handleGoogleCallback(code, state);
      const params = new URLSearchParams({ provider: 'google', ticket, returnTo });
      return res.redirect(`${frontendUrl}/auth/callback?${params.toString()}`);
    } catch {
      return res.redirect(`${frontendUrl}/auth/callback?provider=google&error=oauth_failed`);
    }
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('facebook')
  async facebookLogin(@Query('returnTo') returnTo: string | undefined, @Res() res: Response) {
    const frontendUrl = this.authService.getFrontendBaseUrl();
    try {
      const authUrl = await this.authService.buildFacebookAuthUrl(returnTo);
      return res.redirect(authUrl);
    } catch {
      return res.redirect(
        `${frontendUrl}/auth/callback?provider=facebook&error=oauth_not_configured`,
      );
    }
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('facebook/callback')
  async facebookCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Res() res: Response,
  ) {
    const frontendUrl = this.authService.getFrontendBaseUrl();
    if (oauthError || !code || !state) {
      return res.redirect(`${frontendUrl}/auth/callback?provider=facebook&error=oauth_cancelled`);
    }

    try {
      const { ticket, returnTo } = await this.authService.handleFacebookCallback(code, state);
      const params = new URLSearchParams({ provider: 'facebook', ticket, returnTo });
      return res.redirect(`${frontendUrl}/auth/callback?${params.toString()}`);
    } catch (err: any) {
      const codeParam =
        err?.message === 'OAUTH_NO_EMAIL' ? 'oauth_no_email' : 'oauth_failed';
      return res.redirect(`${frontendUrl}/auth/callback?provider=facebook&error=${codeParam}`);
    }
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('oauth/exchange')
  @HttpCode(HttpStatus.OK)
  async exchangeOAuthTicket(
    @Body() dto: OAuthExchangeDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.exchangeOAuthTicket(dto.ticket);
    this.setAuthCookie(res, result.accessToken);
    return { message: result.message, userId: result.userId };
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto);
    this.setAuthCookie(res, result.accessToken);
    return { message: result.message, userId: result.userId };
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('register-request')
  @HttpCode(HttpStatus.OK)
  async registerRequest(@Body() dto: RegisterRequestDto) {
    return this.authService.registerRequest(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.verifyOtp(dto);
    this.setAuthCookie(res, result.accessToken);
    return { message: result.message, userId: result.userId };
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}
