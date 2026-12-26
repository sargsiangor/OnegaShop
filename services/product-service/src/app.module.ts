import { Module } from '@nestjs/common';
import { ProductModule } from './product/product.module';
import { AdminModule } from './admin/admin.module';
import { OrderModule } from './order/order.module';
import { ArmsoftModule } from './armsoft/armsoft.module';
import { BackupModule } from './backup/backup.module';
import { CategoryModule } from './category/category.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { DiscountModule } from './discount/discount.module';
import { PrismaService } from './prisma.service';

@Module({
  imports: [
    CategoryModule,
    DiscountModule,
    AnalyticsModule,
    ProductModule,
    AdminModule,
    OrderModule,
    ArmsoftModule,
    BackupModule,
  ],
  controllers: [],
  providers: [PrismaService],
})
export class AppModule {}
