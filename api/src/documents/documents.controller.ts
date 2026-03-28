import {
  Controller,
  HttpException,
  HttpStatus,
  NotFoundException,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentsService } from './documents.service';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post('pdf/extract')
  @UseInterceptors(FileInterceptor('file'))
  async pdf(@UploadedFile() file: Express.Multer.File) {
    if (!file) return { error: '未上传文件' };
    try {
      const { text } = await this.documents.extractPdf(file.buffer);
      return { ok: true, text };
    } catch (e) {
      if (e instanceof NotFoundException) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      throw new HttpException(
        `PDF 提取失败：${msg}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('pptx/extract')
  @UseInterceptors(FileInterceptor('file'))
  async pptx(@UploadedFile() file: Express.Multer.File) {
    if (!file) return { error: '未上传文件' };
    try {
      const { text } = await this.documents.extractPptx(file.buffer);
      return { ok: true, text };
    } catch (e) {
      if (e instanceof NotFoundException) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      throw new HttpException(
        `PPTX 提取失败：${msg}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
