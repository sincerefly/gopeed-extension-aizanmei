import * as cheerio from 'cheerio/slim';
import { byteSize, httpUrl, request, safeName } from './base.js';

const ORIGIN = 'https://www.zanmei.ai';

export class UnavailableSongError extends Error {}

export function siteUrl(value, base = ORIGIN) {
  const url = httpUrl(value, base);
  return url?.hostname === 'www.zanmei.ai' && !url.port ? url : null;
}

export function songId(url) {
  return /^\/song\/(\d+)\.html$/i.exec(url.pathname)?.[1];
}

export function titleOf($, fallback) {
  return safeName($('title').text().split(/\s+-\s+|-(?=爱赞美)/)[0], fallback);
}

export function parseSong(html, fallback) {
  const $ = cheerio.load(html);
  return { name: titleOf($, fallback), ref: $('#btn_play').attr('rel')?.trim() };
}

// Keep the existing public-preview URL convention and normalize the old host.
function previewUrl(id) {
  return new URL(`https://play.izanm.org/song/p/${id}.mp3`);
}

function mediaUrl(value) {
  const url = httpUrl(value);
  if (url?.hostname === 'play.zanmei.co') {
    url.protocol = 'https:';
    url.hostname = 'play.izanm.org';
    url.port = '';
  }
  return url;
}

export function chooseQuality(meta, quality) {
  if (meta?.ok !== true) return null;
  const high = quality === 'songhigh' && meta.down?.status === true ? mediaUrl(meta.down.url) : null;
  if (high) return { url: high, size: byteSize(meta.down.length), quality: 'songhigh' };
  const low = mediaUrl(meta.play?.url);
  return low ? { url: low, size: byteSize(meta.play.length), quality: 'songlow' } : null;
}

export async function resolveSong(item, settings, fetcher) {
  const id = songId(item.url);
  if (!id) throw new Error('不支持的歌曲链接');
  let { name, ref } = item;
  if (!name || (settings.cookie && !ref)) {
    const parsed = parseSong(await request(item.url.href, { ua: settings.ua }, fetcher), `歌曲-${id}`);
    name ||= parsed.name;
    ref ||= parsed.ref;
  }
  let selected;
  if (settings.cookie && ref && /^[a-zA-Z0-9_-]+$/.test(ref)) {
    const meta = await request(`${ORIGIN}/ajax/down/${encodeURIComponent(ref)}`, {
      ua: settings.ua, cookie: settings.cookie, json: true,
    }, fetcher);
    selected = chooseQuality(meta, settings.quality);
    // Respect explicit download restrictions; don't turn denial into a download.
    if (meta?.ok === false) throw new UnavailableSongError('该歌曲没有可用的下载地址，请确认网站下载权限或 Cookie');
    if (!selected) throw new Error('歌曲下载信息缺少有效地址，请确认网站接口是否变化');
    if (typeof meta.song === 'string' && meta.song.trim()) name = meta.song;
  } else if (settings.cookie) {
    throw new Error('未找到歌曲标识，请确认网页结构是否变化');
  } else {
    selected = { url: previewUrl(id), quality: 'songlow' };
  }
  return {
    name: `${safeName(name, `歌曲-${id}`)}.mp3`,
    ...(selected.size ? { size: selected.size } : {}),
    req: { url: selected.url.href, labels: { aizanmei: 'song', quality: selected.quality } },
  };
}
