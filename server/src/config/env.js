const required = ['MONGODB_URI', 'JWT_SECRET'];

export function checkEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
}

export const isProduction = process.env.NODE_ENV === 'production';

// Used for links in emails. Taken from settings and never from the request, because
// a visitor can put any address in the Host header.
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}
