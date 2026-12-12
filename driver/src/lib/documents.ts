import { req } from './api';

/** Website utils/documentTemplates.js + uploadService. */
export const normalizeTemplates = (templates: any[] = []) =>
  (Array.isArray(templates) ? templates : [])
    .filter((t) => t?.active !== false)
    .map((t) => ({
      ...t,
      id: t.id || t._id || t.slug || t.name,
      fields: Array.isArray(t.fields) ? t.fields.filter((f: any) => f?.key) : [],
    }))
    .filter((t) => t.fields.length > 0);

export const previewUrl = (doc: any) => {
  if (!doc) return '';
  if (typeof doc === 'string') return doc;
  return doc.previewUrl || doc.secureUrl || doc.url || '';
};

export const docIdentify = (doc: any) => String(doc?.identifyNumber || doc?.identify_number || doc?.documentNumber || doc?.document_number || '').trim();
export const docExpiry = (doc: any) => String(doc?.expiryDate || doc?.expiry_date || doc?.expiry || doc?.expiresAt || '').trim();

export const matchesDocumentRole = (accountType: string | undefined, role: string) => {
  const raw = String(accountType || '').trim().toLowerCase();
  const t = raw || 'individual';
  const owner = String(role || 'driver').toLowerCase() === 'owner';
  if (t === 'both') return true;
  if (owner) return !raw || ['fleet_drivers', 'owner', 'owners', 'fleet_owner', 'fleet_owners'].includes(t);
  return t === 'individual';
};

export async function fetchTemplates(role: string) {
  const body = await req.get('/drivers/document-templates', { params: { role } });
  return normalizeTemplates(body?.data?.data?.results || body?.data?.results || []);
}

/** POST /common/upload/image { image: dataUrl, folder } → hosted URL. */
export async function uploadImage(dataUrl: string, folder = 'general'): Promise<string> {
  const body = await req.post('/common/upload/image', { image: dataUrl, folder });
  const r = body?.data || body;
  const url = r?.secureUrl || r?.url;
  if (!url) throw new Error('Upload failed');
  return url;
}
