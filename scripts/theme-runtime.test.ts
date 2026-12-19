import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { ThemeRuntime } from '../packages/theme-kit/src/runtime/theme-runtime';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

/** 用可控的宿主回调重现网络加载完成后的切换竞态。 */
function createFixture() {
  const styles = new Set<HTMLStyleElement>();
  const root = {
    dataset: {} as Record<string, string>,
    style: { removeProperty() {} },
    removeAttribute() {},
  };
  const document = {
    documentElement: root,
    body: { setAttribute() {}, removeAttribute() {} },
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
    if (file === 'manifest.json') {
      return Response.json({ id, appearance, assets: {
        naiveJson: 'naive.json', arco: 'arco.css', semantic: 'semantic.css', vxe: 'vxe.css',
      } });
    }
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
  return { runtime, styles, started, release,
    state: () => [runtime.activeThemeId, root.dataset.jishuyaTheme, naiveId, styles.size, requests] };
}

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
