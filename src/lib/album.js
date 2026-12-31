import * as cheerio from 'cheerio/slim';
import { siteUrl, songId, titleOf } from './song.js';

export function parseAlbum(html, pageUrl) {
  const $ = cheerio.load(html);
  const items = [];
  const seen = new Set();
  $('.songs.mt5 table tr').each((_, row) => {
    const link = $(row).find('td.name a').first();
    const url = siteUrl(link.attr('href'), pageUrl);
    if (!url || !songId(url) || seen.has(songId(url))) return;
    seen.add(songId(url));
    items.push({
      url, name: link.text().trim() || undefined,
      ref: $(row).find('td.chk input').attr('value')?.trim()
        || $(row).find('td.btn a.btn_play').attr('rel')?.trim(),
    });
  });
  if (!items.length) throw new Error('未找到歌曲列表，请确认专辑或歌单页面');
  return { name: titleOf($, '爱赞美诗歌下载'), items };
}
