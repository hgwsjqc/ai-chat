import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages';
import { DynamicStructuredTool, DynamicTool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { z } from 'zod';
import { DocumentsService } from '../documents/documents.service';
import {
  getSkillsRepoRoot,
  getSkillMdPath,
  isSkillRepoPresent,
  pythonExecutable,
  scriptPath,
} from '../documents/documents-extract.util';
import { createChatDeepSeek } from '../config/deepseek-chat';
import { readSecret } from '../config/env.util';

const execFileAsync = promisify(execFile);

export type SkillKind = 'pdf' | 'pptx';

@Injectable()
export class SkillsService implements OnModuleInit {
  private readonly logger = new Logger(SkillsService.name);

  constructor(private readonly documents: DocumentsService) {}

  onModuleInit() {
    const dir = path.join(process.cwd(), 'uploads', 'skills-out');
    void fs.mkdir(dir, { recursive: true }).catch((e) =>
      this.logger.warn(`skills-out mkdir: ${e}`),
    );
  }

  private async loadSkillMarkdown(kind: SkillKind): Promise<string> {
    const base = path.join(getSkillsRepoRoot(), 'skills', kind);
    const skillMd = await fs.readFile(path.join(base, 'SKILL.md'), 'utf8');
    let extra = '';
    if (kind === 'pptx') {
      try {
        const editing = await fs.readFile(
          path.join(base, 'editing.md'),
          'utf8',
        );
        extra += '\n\n--- editing.md (摘录) ---\n' + editing.slice(0, 12000);
      } catch {
        /* optional */
      }
    }
    if (kind === 'pdf') {
      try {
        const ref = await fs.readFile(
          path.join(base, 'reference.md'),
          'utf8',
        );
        extra += '\n\n--- reference.md (摘录) ---\n' + ref.slice(0, 12000);
      } catch {
        /* optional */
      }
    }
    /** 控制总长度，避免 DeepSeek 上下文/工具调用报错 */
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

    let extracted = '';
    if (input.file?.length) {
      if (input.skill === 'pdf') {
        extracted = (await this.documents.extractPdf(input.file)).text;
      } else {
        extracted = (await this.documents.extractPptx(input.file)).text;
      }
    }

    const skillMd = await this.loadSkillMarkdown(input.skill);
    const outDir = path.join(process.cwd(), 'uploads', 'skills-out');
    await fs.mkdir(outDir, { recursive: true });

    const artifacts: { filename: string; url: string }[] = [];

    const tools = this.buildTools(input.skill, extracted, outDir, artifacts);

    const system = `你是「${input.skill} Skill」编排助手。你必须**严格依照**下方 SKILL.md（及摘录）中的能力描述、推荐工具与典型流程来工作；**按需执行**——只落实用户当前请求，不擅自加戏、不执行 SKILL 未涉及的多余步骤。

用中文回复。

规则：
1. 先对照 SKILL 判断用户需求属于哪类任务，再决定是否调用下方工具；工具能完成的才调用，否则说明 SKILL 中给出的命令/依赖（如 qpdf、pdfplumber、markitdown），禁止谎称已执行。
2. 用户已上传文件时，提取文本已附在「用户消息」中；可再调用 get_extracted_text 核对。
3. 生成文件后工具会返回下载路径，请在回复中写明可下载链接。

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
    skill: SkillKind,
    extracted: string,
    outDir: string,
    artifacts: { filename: string; url: string }[],
  ): StructuredToolInterface[] {
    /** 无参工具用 DynamicTool，避免 z.object({}) 在部分模型/校验下触发 invoke 异常 */
    const list: StructuredToolInterface[] = [
      new DynamicTool({
        name: 'get_extracted_text',
        description:
          '返回本会话已从上传 PDF/PPTX 提取的完整文本；未上传文件时说明原因。参数可忽略。',
        func: async (_input: string) =>
          extracted || '(未上传文件或提取结果为空)',
      }),
    ];

    if (skill === 'pdf') {
      list.push(
        new DynamicStructuredTool({
          name: 'create_pdf_file',
          description:
            '使用 reportlab 生成简易 PDF 并保存到服务器，可下载。用于「创建新 PDF」类需求。',
          schema: z.object({
            title: z.string().describe('文档标题'),
            body: z.string().describe('正文，可多行'),
          }),
          func: async ({ title, body }) =>
            this.writePdfArtifact(outDir, title, body, artifacts),
        }),
      );
    }

    if (skill === 'pptx') {
      list.push(
        new DynamicStructuredTool({
          name: 'create_pptx_file',
          description:
            '使用 python-pptx 生成 PPTX：封面标题 + 内容页。每页字符串若含多行：第一行为该页标题，其余行为正文要点；若仅一行则只填正文区。',
          schema: z.object({
            title: z.string().describe('封面标题'),
            slides: z
              .array(z.string())
              .describe(
                '每页一段文本，顺序即幻灯片顺序；多行时用换行分隔标题与要点',
              ),
          }),
          func: async ({ title, slides }) => {
            const r = await this.writePptxArtifact(
              outDir,
              title,
              slides,
              artifacts,
            );
            return r;
          },
        }),
      );
    }

    return list;
  }

  private async writePdfArtifact(
    outDir: string,
    title: string,
    body: string,
    artifacts: { filename: string; url: string }[],
  ): Promise<string> {
    const name = `skill-${Date.now()}-${randomBytes(4).toString('hex')}.pdf`;
    const outPath = path.join(outDir, name);
    const payload = { path: outPath, title, body };
    const jsonPath = `${outPath}.json`;
    await fs.writeFile(jsonPath, JSON.stringify(payload), 'utf8');
    try {
      const py = pythonExecutable();
      await execFileAsync(py, [scriptPath('skill_write_pdf.py'), jsonPath], {
        maxBuffer: 20 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, PYTHONUTF8: '1' },
      });
    } finally {
      await fs.unlink(jsonPath).catch(() => undefined);
    }
    if (artifacts) {
      const artifact = { filename: name, url: `/api/skills/artifacts/${name}` };
      artifacts.push(artifact);
    }
    return JSON.stringify({
      ok: true,
      message: '已生成 PDF',
      filename: name,
      url: `/api/skills/artifacts/${name}`,
    });
  }

  private async writePptxArtifact(
    outDir: string,
    title: string,
    slides: string[],
    artifacts: { filename: string; url: string }[],
  ): Promise<string> {
    const name = `skill-${Date.now()}-${randomBytes(4).toString('hex')}.pptx`;
    const outPath = path.join(outDir, name);
    const payload = { path: outPath, title, slides };
    const jsonPath = `${outPath}.json`;
    await fs.writeFile(jsonPath, JSON.stringify(payload), 'utf8');
    try {
      const py = pythonExecutable();
      await execFileAsync(py, [scriptPath('skill_write_pptx.py'), jsonPath], {
        maxBuffer: 20 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, PYTHONUTF8: '1' },
      });
    } finally {
      await fs.unlink(jsonPath).catch(() => undefined);
    }
    if (artifacts) {
      artifacts.push({ filename: name, url: `/api/skills/artifacts/${name}` });
    }
    return JSON.stringify({
      ok: true,
      message: '已生成 PPTX',
      filename: name,
      url: `/api/skills/artifacts/${name}`,
    });
  }
}
