/**
 * PostgreSQL 在 Windows 上可能返回系统本地化错误信息，经 JSON 传到浏览器易乱码。
 * 对常见 code 返回固定 UTF-8 中文说明；其余在日志中保留完整 Error。
 */
export function friendlyDatabaseMessage(err: unknown): string {
  if (!err || typeof err !== 'object') {
    return err instanceof Error ? err.message : '服务器内部错误';
  }

  const e = err as { code?: string; message?: string };
  const code = e.code;

  if (code === '3D000') {
    return '数据库不存在：请先在 PostgreSQL 中创建库 ai_chat（可用 scripts/create-ai_chat-database.sql），执行 npm run prisma:push 同步表结构，并确认 DATABASE_URL 正确。';
  }
  if (code === '28P01') {
    return '数据库登录失败：请检查 DATABASE_URL 中的用户名与密码。';
  }
  if (code === '42P01') {
    return '数据表不存在：请重启后端以执行自动建表（需能正常连接数据库）。';
  }
  if (code === 'ECONNREFUSED') {
    return '无法连接 PostgreSQL：请确认数据库服务已启动，且主机与端口与 DATABASE_URL 一致。';
  }

  const msg = typeof e.message === 'string' ? e.message : '';
  if (/ECONNREFUSED|connect ECONNREFUSED/i.test(msg)) {
    return '无法连接 PostgreSQL：请确认数据库服务已启动。';
  }
  if (/database "ai_chat" does not exist/i.test(msg)) {
    return '数据库 ai_chat 不存在：请先执行 CREATE DATABASE ai_chat; 或使用 scripts/create-ai_chat-database.sql。';
  }

  if (code && /^[0-9A-Z]{5}$/.test(code)) {
    if (msg && /^[\x20-\x7E\n\r]+$/.test(msg)) {
      return msg;
    }
    return `数据库错误（${code}）。若尚未创建库 ai_chat，请先执行 CREATE DATABASE ai_chat;。详情见服务端控制台日志。`;
  }

  return msg || '数据库操作失败';
}

export function isPgLikeError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  return typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code);
}
