import mongoose from 'mongoose';
import { HttpError } from '../lib/httpError.js';

export const notFound = (_req, _res) => {
  throw new HttpError(404, 'There is nothing at this address.');
};

export function handleErrors(error, _req, res, _next) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message, fields: error.fields });
  }
  if (error instanceof mongoose.Error.CastError) {
    return res.status(404).json({ error: 'That record was not found.' });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request was not valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request was too large.' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Something failed on the server. Try again in a minute.' });
}
