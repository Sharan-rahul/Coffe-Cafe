const crypto = require('node:crypto');
const { createHttpError } = require('../middleware/errorMiddleware');
const { saveCustomer } = require('./customerService');

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function orderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `CC-${date}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function createOrder(db, payload, taxRate) {
  const create = db.transaction(() => {
    const customer = saveCustomer(db, payload.customer);
    const lookupProduct = db.prepare('SELECT id, slug, product_name, price, available FROM products WHERE id = ? OR slug = ?');
    const resolvedItems = payload.items.map(item => {
      const product = lookupProduct.get(item.product_id, String(item.product_id));
      if (!product || !product.available) {
        throw createHttpError(400, `Product "${item.product_id}" is unavailable. Refresh the menu and try again.`);
      }
      const unitPrice = roundMoney(product.price);
      return {
        product,
        quantity: item.quantity,
        unitPrice,
        lineTotal: roundMoney(unitPrice * item.quantity)
      };
    });

    const subtotal = roundMoney(resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0));
    const tax = roundMoney(subtotal * taxRate);
    const total = roundMoney(subtotal + tax);
    const number = orderNumber();
    const orderResult = db.prepare(`
      INSERT INTO orders (order_number, customer_id, subtotal, tax, total, payment_method, special_instructions)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(number, customer.id, subtotal, tax, total, payload.payment_method, payload.special_instructions);

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name_snapshot, quantity, unit_price, line_total)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const item of resolvedItems) {
      insertItem.run(orderResult.lastInsertRowid, item.product.id, item.product.product_name, item.quantity, item.unitPrice, item.lineTotal);
    }

    return {
      id: Number(orderResult.lastInsertRowid),
      order_number: number,
      customer_id: Number(customer.id),
      subtotal,
      tax,
      total,
      payment_method: payload.payment_method,
      payment_status: 'Unpaid',
      order_status: 'Pending',
      created_at: db.prepare('SELECT created_at FROM orders WHERE id = ?').pluck().get(orderResult.lastInsertRowid),
      items: resolvedItems.map(item => ({
        product_id: Number(item.product.id),
        product_name: item.product.product_name,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        line_total: item.lineTotal
      }))
    };
  });

  return create();
}

function getOrder(db, id) {
  const order = db.prepare(`
    SELECT o.*, c.full_name, c.email, c.phone, c.address
    FROM orders o JOIN customers c ON c.id = o.customer_id
    WHERE o.id = ?
  `).get(id);
  if (!order) throw createHttpError(404, 'Order not found.');
  order.items = db.prepare(`
    SELECT id, product_id, product_name_snapshot AS product_name, quantity, unit_price, line_total
    FROM order_items WHERE order_id = ? ORDER BY id
  `).all(id);
  return order;
}

module.exports = { createOrder, getOrder };
