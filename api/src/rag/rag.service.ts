import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { OpenAIEmbeddings } from '@langchain/openai';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { PreferencesService } from '../preferences/preferences.service';
import { readSecret } from '../config/env.util';
import { MilvusService } from '../milvus/milvus.service';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'txt');

  constructor(
    private readonly prisma: PrismaService,
    private readonly preferences: PreferencesService,
    private readonly milvus: MilvusService,
  ) {
    fs.mkdir(this.uploadDir, { recursive: true }).catch(() => undefined);
  }

  private embeddings(): OpenAIEmbeddings {
    const apiKey = readSecret(
      process.env.EMBEDDING_API_KEY || process.env.OPENAI_API_KEY,
    );
    const baseURL = (
      readSecret(process.env.EMBEDDING_BASE_URL) ||
      readSecret(process.env.OPENAI_BASE_URL) ||
      'https://api.openai.com/v1'
    ).replace(/\/$/, '');
    const model =
      process.env.EMBEDDING_MODEL ||
      process.env.EMBEDDING_MODEL_NAME ||
      'text-embedding-3-small';
    const dim = this.milvus.vectorDim();
    if (!apiKey) {
      throw new Error(
        '请配置 EMBEDDING_API_KEY 或 OPENAI_API_KEY 用于向量嵌入',
      );
    }
    return new OpenAIEmbeddings({
      model,
      apiKey,
      configuration: { baseURL },
      dimensions: dim,
    });
  }

  async saveUploadedFile(
    file: Express.Multer.File,
    userId: string,
  ): Promise<{
    id: string;
    filename: string;
  }> {
    if (!process.env.DATABASE_URL?.trim()) {
      throw new Error('DATABASE_URL 未配置');
    }
    const id = randomUUID();
    const safeName = file.originalname.replace(/[^\w.\u4e00-\u9fa5-]/g, '_');
    const storagePath = path.join(this.uploadDir, `${id}_${safeName}`);
    await fs.writeFile(storagePath, file.buffer);
    const text = file.buffer.toString('utf-8');
    await this.prisma.document.create({
      data: {
        id,
        userId,
        filename: safeName,
        storagePath,
      },
    });
    try {
      await this.indexDocument(id, userId, text);
    } catch (e) {
      await this.prisma.document.delete({ where: { id } }).catch(() => undefined);
      await fs.unlink(storagePath).catch(() => undefined);
      throw e;
    }
    return { id, filename: safeName };
  }

  private async indexDocument(
    documentId: string,
    userId: string,
    fullText: string,
  ) {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 800,
      chunkOverlap: 120,
    });
    const chunks = await splitter.createDocuments([fullText], [
      { documentId },
    ]);
    const embedder = this.embeddings();
    const batchSize = 8;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const slice = chunks.slice(i, i + batchSize);
      const contents = slice.map((c) => c.pageContent);
      const vectors = await embedder.embedDocuments(contents);
      const rows = slice.map((doc, j) => ({
        id: `${documentId}_${i + j}`,
        documentId,
        userId,
        chunkIndex: i + j,
        content: doc.pageContent,
        vector: vectors[j],
      }));
      await this.milvus.insertChunks(rows);
    }
    this.logger.log(`Indexed ${chunks.length} chunks in Milvus for ${documentId}`);
  }

  async listDocuments(userId: string): Promise<
    Array<{
      id: string;
      filename: string;
      createdAt: string;
      isDefault: boolean;
    }>
  > {
    const def = await this.preferences.getDefaultDocumentId(userId);
    const rows = await this.prisma.document.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row: { id: string; filename: string; createdAt: Date }) => ({
      id: row.id,
      filename: row.filename,
      createdAt: row.createdAt.toISOString(),
      isDefault: def === row.id,
    }));
  }

  async deleteDocument(id: string, userId: string): Promise<void> {
    const doc = await this.prisma.document.findFirst({
      where: { id, userId },
    });
    if (!doc) throw new Error('文档不存在或无权删除');
    await this.milvus.deleteByDocumentId(id);
    await fs.unlink(doc.storagePath).catch(() => undefined);
    await this.prisma.document.delete({ where: { id } });
    const def = await this.preferences.getDefaultDocumentId(userId);
    if (def === id) await this.preferences.setDefaultDocumentId(userId, null);
  }

  async setDefault(id: string, userId: string): Promise<void> {
    if (!process.env.DATABASE_URL?.trim()) {
      throw new Error('DATABASE_URL 未配置');
    }
    const found = await this.prisma.document.findFirst({
      where: { id, userId },
    });
    if (!found) throw new Error('文档不存在');
    await this.preferences.setDefaultDocumentId(userId, id);
  }

  async retrieveContext(
    documentId: string,
    userId: string,
    query: string,
    topK = 5,
  ): Promise<string> {
    const embedder = this.embeddings();
    const [qvec] = await embedder.embedDocuments([query]);
    const hits = await this.milvus.searchFiltered(
      documentId,
      userId,
      qvec,
      topK,
    );
    if (hits.length === 0) return '';
    return hits
      .map((h, i) => `[片段${i + 1}] ${h.content}`)
      .join('\n\n');
  }
}
