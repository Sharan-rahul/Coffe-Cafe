const express = require('express');
const { customerSchema } = require('../validators');
const { requireAdmin } = require('../middleware/authMiddleware');
const { asyncHandler, validate, idParam } = require('./routeHelpers');

function createCustomerRoutes(controller) {
  const router = express.Router();
  router.post('/', validate(customerSchema), controller.create);
  router.get('/', requireAdmin, controller.list);
  router.get('/:id/orders', requireAdmin, idParam, controller.orders);
  router.get('/:id', requireAdmin, idParam, controller.get);
  router.put('/:id', requireAdmin, idParam, validate(customerSchema), controller.update);
  return router;
}

module.exports = { createCustomerRoutes };
