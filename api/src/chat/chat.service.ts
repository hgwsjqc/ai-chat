import { Injectable } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { McpMapService } from '../mcp/mcp-map.service';
import { RagService } from '../rag/rag.service';
import { PreferencesService } from '../preferences/preferences.service';
import { readSecret } from '../config/env.util';
import { createChatDeepSeek } from '../config/deepseek-chat';

export interface ChatRequestDto {
  message: string;
  sessionId?: string;
  enableMcp: boolean;
  useRag: boolean;
  /** 开启 RAG 时由鉴权注入 */
  userId?: string;
  /** 工具页 PDF/PPTX 提取后的全文 */
  documentContext?: string;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly mcpMap: McpMapService,
    private readonly rag: RagService,
    private readonly preferences: PreferencesService,
  ) {}

  private baseModel() {
    return createChatDeepSeek(0.6);
  }

  async chat(dto: ChatRequestDto): Promise<{ reply: string; citations?: string }> {
    if (!readSecret(process.env.DEEPSEEK_API_KEY)) {
      throw new Error(
        '请配置 DEEPSEEK_API_KEY：在 ai-chat/api/.env 中设置（勿提交仓库），参考 api/.env.example',
      );
    }

    if (dto.enableMcp) {
      const reply = await this.mcpMap.runWithAmapTools(dto.message);
      return { reply };
    }

    if (dto.useRag) {
      if (!dto.userId) {
        throw new Error('使用知识库请先登录，并在请求中携带登录令牌');
      }
      const docId = await this.preferences.getDefaultDocumentId(dto.userId);
      if (!docId) {
        throw new Error('请先在「RAG」页上传 txt 并设为默认知识库');
      }
      const context = await this.rag.retrieveContext(
        docId,
        dto.userId,
        dto.message,
        6,
      );
      const system = `你是智能助手。用户已开启「知识库」模式。请严格根据下方检索到的文本片段回答问题；若片段中没有相关信息，请明确说明「知识库中未找到相关内容」，不要编造。\n\n--- 检索片段 ---\n${context || '(无匹配片段)'}\n--- 结束 ---`;
      const res = await this.baseModel().invoke([
        new SystemMessage(system),
        new HumanMessage(dto.message),
      ]);
      const reply =
        typeof res.content === 'string' ? res.content : JSON.stringify(res.content);
      return {
        reply,
        citations: context ? '已基于默认 txt 知识库检索（Milvus）' : undefined,
      };
    }

    const docCtx = dto.documentContext?.trim();
    if (docCtx) {
      const ctx = docCtx.slice(0, 120000);
      const system = `你是智能助手。下方「文档内容」来自 PDF/PPTX 的**纯文本提取**（与 hgwsjqc/skills 中 pypdf/markitdown 一致）：只包含文字层；**扫描件、图片里的字、内嵌截图**若未被提取到，则不会出现在文中——此时可说明「仅依据已提取文本，未识别到」。

请**严格基于**下方文本作答：先从中查找与问题相关的具体信息（如数字、电话、技能列表等），再组织回答。只有在**整段文档内容里确实没有**与问题相关的依据时，才说「文档中未提及」；不要编造。

--- 文档内容 ---
${ctx}
--- 结束 ---`;
      const res = await this.baseModel().invoke([
        new SystemMessage(system),
        new HumanMessage(dto.message),
      ]);
      const reply =
        typeof res.content === 'string' ? res.content : JSON.stringify(res.content);
      return {
        reply,
        citations: '基于本页提取的文档内容',
      };
    }

    const res = await this.baseModel().invoke([new HumanMessage(dto.message)]);
    const reply =
      typeof res.content === 'string' ? res.content : JSON.stringify(res.content);
    return { reply };
  }
}
