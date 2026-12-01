// Live backend. The website (mydestination.in) uses the same API.
export const BACKEND_ORIGIN = 'https://api.mydestination.in';
export const API_URL = `${BACKEND_ORIGIN}/api`;
export const TAXI_API_URL = `${BACKEND_ORIGIN}/api/taxi`;
export const TAXI_SOCKET_PATH = '/taxi/socket.io';
export const SITE_URL = 'https://mydestination.in';
export const SUPPORT_WHATSAPP = '';

/** Absolute URL for an image path the API returns (media/..., /uploads/...). */
export const mediaUrl = (value?: string | null): string => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^(https?:|data:|file:)/i.test(raw)) return raw;
  if (raw.startsWith('//')) return `https:${raw}`;
  return `${BACKEND_ORIGIN}/${raw.replace(/^\/+/, '')}`;
};
