/**
 * 读取 .env 里的密钥并去掉首尾引号与空格，避免 "sk-xxx" 被原样传入导致鉴权失败
 */
export function readSecret(value: string | undefined): string | undefined {
  if (value == null) return undefined;
  const t = value.trim().replace(/^["']|["']$/g, '');
  return t || undefined;
}
