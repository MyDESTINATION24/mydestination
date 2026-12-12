import { req } from './api';
import { pickImage } from './pickImage';

/**
 * Image uploads, same endpoints as the website's Flutter-camera path:
 *  - property / room / profile photos → POST /hotels/upload-base64  (partner token)
 *  - registration KYC documents        → POST /auth/partner/upload-docs-base64 (public)
 * Both take { images: [{ base64, fileName }] } and return { files: [{ url, publicId }] }.
 */
export type Uploaded = { url: string; publicId?: string };

const send = async (endpoint: string, images: { base64: string; fileName: string }[]): Promise<Uploaded[]> => {
  const res = await req.post(endpoint, { images });
  const files: any[] = Array.isArray(res?.files) ? res.files : [];
  if (files.length) return files.map((f) => (typeof f === 'string' ? { url: f } : { url: f.url, publicId: f.publicId }));
  const urls: string[] = Array.isArray(res?.urls) ? res.urls : [];
  return urls.map((url) => ({ url }));
};

/** Pick (camera or gallery) and upload one image. Null when the picker was cancelled. */
export async function pickAndUpload(fromCamera: boolean, kind: 'property' | 'document' = 'property'): Promise<Uploaded | null> {
  const picked = await pickImage(fromCamera, { quality: 0.6 });
  if (!picked) return null;
  const endpoint = kind === 'document' ? '/auth/partner/upload-docs-base64' : '/hotels/upload-base64';
  const files = await send(endpoint, [{ base64: picked.dataUrl, fileName: picked.fileName }]);
  if (!files[0]?.url) throw new Error('Upload failed. Please try again.');
  return files[0];
}
