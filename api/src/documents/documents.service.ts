import { Injectable, NotFoundException } from '@nestjs/common';
import {
  extractPdfPypdf,
  extractPptxMarkitdown,
  getSkillMdPath,
  isSkillRepoPresent,
} from './documents-extract.util';

@Injectable()
export class DocumentsService {
  async extractPdf(buffer: Buffer): Promise<{ text: string }> {
    this.ensureSkillRepoOrThrow('pdf');
    const text = await extractPdfPypdf(buffer);
    return { text };
  }

  async extractPptx(buffer: Buffer): Promise<{ text: string }> {
    this.ensureSkillRepoOrThrow('pptx');
    const text = await extractPptxMarkitdown(buffer);
    return { text };
  }

  private ensureSkillRepoOrThrow(kind: 'pdf' | 'pptx'): void {
    if (isSkillRepoPresent(kind)) return;
    throw new NotFoundException(
      `未找到本地 Skill：${getSkillMdPath(kind)}。请在 ai-chat 根目录执行：node scripts/install-skills.mjs`,
    );
  }
}
