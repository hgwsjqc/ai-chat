import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  PrismaClientInitializationError,
  PrismaClientKnownRequestError,
} from '@prisma/client/runtime/library';
import {
  friendlyDatabaseMessage,
  isPgLikeError,
} from './database/pg-error.util';

/** 非 HttpException：数据库类错误用固定中文，避免 Windows 下 PG 本地化消息乱码 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      response.status(status).json(
        typeof res === 'string'
          ? { statusCode: status, message: res }
          : res,
      );
      return;
    }

    console.error(exception);
    const expose =
      process.env.NODE_ENV !== 'production' ||
      process.env.EXPOSE_ERROR_MESSAGES === '1';

    let message: string;
    if (exception instanceof PrismaClientInitializationError) {
      message = friendlyPrismaInitMessage(exception);
    } else if (exception instanceof PrismaClientKnownRequestError) {
      message = friendlyPrismaMessage(exception);
    } else if (
      isPgLikeError(exception) ||
      isDatabaseDriverError(exception) ||
      isPgErrorByMessage(exception)
    ) {
      message = friendlyDatabaseMessage(exception);
    } else {
      message =
        exception instanceof Error ? exception.message : 'Internal server error';
    }

    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .setHeader('Content-Type', 'application/json; charset=utf-8')
      .json({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: expose ? message : 'Internal server error',
      });
  }
}

function isDatabaseDriverError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { code?: string }).code === 'ECONNREFUSED';
}

function isPgErrorByMessage(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const m = (err as Error).message;
  return (
    typeof m === 'string' &&
    (/database .* does not exist/i.test(m) ||
      /ECONNREFUSED|postgres/i.test(m))
  );
}

function friendlyPrismaInitMessage(err: PrismaClientInitializationError): string {
  if (err.errorCode === 'P1003') {
    return '数据库 ai_chat 不存在：请先在 PostgreSQL 中执行 CREATE DATABASE ai_chat; 再在 api 目录执行 npm run prisma:push。';
  }
  return err.message || '数据库连接初始化失败';
}

function friendlyPrismaMessage(err: PrismaClientKnownRequestError): string {
  switch (err.code) {
    case 'P1001':
      return '无法连接数据库：请确认 PostgreSQL 已启动且 DATABASE_URL 正确。';
    case 'P1003':
      return '数据库不存在：请先创建库 ai_chat，再执行 npm run prisma:push。';
    case 'P2002':
      return '数据冲突：该记录已存在（如手机号已注册）。';
    case 'P2025':
      return '记录不存在或已被删除。';
    default:
      return `数据库操作失败（${err.code}）。详情见服务端日志。`;
  }
}
