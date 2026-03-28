import { Injectable, Logger } from '@nestjs/common';
import { MultiServerMCPClient } from '@langchain/mcp-adapters';
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages';
import { readSecret } from '../config/env.util';
import { createChatDeepSeek } from '../config/deepseek-chat';

@Injectable()
export class McpMapService {
  private readonly logger = new Logger(McpMapService.name);

  private model() {
    return createChatDeepSeek(0.3);
  }

  async runWithAmapTools(userMessage: string): Promise<string> {
    const key = readSecret(process.env.AMAP_MAPS_API_KEY);
    if (!key) {
      throw new Error('未配置 AMAP_MAPS_API_KEY，无法使用地图 MCP');
    }
    const mcpClient = new MultiServerMCPClient({
      mcpServers: {
        'amap-maps': {
          url: `https://mcp.amap.com/mcp?key=${key}`,
        },
      },
    });
    try {
      const tools = await mcpClient.getTools();
      if (!tools.length) {
        throw new Error('高德 MCP 未返回任何工具，请检查 Key 与网络');
      }
      this.logger.debug(`Amap MCP tools: ${tools.map((t) => t.name).join(', ')}`);
      const modelWithTools = this.model().bindTools(tools);
      const messages: BaseMessage[] = [
        new SystemMessage(
          '你是高德地图 MCP 助手。凡涉及地点、路线、距离、导航、出行、POI、周边等，**必须先调用下方工具**取得实时数据，再据工具返回用中文作答；禁止在未调用工具时凭常识编造具体路线、距离或路名。',
        ),
        new HumanMessage(userMessage),
      ];
      const maxIterations = 18;
      for (let i = 0; i < maxIterations; i++) {
        /** 首轮强制至少调用一次工具，避免与「关 MCP」一样纯模型瞎答 */
        const response = (await modelWithTools.invoke(
          messages,
          i === 0
            ? { tool_choice: 'required' as const }
            : { tool_choice: 'auto' as const },
        )) as AIMessage;
        messages.push(response);
        const toolCalls = response.tool_calls;
        if (!toolCalls?.length) {
          const c = response.content;
          return typeof c === 'string' ? c : JSON.stringify(c);
        }
        this.logger.debug(`MCP tool calls: ${toolCalls.map((t) => t.name).join(', ')}`);
        for (const tc of toolCalls) {
          const found = tools.find((t) => t.name === tc.name);
          if (found) {
            const toolResult = await found.invoke(tc.args as Record<string, unknown>);
            let contentStr: string;
            if (typeof toolResult === 'string') {
              contentStr = toolResult;
            } else if (toolResult && typeof toolResult === 'object' && 'text' in toolResult) {
              contentStr = String((toolResult as { text: string }).text);
            } else {
              contentStr = JSON.stringify(toolResult);
            }
            messages.push(
              new ToolMessage({
                content: contentStr,
                tool_call_id: tc.id ?? '',
              }),
            );
          }
        }
      }
      return '工具调用达到上限，请简化问题后重试。';
    } finally {
      await mcpClient.close().catch((e) => this.logger.warn(e));
    }
  }
}
