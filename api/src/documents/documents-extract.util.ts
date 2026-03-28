import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';

const execFileAsync = promisify(execFile);

/** 与 install-skills.mjs 克隆目录一致；可用 SKILLS_REPO_PATH 覆盖 */
export function getSkillsRepoRoot(): string {
  const env = process.env.SKILLS_REPO_PATH?.trim();
  if (env) return path.resolve(env);
  return path.resolve(process.cwd(), '..', 'third_party', 'hgwsjqc-skills');
}

export function getSkillMdPath(kind: 'pdf' | 'pptx'): string {
  return path.join(getSkillsRepoRoot(), 'skills', kind, 'SKILL.md');
}

export function isSkillRepoPresent(kind: 'pdf' | 'pptx'): boolean {
  return existsSync(getSkillMdPath(kind));
}

export function pythonExecutable(): string {
  return (
    process.env.PYTHON_PATH ||
    process.env.PYTHON ||
    (process.platform === 'win32' ? 'python' : 'python3')
  );
}

/** dist/documents → api/scripts */
export function scriptPath(filename: string): string {
  return path.join(__dirname, '..', '..', 'scripts', filename);
}

export async function withTempFile(
  buffer: Buffer,
  suffix: string,
  fn: (filePath: string, tmpDir: string) => Promise<string>,
): Promise<string> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-doc-'));
  const filePath = path.join(tmpDir, `input${suffix}`);
  await fs.writeFile(filePath, buffer);
  try {
    return await fn(filePath, tmpDir);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

/** skills/pptx: python -m markitdown presentation.pptx */
export async function extractPptxMarkitdown(buffer: Buffer): Promise<string> {
  return withTempFile(buffer, '.pptx', async (filePath) => {
    const py = pythonExecutable();
    const { stdout } = await execFileAsync(py, ['-m', 'markitdown', filePath], {
      maxBuffer: 50 * 1024 * 1024,
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1' },
    });
    return (stdout || '').trim();
  });
}

/** skills/pdf: pypdf 逐页 extract_text */
export async function extractPdfPypdf(buffer: Buffer): Promise<string> {
  return withTempFile(buffer, '.pdf', async (filePath) => {
    const py = pythonExecutable();
    const script = scriptPath('extract_pdf_pypdf.py');
    const { stdout } = await execFileAsync(py, [script, filePath], {
      maxBuffer: 50 * 1024 * 1024,
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1' },
    });
    return (stdout || '').trim();
  });
}
