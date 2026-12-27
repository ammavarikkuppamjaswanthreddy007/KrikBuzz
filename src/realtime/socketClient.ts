import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '../config/api';

let sharedSocket: Socket | null = null;

/**
 * Shared Socket.IO client configured with automatic reconnection and
 * WebSocket-first transport fallback.
 */
export function getRealtimeSocket(): Socket {
  if (!sharedSocket) {
    sharedSocket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 6000,
    });
  }
  return sharedSocket;
}
