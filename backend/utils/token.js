import jwt from 'jsonwebtoken';
import {
  AUTH_COOKIE_NAME,
  JWT_EXPIRES_IN,
  JWT_SECRET,
} from './constants.js';

export { AUTH_COOKIE_NAME };

/**
 * Generate a signed JWT for an authenticated user.
 */
export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
    }
  );
}

/**
 * Verify a JWT string and return decoded payload.
 */
export function verifyAuthToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Parse cookies from an incoming HTTP request without external middleware.
 */
export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

/**
 * Build cookie flags appropriate for HTTPS iframe previews vs local HTTP dev.
 */
export function getAuthCookieOptions(req) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  const options = {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };

  if (isHttps) {
    options.secure = true;
    options.sameSite = 'none';
    options.partitioned = true;
  } else {
    options.sameSite = 'lax';
  }

  return options;
}

export function setAuthCookie(res, req, token) {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
}

export function clearAuthCookie(res, req) {
  const options = getAuthCookieOptions(req);
  delete options.maxAge;
  res.clearCookie(AUTH_COOKIE_NAME, options);
}
