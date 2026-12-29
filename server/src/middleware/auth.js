import jwt from 'jsonwebtoken';
import { isProduction } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { User } from '../models/User.js';

const COOKIE = 'bandi_session';
const WEEK = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' };

export function startSession(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK });
}

export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions);

// Sets req.user when there is a valid session, and lets visitors through.
export async function loadUser(req, _res, next) {
  const token = req.cookies[COOKIE];
  if (token) {
    try {
      const { sub } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      req.user = await User.findById(sub);
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) throw error;
    }
  }
  next();
}

export function requireUser(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Sign in to continue.');
  next();
}
