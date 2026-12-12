import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage, listOf, req, unwrap } from './api';
import { useAuth } from './auth';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Website getNextTravelDate: the next day (within 14) the schedule runs. */
export const nextTravelDate = (schedule: any) => {
  const active: string[] = Array.isArray(schedule?.activeDays) ? schedule.activeDays : [];
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 0; i < 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (!active.length || active.includes(labels[d.getDay()])) return ymd(d);
  }
  return ymd(new Date());
};
export const countSeats = (bp: any = {}) =>
  ['lowerDeck', 'upperDeck'].flatMap((k) => (Array.isArray(bp?.[k]) ? bp[k] : [])).flatMap((r: any) => (Array.isArray(r) ? r : [])).filter((c: any) => c?.kind === 'seat').length;

type Ctx = {
  profile: any;
  bus: any;
  schedules: any[];
  scheduleId: string;
  setScheduleId: (id: string) => void;
  date: string;
  setDate: (d: string) => void;
  layout: any;
  bookings: any[];
  loading: boolean;
  deskLoading: boolean;
  error: string;
  refresh: () => Promise<void>;
  reloadProfile: () => Promise<void>;
};
const BusCtx = createContext<Ctx | null>(null);
export const useBusDesk = () => useContext(BusCtx)!;

/** Shared bus-driver state (website BusDriverHome): profile → schedule → seat layout + bookings for a date. */
export function BusDeskProvider({ children }: { children: React.ReactNode }) {
  const { refreshMe } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [scheduleId, setScheduleIdState] = useState('');
  const [date, setDate] = useState(ymd(new Date()));
  const [layout, setLayout] = useState<any>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deskLoading, setDeskLoading] = useState(false);
  const [error, setError] = useState('');
  const pickedRef = useRef(false);

  const bus = profile?.busService || null;
  const schedules: any[] = useMemo(() => (Array.isArray(bus?.schedules) ? bus.schedules : []), [bus]);

  const reloadProfile = useCallback(async () => {
    try {
      const p: any = unwrap(await req.get('/drivers/me'));
      const d = p?.driver || p;
      setProfile(d);
      refreshMe().catch(() => {});
      const first = d?.busService?.schedules?.[0];
      if (!pickedRef.current && first?.id) {
        pickedRef.current = true;
        setScheduleIdState(first.id);
        setDate(nextTravelDate(first));
      }
    } catch (e) {
      setError(errorMessage(e, 'Unable to load bus driver profile'));
    } finally {
      setLoading(false);
    }
  }, [refreshMe]);

  const loadDesk = useCallback(async () => {
    if (!scheduleId || !date) return;
    setDeskLoading(true);
    try {
      const [l, b] = await Promise.all([req.get('/drivers/bus/seats', { params: { scheduleId, date } }), req.get('/drivers/bus/bookings', { params: { scheduleId, date } })]);
      setLayout(unwrap(l));
      setBookings(listOf(b));
      setError('');
    } catch (e) {
      setError(errorMessage(e, 'Unable to load seat desk'));
      setLayout(null);
      setBookings([]);
    } finally {
      setDeskLoading(false);
    }
  }, [scheduleId, date]);

  useEffect(() => {
    reloadProfile();
  }, [reloadProfile]);
  useEffect(() => {
    loadDesk();
  }, [loadDesk]);

  const setScheduleId = (id: string) => {
    pickedRef.current = true;
    setScheduleIdState(id);
    const s = schedules.find((x) => x.id === id);
    if (s) setDate(nextTravelDate(s));
  };
  const refresh = useCallback(async () => {
    await Promise.all([loadDesk(), reloadProfile()]);
  }, [loadDesk, reloadProfile]);

  return (
    <BusCtx.Provider value={{ profile, bus, schedules, scheduleId, setScheduleId, date, setDate, layout, bookings, loading, deskLoading, error, refresh, reloadProfile }}>
      {children}
    </BusCtx.Provider>
  );
}
