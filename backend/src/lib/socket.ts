import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { verifyToken } from './auth';
import { prisma } from './prisma';
import { projectRoom, setIO } from './realtime';

export function initSocket(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: { origin: process.env.CLIENT_URL ?? 'http://localhost:5173' },
  });
  setIO(io);

  // Every connection must present a valid JWT, the same one used for the REST API.
  io.use((socket, next) => {
    try {
      socket.data.userId = verifyToken(String(socket.handshake.auth?.token ?? '')).sub;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    // A user can only join a project's room if they are a member of that project's workspace.
    socket.on('project:join', async (projectId: string, ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        const project = await prisma.project.findUnique({ where: { id: String(projectId) } });
        if (!project) return ack?.({ ok: false, error: 'Project not found' });

        const membership = await prisma.membership.findUnique({
          where: { userId_workspaceId: { userId: socket.data.userId, workspaceId: project.workspaceId } },
        });
        if (!membership) return ack?.({ ok: false, error: 'You are not a member of this workspace' });

        await socket.join(projectRoom(project.id));
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'Could not join live updates' });
      }
    });

    socket.on('project:leave', (projectId: string) => {
      socket.leave(projectRoom(String(projectId)));
    });
  });

  return io;
}