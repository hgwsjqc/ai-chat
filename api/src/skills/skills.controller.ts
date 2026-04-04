import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { existsSync } from 'fs';
import * as path from 'path';
import { SkillsService } from './skills.service';

@Controller('skills')
export class SkillsController {
  private readonly logger = new Logger(SkillsController.name);

  constructor(private readonly skills: SkillsService) {}

  /** 根据所选 Skill 加载 SKILL.md + 摘录，由模型规划并调用工具执行 */
  @Post('run')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }),
  )
  async run(
    @Body('skill') skill: string,
    @Body('message') message: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!skill?.trim()) {
      throw new BadRequestException('请填写 skill');
    }
    const skillId = skill.trim();
    await this.skills.assertSkillSupported(skillId);
    if (!message?.trim()) {
      throw new BadRequestException('请填写 message');
    }
    try {
      return await this.skills.runAgent({
        skill: skillId,
        message: message.trim(),
        file: file?.buffer,
      });
    } catch (e) {
      if (e instanceof HttpException) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      this.logger.error(`skills/run: ${msg}`, e instanceof Error ? e.stack : undefined);
      throw new HttpException(
        `Skill 执行失败：${msg}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('artifacts/:name')
  async artifact(@Param('name') name: string, @Res() res: Response) {
    const safe = path.basename(name);
    if (
      !/^[a-zA-Z0-9._-]+\.(pdf|pptx|png|jpe?g|json|txt)$/i.test(safe)
    ) {
      throw new BadRequestException('无效文件名');
    }
    const p = path.join(process.cwd(), 'uploads', 'skills-out', safe);
    if (!existsSync(p)) {
      throw new NotFoundException();
    }
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(safe)}"`,
    );
    return res.sendFile(p);
  }
}
