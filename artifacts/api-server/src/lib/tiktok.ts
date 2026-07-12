/**
 * TikTok URL parser and validator.
 * Accepts:
 *   - https://www.tiktok.com/@username
 *   - https://tiktok.com/@username
 *   - https://vt.tiktok.com/XXXXX  (short links)
 *   - https://vm.tiktok.com/XXXXX  (short links)
 */

export interface TikTokParsed {
  url: string;
  username: string | null;
}

const TIKTOK_PROFILE_RE =
  /^https?:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9_.]+)\/?$/i;
const TIKTOK_SHORT_RE =
  /^https?:\/\/(?:vt|vm)\.tiktok\.com\/([A-Za-z0-9]+)\/?$/i;
const TIKTOK_BASE_RE = /^https?:\/\/(?:www\.)?tiktok\.com/i;

export function parseTikTokUrl(rawUrl: string): TikTokParsed | null {
  const url = rawUrl.trim();

  const profileMatch = url.match(TIKTOK_PROFILE_RE);
  if (profileMatch) {
    return { url, username: profileMatch[1] };
  }

  const shortMatch = url.match(TIKTOK_SHORT_RE);
  if (shortMatch) {
    return { url, username: null }; // short link — can't extract username
  }

  // Accept any tiktok.com URL as a fallback (live streams, videos, etc.)
  if (TIKTOK_BASE_RE.test(url)) {
    return { url, username: null };
  }

  return null;
}

export function isValidTikTokUrl(url: string): boolean {
  return parseTikTokUrl(url) !== null;
}
