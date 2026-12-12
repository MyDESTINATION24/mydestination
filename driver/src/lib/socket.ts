import { io, Socket } from 'socket.io-client';
import { BACKEND_ORIGIN, TAXI_SOCKET_PATH } from './config';
import { getAuthToken, refreshSession } from './api';

/**
 * One socket to the taxi realtime server, like the website's socketService:
 * path /taxi/socket.io, auth.token = the driver JWT. Handlers registered with
 * on() survive reconnects; joined ride rooms are re-joined on a cold reconnect.
 * An expired token is refreshed once and the socket reconnects with the new one.
 */
let socket: Socket | null = null;
let currentToken: string | null = null;
const rooms = new Set<string>();
const handlers = new Map<string, Set<(...a: any[]) => void>>();
const statusListeners = new Set<(s: SocketStatus) => void>();
export type SocketStatus = 'connected' | 'reconnecting' | 'offline';
let status: SocketStatus = 'offline';

const setStatus = (s: SocketStatus) => {
  status = s;
  statusListeners.forEach((l) => l(s));
};
export const getSocketStatus = () => status;
export const onSocketStatus = (l: (s: SocketStatus) => void) => {
  statusListeners.add(l);
  return () => {
    statusListeners.delete(l);
  };
};

export function connectSocket(): Socket | null {
  const token = getAuthToken();
  if (!token) return null;
  if (socket && currentToken === token) {
    if (!socket.connected && !socket.active) socket.connect();
    return socket;
  }
  socket?.disconnect();
  currentToken = token;
  const s = io(BACKEND_ORIGIN, {
    path: TAXI_SOCKET_PATH,
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 750,
    reconnectionDelayMax: 2500,
    timeout: 10000,
  });
  socket = s;
  handlers.forEach((set, event) => set.forEach((h) => s.on(event, h)));
  s.on('connect', () => {
    setStatus('connected');
    if (!s.recovered) rooms.forEach((rideId) => s.emit('ride:join', { rideId }));
  });
  s.on('disconnect', () => setStatus('offline'));
  s.io.on('reconnect_attempt', () => setStatus('reconnecting'));
  s.on('connect_error', async (err: any) => {
    setStatus('reconnecting');
    const msg = String(err?.message || '');
    if (msg === 'Authorization token expired' || msg === 'Invalid authorization token') {
      const fresh = await refreshSession();
      if (fresh && socket === s) {
        currentToken = null;
        connectSocket();
      }
    }
  });
  return s;
}

export function on(event: string, handler: (...args: any[]) => void) {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event)!.add(handler);
  socket?.on(event, handler);
  return () => off(event, handler);
}

export function off(event: string, handler: (...args: any[]) => void) {
  handlers.get(event)?.delete(handler);
  socket?.off(event, handler);
}

export function emit(event: string, payload?: any, ack?: (...a: any[]) => void) {
  const s = connectSocket();
  if (!s) return;
  if (ack) s.emit(event, payload, ack);
  else s.emit(event, payload);
}

export function joinRide(rideId: string) {
  if (!rideId) return;
  rooms.add(rideId);
  emit('ride:join', { rideId });
}

export function leaveRide(rideId: string) {
  rooms.delete(rideId);
}

export const isSocketConnected = () => Boolean(socket?.connected);

export function disconnectSocket() {
  rooms.clear();
  socket?.disconnect();
  socket = null;
  currentToken = null;
  setStatus('offline');
}
