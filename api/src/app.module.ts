import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { DatabaseInitService } from './database/database-init.service';
import { MilvusModule } from './milvus/milvus.module';
import { AuthModule } from './auth/auth.module';
import { PreferencesModule } from './preferences/preferences.module';
import { RagModule } from './rag/rag.module';
import { McpModule } from './mcp/mcp.module';
import { ChatModule } from './chat/chat.module';
import { TtsModule } from './tts/tts.module';
import { DocumentsModule } from './documents/documents.module';
import { SkillsModule } from './skills/skills.module';

@Module({
  imports: [
    DatabaseModule,
    MilvusModule,
    AuthModule,
    PreferencesModule,
    RagModule,
    McpModule,
    ChatModule,
    TtsModule,
    DocumentsModule,
    SkillsModule,
  ],
  providers: [DatabaseInitService],
})
export class AppModule {}
