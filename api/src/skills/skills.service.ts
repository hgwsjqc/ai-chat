import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages';
import { DynamicTool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { DocumentsService } from '../documents/documents.service';
import {
  getSkillsRepoRoot,
  getSkillMdPath,
  isSkillRepoPresent,
} from '../documents/documents-extract.util';
import { createChatDeepSeek } from '../config/deepseek-chat';
import { readSecret } from '../config/env.util';
import { loadSkillManifest } from './manifest/skill-manifest.loader';
import type { SkillManifest } from './manifest/skill-manifest.types';
import { extractTextByKey } from './manifest/skill-extractors.registry';
import { buildToolsFromManifest } from './manifest/skill-dynamic-tools.factory';

/** 技能 id（与 manifest 及 skills/{id} 目录名一致，当前为 pdf / pptx） */
export type SkillKind = string;

@Injectable()
export class SkillsService implements OnModuleInit {
  private readonly logger = new Logger(SkillsService.name);

  constructor(private readonly documents: DocumentsService) {}

  onModuleInit() {
    const base = process.cwd();
    void fs
      .mkdir(path.join(base, 'uploads', 'skills-out'), { recursive: true })
      .catch((e) => this.logger.warn(`skills-out mkdir: ${e}`));
    void fs
      .mkdir(path.join(base, 'uploads', 'skills-work'), { recursive: true })
      .catch((e) => this.logger.warn(`skills-work mkdir: ${e}`));
  }

  async assertSkillSupported(skillId: string): Promise<void> {
    try {
      await loadSkillManifest(skillId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new BadRequestException(
        `skill 无效或无法加载 manifest：${skillId}（${msg}）`,
      );
    }
  }

  private async loadSkillMarkdown(
    kind: string,
    manifest: SkillManifest,
  ): Promise<string> {
    const base = path.join(getSkillsRepoRoot(), 'skills', kind);
    const skillMd = await fs.readFile(path.join(base, 'SKILL.md'), 'utf8');
    let extra = '';
    for (const doc of manifest.supplementaryDocs ?? []) {
      try {
        const text = await fs.readFile(
          path.join(base, doc.relativePath),
          'utf8',
        );
        extra +=
          `\n\n--- ${doc.relativePath} (摘录) ---\n` +
          text.slice(0, doc.maxSlice);
      } catch {
        /* optional */
      }
    }
    return (skillMd + extra).slice(0, 45000);
  }

  async runAgent(input: {
    skill: SkillKind;
    message: string;
    file?: Buffer;
  }): Promise<{ reply: string; artifacts: { filename: string; url: string }[] }> {
    if (!readSecret(process.env.DEEPSEEK_API_KEY)) {
      throw new Error(
        '请配置 DEEPSEEK_API_KEY：在 ai-chat/api/.env 中设置（勿提交仓库）',
      );
    }
    if (!isSkillRepoPresent(input.skill)) {
      throw new NotFoundException(
        `未找到本地 Skill：${getSkillMdPath(input.skill)}。请先在 ai-chat 根目录执行：node scripts/install-skills.mjs`,
      );
    }

    const manifest = await loadSkillManifest(input.skill);

    let extracted = '';
    if (input.file?.length) {
      if (manifest.extractorKey) {
        extracted = await extractTextByKey(
          manifest.extractorKey,
          this.documents,
          input.file,
        );
      } else {
        this.logger.warn(
          `技能 ${input.skill} 的 manifest 未配置 extractorKey，已跳过上传文件的文本提取`,
        );
      }
    }

    const skillMd = await this.loadSkillMarkdown(input.skill, manifest);
    const outDir = path.join(process.cwd(), 'uploads', 'skills-out');
    await fs.mkdir(outDir, { recursive: true });

    const workDir = path.join(
      process.cwd(),
      'uploads',
      'skills-work',
      `${Date.now()}-${randomBytes(4).toString('hex')}`,
    );
    await fs.mkdir(workDir, { recursive: true });

    let sessionUploadPath: string | undefined;
    if (input.file?.length) {
      const ext = input.skill === 'pdf' ? '.pdf' : '.pptx';
      sessionUploadPath = path.join(workDir, `session_input${ext}`);
      await fs.writeFile(sessionUploadPath, input.file);
    }

    const pathHint =
      `【会话工作目录（可读写）】\n${workDir}\n` +
      (sessionUploadPath
        ? `【本地上传文件绝对路径】\n${sessionUploadPath}\n调用仓库脚本处理该文件时请直接使用此路径作为输入。\n`
        : '【本地上传文件】无（纯生成类任务可不依赖文件路径）。\n');

    const artifacts: { filename: string; url: string }[] = [];

    const tools = this.buildTools(
      manifest,
      extracted,
      input.skill,
      workDir,
      outDir,
      artifacts,
    );

    const system = `你是「${input.skill} Skill」编排助手。你必须**严格依照**下方 SKILL.md（及摘录）中的能力描述、推荐工具与典型流程来工作；**按需执行**——只落实用户当前请求，不擅自加戏、不执行 SKILL 未涉及的多余步骤。

用中文回复。

规则：
1. 先对照 SKILL 判断用户需求属于哪类任务，再决定是否调用下方工具；工具能完成的才调用，否则说明 SKILL 中给出的命令/依赖（如 qpdf、pdfplumber、markitdown、LibreOffice），禁止谎称已执行。
2. 用户已上传文件时，提取文本已附在「用户消息」中；可再调用 get_extracted_text 核对；需要操作原文件时请使用下方给出的绝对路径。
3. 生成文件后工具会返回下载路径，请在回复中写明可下载链接。

${pathHint}
--- Skill 文档 ---
${skillMd}
--- 结束 ---`;

    const fileBlock = extracted
      ? `\n\n--- 本会话从上传文件提取的文本 ---\n${extracted.slice(0, 32000)}`
      : '\n\n（本会话未上传文件）';

    const model = createChatDeepSeek(0.35).bindTools(tools);
    const messages: BaseMessage[] = [
      new SystemMessage(system),
      new HumanMessage(`${fileBlock}\n\n用户请求：\n${input.message}`),
    ];

    const maxIterations = 16;
    for (let i = 0; i < maxIterations; i++) {
      let response: AIMessage;
      try {
        response = (await model.invoke(messages)) as AIMessage;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.error(`LLM invoke: ${msg}`, err instanceof Error ? err.stack : undefined);
        throw new Error(
          `模型调用失败（可能因上下文过长或 API 限制）：${msg}`,
        );
      }
      messages.push(response);
      const toolCalls = response.tool_calls;
      if (!toolCalls?.length) {
        const c = response.content;
        const reply =
          typeof c === 'string' ? c : JSON.stringify(c);
        return { reply, artifacts };
      }
      this.logger.debug(
        `Skill tool calls: ${toolCalls.map((t) => t.name).join(', ')}`,
      );
      for (const tc of toolCalls) {
        const found = tools.find((t) => t.name === tc.name);
        if (!found) {
          messages.push(
            new ToolMessage({
              content: `未知工具「${tc.name}」，本环境仅提供：${tools.map((t) => t.name).join(', ')}`,
              tool_call_id: tc.id ?? '',
            }),
          );
          continue;
        }
        try {
          const toolResult = await found.invoke(
            tc.args as Record<string, unknown>,
          );
          let contentStr: string;
          if (typeof toolResult === 'string') {
            contentStr = toolResult;
          } else {
            contentStr = JSON.stringify(toolResult);
          }
          messages.push(
            new ToolMessage({
              content: contentStr,
              tool_call_id: tc.id ?? '',
            }),
          );
        } catch (err) {
          const em = err instanceof Error ? err.message : String(err);
          this.logger.warn(`Tool ${tc.name} failed: ${em}`);
          messages.push(
            new ToolMessage({
              content: `工具执行失败：${em}`,
              tool_call_id: tc.id ?? '',
            }),
          );
        }
      }
    }
    return {
      reply: '工具调用达到上限，请简化需求后重试。',
      artifacts,
    };
  }

  private buildTools(
    manifest: SkillManifest,
    extracted: string,
    skillId: string,
    workDir: string,
    outDir: string,
    artifacts: { filename: string; url: string }[],
  ): StructuredToolInterface[] {
    const list: StructuredToolInterface[] = [];
    if (manifest.includeExtractedTextTool !== false) {
      list.push(
        new DynamicTool({
          name: 'get_extracted_text',
          description:
            '返回本会话已从上传 PDF/PPTX 提取的完整文本；未上传文件时说明原因。参数可忽略。',
          func: async (_input: string) =>
            extracted || '(未上传文件或提取结果为空)',
        }),
      );
    }
    list.push(
      ...buildToolsFromManifest(
        manifest,
        skillId,
        workDir,
        outDir,
        artifacts,
      ),
    );
    return list;
  }
}
