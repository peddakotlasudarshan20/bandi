import mongoose from 'mongoose';
import { checkEnv } from './env.js';

let connecting = null;

// Serverless functions are reused between requests, so the connection is kept
// and shared. A failed attempt is forgotten so that the next request can retry.
export async function connectDb() {
  if (mongoose.connection.readyState === 1) return;
  checkEnv();
  connecting ??= mongoose
    .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 })
    .finally(() => {
      connecting = null;
    });
  await connecting;
}
