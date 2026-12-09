const express = require('express');
const { z } = require('zod');
const { orderSchema, statusSchema } = require('../validators');
const { requireAdmin } = require('../middleware/authMiddleware');
const { validate, idParam } = require('./routeHelpers');

const listQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled']).optional().or(z.literal('')),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(''))
});

function createOrderRoutes(controller) {
  const router = express.Router();
  router.post('/', validate(orderSchema), controller.create);
  router.get('/', requireAdmin, validate(listQuerySchema, 'query'), controller.list);
  router.get('/:id', requireAdmin, idParam, controller.get);
  router.patch('/:id/status', requireAdmin, idParam, validate(statusSchema), controller.updateStatus);
  return router;
}

module.exports = { createOrderRoutes };
