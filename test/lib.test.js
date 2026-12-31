import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from '../src/lib/resolve.js';
import { byteSize, safeName } from '../src/lib/base.js';
import { chooseQuality } from '../src/lib/song.js';

const page = 'https://www.zanmei.ai/song/123.html';
const song = '<title>示例歌曲 - 爱赞美</title><a id="btn_play" rel="abc123"></a>';
const album = '<title>示例专辑 - 爱赞美</title><div class="songs mt5"><table><tr><th>歌曲</th></tr>' +
  '<tr><td class="name"><a href="/song/123.html">同名</a></td><td class="chk"><input value="abc123"></td></tr>' +
  '<tr><td class="name"><a href="/song/124.html">同名</a></td><td class="btn"><a class="btn_play" rel="xyz124"></a></td></tr>' +
  '<tr><td class="name"><a href="/song/123.html">重复</a></td></tr>' +
  '<tr><td class="name"><a href="https://other.example/song/999.html">外链</a></td></tr></table></div>';
const meta = { ok: true, song: '示例歌曲',
  play: { url: 'https://media.example/low.mp3', length: '1.5 MB' },
  down: { status: true, url: 'https://media.example/high.mp3', length: '2 MiB' },
};
const html = value => ({ ok: true, text: async () => value });
const json = value => ({ ok: true, json: async () => value });

test('anonymous song: one page request, public preview, safe title', async () => {
  let calls = 0;
  const result = await resolve(page + '?x=1', {}, async () => { calls++; return html(song); });
  assert.equal(calls, 1);
  assert.equal(result.files[0].name, '示例歌曲.mp3');
  assert.equal(result.files[0].req.labels.quality, 'songlow');
});

test('authorized quality and estimated size, cookie stays on fixed metadata origin', async () => {
  const requests = [];
  const result = await resolve(page, { cookie: 'session=test', quality: 'songhigh' }, async (url, options) => {
    requests.push([url, options]);
    return url.includes('/ajax/') ? json(meta) : html(song);
  });
  assert.equal(requests.length, 2);
  assert.equal(requests[0][1].headers.Cookie, undefined);
  assert.equal(requests[1][1].headers.Cookie, 'session=test');
  assert.equal(requests[1][1].redirect, 'error');
  assert.equal(requests[1][0], 'https://www.zanmei.ai/ajax/down/abc123');
  assert.equal(result.files[0].size, 2097152);
  assert.equal(result.files[0].req.url, 'https://media.example/high.mp3');
  assert.equal(result.files[0].req.extra, undefined);
});

test('high unavailable falls back to supplied low URL, invalid sizes omitted', () => {
  const selected = chooseQuality({ ...meta, down: { status: false } }, 'songhigh');
  assert.equal(selected.quality, 'songlow');
  assert.equal(selected.size, 1500000);
  assert.equal(byteSize('0 B'), undefined);
  assert.equal(byteSize('720p'), undefined);
  assert.equal(safeName('../a:b'), '.._a_b');
});

test('unavailable download metadata falls back to the public preview for a single song', async () => {
  const result = await resolve(page, { cookie: 'session=test', quality: 'songhigh' }, async url =>
    url.includes('/ajax/') ? json({ ok: false }) : html(song));
  assert.equal(result.files[0].name, '示例歌曲.mp3');
  assert.equal(result.files[0].req.url, 'https://play.izanm.org/song/p/123.mp3');
  assert.equal(result.files[0].req.labels.quality, 'songlow');
  assert.equal(result.files[0].size, undefined);
});

test('album and playlist: skip decorative rows, deduplicate and stable filenames', async () => {
  for (const kind of ['album', 'box']) {
    let requests = 0;
    const result = await resolve(`https://www.zanmei.ai/${kind}/1.html`, {}, async () => {
      requests++; return html(album);
    });
    assert.equal(requests, 1);
    assert.equal(result.name, '示例专辑');
    assert.deepEqual(result.files.map(f => f.name), ['同名.mp3', '同名 (2).mp3']);
  }
});

test('authorized album uses row references without re-fetching track pages', async () => {
  const urls = [];
  const result = await resolve('https://www.zanmei.ai/album/1.html', { cookie: 'session=test' },
    async url => { urls.push(url); return url.includes('/ajax/') ? json(meta) : html(album); });
  assert.equal(result.files.length, 2);
  assert.deepEqual(urls.map(u => new URL(u).pathname), ['/album/1.html', '/ajax/down/abc123', '/ajax/down/xyz124']);
});

test('video picks highest resolution; handles relative links, missing size and empty source', async () => {
  const fetcher = async () => html('<title>示例视频 - 爱赞美</title><video id="plyrplayer">' +
    '<source src="//media.example/low.mp4"><source src="/high%20video.mp4" size="1080"></video>');
  const result = await resolve('https://www.zanmei.ai/video/1.html', {}, fetcher);
  assert.equal(result.files[0].name, 'high video.mp4');
  assert.equal(result.files[0].size, undefined);
  await assert.rejects(resolve('https://www.zanmei.ai/video/1.html', {}, async () => html('<video/>')), /未找到/);
});

test('rejects invalid host, empty album, HTTP and invalid JSON errors', async () => {
  await assert.rejects(resolve('https://evil.example/song/1.html', {}, () => assert.fail()), /不支持/);
  await assert.rejects(resolve('https://www.zanmei.ai/album/1.html', {}, async () => html('')), /未找到/);
  await assert.rejects(resolve(page, {}, async () => ({ ok: false, status: 503 })), /503/);
  await assert.rejects(resolve(page, { cookie: 'session=test' }, async url => url.includes('/ajax/')
    ? { ok: true, json: async () => { throw Error('invalid'); } } : html(song)), /无效的 JSON/);
});

test('albums and playlists retain songs with unavailable download metadata by using public previews', async () => {
  for (const kind of ['album', 'box']) {
    const result = await resolve(`https://www.zanmei.ai/${kind}/1.html`, { cookie: 'session=test', quality: 'songhigh' },
      async url => url.includes('/ajax/') ? json(url.endsWith('abc123') ? { ok: false } : meta) : html(album));
    assert.equal(result.files.length, 2);
    assert.equal(result.files[0].req.url, 'https://play.izanm.org/song/p/123.mp3');
    assert.equal(result.files[0].req.labels.quality, 'songlow');
    assert.equal(result.files[1].req.url, 'https://media.example/high.mp3');
    assert.equal(result.files[1].req.labels.quality, 'songhigh');
  }
});

test('an album with no available download metadata retains all public previews', async () => {
  const result = await resolve('https://www.zanmei.ai/album/1.html', { cookie: 'session=test' },
    async url => url.includes('/ajax/') ? json({ ok: false }) : html(album));
  assert.equal(result.files.length, 2);
  assert.deepEqual(result.files.map(file => file.req.labels.quality), ['songlow', 'songlow']);
  assert.deepEqual(result.files.map(file => file.name), ['同名.mp3', '同名 (2).mp3']);
});
