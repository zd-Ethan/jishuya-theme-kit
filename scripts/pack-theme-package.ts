import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { WORKSPACE_ROOT } from './shared';

const PACKAGE_ARTIFACT_ROOT = path.join(WORKSPACE_ROOT, 'artifacts/npm');

/** 运行 npm pack，并把 tarball 固定输出到忽略的构建产物目录。 */
async function main(): Promise<void> {
  await mkdir(PACKAGE_ARTIFACT_ROOT, { recursive: true });
  const npmCliPath = process.env.npm_execpath;
  if (!npmCliPath) throw new Error('无法定位当前 npm CLI。请通过 npm run pack:theme-kit 执行。');
  const child = spawn(
    process.execPath,
    [
      npmCliPath,
      'pack',
      '--workspace',
      '@jishuya-ui/theme-kit',
      '--pack-destination',
      PACKAGE_ARTIFACT_ROOT,
    ],
    {
      cwd: WORKSPACE_ROOT,
      stdio: 'inherit',
    },
  );
  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (exitCode !== 0) throw new Error(`npm pack 失败，退出码：${exitCode ?? 'unknown'}`);
}

await main();
