import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

/** 聊天请求体（配合全局 ValidationPipe，避免字段被 whitelist 剔除） */
export class ChatBodyDto {
  @IsString()
  message!: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  /** 工具页：将提取的全文作为上下文（PPTX/PDF 可能很长；服务端再截断给模型） */
  @IsOptional()
  @IsString()
  @MaxLength(400000)
  documentContext?: string;

  @Transform(({ value }) => {
    if (value === undefined || value === null) return false;
    return value === true || value === 'true' || value === 1;
  })
  @IsBoolean()
  enableMcp!: boolean;

  @Transform(({ value }) => {
    if (value === undefined || value === null) return false;
    return value === true || value === 'true' || value === 1;
  })
  @IsBoolean()
  useRag!: boolean;
}
