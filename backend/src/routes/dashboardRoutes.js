const express = require('express');
const { requireAdmin } = require('../middleware/authMiddleware');

function createDashboardRoutes(controller) {
  const router = express.Router();
  router.get('/stats', requireAdmin, controller.stats);
  return router;
}

module.exports = { createDashboardRoutes };
