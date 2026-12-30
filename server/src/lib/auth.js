import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { AppError } from './errors.js';

export const createToken = (user, kind = user.role === 'admin' ? 'admin' : 'user') =>
  jwt.sign({ kind }, config.jwtSecret, { subject: user.id, expiresIn: '30d', algorithm: 'HS256' });

const loginAgain = () => new AppError(401, 'LOGIN_NEEDED', 'Please log in again');

// Reads the user from the database each time, so pausing someone works at once.
export async function requireUser(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw loginAgain();
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw loginAgain();
  }
  const user = await User.findById(payload.sub);
  if (!user) throw loginAgain();
  if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  req.user = user;
  req.tokenKind = payload.kind || null;
  const url = req.originalUrl || '';
  if (url.startsWith('/api/v1/admin') && req.tokenKind && req.tokenKind !== 'admin') {
    throw new AppError(403, 'ADMIN_ONLY', 'Only the admin team can do this');
  }
  if (url.startsWith('/api/v1/user') && req.tokenKind === 'admin') {
    throw new AppError(403, 'USER_ONLY', 'This login is for the admin team. Use the user app to continue.');
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new AppError(403, 'ADMIN_ONLY', 'Only the admin team can do this');
  next();
}
