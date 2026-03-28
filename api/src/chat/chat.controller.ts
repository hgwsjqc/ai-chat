import {
  Body,
  Controller,
  Headers,
  HttpException,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatBodyDto } from './chat.dto';
import { AuthService } from '../auth/auth.service';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly auth: AuthService,
  ) {}

  @Post()
  async post(
    @Body() body: ChatBodyDto,
    @Headers('authorization') authorization?: string,
  ) {
    try {
      let userId: string | undefined;
      if (body.useRag) {
        const p = this.auth.verifyBearerOrThrow(authorization);
        userId = p.sub;
      }
      return await this.chat.chat({
        message: body.message,
        sessionId: body.sessionId,
        enableMcp: body.enableMcp,
        useRag: body.useRag,
        userId,
        documentContext: body.documentContext,
      });
    } catch (e) {
      if (e instanceof UnauthorizedException) {
        throw new HttpException(e.message, HttpStatus.UNAUTHORIZED);
      }
      const msg = e instanceof Error ? e.message : String(e);
      const isConfig = /配置|未设置|未配置|DATABASE|AMAP|MILVUS/i.test(msg);
      throw new HttpException(
        msg,
        isConfig ? HttpStatus.BAD_REQUEST : HttpStatus.BAD_GATEWAY,
      );
    }
  }
}
