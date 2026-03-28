import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';

@Module({
  imports: [DocumentsModule],
  controllers: [SkillsController],
  providers: [SkillsService],
})
export class SkillsModule {}
