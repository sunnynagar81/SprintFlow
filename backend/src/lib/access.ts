import { Role } from '@prisma/client';
import { prisma } from './prisma';
import { HttpError } from './errors';

// Returns the user's membership in a workspace, or throws 404 (hides that the workspace exists).
export async function getMembership(userId: string, workspaceId: string) {
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  });
  if (!membership) throw new HttpError(404, 'Workspace not found');
  return membership;
}

export function requireRole(role: Role, allowed: Role[]) {
  if (!allowed.includes(role)) throw new HttpError(403, 'You do not have permission for this action');
}
