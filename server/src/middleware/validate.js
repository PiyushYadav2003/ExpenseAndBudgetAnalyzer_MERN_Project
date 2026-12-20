import { ApiError } from '../utils/ApiError.js';

/**
 * Validates req[source] against a Zod schema and attaches the parsed output back to req[source].
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const fieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || source;
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return next(new ApiError(400, 'Please fix the highlighted validation errors.', fieldErrors));
    }

    req[source] = result.data;
    return next();
  };
}
