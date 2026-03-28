import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ headers: { authorization?: string }; user?: unknown }>();
    const h = req.headers.authorization;
    const token =
      typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException('请先登录');
    const payload = this.auth.verifyToken(token);
    if (!payload) throw new UnauthorizedException('登录已失效，请重新登录');
    req.user = payload;
    return true;
  }
}
