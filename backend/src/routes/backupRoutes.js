const express = require('express');
const { requireAdmin } = require('../middleware/authMiddleware');
const { asyncHandler } = require('./routeHelpers');

function createBackupRoutes(controller) {
  const router = express.Router();
  router.post('/', requireAdmin, asyncHandler(controller.create));
  router.get('/', requireAdmin, controller.list);
  return router;
}

module.exports = { createBackupRoutes };
