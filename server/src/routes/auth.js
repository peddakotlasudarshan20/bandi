import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../lib/httpError.js';
import { endSession, startSession } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { logActivity } from '../services/activity.js';
import { emailReady } from '../services/email.js';
import { readGoogleCredential } from '../services/google.js';
import { getPlace } from '../services/places.js';
import { emailResetLink, emailWelcome } from '../services/tripEmails.js';
import { forgotSchema, googleSchema, loginSchema, registerSchema, resetSchema } from './schemas.js';

const router = Router();
const RESET_MINUTES = 30;

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Wait 15 minutes and try again.' },
});

// Compared against when there is no such account, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

async function createUser(details) {
  try {
    return await User.create(details);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const field = error.keyPattern?.email ? 'email' : 'phone';
    const message = `This ${field === 'email' ? 'email address' : 'phone number'} already has an account. Sign in instead.`;
    throw new HttpError(409, message, { [field]: message });
  }
}

async function signIn(req, res, user, how) {
  if (user.blocked) throw new HttpError(403, 'This account is blocked. Contact the Bandi admin.');
  startSession(res, user);
  await logActivity('signed in', user, how);
  res.json({ user: user.toPublic() });
}

// What the sign-in page needs to know. The Google client id is public by design.
router.get('/options', (_req, res) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null, email: emailReady() });
});

router.post('/register', limiter, validateBody(registerSchema), async (req, res) => {
  const { password, ...details } = req.body;
  const home = await getPlace(details.town, 'town');
  const user = await createUser({ ...details, home, passwordHash: await bcrypt.hash(password, 10) });
  startSession(res, user);
  await logActivity('registered', user, 'with a password');
  await emailWelcome(user);
  res.status(201).json({ user: user.toPublic() });
});

router.post('/login', limiter, validateBody(loginSchema), async (req, res) => {
  const { login, password } = req.body;
  const by = login.includes('@') ? { email: login } : { phone: login };
  const user = await User.findOne(by).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user?.passwordHash || !matches) {
    if (user) await logActivity('sign-in failed', user, 'wrong password');
    throw new HttpError(401, 'The phone number, email or password is wrong.');
  }
  await signIn(req, res, user, 'with a password');
});

router.post('/google', limiter, validateBody(googleSchema), async (req, res) => {
  const { credential, phone, town } = req.body;
  const google = await readGoogleCredential(credential);

  const known = await User.findOne({ googleId: google.googleId });
  if (known) return signIn(req, res, known, 'with Google');

  const sameEmail = await User.findOne({ email: google.email });
  if (sameEmail) {
    // Anyone can type an address when registering. Linking to an unproved one would let
    // a stranger set up an account first and then share it with the real owner.
    if (!sameEmail.emailVerified) {
      throw new HttpError(409, 'This email has an account with a password. Sign in with it, or use “Forgot password” once to link Google.');
    }
    sameEmail.googleId = google.googleId;
    await sameEmail.save();
    return signIn(req, res, sameEmail, 'with Google');
  }

  if (!phone || !town) return res.json({ needsDetails: true, name: google.name });

  const home = await getPlace(town, 'town');
  const user = await createUser({ ...google, home, name: google.name || 'Farmer', emailVerified: true, phone, town });
  startSession(res, user);
  await logActivity('registered', user, 'with Google');
  await emailWelcome(user);
  return res.status(201).json({ user: user.toPublic() });
});

router.post('/forgot-password', limiter, validateBody(forgotSchema), async (req, res) => {
  if (!emailReady()) throw new HttpError(503, 'Email is not set up yet, so a reset link cannot be sent.');
  const user = await User.findOne({ email: req.body.email, blocked: false });
  if (user) {
    // Only a hash is stored, so a copy of the database cannot be used to reset passwords.
    const token = randomBytes(32).toString('hex');
    user.resetHash = sha256(token);
    user.resetExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
    await user.save();
    await emailResetLink(user, token);
  }
  // The same answer either way, so this cannot be used to find out who has an account.
  res.json({ sent: true });
});

router.post('/reset-password', limiter, validateBody(resetSchema), async (req, res) => {
  const user = await User.findOneAndUpdate(
    { resetHash: sha256(req.body.token), resetExpires: { $gt: new Date() }, blocked: false },
    {
      $set: { passwordHash: await bcrypt.hash(req.body.password, 10), emailVerified: true },
      $unset: { resetHash: 1, resetExpires: 1 },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!user) throw new HttpError(400, 'This link has expired or was already used. Ask for a new one.');
  startSession(res, user);
  await logActivity('reset password', user);
  res.json({ user: user.toPublic() });
});

router.post('/logout', async (req, res) => {
  endSession(res);
  if (req.user) await logActivity('signed out', req.user);
  res.status(204).end();
});

router.get('/me', (req, res) => res.json({ user: req.user?.toPublic() ?? null }));

export default router;
