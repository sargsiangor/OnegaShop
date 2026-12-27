import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class InitPaymentDto {
  @IsUUID()
  orderId: string;

  @IsOptional()
  @IsIn(['en', 'ru', 'arm'])
  lang?: 'en' | 'ru' | 'arm';
}

export class VerifyPaymentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  providerOrderId: string;

  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsOptional()
  @IsIn(['success', 'fail', 'cancel'])
  mockStatus?: 'success' | 'fail' | 'cancel';
}
