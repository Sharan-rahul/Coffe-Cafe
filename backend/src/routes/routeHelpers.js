const { z } = require('zod');

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);
    if (source === 'query') req.validatedQuery = result.data;
    else req[source] = result.data;
    return next();
  };
}

const idSchema = z.string().regex(/^[1-9]\d*$/);
const idParam = validate(z.object({ id: idSchema }), 'params');

module.exports = { asyncHandler, validate, idParam };
