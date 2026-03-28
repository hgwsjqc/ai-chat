import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class DatabaseInitService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseInitService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (!process.env.DATABASE_URL?.trim()) {
      this.logger.warn('DATABASE_URL 未设置，Prisma 不可用');
      return;
    }
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      this.logger.log('数据库已连接（Prisma）');
    } catch (e) {
      this.logger.error('数据库不可用', e);
    }
  }
}
