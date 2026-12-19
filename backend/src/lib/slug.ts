import { randomBytes } from 'crypto';

export function makeSlug(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace';
  return `${base}-${randomBytes(3).toString('hex')}`;
}
