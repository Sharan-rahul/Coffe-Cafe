const { saveCustomer } = require('../services/customerService');
const { createHttpError } = require('../middleware/errorMiddleware');

function createCustomerController(db) {
  return {
    create: (req, res) => {
      const create = db.transaction(() => saveCustomer(db, req.body));
      res.status(201).json({ customer: create() });
    },
    list: (req, res) => {
      const search = (req.query.search || '').trim();
      const customers = db.prepare(`
        SELECT c.*, COUNT(DISTINCT o.id) AS total_orders
        FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
        WHERE (? = '' OR c.full_name LIKE ? COLLATE NOCASE OR c.email LIKE ? COLLATE NOCASE OR c.phone LIKE ?)
        GROUP BY c.id ORDER BY c.created_at DESC LIMIT 500
      `).all(search, `%${search}%`, `%${search}%`, `%${search}%`);
      res.json({ customers });
    },
    get: (req, res) => {
      const customer = db.prepare(`
        SELECT c.*, COUNT(o.id) AS total_orders
        FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
        WHERE c.id = ? GROUP BY c.id
      `).get(req.params.id);
      if (!customer) throw createHttpError(404, 'Customer not found.');
      res.json({ customer });
    },
    update: (req, res) => {
      const current = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
      if (!current) throw createHttpError(404, 'Customer not found.');
      const updated = {
        full_name: req.body.full_name ?? current.full_name,
        email: req.body.email ?? current.email,
        phone: req.body.phone ?? current.phone ?? '',
        address: req.body.address ?? current.address ?? ''
      };
      const save = db.transaction(() => saveCustomer(db, updated));
      const customer = save();
      res.json({ customer });
    },
    orders: (req, res) => {
      const customer = db.prepare('SELECT id FROM customers WHERE id = ?').get(req.params.id);
      if (!customer) throw createHttpError(404, 'Customer not found.');
      const orders = db.prepare(`
        SELECT o.id, o.order_number, o.subtotal, o.tax, o.total, o.payment_method,
          o.payment_status, o.order_status, o.created_at, COUNT(oi.id) AS item_count
        FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
        WHERE o.customer_id = ? GROUP BY o.id ORDER BY o.created_at DESC
      `).all(req.params.id);
      res.json({ orders });
    }
  };
}

module.exports = { createCustomerController };
