import { Module } from '@nestjs/common';
import { AdminAiController, StorefrontAiController } from './ai.controller';
import { GeminiClient } from './gemini.client';
import { StorefrontAiService } from './storefront-ai.service';
import { AdminAiService } from './admin-ai.service';
import { PrismaService } from '../prisma.service';
import { ProductModule } from '../product/product.module';
import { AdminModule } from '../admin/admin.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { ArmsoftModule } from '../armsoft/armsoft.module';
import { BackupModule } from '../backup/backup.module';
import { CategoryModule } from '../category/category.module';
import { DiscountModule } from '../discount/discount.module';

@Module({
  imports: [
    ProductModule,
    AdminModule,
    AnalyticsModule,
    ArmsoftModule,
    BackupModule,
    CategoryModule,
    DiscountModule,
  ],
  controllers: [StorefrontAiController, AdminAiController],
  providers: [GeminiClient, StorefrontAiService, AdminAiService, PrismaService],
})
export class AiModule {}
