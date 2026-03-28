/**
 * 将 https://github.com/hgwsjqc/skills 浅克隆到 third_party/hgwsjqc-skills
 * 用法（在 ai-chat 根目录）：node scripts/install-skills.mjs
 */
import { existsSync } from 'fs';
import { execSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const target = join(root, 'third_party', 'hgwsjqc-skills');
const repo = 'https://github.com/hgwsjqc/skills.git';

function main() {
  try {
    execSync('git --version', { stdio: 'pipe' });
  } catch {
    console.error('需要已安装 git 并可在 PATH 中使用。');
    process.exit(1);
  }

  if (existsSync(join(target, '.git'))) {
    console.log('已存在，执行 git pull …');
    execSync('git pull --ff-only', { cwd: target, stdio: 'inherit' });
  } else {
    console.log(`克隆到 ${target} …`);
    execSync(`git clone --depth 1 ${repo} "${target}"`, {
      stdio: 'inherit',
      shell: true,
    });
  }

  console.log('\n完成。PPTX / PDF 技能路径：');
  console.log(`  ${join(target, 'skills', 'pptx')}`);
  console.log(`  ${join(target, 'skills', 'pdf')}`);
}

main();
