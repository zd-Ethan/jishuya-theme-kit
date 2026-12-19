import assert from 'node:assert/strict';

import { contrastRatio } from '../packages/theme-kit/src/color';
import {
  compositeStringersColor,

  parseMarkdownColorTokens,
  pickStringersColor,
} from './stringers-colors';

const amanTokens = parseMarkdownColorTokens([
  '| 角色 | Hex | 用途 |',
  '|---|---|---|',
  '| 砂岩底 ground | #F3EEE7 | 全部页面底色 |',
  '| 石板 slab | #E9E3DA | 只用于石台 |',
  '| 炭灰 ink | #313131 | 标题、正文 |',
  '| 石灰 stone | #82847F | 标签、注释 |',
  '| 古铜 bronze | #B38B5B | 强调色 |',
  '| 发丝 hair | #D5D1C8 | 分隔线 |',
].join('\n'));

assert.equal(pickStringersColor(amanTokens, 'background', 'light'), '#f3eee7');
assert.equal(pickStringersColor(amanTokens, 'surface', 'light', '#f3eee7'), '#e9e3da');
assert.equal(pickStringersColor(amanTokens, 'text', 'light', '#f3eee7'), '#313131');
assert.equal(pickStringersColor(amanTokens, 'secondary', 'light', '#f3eee7'), '#82847f');
assert.equal(pickStringersColor(amanTokens, 'primary', 'light', '#f3eee7'), '#b38b5b');
assert.equal(pickStringersColor(amanTokens, 'border', 'light', '#f3eee7'), '#d5d1c8');

const bilibiliTokens = parseMarkdownColorTokens([
  '| Token | Hex | 用途 |',
  '|---|---|---|',
  '| bg | #F6F7F8 | 页面底 |',
  '| text1 | #18191C | 标题、正文 |',
  '| text2 | #61666D | 二级文字 |',
  '| pink | #FF6699 | 主色:选中、主按钮 |',
].join('\n'));

assert.equal(pickStringersColor(bilibiliTokens, 'background', 'light'), '#f6f7f8');
assert.equal(pickStringersColor(bilibiliTokens, 'text', 'light', '#f6f7f8'), '#18191c');
assert.equal(pickStringersColor(bilibiliTokens, 'secondary', 'light', '#f6f7f8'), '#61666d');
assert.equal(pickStringersColor(bilibiliTokens, 'primary', 'light', '#f6f7f8'), '#ff6699');

const audioTechnicaTokens = parseMarkdownColorTokens([
  '| token | hex | use |',
  '|---|---|---|',
  '| plinth 机座 | #141311 | 全屏底 |',
  '| deck 面板 | #1D1B19 | 卡片 / 凹面 |',
  '| ink 丝印白 | #ECE7DF | 主文字 |',
  '| silk 丝印灰 | #8E8880 | 次级文字 |',
  '| cue 唱针红 | #E2432F | 唯一强调 |',
].join('\n'));

assert.equal(pickStringersColor(audioTechnicaTokens, 'background', 'dark'), '#141311');
assert.equal(pickStringersColor(audioTechnicaTokens, 'surface', 'dark', '#141311'), '#1d1b19');
assert.equal(pickStringersColor(audioTechnicaTokens, 'text', 'dark', '#141311'), '#ece7df');
assert.equal(pickStringersColor(audioTechnicaTokens, 'secondary', 'dark', '#141311'), '#8e8880');
assert.equal(pickStringersColor(audioTechnicaTokens, 'primary', 'dark', '#141311'), '#e2432f');

const aceHotelTokens = parseMarkdownColorTokens([
  '| Role | Hex | Notes |',
  '|---|---|---|',
  '| Ground · wool-cream paper | #EDE6D6 | Full screen |',
  '| Surface · registration card | #F7F2E6 | Cards sit one step brighter |',
  '| Text · carbon-black ink | #1E1B17 | Body text, large headings |',
  '| Secondary · ribbon gray | #6B6457 | Typewriter captions and labels |',
  '| Accent · stamp red | #B23A26 | The only accent |',
].join('\n'));

assert.equal(pickStringersColor(aceHotelTokens, 'background', 'light'), '#ede6d6');
assert.equal(pickStringersColor(aceHotelTokens, 'surface', 'light', '#ede6d6'), '#f7f2e6');
assert.equal(pickStringersColor(aceHotelTokens, 'text', 'light', '#ede6d6'), '#1e1b17');
assert.equal(pickStringersColor(aceHotelTokens, 'secondary', 'light', '#ede6d6'), '#6b6457');
assert.equal(pickStringersColor(aceHotelTokens, 'primary', 'light', '#ede6d6'), '#b23a26');

const balmudaTokens = parseMarkdownColorTokens([
  '| Role | Hex | Notes |',
  '|---|---|---|',
  '| Base · Matte black | #0F0E0C | A powder-coat black |',
  '| Surface · Charcoal | #1A1916 | Rarely used |',
  '| Text · Warm ivory | #EDE7DC | Headings and body |',
  '| Secondary · Taupe gray | #8A8377 | Captions and labels |',
  '| Accent · Brass lamplight | #D6A660 | The one accent |',
].join('\n'));

assert.equal(pickStringersColor(balmudaTokens, 'background', 'dark'), '#0f0e0c');
assert.equal(pickStringersColor(balmudaTokens, 'surface', 'dark', '#0f0e0c'), '#1a1916');
assert.equal(pickStringersColor(balmudaTokens, 'text', 'dark', '#0f0e0c'), '#ede7dc');
assert.equal(pickStringersColor(balmudaTokens, 'secondary', 'dark', '#0f0e0c'), '#8a8377');
assert.equal(pickStringersColor(balmudaTokens, 'primary', 'dark', '#0f0e0c'), '#d6a660');

const bearTokens = parseMarkdownColorTokens([
  '| Token | Hex | 用途 |',
  '|---|---|---|',
  '| paper | #FCFBF8 | 画布 |',
  '| graphite | #444444 | 正文与标题 |',
  '| pencil | #888888 | 次级文字 |',
  '| cherry | #DD4C4F | 唯一强调色 |',
].join('\n'));

assert.equal(pickStringersColor(bearTokens, 'background', 'light'), '#fcfbf8');
assert.equal(pickStringersColor(bearTokens, 'text', 'light', '#fcfbf8'), '#444444');
assert.equal(pickStringersColor(bearTokens, 'secondary', 'light', '#fcfbf8'), '#888888');
assert.equal(pickStringersColor(bearTokens, 'primary', 'light', '#fcfbf8'), '#dd4c4f');

const modeTokens = [
  { key: 'light-canvas|', value: '#fef4e8' },
  { key: 'dark-canvas|', value: '#33110a' },
  { key: 'dark-ink|', value: '#0a0a0b' },
  { key: 'dark-text|', value: '#ffffff' },
];
assert.equal(pickStringersColor(modeTokens, 'background', 'light'), '#fef4e8');
assert.equal(pickStringersColor(modeTokens, 'background', 'dark'), '#33110a');
assert.equal(pickStringersColor(modeTokens, 'text', 'dark', '#33110a'), '#ffffff');

assert.equal(compositeStringersColor('#FFFFFF9E', '#050506'), '#a0a0a0');
assert.equal(compositeStringersColor('#FFFFFF1F', '#33110A'), '#4c2e28');
assert(contrastRatio('#313131', '#F3EEE7') >= 4.5);
assert(contrastRatio('#ECE7DF', '#141311') >= 4.5);

console.log('Stringers 色板解析与颜色映射样例通过。');
