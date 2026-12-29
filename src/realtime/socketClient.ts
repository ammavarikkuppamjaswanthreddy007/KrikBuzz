import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL, IS_LOCAL_API_IN_PRODUCTION } from '../config/api';

let sharedSocket: Socket | null = null;

/**
 * Shared Socket.IO client configured with automatic reconnection and
 * WebSocket-first transport fallback.
 */
export function getRealtimeSocket(): Socket {
  if (!sharedSocket) {
    if (IS_LOCAL_API_IN_PRODUCTION) {
      console.error(
        `[socket] VITE_API_BASE_URL is not configured for production (still pointing to ${API_BASE_URL}). Set it in Netlify and redeploy.`
      );
    }
    sharedSocket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      timeout: 20000,
      autoConnect: !IS_LOCAL_API_IN_PRODUCTION,
      reconnection: !IS_LOCAL_API_IN_PRODUCTION,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 6000,
    });
  }
  return sharedSocket;
}
