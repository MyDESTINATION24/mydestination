import { useCallback, useEffect, useState } from 'react';
import { hotelApi } from './hotelApi';
import { useAuth } from './auth';

/** Saved hotel ids for the signed-in user, with an optimistic toggle. */
export function useSavedHotels() {
  const { token } = useAuth();
  const [ids, setIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!token) return setIds([]);
    try {
      const list = await hotelApi.saved();
      setIds(list.map((h: any) => String(typeof h === 'object' ? h._id : h)));
    } catch {
      setIds([]);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = useCallback(async (id: string) => {
    setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
    try {
      await hotelApi.toggleSaved(id);
    } catch {
      setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
    }
  }, []);

  return { savedIds: ids, isSaved: (id: string) => ids.includes(id), toggle, reload: load };
}
