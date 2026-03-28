import { existsSync } from 'fs';
import { join } from 'path';
import { config } from 'dotenv';

/**
 * 必须在任何读取 process.env 的模块之前执行（故由 main.ts 第一行 import）。
 * 否则 DatabaseModule 的 useFactory 可能在 dotenv 加载前就执行，导致 DATABASE_URL 为空。
 */
function loadEnvFiles() {
  const apiEnv = join(__dirname, '..', '.env');
  const rootEnv = join(__dirname, '..', '..', '.env');

  const tried: string[] = [];

  const tryLoad = (path: string, override: boolean) => {
    if (!existsSync(path)) return;
    config({ path, override });
    tried.push(path);
  };

  tryLoad(rootEnv, false);
  tryLoad(apiEnv, true);

  if (tried.length === 0) {
    const cwdRoot = join(process.cwd(), '.env');
    const cwdApi = join(process.cwd(), 'api', '.env');
    tryLoad(cwdRoot, false);
    tryLoad(cwdApi, true);
  }

  if (process.env.NODE_ENV !== 'production') {
    const hasAmap = Boolean(
      process.env.AMAP_MAPS_API_KEY?.trim().replace(/^["']|["']$/g, ''),
    );
    const hasDb = Boolean(
      process.env.DATABASE_URL?.trim().replace(/^["']|["']$/g, ''),
    );
    console.log(
      `[env] files: ${tried.join(' → ') || '(none)'}, DATABASE_URL: ${hasDb ? 'yes' : 'no'}, AMAP_MAPS_API_KEY: ${hasAmap ? 'yes' : 'no'}`,
    );
  }
}

loadEnvFiles();
