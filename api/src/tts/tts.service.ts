import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);

  async synthesize(text: string): Promise<{
    audioBase64: string | null;
    mimeType: string;
    fallback: boolean;
  }> {
    const key =
      process.env.TTS_OPENAI_API_KEY ||
      process.env.OPENAI_API_KEY;
    const baseURL =
      process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
    if (!key) {
      this.logger.warn('无 TTS/OPENAI 密钥，返回 fallback');
      return {
        audioBase64: null,
        mimeType: 'audio/mpeg',
        fallback: true,
      };
    }
    const openai = new OpenAI({ apiKey: key, baseURL });
    try {
      const res = await openai.audio.speech.create({
        model: process.env.TTS_MODEL || 'tts-1',
        voice: (process.env.TTS_VOICE as 'alloy') || 'alloy',
        input: text.slice(0, 4000),
      });
      const buf = Buffer.from(await res.arrayBuffer());
      return {
        audioBase64: buf.toString('base64'),
        mimeType: 'audio/mpeg',
        fallback: false,
      };
    } catch (e) {
      this.logger.error('TTS 失败', e);
      return { audioBase64: null, mimeType: 'audio/mpeg', fallback: true };
    }
  }
}
