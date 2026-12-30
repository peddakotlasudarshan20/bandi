import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { connectDb } from './config/db.js';
import { loadUser } from './middleware/auth.js';
import { handleErrors, notFound } from './middleware/errors.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import marketRoutes from './routes/markets.js';
import tripRoutes from './routes/trips.js';

const app = express();
app.set('trust proxy', 1);
// Google's sign-in button loads its own script, frame and styles.
const google = 'https://accounts.google.com/gsi/';
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    contentSecurityPolicy: {
      directives: {
        'script-src': ["'self'", `${google}client`],
        'frame-src': [google],
        'connect-src': ["'self'", google],
        'style-src': ["'self'", "'unsafe-inline'", `${google}style`],
      },
    },
  }),
);

const api = express.Router();
api.use(express.json({ limit: '20kb' }), cookieParser());
api.use(async (_req, _res, next) => {
  await connectDb();
  next();
});
api.get('/health', (_req, res) => res.json({ ok: true }));
api.use(loadUser);
api.use('/auth', authRoutes);
api.use('/trips', tripRoutes);
api.use('/admin', adminRoutes);
api.use('/', marketRoutes);
api.use(notFound);
app.use('/api', api);

// On Vercel the built frontend is served by the CDN. Anywhere else, `npm start` serves it.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (!process.env.VERCEL && existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(handleErrors);

export default app;
