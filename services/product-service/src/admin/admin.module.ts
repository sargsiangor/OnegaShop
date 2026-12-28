import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma.service';
import { CategoryModule } from '../category/category.module';
import { DiscountModule } from '../discount/discount.module';

@Module({
  imports: [CategoryModule, DiscountModule],
  controllers: [AdminController],
  providers: [AdminService, PrismaService],
  exports: [AdminService],
})
export class AdminModule {}
