import { ChatDeepSeek } from '@langchain/deepseek';
import { readSecret } from './env.util';

/**
 * LangChain 官方 DeepSeek 集成（@langchain/deepseek），非 OpenAI 兼容类名。
 * @see https://docs.langchain.com/oss/javascript/integrations/chat/deepseek
 */
export function createChatDeepSeek(temperature: number): ChatDeepSeek {
  const apiKey = readSecret(process.env.DEEPSEEK_API_KEY);
  const baseURL = (
    readSecret(process.env.DEEPSEEK_BASE_URL) ||
    'https://api.deepseek.com/v1'
  ).replace(/\/$/, '');
  return new ChatDeepSeek({
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    apiKey,
    temperature,
    configuration: { baseURL },
  });
}
