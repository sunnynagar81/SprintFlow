import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import workspaceRoutes from './routes/workspaces';
import projectRoutes from './routes/projects';
import taskRoutes from './routes/tasks';
import activityRoutes from './routes/activity';
import { errorHandler } from './middleware/errorHandler';
import { redisStatus } from './lib/redis';
import { initSocket } from './lib/socket';

export const app = express();

app.use(cors({ origin: process.env.CLIENT_URL ?? 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  res.json({ ok: true, redis: await redisStatus() });
});
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api', projectRoutes);
app.use('/api', taskRoutes);
app.use('/api', activityRoutes);

app.use(errorHandler);

// HTTP and WebSocket share one server, so they run on the same port.
export const httpServer = http.createServer(app);
initSocket(httpServer);

if (require.main === module) {
  const port = Number(process.env.PORT) || 4000;
  httpServer.listen(port, () => console.log(`SprintFlow API + realtime on http://localhost:${port}`));
}