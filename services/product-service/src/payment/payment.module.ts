import { Module } from '@nestjs/common';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { MockVposProvider } from './providers/mock-vpos.provider';
import { FastbankVposProvider } from './providers/fastbank-vpos.provider';
import { PrismaService } from '../prisma.service';
import { ProductModule } from '../product/product.module';

@Module({
  imports: [ProductModule],
  controllers: [PaymentController],
  providers: [
    PaymentService,
    MockVposProvider,
    FastbankVposProvider,
    PrismaService,
  ],
  exports: [PaymentService],
})
export class PaymentModule {}
