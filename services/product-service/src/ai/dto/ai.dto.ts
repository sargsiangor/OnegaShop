import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class AiChatHistoryTurnDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @IsNotEmpty()
  @MaxLength(2500)
  text: string;
}

export class StorefrontChatDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  message: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AiChatHistoryTurnDto)
  history?: AiChatHistoryTurnDto[];

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  conversationSummary?: string;

  @IsOptional()
  @IsIn(['en', 'ru', 'arm'])
  lang?: 'en' | 'ru' | 'arm';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  pagePath?: string;
}

export class AdminChatDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  message: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(16)
  @ValidateNested({ each: true })
  @Type(() => AiChatHistoryTurnDto)
  history?: AiChatHistoryTurnDto[];

  @IsOptional()
  @IsIn(['en', 'ru', 'arm'])
  lang?: 'en' | 'ru' | 'arm';
}

export class AdminConfirmActionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  actionId: string;

  @IsIn(['confirm', 'reject'])
  decision: 'confirm' | 'reject';

  /** Required only for Tier-2 destructive/high-impact actions; never sent to LLM or logged */
  @IsOptional()
  @IsString()
  @MaxLength(128)
  pin?: string;
}
