import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/errors';
import { getMembership, requireRole } from '../lib/access';
import { cacheDel, cacheGet, cacheKeys, cacheSet } from '../lib/redis';
import { emitToProject } from '../lib/realtime';
import { logActivity } from '../lib/activity';
import { requireAuth, AuthedRequest } from '../middleware/requireAuth';

const router = Router();
router.use(requireAuth);

const projectSchema = z.object({ name: z.string().trim().min(2).max(80) });

// Admins and Project Managers create projects. Developers can only view them.
router.post('/workspaces/:workspaceId/projects', async (req: AuthedRequest, res) => {
  const workspaceId = req.params.workspaceId as string;
  const me = await getMembership(req.userId!, workspaceId);
  requireRole(me.role, [Role.ADMIN, Role.PROJECT_MANAGER]);

  const data = projectSchema.parse(req.body);
  const project = await prisma.project.create({ data: { name: data.name, workspaceId } });

  await logActivity({
    action: 'PROJECT_CREATED',
    summary: `created project "${project.name}"`,
    workspaceId,
    projectId: project.id,
    actorId: req.userId!,
  });
  await cacheDel(cacheKeys.workspaceProjects(workspaceId));
  res.status(201).json({ project });
});

router.get('/workspaces/:workspaceId/projects', async (req: AuthedRequest, res) => {
  const workspaceId = req.params.workspaceId as string;
  // Membership is checked before reading the cache, so non-members never see cached data.
  await getMembership(req.userId!, workspaceId);

  const key = cacheKeys.workspaceProjects(workspaceId);
  const cached = await cacheGet<{ projects: unknown[] }>(key);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }

  const projects = await prisma.project.findMany({ where: { workspaceId }, orderBy: { createdAt: 'asc' } });
  const body = { projects };
  await cacheSet(key, body);
  res.setHeader('X-Cache', 'MISS');
  res.json(body);
});

// Single project details, for the board header. Requires membership in its workspace.
router.get('/projects/:projectId', async (req: AuthedRequest, res) => {
  const projectId = req.params.projectId as string;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new HttpError(404, 'Project not found');
  await getMembership(req.userId!, project.workspaceId);
  res.json({ project });
});

// Only Admins can delete a project.
router.delete('/projects/:projectId', async (req: AuthedRequest, res) => {
  const projectId = req.params.projectId as string;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new HttpError(404, 'Project not found');
  const me = await getMembership(req.userId!, project.workspaceId);
  requireRole(me.role, [Role.ADMIN]);

  // Logged before the delete. The log has no foreign key to the project, so it survives the deletion.
  await logActivity({
    action: 'PROJECT_DELETED',
    summary: `deleted project "${project.name}"`,
    workspaceId: project.workspaceId,
    projectId: project.id,
    actorId: req.userId!,
  });
  // Tell anyone viewing this board before it disappears.
  emitToProject(project.id, 'project:deleted', { id: project.id });
  await prisma.project.delete({ where: { id: project.id } });

  // Tasks are deleted with the project, so clear both cache entries.
  await cacheDel(cacheKeys.workspaceProjects(project.workspaceId), cacheKeys.projectTasks(project.id));
  res.status(204).end();
});

export default router;