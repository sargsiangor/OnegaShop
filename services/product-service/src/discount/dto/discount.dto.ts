import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateDiscountRuleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsIn(['ALL', 'CATEGORY', 'BRAND', 'PRODUCTS'])
  scopeType: 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCTS';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  brands?: string[];

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  productIds?: number[];

  @IsIn(['PERCENT', 'FIXED'])
  discountType: 'PERCENT' | 'FIXED';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000000)
  value: number;

  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 100, 500])
  roundingStep?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  startsAt?: string | null;

  @IsOptional()
  @IsString()
  endsAt?: string | null;
}

export class UpdateDiscountRuleDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsIn(['ALL', 'CATEGORY', 'BRAND', 'PRODUCTS'])
  scopeType?: 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCTS';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  brands?: string[];

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  productIds?: number[];

  @IsOptional()
  @IsIn(['PERCENT', 'FIXED'])
  discountType?: 'PERCENT' | 'FIXED';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000000)
  value?: number;

  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 100, 500])
  roundingStep?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  startsAt?: string | null;

  @IsOptional()
  @IsString()
  endsAt?: string | null;
}

export class PreviewDiscountRuleDto {
  @IsIn(['ALL', 'CATEGORY', 'BRAND', 'PRODUCTS'])
  scopeType: 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCTS';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  brands?: string[];

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  productIds?: number[];

  @IsIn(['PERCENT', 'FIXED'])
  discountType: 'PERCENT' | 'FIXED';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000000)
  value: number;

  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 100, 500])
  roundingStep?: number;
}
