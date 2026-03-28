import { Body, Controller, Post } from '@nestjs/common';
import { TtsService } from './tts.service';

class TtsBody {
  text!: string;
}

@Controller('tts')
export class TtsController {
  constructor(private readonly tts: TtsService) {}

  @Post()
  async post(@Body() body: TtsBody) {
    if (!body.text?.trim()) {
      return { error: 'text 为空' };
    }
    return this.tts.synthesize(body.text);
  }
}
