import { api } from './api';

export type Post = {
  _id: string;
  title: string;
  category?: string;
  readTime?: string;
  badge?: string;
  image?: string;
  excerpt?: string;
  content?: string;
  date?: string;
  createdAt?: string;
};

const arr = (body: any) => (Array.isArray(body) ? body : body?.data || []);

export const contentApi = {
  blogs: () => api.get('/blogs').then((r) => arr(r.data) as Post[]),
  articles: () => api.get('/articles').then((r) => arr(r.data) as Post[]),
  sections: () => api.get('/content-sections').then((r) => arr(r.data) as any[]),
  section: (slug: string) => api.get(`/content-sections/${encodeURIComponent(slug)}`).then((r) => r.data?.data || { section: null, items: [] }),
  sectionItem: (slug: string, id: string) =>
    api.get(`/content-sections/${encodeURIComponent(slug)}/items/${encodeURIComponent(id)}`).then((r) => r.data?.data || null),
};
