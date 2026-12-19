import { io, Socket } from 'socket.io-client';
import { getToken } from '../api';

let socket: Socket | null = null;

// One shared connection for the whole app. The token is read at connect time, so a fresh login is used.
export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      path: '/socket.io',
      autoConnect: false,
      auth: (cb) => cb({ token: getToken() }),
    });
  }
  return socket;
}