import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import {
  PrismaClientInitializationError,
  PrismaClientKnownRequestError,
} from '@prisma/client/runtime/library';
import { PrismaService } from '../database/prisma.service';
import { readSecret } from '../config/env.util';

export interface JwtPayload {
  sub: string;
  phone: string;
}

const DB_SETUP_HINT =
  '数据库未就绪：请在 api 目录执行 npm run db:setup（或手动 CREATE DATABASE ai_chat; 后执行 npm run prisma:push）';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private jwtSecret(): string {
    return (
      readSecret(process.env.JWT_SECRET) || 'dev-jwt-secret-change-in-production'
    );
  }

  signToken(userId: string, phone: string): string {
    return jwt.sign({ sub: userId, phone }, this.jwtSecret(), {
      expiresIn: '30d',
    });
  }

  verifyToken(token: string): JwtPayload | null {
    try {
      const p = jwt.verify(token, this.jwtSecret()) as jwt.JwtPayload & {
        phone?: string;
      };
      if (typeof p.sub !== 'string' || typeof p.phone !== 'string') return null;
      return { sub: p.sub, phone: p.phone };
    } catch {
      return null;
    }
  }

  verifyBearerOrThrow(authHeader: string | undefined): JwtPayload {
    const token =
      authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException('请先登录');
    const payload = this.verifyToken(token);
    if (!payload) throw new UnauthorizedException('登录已失效，请重新登录');
    return payload;
  }

  private rethrowIfDbMissing(e: unknown): never {
    if (e instanceof PrismaClientInitializationError && e.errorCode === 'P1003') {
      throw new HttpException(DB_SETUP_HINT, HttpStatus.SERVICE_UNAVAILABLE);
    }
    if (
      e instanceof PrismaClientKnownRequestError &&
      (e.code === 'P1001' || e.code === 'P1003')
    ) {
      throw new HttpException(DB_SETUP_HINT, HttpStatus.SERVICE_UNAVAILABLE);
    }
    if (e instanceof Error && /does not exist/i.test(e.message)) {
      throw new HttpException(DB_SETUP_HINT, HttpStatus.SERVICE_UNAVAILABLE);
    }
    throw e;
  }

  async register(
    phone: string,
    password: string,
  ): Promise<{ token: string; user: { id: string; phone: string } }> {
    if (!process.env.DATABASE_URL?.trim()) {
      throw new Error('DATABASE_URL 未配置');
    }
    const hash = await bcrypt.hash(password, 10);
    const id = randomUUID();
    try {
      await this.prisma.user.create({
        data: { id, phone, passwordHash: hash },
      });
    } catch (e) {
      if (e instanceof PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('该手机号已注册');
      }
      this.rethrowIfDbMissing(e);
    }
    const token = this.signToken(id, phone);
    return { token, user: { id, phone } };
  }

  async login(
    phone: string,
    password: string,
  ): Promise<{ token: string; user: { id: string; phone: string } }> {
    if (!process.env.DATABASE_URL?.trim()) {
      throw new Error('DATABASE_URL 未配置');
    }
    let user;
    try {
      user = await this.prisma.user.findUnique({ where: { phone } });
    } catch (e) {
      this.rethrowIfDbMissing(e);
    }
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('手机号或密码错误');
    }
    const token = this.signToken(user.id, phone);
    return { token, user: { id: user.id, phone } };
  }
}
