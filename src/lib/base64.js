// Entity decoding in Cheerio needs atob; Gopeed's JS runtime may not expose it.
// Inject a local decoder at build time, without mutating the host globals.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function atob(value) {
  const text = String(value).replace(/[\t\n\f\r ]/g, '').replace(/=+$/, '');
  if (text.length % 4 === 1 || /[^A-Za-z0-9+/]/.test(text)) throw new Error('Invalid base64');
  let result = '', bits = 0, accumulator = 0;
  for (const char of text) {
    accumulator = (accumulator << 6) | alphabet.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      result += String.fromCharCode((accumulator >> bits) & 255);
    }
  }
  return result;
}
