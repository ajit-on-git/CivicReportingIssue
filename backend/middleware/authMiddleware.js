import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import dbAdapter from '../services/dbAdapter.js';
import { AppError } from './errorMiddleware.js';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret() {
  return process.env.JWT_SECRET?.trim() || EPHEMERAL_FALLBACK_SECRET;
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

function isSecureRequest(req) {
  return (
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production'
  );
}

export function setAuthCookie(req, res, token) {
  const secure = isSecureRequest(req);
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
  const cookieParts = [
    `civic_token=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    cookieParts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function clearAuthCookie(req, res) {
  const secure = isSecureRequest(req);
  const cookieParts = [
    'civic_token=',
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    cookieParts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function verifyMutationCsrf(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  // Custom header set by the SPA Axios client prevents cross-site form CSRF
  if (req.headers['x-requested-with'] === 'CivicConnect') return true;
  // Same-origin check fallback
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export async function protect(req, _res, next) {
  try {
    let token = null;
    let usedCookie = false;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies?.civic_token) {
      token = req.cookies.civic_token;
      usedCookie = true;
    }

    if (!token) {
      return next(new AppError('Authentication required. Please sign in to continue.', 401));
    }

    if (usedCookie && !verifyMutationCsrf(req)) {
      return next(new AppError('Invalid request origin for cookie-authenticated action.', 403));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return next(new AppError('Your session has expired or is invalid. Please sign in again.', 401));
    }

    const user = await dbAdapter.findUserById(decoded.sub);
    if (!user || user.isActive === false) {
      return next(new AppError('Account not found or inactive.', 401));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
