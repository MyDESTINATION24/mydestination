import { req } from './api';

/** The vendor's public profile (WeddingVendor). */
export type Album = { _id?: string; name: string; location: string; description?: string; cover?: string; images: string[]; count?: number };
export type Service = { _id?: string; name: string; description?: string; price?: number };
export type Profile = {
  _id?: string;
  status: string;
  name: string;
  category: string;
  location: string;
  experience: string;
  contactPhone: string;
  contactEmail: string;
  portfolio: string[];
  albums: Album[];
  videos: string[];
  services: Service[];
  price: { base: number; baseFeatures: string; premium: number; premiumFeatures: string };
  views: number;
  rating: number;
};

/** Website limit for portfolio photos. */
export const MAX_PORTFOLIO = 20;
/** Website limit for photos added to an album in one go. */
export const MAX_ALBUM_PICK = 10;

const str = (v: any) => (v === null || v === undefined ? '' : String(v));

const fromServer = (v: any): Profile => ({
  _id: v?._id,
  status: v?.status || 'draft',
  name: str(v?.name),
  category: str(v?.category),
  location: str(v?.location || v?.destination?.name),
  experience: str(v?.experience),
  contactPhone: str(v?.contactPhone),
  contactEmail: str(v?.contactEmail),
  portfolio: (v?.portfolio || []).filter(Boolean),
  albums: (v?.albums || []).map((a: any) => ({ ...a, name: str(a?.name), location: str(a?.location), images: a?.images || [] })),
  videos: (v?.videos || []).filter(Boolean),
  services: v?.services || [],
  price: {
    base: Number(v?.price?.base || 0),
    baseFeatures: str(v?.price?.baseFeatures),
    premium: Number(v?.price?.premium || 0),
    premiumFeatures: str(v?.price?.premiumFeatures),
  },
  views: Number(v?.views || 0),
  rating: Number(v?.rating || 0),
});

export const fetchProfile = async (): Promise<Profile> => fromServer((await req.get('/wedding/vendor/profile', { timeout: 120000 }))?.vendor);

/**
 * POST /wedding/vendor/profile REPLACES the profile: a list left out of the body
 * is saved as empty. So always read the latest profile, change only what the
 * screen edits, and send everything back.
 */
export async function saveProfile(change: (current: Profile) => Partial<Profile>): Promise<Profile> {
  const current = await fetchProfile();
  const p = { ...current, ...change(current) };
  const res = await req.post(
    '/wedding/vendor/profile',
    {
      name: p.name,
      category: p.category,
      location: p.location,
      experience: p.experience === '' ? undefined : Number(p.experience),
      contactPhone: p.contactPhone,
      contactEmail: p.contactEmail,
      portfolio: p.portfolio,
      albums: p.albums.map((a) => ({ ...a, count: a.images.length, cover: a.images.includes(a.cover || '') ? a.cover : a.images[0] || '' })),
      videos: p.videos,
      services: p.services,
      price: p.price,
    },
    { timeout: 180000 },
  );
  return res?.vendor ? { ...fromServer(res.vendor), location: p.location } : p;
}
