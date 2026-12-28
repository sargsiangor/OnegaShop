import { Module } from '@nestjs/common';
import { ProductService } from './product.service';
import { ProductController } from './product.controller';
import { PrismaService } from '../prisma.service';
import { ProductRedisService } from './product-redis.service';
import { CategoryModule } from '../category/category.module';
import { DiscountModule } from '../discount/discount.module';

@Module({
  imports: [CategoryModule, DiscountModule],
  controllers: [ProductController],
  providers: [ProductService, PrismaService, ProductRedisService],
  exports: [ProductService, ProductRedisService],
})
export class ProductModule {}
