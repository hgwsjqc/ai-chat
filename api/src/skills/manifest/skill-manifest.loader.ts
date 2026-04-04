import { existsSync } from 'fs';
import * as fs from 'fs/promises';
import * as path from 'path';
import { getSkillsRepoRoot } from '../../documents/documents-extract.util';
import type { SkillManifest } from './skill-manifest.types';
import { SkillManifestSchema } from './skill-manifest.schema';

/**
 * 优先读取 third_party 技能目录下的 manifest.json，否则使用 api 内置 manifests/{id}.json。
 */
export async function loadSkillManifest(skillId: string): Promise<SkillManifest> {
  const bundledPath = path.join(__dirname, '..', 'manifests', `${skillId}.json`);
  const repoPath = path.join(
    getSkillsRepoRoot(),
    'skills',
    skillId,
    'manifest.json',
  );

  const tryPaths = [repoPath, bundledPath];
  let lastErr: unknown;
  for (const p of tryPaths) {
    if (!existsSync(p)) continue;
    try {
      const raw = await fs.readFile(p, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      return SkillManifestSchema.parse(parsed);
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    `无法加载技能 manifest（${skillId}）。已尝试：${tryPaths.join(', ')}。${lastErr instanceof Error ? lastErr.message : ''}`,
  );
}
