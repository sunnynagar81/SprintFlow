import { ActivityAction, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { emitToProject } from './realtime';

interface LogInput {
  action: ActivityAction;
  summary: string;
  workspaceId: string;
  projectId?: string | null;
  actorId: string;
  metadata?: Record<string, unknown>;
}

// Writes one audit entry and pushes it to everyone viewing the project.
// Logging must never break the request that triggered it, so errors are only logged to the console.
export async function logActivity(input: LogInput) {
  try {
    const entry = await prisma.activityLog.create({
      data: {
        action: input.action,
        summary: input.summary,
        workspaceId: input.workspaceId,
        projectId: input.projectId ?? null,
        actorId: input.actorId,
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
      },
      include: { actor: { select: { id: true, name: true } } },
    });
    if (entry.projectId) emitToProject(entry.projectId, 'activity:new', { entry });
    return entry;
  } catch (err) {
    console.error('Could not write activity log', err);
    return null;
  }
}