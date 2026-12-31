import { request, uniqueNames } from './base.js';
import { siteUrl, songId, resolveSong, UnavailableSongError } from './song.js';
import { parseAlbum } from './album.js';
import { parseVideo } from './video.js';

export async function resolve(input, rawSettings = {}, fetcher = fetch, warn = () => {}) {
  const url = siteUrl(input);
  const kind = url && /^\/(song|album|box|video)\//i.exec(url.pathname)?.[1]?.toLowerCase();
  if (!kind) throw new Error('不支持的爱赞美链接');
  const settings = {
    ua: typeof rawSettings.ua === 'string' ? rawSettings.ua.trim() : '',
    cookie: typeof rawSettings.cookie === 'string' ? rawSettings.cookie.trim() : '',
    quality: rawSettings.quality === 'songhigh' ? 'songhigh' : 'songlow',
  };
  if (kind === 'song') {
    if (!songId(url)) throw new Error('不支持的歌曲链接');
    const file = await resolveSong({ url }, settings, fetcher);
    return { name: '爱赞美诗歌下载', files: [file] };
  }
  const html = await request(url.href, { ua: settings.ua }, fetcher);
  if (kind === 'video') return parseVideo(html, url.href);
  const { name, items } = parseAlbum(html, url.href);
  // Stay sequential to avoid rate-limit spikes on large playlists.
  const files = [];
  let skipped = 0;
  for (const item of items) {
    try {
      files.push(await resolveSong(item, settings, fetcher));
    } catch (error) {
      if (!(error instanceof UnavailableSongError)) throw error;
      skipped++;
    }
  }
  if (!files.length) throw new Error('该列表没有可用的下载地址，请确认网站下载权限或 Cookie');
  if (skipped) warn(`已跳过 ${skipped} 首网站明确不提供下载的歌曲`);
  return { name, files: uniqueNames(files) };
}
