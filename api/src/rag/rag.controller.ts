import {
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { RagService } from './rag.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { JwtPayload } from '../auth/auth.service';

@Controller('rag')
@UseGuards(JwtAuthGuard)
export class RagController {
  constructor(private readonly rag: RagService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) return { error: '未上传文件' };
    if (!file.originalname.toLowerCase().endsWith('.txt')) {
      return { error: '仅支持 .txt' };
    }
    const res = await this.rag.saveUploadedFile(file, user.sub);
    return { ok: true, ...res };
  }

  @Get('documents')
  @Header('Cache-Control', 'no-store')
  async list(@CurrentUser() user: JwtPayload) {
    return this.rag.listDocuments(user.sub);
  }

  @Delete('documents/:id')
  async remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    await this.rag.deleteDocument(id, user.sub);
    return { ok: true };
  }

  @Put('documents/:id/default')
  async setDefault(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    await this.rag.setDefault(id, user.sub);
    return { ok: true };
  }
}
