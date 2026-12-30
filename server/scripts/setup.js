// Writes the private settings to .env. Run it again to change one: Enter keeps the old value.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { ask } from './lib/ask.js';
import { setEnvValues, withDatabase } from './lib/envFile.js';

const file = fileURLToPath(new URL('../../.env', import.meta.url));
const example = fileURLToPath(new URL('../../.env.example', import.meta.url));
const before = readFileSync(existsSync(file) ? file : example, 'utf8');
const values = {};

console.log('\nBandi setup. Your answers are saved only in the .env file on this computer.');
console.log('Press Enter to keep the current value.\n');

for (;;) {
  const typed = await ask('MongoDB connection string: ', { hidden: true });
  const uri = withDatabase(typed || process.env.MONGODB_URI || '');
  if (!uri) {
    console.log('  It should start with mongodb+srv:// or mongodb://');
    continue;
  }
  if (/<[^>]*>/.test(uri)) {
    console.log('  Replace <db_password> with your real database password, then paste it again.');
    continue;
  }
  process.stdout.write('  Checking the connection... ');
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    await mongoose.disconnect();
    console.log('connected.');
    values.MONGODB_URI = uri;
    break;
  } catch (error) {
    console.log(`failed: ${error.message}`);
  }
}

if (!process.env.JWT_SECRET) values.JWT_SECRET = randomBytes(48).toString('hex');

console.log('\nEmail (optional). For Gmail, use an app password from https://myaccount.google.com/apppasswords');
const smtpUser = await ask('Gmail address that sends the emails: ');
if (smtpUser) {
  values.SMTP_USER = smtpUser;
  values.SMTP_PASS = (await ask('Its 16-letter app password: ', { hidden: true })).replace(/\s/g, '');
}

console.log('\nContinue with Google (optional).');
const google = await ask('Google client ID (ends in .apps.googleusercontent.com): ');
if (google) values.GOOGLE_CLIENT_ID = google;

writeFileSync(file, setEnvValues(before, values), { mode: 0o600 });
console.log('\nSaved to .env. Next, run: npm run admin\n');
