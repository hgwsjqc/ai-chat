import { Transform } from 'class-transformer';
import { IsString, Matches, MinLength } from 'class-validator';

/** 中国大陆 11 位手机号 */
const CN_PHONE = /^1[3-9]\d{9}$/;

function digitsOnly(value: unknown): unknown {
  return typeof value === 'string' ? value.replace(/\D/g, '') : value;
}

export class RegisterDto {
  @Transform(({ value }) => digitsOnly(value))
  @IsString()
  @Matches(CN_PHONE, { message: '请输入 11 位中国大陆手机号' })
  phone!: string;

  @IsString()
  @MinLength(6, { message: '密码至少 6 位' })
  password!: string;
}

export class LoginDto {
  @Transform(({ value }) => digitsOnly(value))
  @IsString()
  @Matches(CN_PHONE, { message: '请输入 11 位中国大陆手机号' })
  phone!: string;

  @IsString()
  password!: string;
}
