import { readFile } from 'node:fs/promises';

import { syncThemes } from './sync';

interface ParsedArguments {
  command?: string;
  configPath?: string;
  cwd?: string;
  dryRun: boolean;
  help: boolean;
  version: boolean;
}

const HELP_TEXT = `Jishuya Theme Kit

用法：
  jishuya-theme-kit sync [--config <path>] [--cwd <path>] [--dry-run]
  jishuya-theme-kit --version

命令：
  sync       按 theme-kit.config.* 同步项目启用的主题资源

选项：
  -c, --config <path>  指定配置文件
  --cwd <path>         指定业务项目目录
  --dry-run            只校验配置和资源，不写入文件
  -h, --help           显示帮助
  -v, --version        显示版本
`;

function readOptionValue(args: string[], index: number, option: string): string {
  const value = args[index + 1];
  if (!value || value.startsWith('-')) throw new Error(`${option} 缺少参数。`);
  return value;
}

function parseArguments(args: string[]): ParsedArguments {
  const parsed: ParsedArguments = { dryRun: false, help: false, version: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]!;
    if (!argument.startsWith('-') && !parsed.command) {
      parsed.command = argument;
      continue;
    }
    if (argument === '-h' || argument === '--help') parsed.help = true;
    else if (argument === '-v' || argument === '--version') parsed.version = true;
    else if (argument === '--dry-run') parsed.dryRun = true;
    else if (argument === '-c' || argument === '--config') {
      parsed.configPath = readOptionValue(args, index, argument);
      index += 1;
    } else if (argument === '--cwd') {
      parsed.cwd = readOptionValue(args, index, argument);
      index += 1;
    } else {
      throw new Error(`未知参数：${argument}`);
    }
  }
  return parsed;
}

async function readPackageVersion(): Promise<string> {
  const packageJson = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { version: string };
  return packageJson.version;
}

/** 执行 Theme Kit 命令行入口。 */
export async function runCli(args: string[] = process.argv.slice(2)): Promise<void> {
  const parsed = parseArguments(args);
  if (parsed.version) {
    console.log(await readPackageVersion());
    return;
  }
  if (parsed.help || !parsed.command) {
    console.log(HELP_TEXT);
    return;
  }
  if (parsed.command !== 'sync') throw new Error(`未知命令：${parsed.command}`);

  const result = await syncThemes({
    configPath: parsed.configPath,
    cwd: parsed.cwd,
    dryRun: parsed.dryRun,
  });
  const action = parsed.dryRun ? '已验证' : '已同步';
  console.log(
    `${action} ${result.themeIds.length} 套主题到 ${result.outputDirectory}，资源地址 ${result.assetBaseUrl}。`,
  );
}
