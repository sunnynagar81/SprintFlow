import { Router } from 'express';
import { z } from 'zod';
import { Role, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/errors';
import { getMembership } from '../lib/access';
import { cacheDel, cacheGet, cacheKeys, cacheSet } from '../lib/redis';
import { emitToProject } from '../lib/realtime';
import { logActivity } from '../lib/activity';
import { requireAuth, AuthedRequest } from '../middleware/requireAuth';

const router = Router();
router.use(requireAuth);

const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  assigneeId: z.string().nullable().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  position: z.number().int().min(0).optional(),
  assigneeId: z.string().nullable().optional(),
});

// Loads a project and confirms the user belongs to its workspace.
// This always runs before any cache read, so cached data is never served to non-members.
async function loadProjectForUser(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new HttpError(404, 'Project not found');
  const membership = await getMembership(userId, project.workspaceId);
  return { project, membership };
}

// Assignees must belong to the same workspace, so tasks never link across companies.
async function assertAssigneeInWorkspace(assigneeId: string | null | undefined, workspaceId: string) {
  if (!assigneeId) return;
  const m = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId: assigneeId, workspaceId } },
  });
  if (!m) throw new HttpError(400, 'Assignee must be a member of this workspace');
}

// Board data for one project. Served from Redis when possible.
router.get('/projects/:projectId/tasks', async (req: AuthedRequest, res) => {
  const projectId = req.params.projectId as string;
  await loadProjectForUser(projectId, req.userId!);

  const key = cacheKeys.projectTasks(projectId);
  const cached = await cacheGet<{ tasks: unknown[] }>(key);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }

  const tasks = await prisma.task.findMany({
    where: { projectId },
    include: { assignee: { select: { id: true, name: true } } },
    orderBy: [{ status: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }],
  });
  const body = { tasks };
  await cacheSet(key, body);
  res.setHeader('X-Cache', 'MISS');
  res.json(body);
});

router.post('/projects/:projectId/tasks', async (req: AuthedRequest, res) => {
  const projectId = req.params.projectId as string;
  const { project } = await loadProjectForUser(projectId, req.userId!);
  const data = createTaskSchema.parse(req.body);
  await assertAssigneeInWorkspace(data.assigneeId, project.workspaceId);

  // New tasks go to the bottom of the To Do column.
  const last = await prisma.task.findFirst({
    where: { projectId: project.id, status: TaskStatus.TODO },
    orderBy: { position: 'desc' },
  });
  const task = await prisma.task.create({
    data: {
      title: data.title,
      description: data.description,
      projectId: project.id,
      creatorId: req.userId!,
      assigneeId: data.assigneeId ?? null,
      position: (last?.position ?? -1) + 1,
    },
    include: { assignee: { select: { id: true, name: true } } },
  });

  await logActivity({
    action: 'TASK_CREATED',
    summary: `created task "${task.title}"`,
    workspaceId: project.workspaceId,
    projectId: project.id,
    actorId: req.userId!,
    metadata: { taskId: task.id },
  });
  await cacheDel(cacheKeys.projectTasks(project.id));
  emitToProject(project.id, 'task:created', { task, actorId: req.userId });
  res.status(201).json({ task });
});

// Any workspace member can update a task (move it, rename it, reassign it).
router.patch('/tasks/:taskId', async (req: AuthedRequest, res) => {
  const taskId = req.params.taskId as string;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: true },
  });
  if (!task) throw new HttpError(404, 'Task not found');
  await getMembership(req.userId!, task.project.workspaceId);

  const data = updateTaskSchema.parse(req.body);
  await assertAssigneeInWorkspace(data.assigneeId, task.project.workspaceId);

  const updated = await prisma.task.update({
    where: { id: task.id },
    data,
    include: { assignee: { select: { id: true, name: true } } },
  });

  // Record what changed. A status change is logged as a move, anything else as an edit.
  const workspaceId = task.project.workspaceId;
  if (data.status !== undefined && data.status !== task.status) {
    await logActivity({
      action: 'TASK_MOVED',
      summary: `moved "${updated.title}" from ${STATUS_LABEL[task.status]} to ${STATUS_LABEL[updated.status]}`,
      workspaceId,
      projectId: task.projectId,
      actorId: req.userId!,
      metadata: { taskId: task.id, from: task.status, to: updated.status },
    });
  } else {
    const changed: string[] = [];
    if (data.title !== undefined && data.title !== task.title) changed.push('title');
    if (data.description !== undefined && data.description !== task.description) changed.push('description');
    if (data.assigneeId !== undefined && data.assigneeId !== task.assigneeId) changed.push('assignee');
    if (changed.length > 0) {
      await logActivity({
        action: 'TASK_UPDATED',
        summary: `updated the ${changed.join(', ')} of "${updated.title}"`,
        workspaceId,
        projectId: task.projectId,
        actorId: req.userId!,
        metadata: { taskId: task.id, changed },
      });
    }
  }

  await cacheDel(cacheKeys.projectTasks(task.projectId));
  emitToProject(task.projectId, 'task:updated', { task: updated, actorId: req.userId });
  res.json({ task: updated });
});

// Deleting a task: its creator, or an Admin / Project Manager.
router.delete('/tasks/:taskId', async (req: AuthedRequest, res) => {
  const taskId = req.params.taskId as string;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: true },
  });
  if (!task) throw new HttpError(404, 'Task not found');
  const me = await getMembership(req.userId!, task.project.workspaceId);
  const canDelete = task.creatorId === req.userId || me.role === Role.ADMIN || me.role === Role.PROJECT_MANAGER;
  if (!canDelete) throw new HttpError(403, 'You can only delete tasks you created');

  await prisma.task.delete({ where: { id: task.id } });

  await logActivity({
    action: 'TASK_DELETED',
    summary: `deleted task "${task.title}"`,
    workspaceId: task.project.workspaceId,
    projectId: task.projectId,
    actorId: req.userId!,
    metadata: { taskId: task.id },
  });
  await cacheDel(cacheKeys.projectTasks(task.projectId));
  emitToProject(task.projectId, 'task:deleted', { id: task.id, actorId: req.userId });
  res.status(204).end();
});

export default router;