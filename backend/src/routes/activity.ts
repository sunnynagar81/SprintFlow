import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/errors';
import { getMembership } from '../lib/access';
import { requireAuth, AuthedRequest } from '../middleware/requireAuth';

const router = Router();
router.use(requireAuth);

// Latest activity for one project, newest first. Only members of its workspace can read it.
router.get('/projects/:projectId/activity', async (req: AuthedRequest, res) => {
  const projectId = req.params.projectId as string;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new HttpError(404, 'Project not found');
  await getMembership(req.userId!, project.workspaceId);

  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const activity = await prisma.activityLog.findMany({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { actor: { select: { id: true, name: true } } },
  });
  res.json({ activity });
});

export default router;