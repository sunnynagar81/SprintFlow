import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/errors';
import { getMembership, requireRole } from '../lib/access';
import { makeSlug } from '../lib/slug';
import { requireAuth, AuthedRequest } from '../middleware/requireAuth';

const router = Router();
router.use(requireAuth);

const createWorkspaceSchema = z.object({ name: z.string().trim().min(2).max(60) });
const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.nativeEnum(Role).default(Role.DEVELOPER),
});

// Workspaces the logged-in user belongs to. Other companies' workspaces never appear here.
router.get('/', async (req: AuthedRequest, res) => {
  const memberships = await prisma.membership.findMany({
    where: { userId: req.userId! },
    include: { workspace: true },
    orderBy: { createdAt: 'asc' },
  });
  res.json({
    workspaces: memberships.map((m) => ({ id: m.workspace.id, name: m.workspace.name, role: m.role })),
  });
});

router.post('/', async (req: AuthedRequest, res) => {
  const data = createWorkspaceSchema.parse(req.body);
  // The creator becomes the Admin of the new workspace.
  const workspace = await prisma.workspace.create({
    data: {
      name: data.name,
      slug: makeSlug(data.name),
      memberships: { create: { userId: req.userId!, role: Role.ADMIN } },
    },
  });
  res.status(201).json({ workspace: { id: workspace.id, name: workspace.name, role: Role.ADMIN } });
});

router.get('/:workspaceId', async (req: AuthedRequest, res) => {
  const workspaceId = req.params.workspaceId as string;
  const membership = await getMembership(req.userId!, workspaceId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      memberships: { include: { user: { select: { id: true, name: true, email: true } } } },
    },
  });
  if (!workspace) throw new HttpError(404, 'Workspace not found');

  res.json({
    workspace: {
      id: workspace.id,
      name: workspace.name,
      myRole: membership.role,
      members: workspace.memberships.map((m) => ({ ...m.user, role: m.role })),
    },
  });
});

// Only Admins can invite people into a workspace.
router.post('/:workspaceId/members', async (req: AuthedRequest, res) => {
  const workspaceId = req.params.workspaceId as string;
  const me = await getMembership(req.userId!, workspaceId);
  requireRole(me.role, [Role.ADMIN]);

  const data = addMemberSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  if (!user) throw new HttpError(404, 'No account found with this email. They need to sign up first.');

  const existing = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId: user.id, workspaceId } },
  });
  if (existing) throw new HttpError(409, 'This person is already a member');

  const membership = await prisma.membership.create({
    data: { userId: user.id, workspaceId, role: data.role },
  });
  res.status(201).json({ member: { id: user.id, name: user.name, email: user.email, role: membership.role } });
});

export default router;
