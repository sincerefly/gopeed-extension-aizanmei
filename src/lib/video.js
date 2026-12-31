import * as cheerio from 'cheerio/slim';
import { fileNameFromUrl, httpUrl } from './base.js';
import { titleOf } from './song.js';

export function parseVideo(html, pageUrl) {
  const $ = cheerio.load(html);
  const sources = [];
  $('#plyrplayer source, #plyrplayer[src]').each((_, element) => {
    const node = $(element);
    const url = httpUrl(node.attr('src'), pageUrl);
    if (url) sources.push({ url, resolution: Number.parseInt(node.attr('size') ?? '', 10) || 0 });
  });
  sources.sort((a, b) => b.resolution - a.resolution);
  if (!sources.length) throw new Error('未找到可用的视频地址，请确认网页结构是否变化');
  const { url } = sources[0];
  return { name: titleOf($, '爱赞美视频'), files: [{
    name: fileNameFromUrl(url), req: { url: url.href, labels: { aizanmei: 'video' } },
  }] };
}
