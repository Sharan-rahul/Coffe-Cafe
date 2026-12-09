const express = require('express');
const { productSchema, productUpdateSchema } = require('../validators');
const { requireAdmin, optionalAdmin } = require('../middleware/authMiddleware');
const { validate, idParam } = require('./routeHelpers');

function createProductRoutes(controller) {
  const router = express.Router();
  router.get('/', (req, res, next) => {
    if (req.query.includeUnavailable === 'true') return requireAdmin(req, res, next);
    return optionalAdmin(req, res, next);
  }, controller.list);
  router.get('/:id', controller.get);
  router.post('/', requireAdmin, validate(productSchema), controller.create);
  router.put('/:id', requireAdmin, idParam, validate(productUpdateSchema), controller.update);
  router.delete('/:id', requireAdmin, idParam, controller.remove);
  return router;
}

module.exports = { createProductRoutes };
