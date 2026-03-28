import { Module } from '@nestjs/common';
import { McpMapService } from './mcp-map.service';

@Module({
  providers: [McpMapService],
  exports: [McpMapService],
})
export class McpModule {}
