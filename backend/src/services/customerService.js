const { createHttpError } = require('../middleware/errorMiddleware');

function saveCustomer(db, customer) {
  const email = customer.email.trim().toLowerCase();
  const phone = customer.phone ? customer.phone.trim() : null;
  const matches = [];

  const byEmail = db.prepare('SELECT * FROM customers WHERE email = ?').get(email);
  if (byEmail) matches.push(byEmail);
  if (phone) {
    const byPhone = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
    if (byPhone && !matches.some(match => match.id === byPhone.id)) matches.push(byPhone);
  }
  if (matches.length > 1) {
    throw createHttpError(409, 'That email and phone belong to different customer records.');
  }

  const existing = matches[0];
  if (existing) {
    db.prepare(`
      UPDATE customers
      SET full_name = ?, email = ?, phone = ?, address = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      customer.full_name.trim(),
      email,
      phone || existing.phone,
      customer.address === undefined || customer.address === '' ? existing.address : customer.address.trim(),
      existing.id
    );
    return db.prepare('SELECT * FROM customers WHERE id = ?').get(existing.id);
  }

  const result = db.prepare(`
    INSERT INTO customers (full_name, email, phone, address)
    VALUES (?, ?, ?, ?)
  `).run(customer.full_name.trim(), email, phone, customer.address?.trim() || null);
  return db.prepare('SELECT * FROM customers WHERE id = ?').get(result.lastInsertRowid);
}

module.exports = { saveCustomer };
