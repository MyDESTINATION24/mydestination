import { io, Socket } from 'socket.io-client';
import { BACKEND_ORIGIN, TAXI_SOCKET_PATH } from '../config';
import { storage, KEYS } from '../storage';

/**
 * One shared socket to the taxi realtime server (same as the website:
 * path /taxi/socket.io, auth.token = the customer JWT). Listeners registered
 * with on() survive reconnects; joined ride rooms are re-joined on connect.
 */
let socket: Socket | null = null;
const rooms = new Set<string>();

export async function connectSocket(): Promise<Socket | null> {
  if (socket?.connected || socket?.active) return socket;
  const token = await storage.get(KEYS.token);
  if (!token) return null;
  socket = io(BACKEND_ORIGIN, {
    path: TAXI_SOCKET_PATH,
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 8000,
    timeout: 15000,
  });
  socket.on('connect', () => {
    rooms.forEach((rideId) => {
      socket?.emit('joinRide', { rideId });
      socket?.emit('ride:join', { rideId });
    });
  });
  return socket;
}

export async function joinRide(rideId: string) {
  if (!rideId) return;
  rooms.add(rideId);
  const s = await connectSocket();
  s?.emit('joinRide', { rideId });
  s?.emit('ride:join', { rideId });
}

export function leaveRide(rideId: string) {
  rooms.delete(rideId);
}

export function onSocket(event: string, handler: (...args: any[]) => void) {
  connectSocket().then((s) => s?.on(event, handler));
  return () => {
    socket?.off(event, handler);
  };
}

export function emitSocket(event: string, payload?: any, ack?: (...args: any[]) => void) {
  connectSocket().then((s) => (ack ? s?.emit(event, payload, ack) : s?.emit(event, payload)));
}

export function disconnectSocket() {
  rooms.clear();
  socket?.disconnect();
  socket = null;
}
