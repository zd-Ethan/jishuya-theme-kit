import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const WORKSPACE_ROOT = path.resolve(import.meta.dirname, '..');

/** 读取 UTF-8 文本。 */
export async function readText(filePath: string): Promise<string> {
  return readFile(filePath, 'utf8');
}

/** 计算可用于构建缓存和来源审计的 SHA-256。 */
export function sha256(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

/** 将 Windows 路径转换为稳定的斜杠形式。 */
export function normalizePath(filePath: string): string {
  return filePath.replaceAll('\\', '/');
}

/** 读取依赖包版本。 */
export async function readPackageVersion(packageRoot: string): Promise<string> {
  const packageJson = JSON.parse(await readText(path.join(packageRoot, 'package.json'))) as {
    version: string;
  };
  return packageJson.version;
}
