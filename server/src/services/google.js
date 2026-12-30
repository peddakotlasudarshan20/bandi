import { OAuth2Client } from 'google-auth-library';
import { HttpError } from '../lib/httpError.js';

let client = null;

// Lets the tests stand in for Google.
export const useGoogleClient = (fake) => {
  client = fake;
};

// Google signs the credential. Checking the signature and the audience proves that
// it was made for this site, so nothing the browser says about the user is trusted.
export async function readGoogleCredential(credential) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) throw new HttpError(503, 'Google sign-in is not set up yet. Use your phone number.');
  client ??= new OAuth2Client();
  let payload;
  try {
    payload = (await client.verifyIdToken({ idToken: credential, audience })).getPayload();
  } catch {
    throw new HttpError(401, 'Google could not confirm this sign-in. Try again.');
  }
  if (!payload.email_verified) throw new HttpError(401, 'Confirm your email address with Google first.');
  return { googleId: payload.sub, email: payload.email.toLowerCase(), name: payload.name ?? '' };
}
