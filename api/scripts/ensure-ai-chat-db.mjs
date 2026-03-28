/**
 * 使用 DATABASE_URL 中的账号，先连到默认库 postgres，再创建目标库（若不存在）。
 * 用法：在 api 目录执行 node scripts/ensure-ai-chat-db.mjs
 */
import pg from 'pg';
import { config } from 'dotenv';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '..', '.env') });

const raw = process.env.DATABASE_URL?.trim();
if (!raw) {
  console.error('DATABASE_URL 未设置');
  process.exit(1);
}

const m = raw.match(/\/([^/?]+)(\?|$)/);
const dbName = m ? m[1] : '';
if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) {
  console.error('无法从 DATABASE_URL 安全解析库名');
  process.exit(1);
}

const adminUrl = raw.replace(/\/[^/?]+(\?|$)/, '/postgres$1');

const client = new pg.Client({ connectionString: adminUrl });
try {
  await client.connect();
  const r = await client.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [dbName],
  );
  if (r.rowCount === 0) {
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`已创建数据库: ${dbName}`);
  } else {
    console.log(`数据库已存在: ${dbName}`);
  }
} finally {
  await client.end().catch(() => undefined);
}
