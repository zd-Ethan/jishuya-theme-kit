import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import less from 'less';

import { createArcoComponentCss, createArcoLessVariables } from '../packages/theme-kit/src/adapters/arco';
import type { ThemeRecipe } from '../packages/theme-kit/src/types';
import { sha256, WORKSPACE_ROOT } from './shared';

const CACHE = path.join(WORKSPACE_ROOT, '.theme-cache/arco');
const SOURCE = '@import "@arco-design/web-vue/es/index.less";';

/** 保留原始 Less 结果作为还原校验基准，避免每次生成都重新编译组件库。 */
export async function compileArcoThemes(themes: ThemeRecipe[], version: string): Promise<string[]> {
  await mkdir(CACHE, { recursive: true });
  const files: string[] = [];
  for (const theme of themes) {
    const modifyVars = createArcoLessVariables(theme);
    const overrides = createArcoComponentCss(theme);
    const key = sha256(JSON.stringify([version, less.version, SOURCE, modifyVars, overrides]));
    const file = path.join(CACHE, key + '.css');
    files.push(file);
    const cached = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (cached && cached.endsWith(overrides)) continue;
    const result = await less.render(SOURCE, {
      filename: path.join(WORKSPACE_ROOT, 'generated', theme.id + '.less'),
      javascriptEnabled: true,
      paths: [path.join(WORKSPACE_ROOT, 'node_modules')],
      modifyVars,
    });
    await writeFile(file, result.css + '\n' + overrides);
    if (files.length % 50 === 0) console.log('Arco Less', files.length, '/', themes.length);
  }
  return files;
}

/** 只记录出现变化的行，避免同时持有数百 MB 的完整样式。 */
async function collectChanges(files: string[], base: string[]) {
  const changes = new Map<number, string[]>();
  for (const [index, file] of files.entries()) {
    const lines = (await readFile(file, 'utf8')).split('\n');
    assert.equal(lines.length, base.length, 'Arco 样式结构变化，请检查 Less 输出');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i] === base[i] && !changes.has(i)) continue;
      const column = changes.get(i) ?? Array<string>(index).fill(base[i]);
      // 切断子串对完整 CSS 源文本的引用。
      column.push(Buffer.from(lines[i]).toString());
      changes.set(i, column);
    }
  }
  return changes;
}

/** 对照原始声明生成共享 CSS，保留选择器、优先级和局部颜色变量的求值位置。 */
export async function createArcoStyles(files: string[]) {
  const base = (await readFile(files[0], 'utf8')).split('\n');
  const changes = await collectChanges(files, base);
  const columns = new Map<string, string>();
  const themes = files.map(() => ':root{');

  // 仅合并在所有主题中均相同的值序列。
  function variable(values: string[]): string {
    const key = JSON.stringify(values);
    let name = columns.get(key);
    if (!name) {
      name = '--jya' + columns.size.toString(36);
      columns.set(key, name);
      values.forEach((value, i) => { themes[i] += name + ':' + value + ';'; });
    }
    return 'var(' + name + ')';
  }

  for (const [line, column] of changes) {
    const match = base[line].match(/^((?:\.arco-textarea-wrapper \{ | {2})[\w-]+: )(.+?)( !important)?(;(?: \})?)$/);
    assert(match, '无法拆分 Arco 声明 ' + base[line]);
    const prefix = match[1];
    const suffix = (match[3] ?? '') + match[4];
    const values = column.map((text) => {
      assert(text.startsWith(prefix) && text.endsWith(suffix), 'Arco 声明结构不一致 ' + text);
      const value = text.slice(prefix.length, -suffix.length);
      assert(!/[;{}!]|^(initial|inherit|unset|revert|revert-layer)$/.test(value), '无法提取 ' + value);
      return value;
    });
    let replacement: string;
    if (values.some((value) => value.includes('var('))) {
      // border 和 box-shadow 只提取长度，颜色仍在原组件的作用域解析。
      const parts = values.map((value) => value.split(/(-?\d+(?:\.\d+)?px)/));
      assert(parts.every((row) => row.length === parts[0].length));
      replacement = parts[0].map((part, i) => {
        if (parts.every((row) => row[i] === part)) return part;
        assert(i % 2 === 1, '无法共享包含局部变量的声明 ' + base[line]);
        return variable(parts.map((row) => row[i]));
      }).join('');
    } else {
      replacement = variable(values);
    }
    base[line] = prefix + replacement + suffix;
  }
  return { css: base.join('\n'), themes: themes.map((value) => value + '}\n') };
}

/** 回放实际分发的变量文件，逐字节验证拆分未改变原始 Less 结果。 */
export function restoreArcoCss(base: string, theme: string): string {
  const values = new Map(Array.from(theme.matchAll(/(--jya\w+):([^;]+);/g), (match) => [match[1], match[2]]));
  return base.replace(/var\((--jya\w+)\)/g, (_, name: string) => {
    const value = values.get(name);
    assert(value, '缺少 Arco 变量 ' + name);
    return value;
  });
}
