import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  DataType,
  IndexType,
  MetricType,
  MilvusClient,
} from '@zilliz/milvus2-sdk-node';
import { readSecret } from '../config/env.util';

/** 与 rag_book 一致：向量存 Milvus，元数据与账号在 PostgreSQL */
@Injectable()
export class MilvusService implements OnModuleInit {
  private readonly logger = new Logger(MilvusService.name);
  private client: MilvusClient | null = null;
  private ready: Promise<void> | null = null;
  private initError: Error | null = null;

  collectionName(): string {
    return process.env.MILVUS_COLLECTION_NAME?.trim() || 'ai_chat_txt_chunks';
  }

  vectorDim(): number {
    const n = parseInt(process.env.MILVUS_VECTOR_DIM || '1536', 10);
    return Number.isFinite(n) && n > 0 ? n : 1536;
  }

  async onModuleInit() {
    const addr = readSecret(process.env.MILVUS_ADDRESS);
    if (!addr) {
      this.logger.warn('MILVUS_ADDRESS 未配置，RAG 向量索引不可用');
      return;
    }
    const token = process.env.MILVUS_TOKEN?.trim() || '';
    try {
      this.client = new MilvusClient({
        address: addr,
        token: token || undefined,
      });
      await this.client.connectPromise;
      this.ready = this.ensureCollection();
      await this.ready;
    } catch (e) {
      this.initError = e instanceof Error ? e : new Error(String(e));
      this.logger.error('Milvus 初始化失败', this.initError);
      this.client = null;
    }
  }

  private async getClient(): Promise<MilvusClient> {
    if (this.initError && !this.client) {
      throw new Error(
        `Milvus 不可用：${this.initError.message}。请检查 MILVUS_ADDRESS / MILVUS_TOKEN`,
      );
    }
    if (!this.client) {
      throw new Error('未配置 MILVUS_ADDRESS，无法使用向量库');
    }
    if (this.ready) await this.ready;
    return this.client;
  }

  private async ensureCollection(): Promise<void> {
    const client = this.client!;
    await client.connectPromise;
    const name = this.collectionName();
    const dim = this.vectorDim();
    const has = await client.hasCollection({ collection_name: name });
    if (!has.value) {
      this.logger.log(`创建 Milvus 集合 ${name}，维度 ${dim}`);
      await client.createCollection({
        collection_name: name,
        fields: [
          {
            name: 'id',
            data_type: DataType.VarChar,
            max_length: 200,
            is_primary_key: true,
          },
          {
            name: 'document_id',
            data_type: DataType.VarChar,
            max_length: 64,
          },
          { name: 'user_id', data_type: DataType.VarChar, max_length: 64 },
          { name: 'chunk_index', data_type: DataType.Int32 },
          {
            name: 'content',
            data_type: DataType.VarChar,
            max_length: 16384,
          },
          { name: 'vector', data_type: DataType.FloatVector, dim },
        ],
      });
      await client.createIndex({
        collection_name: name,
        field_name: 'vector',
        index_type: IndexType.IVF_FLAT,
        metric_type: MetricType.COSINE,
        params: { nlist: 128 },
      });
    }
    try {
      await client.loadCollection({ collection_name: name });
    } catch {
      this.logger.debug('Milvus 集合可能已加载');
    }
  }

  async insertChunks(
    rows: Array<{
      id: string;
      documentId: string;
      userId: string;
      chunkIndex: number;
      content: string;
      vector: number[];
    }>,
  ): Promise<void> {
    if (rows.length === 0) return;
    const client = await this.getClient();
    const name = this.collectionName();
    const data = rows.map((r) => ({
      id: r.id,
      document_id: r.documentId,
      user_id: r.userId,
      chunk_index: r.chunkIndex,
      content: r.content.slice(0, 16380),
      vector: r.vector,
    }));
    await client.insert({ collection_name: name, data });
    await client.flush({ collection_names: [name] });
  }

  async deleteByDocumentId(documentId: string): Promise<void> {
    const client = await this.getClient();
    const name = this.collectionName();
    const safe = documentId.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    await client.delete({
      collection_name: name,
      filter: `document_id == "${safe}"`,
    });
    await client.flush({ collection_names: [name] });
  }

  async searchFiltered(
    documentId: string,
    userId: string,
    queryVector: number[],
    topK: number,
  ): Promise<Array<{ content: string; score: number }>> {
    const client = await this.getClient();
    const name = this.collectionName();
    const d = documentId.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const u = userId.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const filter = `document_id == "${d}" && user_id == "${u}"`;
    const res = await client.search({
      collection_name: name,
      data: queryVector,
      limit: topK,
      filter,
      output_fields: ['content', 'chunk_index'],
      metric_type: MetricType.COSINE,
    });
    const out: Array<{ content: string; score: number }> = [];
    const raw = res.results as unknown;
    const rows = Array.isArray(raw) ? raw : [];
    for (const row of rows) {
      const r = row as { content?: string; score?: number };
      const content = typeof r.content === 'string' ? r.content : '';
      const score = typeof r.score === 'number' ? r.score : 0;
      out.push({ content, score });
    }
    return out;
  }
}
