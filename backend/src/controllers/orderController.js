const { createOrder, getOrder } = require('../services/orderService');
const { createHttpError } = require('../middleware/errorMiddleware');

function createOrderController(db, taxRate) {
  return {
    create: (req, res) => {
      const order = createOrder(db, req.body, taxRate);
      res.status(201).json({ order });
    },
    list: (req, res) => {
      const query = req.validatedQuery || req.query;
      const search = (query.search || '').trim();
      const status = query.status || '';
      const from = query.from || '';
      const to = query.to || '';
      const orders = db.prepare(`
        SELECT o.id, o.order_number, o.customer_id, c.full_name, c.email, c.phone,
          o.subtotal, o.tax, o.total, o.payment_method, o.payment_status,
          o.order_status, o.created_at, COUNT(oi.id) AS item_count
        FROM orders o JOIN customers c ON c.id = o.customer_id
        LEFT JOIN order_items oi ON oi.order_id = o.id
        WHERE (? = '' OR o.order_number LIKE ? COLLATE NOCASE OR c.full_name LIKE ? COLLATE NOCASE OR c.email LIKE ? COLLATE NOCASE)
          AND (? = '' OR o.order_status = ?)
          AND (? = '' OR date(o.created_at) >= date(?))
          AND (? = '' OR date(o.created_at) <= date(?))
        GROUP BY o.id ORDER BY o.created_at DESC LIMIT 500
      `).all(search, `%${search}%`, `%${search}%`, `%${search}%`, status, status, from, from, to, to);
      res.json({ orders });
    },
    get: (req, res) => res.json({ order: getOrder(db, req.params.id) }),
    updateStatus: (req, res) => {
      const result = db.prepare(`
        UPDATE orders SET order_status = ?, updated_at = datetime('now') WHERE id = ?
      `).run(req.body.status, req.params.id);
      if (!result.changes) throw createHttpError(404, 'Order not found.');
      res.json({ order: getOrder(db, req.params.id) });
    }
  };
}

module.exports = { createOrderController };
