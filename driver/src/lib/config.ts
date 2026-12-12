// Live backend. The website (mydestination.in/taxi/driver) uses the same API.
export const BACKEND_ORIGIN = 'https://api.mydestination.in';
export const API_URL = `${BACKEND_ORIGIN}/api`;
export const TAXI_API_URL = `${BACKEND_ORIGIN}/api/taxi`;
export const TAXI_SOCKET_PATH = '/taxi/socket.io';
export const SITE_URL = 'https://mydestination.in';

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
