import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { DownstreamAuthGuard, Roles, RolesGuard } from '@onegashop/shared';
import { StorefrontAiService } from './storefront-ai.service';
import { AdminAiService } from './admin-ai.service';
import {
  AdminChatDto,
  AdminConfirmActionDto,
  StorefrontChatDto,
} from './dto/ai.dto';

/**
 * Public read-only storefront shopping assistant ("Annie").
 * Completely isolated from AdminAiController and has zero write/mutation tools.
 */
@Controller('ai/storefront')
export class StorefrontAiController {
  constructor(private readonly storefrontAi: StorefrontAiService) {}

  @Post('chat')
  async chat(@Body() body: StorefrontChatDto) {
    return this.storefrontAi.chat(body);
  }
}

/**
 * Strictly ADMIN-authenticated Admin Operations agent ("Annie · Admin Ops").
 * Enforces DownstreamAuthGuard + RolesGuard('ADMIN') in addition to API Gateway checks.
 */
@Controller('ai/admin')
@UseGuards(DownstreamAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminAiController {
  constructor(private readonly adminAi: AdminAiService) {}

  @Get('status')
  async getStatus(@Req() req: any) {
    return this.adminAi.getStatus(req.user.id);
  }

  @Post('chat')
  async chat(@Req() req: any, @Body() body: AdminChatDto) {
    return this.adminAi.chat(req.user.id, body);
  }

  @Post('confirm')
  async confirm(@Req() req: any, @Body() body: AdminConfirmActionDto) {
    return this.adminAi.confirmAction(req.user.id, body);
  }
}
