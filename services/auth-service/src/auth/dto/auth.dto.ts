import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Match } from '../decorators/match.decorator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}

export class RegisterRequestDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @IsNotEmpty()
  @Match<RegisterRequestDto>('password', { message: 'Passwords do not match' })
  repeatPassword: string;
}

export class VerifyOtpDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'OTP code must be a 6-digit number' })
  code: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'OTP code must be a 6-digit number' })
  code: string;

  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(128)
  newPassword: string;
}

export class OAuthExchangeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  ticket: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  deliveryCity?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  deliveryAddress?: string | null;

  @IsOptional()
  @IsBoolean()
  removeAvatar?: boolean;
}
