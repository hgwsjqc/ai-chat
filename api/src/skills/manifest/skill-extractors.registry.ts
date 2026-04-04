import type { DocumentsService } from '../../documents/documents.service';

/** 与 manifest.extractorKey 对应 */
export type ExtractBufferFn = (
  documents: DocumentsService,
  buffer: Buffer,
) => Promise<{ text: string }>;

const extractors = new Map<string, ExtractBufferFn>([
  ['pdf', async (documents, buffer) => documents.extractPdf(buffer)],
  ['pptx', async (documents, buffer) => documents.extractPptx(buffer)],
]);

export function extractTextByKey(
  key: string | undefined,
  documents: DocumentsService,
  buffer: Buffer,
): Promise<string> {
  if (!key?.trim()) {
    return Promise.reject(
      new Error('manifest 未配置 extractorKey，无法从上传文件提取文本'),
    );
  }
  const fn = extractors.get(key);
  if (!fn) {
    return Promise.reject(
      new Error(
        `未知的 extractorKey「${key}」。请在 skill-extractors.registry 中注册对应提取器。`,
      ),
    );
  }
  return fn(documents, buffer).then((r) => r.text);
}
