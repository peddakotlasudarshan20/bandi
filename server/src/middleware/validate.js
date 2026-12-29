import { HttpError } from '../lib/httpError.js';

function parse(schema, value) {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const fields = {};
  for (const issue of result.error.issues) fields[issue.path.join('.')] ??= issue.message;
  throw new HttpError(400, Object.values(fields)[0], fields);
}

export const validateBody = (schema) => (req, _res, next) => {
  req.body = parse(schema, req.body);
  next();
};

// req.query is read-only in Express 5, so the checked values go on req.filters.
export const validateQuery = (schema) => (req, _res, next) => {
  req.filters = parse(schema, req.query);
  next();
};
