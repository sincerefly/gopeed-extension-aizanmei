import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const bundle = readFileSync(new URL('../' + manifest.scripts[0].entry, import.meta.url), 'utf8');
const isAizanmei = manifest.name.endsWith('aizanmei');
test('manifest and bundle implement the Gopeed onResolve contract in an isolated runtime', async () => {
  assert.equal(manifest.version, pkg.version);
  let handler;
  const globals = {
    URL, URLSearchParams, TextEncoder, TextDecoder,
    MessageError: class extends Error {},
    gopeed: { settings: {}, events: { onResolve(fn) { handler = fn; } } },
    fetch: async () => ({ ok: true, text: async () => isAizanmei
      ? '<title>示例</title>' : '<title>示例</title><li class="cour"><a class="cour">课程</a><a href="https://media.example/lesson.mp3">下载</a></li>' }),
  };
  // No Node require/process/Buffer nor browser DOM is injected.
  runInNewContext(bundle, globals);
  assert.equal(typeof handler, 'function');
  const ctx = { req: { url: isAizanmei
    ? 'https://www.zanmei.ai/song/123.html'
    : 'https://lts33.net/elearn/servlet/elearn.Awcour?coref=TEST' } };
  await handler(ctx);
  assert.equal(ctx.res.files.length, 1);
  assert.ok(ctx.res.files[0].name.endsWith('.mp3'));
  await assert.rejects(handler({ req: { url: 'https://invalid.example/' } }), globals.MessageError);
});
