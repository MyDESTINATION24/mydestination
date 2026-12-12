// Live backend. The website's hotel partner portal (mydestination.in/hotel) uses the same API.
export const BACKEND_ORIGIN = 'https://api.mydestination.in';
export const API_URL = `${BACKEND_ORIGIN}/api`;
export const SITE_URL = 'https://mydestination.in';
export const SUPPORT_PHONE = '8006787878';
export const SUPPORT_WHATSAPP = '918006787878';
export const SUPPORT_EMAIL = 'care@mydestination.in';

/** Absolute URL for an image path the API returns (media/..., /uploads/...). */
export const mediaUrl = (value?: string | null, width?: number): string => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  let url: string;
  if (/^(https?:|data:|file:|blob:)/i.test(raw)) url = raw;
  else if (raw.startsWith('//')) url = `https:${raw}`;
  else url = `${BACKEND_ORIGIN}/${raw.replace(/^\/+/, '')}`;
  if (width && width > 0 && url.startsWith(`${BACKEND_ORIGIN}/media/`) && /\.webp$/i.test(url)) {
    url += `?w=${Math.round(width)}`;
  }
  return url;
};
