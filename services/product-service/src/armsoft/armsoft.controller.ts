import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { DownstreamAuthGuard, RolesGuard, Roles } from '@onegashop/shared';
import { ArmsoftSyncService } from './armsoft-sync.service';
import { TriggerArmsoftSyncDto } from './dto/armsoft.dto';

@Controller('admin/armsoft')
@UseGuards(DownstreamAuthGuard, RolesGuard)
@Roles('ADMIN')
export class ArmsoftController {
  constructor(private readonly armsoftSync: ArmsoftSyncService) {}

  @Get('status')
  async getStatus() {
    return this.armsoftSync.getStatus();
  }

  @Get('history')
  async getHistory(@Query('limit') limit?: string) {
    const parsedLimit = limit ? parseInt(limit, 10) : 25;
    return this.armsoftSync.getHistory(Number.isFinite(parsedLimit) ? parsedLimit : 25);
  }

  @Post('test-connection')
  async testConnection() {
    return this.armsoftSync.testConnection();
  }

  @Get('discover')
  async discoverSchema(@Query('refresh') refresh?: string) {
    return this.armsoftSync.discoverSchema(refresh !== 'false');
  }

  @Get('lookup')
  async lookupMaterials(
    @Query('q') query?: string,
    @Query('limit') limit?: string,
  ) {
    const trimmed = (query || '').trim();
    if (trimmed.length < 2) {
      throw new BadRequestException('Search query "q" must be at least 2 characters.');
    }
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    return this.armsoftSync.lookupMaterials(
      trimmed,
      Number.isFinite(parsedLimit) ? parsedLimit : 20,
    );
  }

  @Post('sync')
  async triggerSync(@Body() body: TriggerArmsoftSyncDto) {
    const dryRun = Boolean(body?.dryRun);
    return this.armsoftSync.runSync({
      trigger: dryRun ? 'dry_run' : 'manual',
      dryRun,
      syncPrices: body?.syncPrices,
    });
  }

  @Post('dismiss-warnings')
  async dismissWarnings() {
    return this.armsoftSync.dismissPriceChangeWarnings();
  }
}
