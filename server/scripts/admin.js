// Creates the admin account, or gives an existing account the admin role and a new password.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { registerSchema } from '../src/routes/schemas.js';
import { ask, askUntil } from './lib/ask.js';

const check = (field) => (value) => {
  const result = registerSchema.shape[field].safeParse(value);
  return result.success ? null : result.error.issues[0].message;
};

try {
  await connectDb();
  await User.init();
  console.log('\nBandi admin account. The password is hidden and only its hash is stored.\n');
  const email = (await askUntil('Email: ', check('email'))).toLowerCase();
  const existing = await User.findOne({ email });
  const name = existing?.name ?? (await askUntil('Name: ', check('name')));
  const phone = existing?.phone ?? (await askUntil('Mobile number: ', check('phone')));
  const password = await askUntil('New password: ', check('password'), { hidden: true });
  if ((await ask('Type it again: ', { hidden: true })) !== password) throw new Error('The passwords were different.');

  const user = existing ?? new User({ email, name, phone, town: 'madanapalle' });
  user.set({
    role: 'admin',
    blocked: false,
    emailVerified: true,
    passwordHash: await bcrypt.hash(password, 10),
    sessionVersion: user.sessionVersion + 1,
  });
  await user.save();
  console.log(`\n${email} is now an admin. Sign in with it and open Admin in the menu.\n`);
} catch (error) {
  console.error('\nNot saved:', error.code === 11000 ? 'that mobile number belongs to another account.' : error.message, '\n');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
