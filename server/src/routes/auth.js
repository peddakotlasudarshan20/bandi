import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../lib/httpError.js';
import { endSession, startSession } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { loginSchema, registerSchema } from './schemas.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Wait 15 minutes and try again.' },
});

// Compared against when the phone number is unknown, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post('/register', limiter, validateBody(registerSchema), async (req, res) => {
  const { password, ...details } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await User.create({ ...details, passwordHash });
    startSession(res, user);
    res.status(201).json({ user: user.toPublic() });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const message = 'This phone number already has an account. Sign in instead.';
    throw new HttpError(409, message, { phone: message });
  }
});

router.post('/login', limiter, validateBody(loginSchema), async (req, res) => {
  const user = await User.findOne({ phone: req.body.phone }).select('+passwordHash');
  const matches = await bcrypt.compare(req.body.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw new HttpError(401, 'The phone number or password is wrong.');
  startSession(res, user);
  res.json({ user: user.toPublic() });
});

router.post('/logout', (_req, res) => {
  endSession(res);
  res.status(204).end();
});

router.get('/me', (req, res) => res.json({ user: req.user?.toPublic() ?? null }));

export default router;
