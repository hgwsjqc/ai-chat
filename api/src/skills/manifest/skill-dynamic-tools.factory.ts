import { randomBytes } from 'crypto';
import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import { DynamicStructuredTool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { z } from 'zod';
import { getSkillsRepoRoot } from '../../documents/documents-extract.util';
import { pythonExecutable, scriptPath } from '../../documents/documents-extract.util';
import type {
  SkillManifest,
  SkillToolDef,
  SkillToolParameterDef,
} from './skill-manifest.types';

const execFileAsync = promisify(execFile);

const EXEC_TIMEOUT_MS = 120_000;

function buildZodForParameters(
  parameters: SkillToolParameterDef[],
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const p of parameters) {
    let base: z.ZodTypeAny;
    if (p.type === 'string') {
      base = z.string().describe(p.description);
    } else if (p.type === 'number') {
      base = z.number().describe(p.description);
    } else {
      base = z.array(z.string()).describe(p.description);
    }
    shape[p.name] = p.optional ? base.optional() : base;
  }
  return z.object(shape);
}

/** 仅允许工作目录、技能根、产物目录下的路径 */
function resolveAllowedPath(
  raw: string,
  workDir: string,
  skillRoot: string,
  outDir: string,
): string {
  const resolved = path.isAbsolute(raw)
    ? path.normalize(raw)
    : path.join(workDir, raw);
  const abs = path.resolve(resolved);
  const roots = [
    path.resolve(workDir),
    path.resolve(skillRoot),
    path.resolve(outDir),
  ];
  for (const root of roots) {
    const prefix = root + path.sep;
    if (abs === root || abs.startsWith(prefix)) {
      return abs;
    }
  }
  throw new Error(`路径不在允许范围内：${raw}`);
}

function coerceArg(v: unknown): string {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'string') return v;
  if (v === undefined || v === null) return '';
  return String(v);
}

async function runPythonJsonArtifact(
  outDir: string,
  tool: SkillToolDef,
  args: Record<string, unknown>,
  artifacts: { filename: string; url: string }[],
): Promise<string> {
  const ex = tool.executor;
  if (ex.kind !== 'pythonJsonArtifact') {
    throw new Error(`内部错误：期望 pythonJsonArtifact`);
  }

  const name = `skill-${Date.now()}-${randomBytes(4).toString('hex')}${ex.fileExtension}`;
  const outPath = path.join(outDir, name);
  const payload: Record<string, unknown> = { path: outPath };
  for (const key of ex.payloadFields) {
    payload[key] = args[key];
  }
  const jsonPath = `${outPath}.json`;
  await fs.writeFile(jsonPath, JSON.stringify(payload), 'utf8');
  try {
    const py = pythonExecutable();
    await execFileAsync(py, [scriptPath(ex.script), jsonPath], {
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1' },
      timeout: EXEC_TIMEOUT_MS,
    });
  } finally {
    await fs.unlink(jsonPath).catch(() => undefined);
  }

  artifacts.push({
    filename: name,
    url: `/api/skills/artifacts/${name}`,
  });

  return JSON.stringify({
    ok: true,
    message: ex.successMessage,
    filename: name,
    url: `/api/skills/artifacts/${name}`,
  });
}

async function runSkillRepoArgv(
  skillId: string,
  workDir: string,
  outDir: string,
  tool: SkillToolDef,
  args: Record<string, unknown>,
  artifacts: { filename: string; url: string }[],
): Promise<string> {
  const ex = tool.executor;
  if (ex.kind !== 'skillRepoArgv') {
    throw new Error(`内部错误：期望 skillRepoArgv`);
  }

  const skillRoot = path.join(getSkillsRepoRoot(), 'skills', skillId);
  const scriptAbs = path.resolve(path.join(skillRoot, ex.scriptRelativePath));
  const relToSkill = path.relative(path.resolve(skillRoot), scriptAbs);
  if (relToSkill.startsWith('..') || path.isAbsolute(relToSkill)) {
    throw new Error('非法脚本路径');
  }
  if (!existsSync(scriptAbs)) {
    throw new Error(`脚本不存在：${ex.scriptRelativePath}（请确认已安装 third_party/hgwsjqc-skills）`);
  }

  const cwd = path.resolve(
    path.join(skillRoot, ex.cwdRelative?.trim() || 'scripts'),
  );
  const py = pythonExecutable();
  const argv: string[] = [scriptAbs];
  for (const part of ex.argvTemplate) {
    if ('literal' in part) {
      argv.push(part.literal);
      continue;
    }
    const v = args[part.param];
    if (v === undefined || v === null) {
      if (part.optional) continue;
      throw new Error(`缺少参数：${part.param}`);
    }
    const s = coerceArg(v);
    const resolved = resolveAllowedPath(s, workDir, skillRoot, outDir);
    argv.push(resolved);
  }

  const scriptsDir = path.join(skillRoot, 'scripts');
  const pythonpath = [cwd, scriptsDir, skillRoot].join(path.delimiter);

  const { stdout, stderr } = await execFileAsync(py, argv, {
    cwd,
    maxBuffer: 20 * 1024 * 1024,
    windowsHide: true,
    timeout: EXEC_TIMEOUT_MS,
    env: {
      ...process.env,
      PYTHONUTF8: '1',
      PYTHONPATH: pythonpath,
    },
  });

  const copyArtifact = async (p: string) => {
    if (!existsSync(p)) return;
    const destName = `skill-${Date.now()}-${randomBytes(4).toString('hex')}-${path.basename(p)}`;
    const dest = path.join(outDir, destName);
    await fs.copyFile(p, dest);
    artifacts.push({
      filename: destName,
      url: `/api/skills/artifacts/${destName}`,
    });
  };

  for (const key of ex.artifactOutputKeys ?? []) {
    const raw = args[key];
    if (typeof raw !== 'string' && typeof raw !== 'number') continue;
    const p = resolveAllowedPath(coerceArg(raw), workDir, skillRoot, outDir);
    await copyArtifact(p);
  }

  if (ex.artifactFromPrefix) {
    const raw = args[ex.artifactFromPrefix.param];
    if (typeof raw === 'string' || typeof raw === 'number') {
      let base = resolveAllowedPath(coerceArg(raw), workDir, skillRoot, outDir);
      const suf = ex.artifactFromPrefix.suffix;
      if (suf && !base.endsWith(suf)) {
        base += suf;
      }
      await copyArtifact(base);
    }
  }

  const out = (stdout || '').trim();
  const err = (stderr || '').trim();
  return JSON.stringify({
    ok: true,
    stdout: out.slice(0, 24000),
    stderr: err.slice(0, 8000),
  });
}

async function runToolExecutor(
  skillId: string,
  workDir: string,
  outDir: string,
  tool: SkillToolDef,
  input: Record<string, unknown>,
  artifacts: { filename: string; url: string }[],
): Promise<string> {
  const k = tool.executor.kind;
  if (k === 'pythonJsonArtifact') {
    return runPythonJsonArtifact(outDir, tool, input, artifacts);
  }
  if (k === 'skillRepoArgv') {
    return runSkillRepoArgv(skillId, workDir, outDir, tool, input, artifacts);
  }
  throw new Error(`未知 executor：${k}`);
}

export function buildToolsFromManifest(
  manifest: SkillManifest,
  skillId: string,
  workDir: string,
  outDir: string,
  artifacts: { filename: string; url: string }[],
): StructuredToolInterface[] {
  const list: StructuredToolInterface[] = [];
  for (const tool of manifest.tools) {
    const schema = buildZodForParameters(tool.parameters);
    list.push(
      new DynamicStructuredTool({
        name: tool.name,
        description: tool.description,
        schema,
        func: async (input: Record<string, unknown>) =>
          runToolExecutor(skillId, workDir, outDir, tool, input, artifacts),
      }),
    );
  }
  return list;
}
