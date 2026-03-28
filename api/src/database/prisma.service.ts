import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

function withUtf8ClientEncoding(url: string): string {
  const t = url.trim();
  if (!t || t.includes('client_encoding')) return t;
  return `${t}${t.includes('?') ? '&' : '?'}client_encoding=UTF8`;
}

/** 不在 onModuleInit 里 $connect：库未创建时进程仍能启动，避免 3000 无服务、前端仅见网关错误 */
@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    const url = process.env.DATABASE_URL;
    super(
      url
        ? {
            datasources: {
              db: { url: withUtf8ClientEncoding(url) },
            },
          }
        : undefined,
    );
  }
}
