import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/errors';
import { getMembership, requireRole } from '../lib/access';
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
  res.status(201).json({ project });
});

router.get('/workspaces/:workspaceId/projects', async (req: AuthedRequest, res) => {
  const workspaceId = req.params.workspaceId as string;
  await getMembership(req.userId!, workspaceId);
  const projects = await prisma.project.findMany({ where: { workspaceId }, orderBy: { createdAt: 'asc' } });
  res.json({ projects });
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
  const project = await prisma.project.findUnique({ where: { id: (req.params.projectId as string) } });
  if (!project) throw new HttpError(404, 'Project not found');
  const me = await getMembership(req.userId!, project.workspaceId);
  requireRole(me.role, [Role.ADMIN]);

  await prisma.project.delete({ where: { id: project.id } });
  res.status(204).end();
});

export default router;
