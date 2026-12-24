export class AppError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation failed.',
      details: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  if (err?.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded image exceeds the 5 MB size limit.'
        : err.message || 'File upload failed.';
    return res.status(400).json({ error: message });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier.' });
  }

  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Data validation failed.',
      details: Object.values(err.errors || {}).map((e) => ({
        path: e.path,
        message: e.message,
      })),
    });
  }

  if (err?.code === 11000) {
    const key = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      error: `A record with that ${key} already exists.`,
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  console.error('[error]', err?.stack || err);
  return res.status(500).json({
    error: 'Internal server error.',
  });
}
