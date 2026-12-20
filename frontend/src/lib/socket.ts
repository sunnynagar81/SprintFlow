import { io, Socket } from 'socket.io-client';
import { getToken } from '../api';

let socket: Socket | null = null;

// In production this connects to the Render backend. In local dev it uses the same origin (Vite proxy).
const SOCKET_URL = import.meta.env.VITE_API_URL || undefined;

// One shared connection for the whole app. The token is read at connect time, so a fresh login is used.
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      path: '/socket.io',
      autoConnect: false,
      auth: (cb) => cb({ token: getToken() }),
    });
  }
  return socket;
}