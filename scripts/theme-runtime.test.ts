import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { ThemeRuntime } from '../packages/theme-kit/src/runtime/theme-runtime';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

/** 用可控的宿主回调重现网络加载完成后的切换竞态。 */
function createFixture(assets = { naiveJson: 'naive.json', arco: 'arco.css', semantic: 'semantic.css', vxe: 'vxe.css' } as Record<string, string>) {
  const styles = new Set<HTMLStyleElement>();
  const bodyAttributes = new Map<string, string>();
  const files: string[] = [];
  const root = {
    dataset: {} as Record<string, string>,
    style: { removeProperty() {} },
    removeAttribute(name: string) {
      if (name === 'data-vxe-ui-theme') delete this.dataset.vxeUiTheme;
      if (name === 'data-jishuya-theme') delete this.dataset.jishuyaTheme;
    },
  };
  const document = {
    documentElement: root,
    body: {
      setAttribute(name: string, value: string) { bodyAttributes.set(name, value); },
      removeAttribute(name: string) { bodyAttributes.delete(name); },
    },
    head: { append(...nodes: HTMLStyleElement[]) { nodes.forEach((node) => styles.add(node)); } },
    createElement() {
      return { dataset: {}, remove(this: HTMLStyleElement) { styles.delete(this); } };
    },
  } as unknown as Document;
  let start!: () => void;
  let release!: () => void;
  const started = new Promise<void>((resolve) => { start = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let naiveId = '';
  let requests = 0;
  globalThis.fetch = async (url) => {
    requests++;
    const [, id, file] = String(url).split('/');
    const appearance = id === 'dark' ? 'dark' : 'light';
    files.push(file!);
    if (file === 'manifest.json') return Response.json({ id, appearance, assets });
    return Response.json({ appearance, overrides: { id } });
  };
  const runtime = new ThemeRuntime({
    document,
    assetBaseUrl: '',
    async onNaiveThemeChange(overrides) {
      if (overrides.id === 'dark') {
        start();
        await gate;
      }
      naiveId = String(overrides.id);
      if (naiveId === 'broken') throw new Error('宿主应用失败');
    },
  });
  return { runtime, styles, started, release, root, bodyAttributes, files,
    state: () => [runtime.activeThemeId, root.dataset.jishuyaTheme, naiveId, styles.size, requests] };
}

test('15 种资源组合只请求所选资源，并保留未使用库的宿主属性', async () => {
  const names = ['arco', 'naiveJson', 'vxe', 'semantic'];
  for (let mask = 1; mask < 16; mask++) {
    const keys = names.filter((_, index) => mask & (1 << index));
    const selected = Object.fromEntries(keys.map((key) => [key, key === 'naiveJson' ? 'naive.json' : key + '.css']));
    const fixture = createFixture(selected);
    const { root, bodyAttributes, runtime, styles, files } = fixture;
    root.dataset.vxeUiTheme = 'host';
    bodyAttributes.set('arco-theme', 'host');
    await runtime.apply('light');
    await runtime.apply('light');
    assert.deepEqual(files.sort(), ['manifest.json', ...Object.values(selected)].sort());
    assert.equal(styles.size, keys.filter((key) => key !== 'naiveJson').length);
    assert.equal(fixture.state()[2], selected.naiveJson ? 'light' : '');
    assert.equal(root.dataset.vxeUiTheme, selected.vxe ? 'light' : 'host');
    assert.equal(bodyAttributes.get('arco-theme'), selected.arco ? 'light' : 'host');
    runtime.reset();
    assert.equal(root.dataset.vxeUiTheme, selected.vxe ? undefined : 'host');
    assert.equal(bodyAttributes.get('arco-theme'), selected.arco ? undefined : 'host');
    assert.equal(styles.size, 0);
  }
  await assert.rejects(createFixture({}).runtime.apply('light'), /缺少可加载/);
});

test('共享样式更新失败保留原节点，切换库和重置时卸载基底', async () => {
  const { runtime, styles } = createFixture();
  let requests = 0;
  globalThis.fetch = async (url) => {
    const [, id, file] = String(url).split('/');
    if (file === 'manifest.json') {
      const hash = id === 'light' || id === 'dark' ? 'first' : id;
      return Response.json({
        id, appearance: 'light',
        assets: id === 'only-vxe' ? { vxe: 'vxe.css' } : { arco: 'arco.css' },
        arcoBase: id === 'only-vxe' ? undefined : { file: hash + '.css', hash },
      });
    }
    if (!file) requests++;
    return new Response('body{}', { status: id === 'missing.css' ? 404 : 200 });
  };
  await runtime.apply('light');
  const [first] = styles;
  await runtime.apply('dark');
  assert.equal(requests, 1);
  assert(styles.has(first));
  await assert.rejects(runtime.apply('missing'), /404/);
  assert.equal(runtime.activeThemeId, 'dark');
  assert(styles.has(first));
  assert.equal(styles.size, 2);
  await runtime.apply('second');
  assert(!styles.has(first));
  assert.equal(styles.size, 2);
  await runtime.apply('only-vxe');
  assert.equal(styles.size, 1);
  await runtime.apply('light');
  runtime.reset();
  assert.equal(styles.size, 0);
});

for (const target of ['light', 'third']) {
  test('异步回调完成后保留最后选择的 ' + target, async () => {
    const fixture = createFixture();
    await fixture.runtime.apply('light');
    const cancelled = assert.rejects(fixture.runtime.apply('dark'), { name: 'AbortError' });
    await fixture.started;
    const next = fixture.runtime.apply(target);
    fixture.release();
    await Promise.all([next, cancelled]);
    assert.deepEqual(fixture.state(), [target, target, target, 3, target === 'light' ? 10 : 15]);
  });
}

test('宿主回调抛错时恢复上一个主题', async () => {
  const fixture = createFixture();
  await fixture.runtime.apply('light');
  await assert.rejects(fixture.runtime.apply('broken'), /宿主应用失败/);
  assert.deepEqual(fixture.state(), ['light', 'light', 'light', 3, 10]);
});

test('重置时取消待提交的回调并移除旧样式', async () => {
  const fixture = createFixture();
  await fixture.runtime.apply('light');
  const cancelled = assert.rejects(fixture.runtime.apply('dark'), { name: 'AbortError' });
  await fixture.started;
  fixture.runtime.reset();
  fixture.release();
  await cancelled;
  assert.equal(fixture.runtime.activeThemeId, undefined);
  assert.equal(fixture.styles.size, 0);
});
