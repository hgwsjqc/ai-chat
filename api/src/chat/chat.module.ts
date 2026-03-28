import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { McpModule } from '../mcp/mcp.module';
import { RagModule } from '../rag/rag.module';
import { PreferencesModule } from '../preferences/preferences.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [McpModule, RagModule, PreferencesModule, AuthModule],
  providers: [ChatService],
  controllers: [ChatController],
})
export class ChatModule {}
