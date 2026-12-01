import { findUserById } from '../models/userModel.js';
import { AUTH_COOKIE_NAME, parseCookies, verifyAuthToken } from '../utils/token.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Protect routes by verifying a signed JWT from Authorization Bearer header
 * or the HttpOnly session cookie, and confirming the user still exists in SQLite.
 */
export function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    let token = null;
    let authSource = null;

    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
      authSource = 'bearer';
    } else {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies[AUTH_COOKIE_NAME]) {
        token = cookies[AUTH_COOKIE_NAME];
        authSource = 'cookie';
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    // For cookie-authenticated state-changing requests, verify Origin or custom header
    if (authSource === 'cookie' && STATE_CHANGING_METHODS.has(req.method)) {
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';

      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host && !hasCustomHeader) {
            return res.status(403).json({
              success: false,
              message: 'Invalid request origin.',
            });
          }
        } catch {
          return res.status(403).json({
            success: false,
            message: 'Malformed request origin.',
          });
        }
      } else if (!hasCustomHeader) {
        return res.status(403).json({
          success: false,
          message: 'Missing request verification header.',
        });
      }
    }

    const decoded = verifyAuthToken(token);
    const userId = Number(decoded.sub);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
    }

    const user = findUserById(userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found. Please sign in again.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please sign in again.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
}
