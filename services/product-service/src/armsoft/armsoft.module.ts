import { Module } from '@nestjs/common';
import { ArmsoftController } from './armsoft.controller';
import { ArmsoftSqlClient } from './armsoft-sql.client';
import { ArmsoftSyncService } from './armsoft-sync.service';
import { PrismaService } from '../prisma.service';
import { ProductModule } from '../product/product.module';
import { DiscountModule } from '../discount/discount.module';

@Module({
  imports: [ProductModule, DiscountModule],
  controllers: [ArmsoftController],
  providers: [ArmsoftSqlClient, ArmsoftSyncService, PrismaService],
  exports: [ArmsoftSyncService, ArmsoftSqlClient],
})
export class ArmsoftModule {}
