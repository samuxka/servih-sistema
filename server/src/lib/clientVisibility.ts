import type { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../middlewares/auth';

export function clientVisibility(user: AuthenticatedRequest['user']): Prisma.ClientWhereInput {
  if (user?.role === 'ADMIN') return {};
  return user?.id ? { createdById: user.id } : { id: { in: [] } };
}
