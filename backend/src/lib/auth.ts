import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET ?? 'dev-secret';

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export const signToken = (userId: string) => jwt.sign({ sub: userId }, SECRET, { expiresIn: '7d' });

export const verifyToken = (token: string): { sub: string } => {
  const payload = jwt.verify(token, SECRET);
  if (typeof payload === 'string' || !payload.sub) throw new Error('Invalid token');
  return { sub: payload.sub as string };
};
