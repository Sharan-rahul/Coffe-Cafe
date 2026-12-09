const express = require('express');
const { loginSchema } = require('../validators');
const { requireAdmin } = require('../middleware/authMiddleware');
const { asyncHandler, validate } = require('./routeHelpers');

function createAuthRoutes(controller) {
  const router = express.Router();
  router.post('/login', validate(loginSchema), asyncHandler(controller.login));
  router.get('/me', requireAdmin, controller.me);
  return router;
}

module.exports = { createAuthRoutes };
