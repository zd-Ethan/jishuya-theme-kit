import { contrastRatio, hexToRgb, mixColors } from '../packages/theme-kit/src/color';

export interface StringersColorToken {
  key: string;
  value: string;
}

type StringersColorRole = 'background' | 'surface' | 'text' | 'secondary' | 'primary' | 'border';

const ROLE_ALIASES: Record<StringersColorRole, string[]> = {
  background: ['canvas-floor', 'canvas', 'background', 'backdrop', 'page', 'ground', 'house', 'coal', 'pit', 'body', 'bg', 'plinth', 'base', 'floor', 'paper', 'stage', 'sand', 'cream', 'baize', 'sheet', 'air', '底', '底色', '页面底', '画布'],
  surface: ['surface', 'panel', 'card', 'deck', 'shelf', 'slab', 'tile', 'sheet', 'chrome', 'shell', 'well', 'raised', '面', '卡片'],
  text: ['ink', 'text', 'text-1', 'text1', 'foreground', 'fg', 'screen', 'on-stage', 'type-ink', 'charcoal', 'carbon', 'graphite', '字', '文字', '正文', '主文字'],
  secondary: ['secondary', 'muted', 'subtle', 'ink-2', 'text-2', 'text2', 'text-3', 'tertiary', 'stone', 'gravel', 'silk', 'alu', 'pencil', '次级', '次字', '次要文字'],
  primary: ['primary', 'accent', 'brand', 'action', 'interactive', 'signature', 'signal', 'live', 'green', 'jade', 'bronze', 'cue', 'pink', 'cherry', 'cta', '强调', '强调色', '主色'],
  border: ['hairline', 'border', 'stroke', 'divider', 'line', 'rule', 'seam', 'hair', '分隔线', '发丝'],
};

function normalizeHex(value: string): string | undefined {
  const match = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!match) return undefined;
  let hex = match[1]!;
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((character) => character + character).join('');
  return '#' + hex.toLocaleLowerCase();
}

function normalizeKey(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g, '-').replace(/^-|-$/g, '');
}

/** 从 Markdown 色板中读取 Hex 列，并保留角色与用途供语义映射使用。 */
export function parseMarkdownColorTokens(content: string): StringersColorToken[] {
  const output: StringersColorToken[] = [];
  let colorColumn = -1;
  let roleColumn = -1;
  let usageColumns: number[] = [];
  for (const line of content.split(/\r?\n/)) {
    if (!line.includes('|')) {
      colorColumn = -1;
      roleColumn = -1;
      usageColumns = [];
      continue;
    }
    const cells = line.split('|').map((cell) => cell.trim());
    const headers = cells.map((cell) => cell.replaceAll('`', '').toLocaleLowerCase());
    const nextColorColumn = headers.findIndex((cell) => /^(?:hex|color|colour|颜色|色值|颜色值|色|值|dark|value|材质)$/.test(cell));
    if (nextColorColumn >= 0) {
      colorColumn = nextColorColumn;
      roleColumn = headers.indexOf('token');
      if (roleColumn < 0) roleColumn = headers.findIndex((cell) => /^(?:role|角色|名称|name)$/.test(cell));
      if (roleColumn < 0) roleColumn = 1;
      usageColumns = headers.flatMap((cell, index) =>
        /^(?:use|usage|用法|用途|角色|允许出现在|notes?|说明|meaning|description)$/.test(cell) && index !== roleColumn ? [index] : [],
      );
      continue;
    }
    if (colorColumn < 0 || roleColumn < 0 || cells.length <= Math.max(colorColumn, roleColumn) || cells.every((cell) => /^[-: ]+$/.test(cell))) continue;
    const colorCell = cells[colorColumn] ?? '';
    const match = colorCell.match(/#([a-f0-9]{3,8})\b[\x60*\s]*(?:@\s*)?(\d+(?:\.\d+)?%|0\.\d+)?/i);
    if (!match) continue;
    let value = normalizeHex('#' + match[1]);
    if (value?.length === 7 && match[2]) {
      const opacity = parseFloat(match[2]) / (match[2].endsWith('%') ? 100 : 1);
      value += Math.round(opacity * 255).toString(16).padStart(2, '0');
    }
    if (!value) continue;
    const role = (cells[roleColumn] ?? '').split(/[·•—–#]/, 1)[0]!.trim();
    const usage = usageColumns.map((index) => cells[index] ?? '').join(' ');
    const key = normalizeKey(role) + '|' + normalizeKey(usage);
    output.push({ key, value });
  }
  // 少数来源用短列表直接列色板，避免将长篇说明中的示例色当成令牌。
  if (!output.length) {
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^[-*] ([^#]{1,32})#([0-9a-f]{6})\b/i);
      if (match) output.push({ key: normalizeKey(match[1]!), value: '#' + match[2]!.toLowerCase() });
    }
  }
  return output;
}

/** 将半透明 Hex 色按所属画布合成为可直接用于主题 Token 的实色。 */
export function compositeStringersColor(value: string, background: string): string {
  const normalized = normalizeHex(value);
  const base = normalizeHex(background);
  if (!normalized || !base || normalized.length !== 9) return normalized ?? value;
  const alpha = Number.parseInt(normalized.slice(7, 9), 16) / 255;
  const channels = [1, 3, 5].map((offset) => Math.round(
    Number.parseInt(normalized.slice(offset, offset + 2), 16) * alpha +
    Number.parseInt(base.slice(offset, offset + 2), 16) * (1 - alpha),
  ));
  return '#' + channels.map((channel) => channel.toString(16).padStart(2, '0')).join('');
}

/** 根据 Hex 色表中的语义角色选择 PC 主题使用的对应颜色。 */
export function pickStringersColor(
  colors: StringersColorToken[],
  role: StringersColorRole,
  mode: 'light' | 'dark',
  background?: string,
): string | undefined {
  const aliases = ROLE_ALIASES[role];
  const candidates = colors.flatMap((token) => {
    const [rawRole = '', usage = ''] = token.key.split('|');
    const key = rawRole.replace(/^(?:light|dark)-/, '').replace(/([a-z])([0-9])/g, '$1-$2');
    const roleWords = key.split('-');
    // “底 Ink”和“字 Paper”中的英文是色名，中文才是实际用途。
    const explicit = /^(底|面|字|强调|次级|发丝)(?:-|$)/.exec(key)?.[1];
    if (explicit && !aliases.includes(explicit)) return [];
    const aliasIndex = aliases.findIndex((alias) => alias === key || roleWords.includes(alias));
    const isSecondaryText = /^(?:ink|text)-(?:2|3)$/.test(key);
    const exactRole = aliasIndex >= 0 && !(role === 'text' && isSecondaryText);
    if (role === 'background' && !explicit && /^(on-|text-|ink-|border-)|-(ink|text|line|stroke)$/.test(key)) return [];
    if (role === 'primary' && /(?:^|-)(?:background|canvas|surface|ink|text|soft|pale|on|border|subtle|pressed|wash)(?:-|$)/.test(key)) return [];
    const context = role === 'background' && (/(?:^|-)(?:canvas|background|page|ground|paper|base|floor)(?:-|$)/i.test(usage) || /全屏底|页面底|画布|底色|^底-|^整屏/.test(usage))
      || role === 'surface' && (/(?:^|-)(?:card|surface|panel)(?:-|$)/i.test(usage) || /卡片|石台|面板|^面-/.test(usage))
      || role === 'text' && (/(?:^|-)(?:text|title|body)(?:-|$)/i.test(usage) || /正文|标题|主文字/.test(usage))
      || role === 'secondary' && (/(?:^|-)(?:secondary|caption|label)(?:-|$)/i.test(usage) || /次级|次要|元信息|标签|注释/.test(usage))
      || role === 'primary' && (/(?:^|-)(?:primary|accent|action)(?:-|$)/i.test(usage) || /主色|强调色|唯一强调|主按钮/.test(usage))
      || role === 'border' && (/(?:^|-)(?:border|line|divider)(?:-|$)/i.test(usage) || /分隔|描边|发丝/.test(usage));
    const modePrefix = mode + '-';
    const isCorrectMode = !/^(?:light|dark)-/.test(rawRole) || rawRole.startsWith(modePrefix);
    return (exactRole || context) && isCorrectMode && token.value.length === 7
      ? [{ ...token, score: (exactRole ? 100 - aliasIndex : 0) + (context ? 20 : 0)
          + (aliases.includes(key) ? 24 : 0) + (rawRole.startsWith(modePrefix) ? 40 : 0) }]
      : [];
  });
  if (role === 'text' && background) {
    candidates.sort((left, right) => contrastRatio(right.value, background) - contrastRatio(left.value, background) || right.score - left.score);
  } else {
    candidates.sort((left, right) =>
      right.score - left.score,
    );
  }
  if (role === 'background') {
    const floorCanvas = candidates.find(({ key }) => /(?:^|-)canvas-floor(?:[|]|$)/.test(key));
    if (floorCanvas) return floorCanvas.value;
  }
  return candidates[0]?.value;
}

type Mode = 'light' | 'dark';

/** 保留色相，逐步调整到所有桌面承载面均可读的深浅值。 */
function readableColor(color: string, backgrounds: string[], target: string, ratio: number): string {
  for (let step = 0; step <= 40; step++) {
    const candidate = mixColors(color, target, step / 40);
    if (backgrounds.every((background) => contrastRatio(candidate, background) >= ratio)) return candidate;
  }
  return target;
}

/** 将移动端画布、前景和强调色转成共用一组正文色的 PC 表格、面板和控件色。 */
export function mapDesktopColors(tokens: StringersColorToken[], mode: Mode, accent?: string) {
  const dark = mode === 'dark';
  const ink = dark ? '#ffffff' : '#000000';
  const paper = dark ? '#000000' : '#ffffff';
  const sourceCanvas = pickStringersColor(tokens, 'background', mode);
  const base = sourceCanvas ?? tokens.find(({ value }) => value.length === 7 && contrastRatio(value, ink) >= 10)?.value
    ?? (dark ? '#121316' : '#f7f7f5');
  const canvas = readableColor(base, [ink], paper, 8);
  const colors = tokens.map(({ key, value }) => ({ key, value: compositeStringersColor(value, canvas) }));
  const pick = (role: StringersColorRole) => pickStringersColor(colors, role, mode, canvas);
  const find = (pattern: RegExp) => colors.find(({ key }) => pattern.test(key.split('|')[0]!.replace(/^(?:dark|light)-/, '')))?.value;
  // 反色封面和高饱和装饰卡片不应成为所有表单、表格的底色。
  const panel = (candidate: string | undefined, fallback: string) => candidate &&
    contrastRatio(candidate, canvas) < 1.7 && contrastRatio(candidate, ink) >= 7 ? candidate : fallback;
  const surface = panel(pick('surface'), dark ? mixColors(canvas, ink, 0.055) : paper);
  const surfaceRaised = panel(find(/^(?:raised|surface-raised|panel-raised|card-raised|canvas-lift)$/), surface);
  const surfaceMuted = panel(find(/^(?:well|surface-muted|panel-muted)$/), mixColors(surface, ink, 0.045));
  const backgrounds = [canvas, surface, surfaceRaised, surfaceMuted];
  const textPrimary = readableColor(pick('text') ?? (dark ? '#f2f3f5' : '#202124'), backgrounds, ink, 7);
  const textSecondary = readableColor(pick('secondary') ?? mixColors(textPrimary, canvas, 0.32), backgrounds, ink, 4.5);
  const textMuted = readableColor(find(/^(?:tertiary|text-3|ink-3|subtle)$/) ?? mixColors(textPrimary, canvas, 0.48), backgrounds, ink, 4.5);
  const action = find(/^cta$/) ?? find(/^primary$/) ?? (accent && contrastRatio(accent, canvas) > 1.1 ? accent : undefined)
    ?? pick('primary') ?? colors.find(({ key, value }) => {
    if (/text|ink|surface|border|shadow|error|warning|danger|success/.test(key)) return false;
    const rgb = Object.values(hexToRgb(value));
    return Math.max(...rgb) - Math.min(...rgb) > 35 && contrastRatio(value, canvas) >= 1.6;
  })?.value ?? textPrimary;
  const primary = readableColor(action, backgrounds, ink, 3);
  const line = pick('border');
  const border = line && contrastRatio(line, surface) >= 1.12 && contrastRatio(line, surface) < 3
    ? line : mixColors(surface, textPrimary, dark ? 0.2 : 0.16);
  const borderStrong = mixColors(border, textPrimary, 0.18);
  return { canvas, surface, surfaceRaised, surfaceMuted, textPrimary, textSecondary, textMuted, primary, border, borderStrong };
}
