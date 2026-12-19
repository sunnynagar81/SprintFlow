import { Role } from '../api';

export const roleLabel = (role: Role) =>
  role === 'ADMIN' ? 'Admin' : role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Developer';
