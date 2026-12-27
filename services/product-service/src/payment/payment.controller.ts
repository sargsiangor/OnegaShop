import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { DownstreamAuthGuard } from '@onegashop/shared';
import { PaymentService } from './payment.service';
import { InitPaymentDto, VerifyPaymentDto } from './dto/payment.dto';

@Controller('payments')
@UseGuards(DownstreamAuthGuard)
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Get('config')
  getConfig() {
    return {
      provider: this.paymentService.getConfiguredProviderKey(),
      cardEnabled: true,
    };
  }

  @Post('init')
  async initPayment(@Req() req: any, @Body() body: InitPaymentDto) {
    return this.paymentService.initPayment(req.user.id, body);
  }

  @Post('verify')
  async verifyPayment(@Req() req: any, @Body() body: VerifyPaymentDto) {
    return this.paymentService.verifyPayment(req.user.id, body);
  }
}
