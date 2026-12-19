import type { Server } from 'socket.io';

// Holds the Socket.io server so route handlers can broadcast without importing the socket setup.
let io: Server | null = null;

export const setIO = (server: Server) => {
  io = server;
};

export const projectRoom = (projectId: string) => `project:${projectId}`;

// Sends an event to everyone currently viewing this project's board.
export function emitToProject(projectId: string, event: string, payload: unknown) {
  io?.to(projectRoom(projectId)).emit(event, payload);
}