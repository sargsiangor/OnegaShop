import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { DownstreamAuthGuard, Roles, RolesGuard } from '@onegashop/shared';
import { DiscountService } from './discount.service';
import {
  CreateDiscountRuleDto,
  PreviewDiscountRuleDto,
  UpdateDiscountRuleDto,
} from './dto/discount.dto';

@Controller('admin/discounts')
@UseGuards(DownstreamAuthGuard, RolesGuard)
@Roles('ADMIN')
export class DiscountController {
  constructor(private readonly discountService: DiscountService) {}

  @Get()
  listRules() {
    return this.discountService.listRulesForAdmin();
  }

  @Post('preview')
  previewRule(@Body() dto: PreviewDiscountRuleDto) {
    return this.discountService.previewRule(dto);
  }

  @Post()
  createRule(@Body() dto: CreateDiscountRuleDto) {
    return this.discountService.createRule(dto);
  }

  @Patch(':id')
  updateRule(@Param('id') id: string, @Body() dto: UpdateDiscountRuleDto) {
    return this.discountService.updateRule(id, dto);
  }

  @Patch(':id/toggle')
  toggleRule(@Param('id') id: string) {
    return this.discountService.toggleRule(id);
  }

  @Delete(':id')
  deleteRule(@Param('id') id: string) {
    return this.discountService.deleteRule(id);
  }
}
