// Pure helpers shared by the resolver and its offline tests.
export function httpUrl(value, base) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = base ? new URL(value.trim(), base) : new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export async function request(url, { ua, cookie, json = false } = {}, fetcher = fetch) {
  const headers = {};
  if (ua) headers['User-Agent'] = ua;
  if (cookie) headers.Cookie = cookie;
  if (json) headers.Accept = 'application/json, text/javascript, */*; q=0.01';
  let response;
  try {
    response = await fetcher(url, { headers, ...(cookie ? { redirect: 'error' } : {}) });
  } catch {
    throw new Error('网络请求失败，请检查网络或代理设置');
  }
  if (!response.ok) throw new Error(`网站请求失败（HTTP ${response.status}）`);
  try {
    return await (json ? response.json() : response.text());
  } catch {
    throw new Error(json ? '网站返回了无效的 JSON' : '无法读取网页内容');
  }
}

export function safeName(value, fallback = '未命名') {
  const name = String(value ?? '').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
    .trim().replace(/[. ]+$/g, '');
  if (!name) return fallback;
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? '_' + name : name;
}

export function uniqueNames(files) {
  const used = new Set();
  return files.map(file => {
    const dot = file.name.lastIndexOf('.');
    const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
    const ext = dot > 0 ? file.name.slice(dot) : '';
    let name = file.name;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${stem} (${i})${ext}`;
    used.add(name.toLowerCase());
    return { ...file, name };
  });
}

export function fileNameFromUrl(url) {
  const raw = url.pathname.split('/').pop() || '';
  try { return safeName(decodeURIComponent(raw)); } catch { return safeName(raw); }
}

// Gopeed 2.0 supports advisory byte estimates, not resolution or bitrate.
export function byteSize(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? value : undefined;
  const match = /^\s*(\d+(?:\.\d+)?)\s*(B|KB|MB|GB|KiB|MiB|GiB)\s*$/i.exec(String(value ?? ''));
  if (!match) return undefined;
  const units = { b: 1, kb: 1000, mb: 1000000, gb: 1000000000, kib: 1024, mib: 1048576, gib: 1073741824 };
  const size = Math.round(Number(match[1]) * units[match[2].toLowerCase()]);
  return Number.isSafeInteger(size) && size > 0 ? size : undefined;
}
