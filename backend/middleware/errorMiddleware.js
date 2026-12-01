/**
 * Handle unknown API routes with a clean 404 JSON response.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Global Express error handling middleware.
 */
export function errorHandler(err, req, res, _next) {
  console.error('Server error:', err);

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON request payload.',
    });
  }

  const statusCode = err?.statusCode || 500;
  const message =
    statusCode >= 500
      ? 'An unexpected server error occurred. Please try again.'
      : err.message || 'Request failed.';

  res.status(statusCode).json({
    success: false,
    message,
  });
}
