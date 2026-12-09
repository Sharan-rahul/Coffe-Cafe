function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.name === 'ZodError') {
    return res.status(400).json({
      error: 'Please check the submitted information.',
      details: error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }))
    });
  }

  if (error.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }

  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'A record with that email, phone, or product slug already exists.' });
  }
  if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(409).json({ error: 'This product has order history and cannot be deleted. Mark it unavailable instead.' });
  }

  console.error('Request failed:', error);
  return res.status(500).json({ error: 'The request could not be completed. Please try again.' });
}

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

module.exports = { errorMiddleware, createHttpError };
