import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { errorMessage, req, unwrap } from './api';
import { useAuth } from './auth';
import * as socket from './socket';
import { Coords, currentCoords, lastCoords } from './location';
import { playRideAlert, stopRideAlert } from './alertSound';
import { clearRideNotification, inBackground, notifyRideRequest, startBackgroundDuty, stopBackgroundDuty } from './backgroundDuty';
import { RideRequest, documentBlockers, fetchActiveJob, findActiveJob, formatDateTime, isFuture, isOwnerManaged, toRequest, walletAlert } from './jobs';

/**
 * Cab driver duty state (website DriverHome + DriverRideRequestListener):
 * PATCH /drivers/online|offline, socket locationUpdate every 10 s while online,
 * rideRequest → incoming sheet → acceptRide / rejectRide / submitRideBid,
 * rideAccepted → active trip. Lives in the driver tabs layout so a request
 * shows on every tab.
 */
type Summary = { earnings: number; distanceMeters: number; rides: number; activeSeconds: number };

type DutyState = {
  isOnline: boolean;
  toggling: boolean;
  status: string;
  coords: Coords | null;
  summary: Summary;
  wallet: any;
  alert: ReturnType<typeof walletAlert>;
  socketStatus: socket.SocketStatus;
  request: RideRequest | null;
  accepting: boolean;
  selfieRequired: boolean;
  lowBalanceOpen: boolean;
  setLowBalanceOpen: (v: boolean) => void;
  setSelfieRequired: (v: boolean) => void;
  goOnline: (selfieImageUrl?: string) => Promise<void>;
  goOffline: () => Promise<void>;
  accept: () => void;
  decline: () => void;
  submitBid: (fare: number) => void;
  refresh: () => Promise<void>;
  setStatus: (s: string) => void;
};

const Ctx = createContext<DutyState>(null as any);
const LOCATION_MS = 10000;

const normSummary = (v: any = {}): Summary => ({
  earnings: Number(v?.earnings || 0),
  distanceMeters: Number(v?.distanceMeters || 0),
  rides: Number(v?.rides || 0),
  activeSeconds: Math.max(0, Math.round(Number(v?.activeSeconds || 0))),
});

export const openTrip = (job: any, request?: any) => {
  router.push({ pathname: '/trip', params: { rideId: String(job?.rideId || request?.rideId || ''), type: String(job?.type || request?.type || 'ride') } });
};

export function DutyProvider({ children }: { children: React.ReactNode }) {
  const { driver, setDriver, role } = useAuth();
  const [isOnline, setIsOnline] = useState(Boolean(driver?.isOnline));
  const [toggling, setToggling] = useState(false);
  const [status, setStatus] = useState('');
  const [coords, setCoords] = useState<Coords | null>(lastCoords());
  const [summary, setSummary] = useState<Summary>(normSummary(driver?.todaySummary));
  const [wallet, setWallet] = useState<any>(driver?.wallet || { balance: 0, cashLimit: 500, minimumBalanceForOrders: 0 });
  const [socketStatus, setSocketStatus] = useState<socket.SocketStatus>(socket.getSocketStatus());
  const [request, setRequest] = useState<RideRequest | null>(null);
  const [acceptingId, setAcceptingId] = useState('');
  const [selfieRequired, setSelfieRequired] = useState(false);
  const [lowBalanceOpen, setLowBalanceOpen] = useState(false);
  const requestRef = useRef<RideRequest | null>(null);
  const acceptingRef = useRef('');
  const coordsRef = useRef<Coords | null>(lastCoords());
  const ownerManaged = isOwnerManaged(driver);
  const alert = useMemo(() => walletAlert(wallet, ownerManaged), [wallet, ownerManaged]);
  const alertRef = useRef(alert);
  alertRef.current = alert;

  useEffect(() => {
    requestRef.current = request;
  }, [request]);
  useEffect(() => socket.onSocketStatus(setSocketStatus), []);

  const showRequest = useCallback((r: RideRequest | null) => {
    if (!r || r.rideId !== requestRef.current?.rideId) clearRideNotification(requestRef.current?.rideId);
    requestRef.current = r;
    setRequest(r);
    if (r) playRideAlert();
    else stopRideAlert();
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = unwrap(await req.get('/drivers/me'));
      const d = me?.driver || me;
      if (!d) return;
      setDriver(d);
      setIsOnline(Boolean(d.isOnline));
      setSummary(normSummary(d.todaySummary));
      if (d.wallet) setWallet(d.wallet);
    } catch {
      // keep last values
    }
  }, [setDriver]);

  const updateLocation = useCallback(async (fast = false) => {
    const c = await currentCoords({ fast });
    coordsRef.current = c;
    setCoords(c);
    return c;
  }, []);

  // First load: restore an active trip, read location and status.
  useEffect(() => {
    if (role !== 'driver') return;
    updateLocation(true).catch(() => {});
    findActiveJob()
      .then((job) => {
        if (job?.rideId) openTrip(job);
      })
      .catch(() => {});
  }, [role, updateLocation]);

  // Summary refresh: 30 s online, 2 min offline, and on resume.
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, isOnline ? 30000 : 120000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        refresh();
        if (isOnline) socket.connectSocket();
      }
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [isOnline, refresh]);

  // Socket listeners + periodic location while online.
  // Online → foreground service keeps rides and location coming in the background.
  useEffect(() => {
    if (role !== 'driver') return;
    if (isOnline) startBackgroundDuty();
    else stopBackgroundDuty();
  }, [isOnline, role]);

  useEffect(() => {
    if (!isOnline) return;
    socket.connectSocket();
    const offs = [
      socket.on('rideRequest', (data: any) => {
        if (alertRef.current.blocked) return;
        const r = toRequest(data);
        showRequest(r);
        // Minimised / screen off: a heads-up notification; tapping it brings the request sheet up.
        if (inBackground()) notifyRideRequest({ rideId: r.rideId, pickup: r.pickup, fare: r.fare, serviceType: data?.serviceType });
        setStatus('New booking received.');
      }),
      socket.on('rideRequestClosed', ({ rideId, reason, message }: any = {}) => {
        if (acceptingRef.current && acceptingRef.current === rideId) return;
        const cur = requestRef.current;
        if (!cur?.rideId || cur.rideId === rideId) {
          showRequest(null);
          if (reason === 'user-cancelled') setStatus(message || 'User cancelled the ride.');
          else if (reason === 'deleted-by-admin') setStatus('Ride was cancelled by admin.');
          else if (reason === 'unmatched') setStatus('Ride request expired without a match.');
        }
      }),
      socket.on('errorMessage', ({ message }: any = {}) => {
        setStatus(message || 'Socket error.');
        if (/no longer available/i.test(String(message || ''))) showRequest(null);
        acceptingRef.current = '';
        setAcceptingId('');
      }),
      socket.on('rideBidSubmitted', ({ rideId }: any = {}) => {
        if (!rideId || rideId !== acceptingRef.current) return;
        setAcceptingId('');
        setStatus('Bid submitted. Waiting for rider response.');
      }),
      socket.on('rideBiddingUpdated', (p: any = {}) => {
        const cur = requestRef.current;
        if (!p?.rideId || !cur || cur.rideId !== p.rideId) return;
        const mode = p.pricingNegotiationMode || cur.raw?.pricingNegotiationMode || 'none';
        const next = {
          ...cur,
          fare: Number(p.fare || cur.raw?.fare || cur.fare || 0),
          raw: {
            ...cur.raw,
            fare: p.fare || cur.raw?.fare,
            bookingMode: p.bookingMode || cur.raw?.bookingMode || 'bidding',
            pricingNegotiationMode: mode,
            bidding: {
              ...(cur.raw?.bidding || {}),
              enabled: mode === 'driver_bid',
              baseFare: p.baseFare || cur.raw?.bidding?.baseFare || cur.raw?.baseFare || cur.raw?.fare || 0,
              userMaxBidFare: p.userMaxBidFare || p.fare || cur.raw?.bidding?.userMaxBidFare || 0,
              bidStepAmount: p.bidStepAmount || cur.raw?.bidding?.bidStepAmount || 10,
            },
          },
        };
        requestRef.current = next;
        setRequest(next);
      }),
      socket.on('rideAccepted', async (payload: any = {}) => {
        if (!payload?.rideId || payload.rideId !== acceptingRef.current) return;
        const cur = requestRef.current;
        const scheduledAt = cur?.raw?.scheduledAt || payload?.scheduledAt || null;
        const job = await fetchActiveJob(cur?.type === 'parcel' ? 'parcel' : 'ride').catch(() => null);
        showRequest(null);
        acceptingRef.current = '';
        setAcceptingId('');
        if (isFuture(scheduledAt)) {
          setStatus(`Scheduled ride confirmed for ${formatDateTime(scheduledAt)}.`);
          return;
        }
        openTrip(job || { rideId: payload.rideId, type: cur?.type });
      }),
      socket.on('driver:wallet:updated', (p: any = {}) => {
        if (!p?.wallet) return;
        setWallet(p.wallet);
        const a = walletAlert(p.wallet, ownerManaged);
        if (a.blocked) {
          showRequest(null);
          setLowBalanceOpen(true);
          setStatus(a.belowMinimum ? 'Minimum wallet balance is not maintained. Top up to receive new ride requests.' : 'Cash limit exceeded. Top up to receive new ride requests.');
        } else if (a.warning) {
          setLowBalanceOpen(true);
          setStatus('Available cash limit is getting low. Top up soon.');
        }
      }),
    ];
    const t = setInterval(() => {
      currentCoords()
        .then((c) => {
          coordsRef.current = c;
          setCoords(c);
          socket.emit('locationUpdate', { coordinates: c });
        })
        .catch((e) => setStatus(errorMessage(e, 'Could not update live location.')));
    }, LOCATION_MS);
    return () => {
      offs.forEach((o) => o());
      clearInterval(t);
    };
  }, [isOnline, ownerManaged, showRequest]);

  const goOnline = useCallback(
    async (selfieImageUrl = '') => {
      const a = alertRef.current;
      if (a.blocked) {
        setLowBalanceOpen(true);
        setStatus(a.belowMinimum ? 'Minimum wallet balance is not maintained. Please top up to go online.' : 'Cash limit exceeded. Please top up your wallet to go online.');
        return;
      }
      const { expired, rejected } = documentBlockers(driver);
      if (expired.length) return setStatus(`Please re-upload expired documents: ${expired.join(', ')}.`);
      if (rejected.length)
        return setStatus(rejected[0].reason ? `${rejected[0].label} was rejected: ${rejected[0].reason}` : `Please re-upload rejected documents: ${rejected.map((r) => r.label).join(', ')}.`);
      setToggling(true);
      try {
        setStatus('Going online...');
        let c = coordsRef.current;
        if (!c) c = await updateLocation(true);
        else updateLocation().catch(() => {});
        if (!socket.connectSocket()) throw new Error('Driver session missing. Please login again.');
        const d = unwrap(await req.patch('/drivers/online', { location: c, ...(selfieImageUrl ? { selfieImageUrl } : {}) }));
        setIsOnline(Boolean(d?.isOnline ?? true));
        const fc = Array.isArray(d?.location?.coordinates) && d.location.coordinates.length === 2 ? (d.location.coordinates as Coords) : c;
        coordsRef.current = fc;
        setCoords(fc);
        socket.emit('locationUpdate', { coordinates: fc });
        setSelfieRequired(false);
        setStatus('You are online. Waiting for nearby bookings.');
        refresh();
      } catch (e) {
        setIsOnline(false);
        socket.disconnectSocket();
        const msg = errorMessage(e, 'Could not go online.');
        setStatus(msg);
        if (/selfie is required/i.test(msg)) setSelfieRequired(true);
      } finally {
        setToggling(false);
      }
    },
    [driver, refresh, updateLocation],
  );

  const goOffline = useCallback(async () => {
    setToggling(true);
    try {
      setStatus('Going offline...');
      await req.patch('/drivers/offline');
      setIsOnline(false);
      showRequest(null);
      setStatus('You are offline.');
      socket.disconnectSocket();
      refresh();
    } catch (e) {
      setStatus(errorMessage(e, 'Could not go offline.'));
    } finally {
      setToggling(false);
    }
  }, [refresh, showRequest]);

  const accept = useCallback(() => {
    const cur = requestRef.current;
    if (!cur?.rideId || acceptingRef.current) return;
    acceptingRef.current = cur.rideId;
    setAcceptingId(cur.rideId);
    setStatus('Accepting ride...');
    stopRideAlert();
    socket.emit('acceptRide', { rideId: cur.rideId });
  }, []);

  const decline = useCallback(() => {
    const cur = requestRef.current;
    if (cur?.rideId) socket.emit('rejectRide', { rideId: cur.rideId });
    acceptingRef.current = '';
    setAcceptingId('');
    showRequest(null);
  }, [showRequest]);

  const submitBid = useCallback((bidFare: number) => {
    const cur = requestRef.current;
    if (!cur?.rideId || acceptingRef.current || cur.raw?.pricingNegotiationMode !== 'driver_bid') return;
    acceptingRef.current = cur.rideId;
    setAcceptingId(cur.rideId);
    setStatus('Submitting bid...');
    stopRideAlert();
    socket.emit('submitRideBid', { rideId: cur.rideId, bidFare });
  }, []);

  const value: DutyState = {
    isOnline,
    toggling,
    status,
    coords,
    summary,
    wallet,
    alert,
    socketStatus,
    request,
    accepting: Boolean(acceptingId),
    selfieRequired,
    lowBalanceOpen,
    setLowBalanceOpen,
    setSelfieRequired,
    goOnline,
    goOffline,
    accept,
    decline,
    submitBid,
    refresh,
    setStatus,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useDuty = () => useContext(Ctx);
