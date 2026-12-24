export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return next(result.error);
    }
    req.validatedBody = result.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    // Express 5 req.query is read-only; store parsed values in req.validatedQuery
    const result = schema.safeParse(req.query ?? {});
    if (!result.success) {
      return next(result.error);
    }
    req.validatedQuery = result.data;
    return next();
  };
}
