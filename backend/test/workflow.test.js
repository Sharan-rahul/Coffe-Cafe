const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';
process.env.TAX_RATE = '0.08';
process.env.CORS_ORIGIN = 'http://localhost:3001';

const { openDatabase } = require('../src/config/database');
const { createApp } = require('../src/app');
const { createAdminUser } = require('../src/services/authService');

async function startApp(db) {
  const server = createApp(db).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const address = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}/api`,
    async close() {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  };
}

async function request(baseUrl, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...options.headers
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  return { status: response.status, body: await response.json() };
}

test('customer-to-order workflow persists, secures admin actions, and backs up the database', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'coffee-cafey-test-'));
  const databasePath = path.join(directory, 'cafe.db');
  process.env.BACKUP_DIR = path.join(directory, 'backups');
  let db = openDatabase(databasePath);
  let api = await startApp(db);
  t.after(async () => {
    if (api) await api.close();
    if (db && db.open) db.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  assert.equal(db.pragma('foreign_keys', { simple: true }), 1);
  const frontendScript = await fetch(`${api.baseUrl.replace('/api', '')}/j.script`);
  assert.equal(frontendScript.status, 200);
  assert.match(frontendScript.headers.get('content-type'), /javascript/);
  assert.match(frontendScript.headers.get('content-security-policy'), /images\.unsplash\.com/);
  assert.equal((await fetch(`${api.baseUrl.replace('/api', '')}/backend/src/server.js`)).status, 404);
  assert.equal((await fetch(`${api.baseUrl.replace('/api', '')}/backend/database/cafe.db`)).status, 404);
  const legacyBackupRoute = await request(api.baseUrl, '/dashboard/backups');
  assert.equal(legacyBackupRoute.status, 401);
  const productsResponse = await request(api.baseUrl, '/products');
  assert.equal(productsResponse.status, 200);
  assert.equal(productsResponse.body.products.length, 8);

  const customerInfo = {
    full_name: 'Taylor Guest',
    email: 'taylor@example.test',
    phone: '555-0101',
    address: '14 Coffee Lane'
  };
  const registered = await request(api.baseUrl, '/customers', { method: 'POST', body: customerInfo });
  assert.equal(registered.status, 201);

  const orderResponse = await request(api.baseUrl, '/orders', {
    method: 'POST',
    body: {
      customer: customerInfo,
      items: [{ product_id: 'espresso', quantity: 2, price: 999, line_total: 1998 }],
      payment_method: 'cash'
    }
  });
  assert.equal(orderResponse.status, 201);
  assert.equal(orderResponse.body.order.subtotal, 6);
  assert.equal(orderResponse.body.order.tax, 0.48);
  assert.equal(orderResponse.body.order.total, 6.48);
  assert.match(orderResponse.body.order.order_number, /^CC-\d{8}-[A-F0-9]{6}$/);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM customers').get().count, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM orders').get().count, 1);
  assert.equal(db.prepare('SELECT quantity, unit_price FROM order_items').get().unit_price, 3);

  const rejected = await request(api.baseUrl, '/orders', {
    method: 'POST',
    body: {
      customer: { ...customerInfo, email: 'rollback@example.test', phone: '555-0102' },
      items: [{ product_id: 'missing-product', quantity: 1 }],
      payment_method: 'cash'
    }
  });
  assert.equal(rejected.status, 400);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM customers').get().count, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM order_items').get().count, 1);

  await createAdminUser(db, 'local-admin', 'correct-horse-battery-42');
  assert.equal(db.prepare('SELECT password_hash FROM admin_users').get().password_hash.includes('correct-horse'), false);
  assert.equal((await request(api.baseUrl, '/orders')).status, 401);
  const login = await request(api.baseUrl, '/auth/login', {
    method: 'POST',
    body: { username: 'local-admin', password: 'correct-horse-battery-42' }
  });
  assert.equal(login.status, 200);
  const token = login.body.token;
  const authHeaders = { authorization: `Bearer ${token}` };

  const orders = await request(api.baseUrl, '/orders', { headers: authHeaders });
  assert.equal(orders.status, 200);
  assert.equal(orders.body.orders.length, 1);
  const details = await request(api.baseUrl, `/orders/${orderResponse.body.order.id}`, { headers: authHeaders });
  assert.equal(details.body.order.items[0].product_name, 'Espresso');
  assert.equal(details.body.order.email, customerInfo.email);

  const updated = await request(api.baseUrl, `/orders/${orderResponse.body.order.id}/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: { status: 'Preparing' }
  });
  assert.equal(updated.body.order.order_status, 'Preparing');
  const customerHistory = await request(api.baseUrl, `/customers/${registered.body.customer.id}/orders`, { headers: authHeaders });
  assert.equal(customerHistory.body.orders.length, 1);
  const dashboard = await request(api.baseUrl, '/dashboard/stats', { headers: authHeaders });
  assert.equal(dashboard.body.total_customers, 1);
  assert.equal(dashboard.body.total_orders, 1);

  const backup = await request(api.baseUrl, '/backups', { method: 'POST', headers: authHeaders });
  assert.equal(backup.status, 201);
  assert.ok(fs.statSync(path.join(process.env.BACKUP_DIR, backup.body.backup.filename)).size > 0);
  const backupList = await request(api.baseUrl, '/backups', { headers: authHeaders });
  assert.equal(backupList.body.backups.length, 1);

  await api.close();
  api = null;
  db.close();
  db = openDatabase(databasePath);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM customers').get().count, 1);
  assert.equal(db.prepare('SELECT order_status FROM orders').get().order_status, 'Preparing');
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM order_items').get().count, 1);
});
