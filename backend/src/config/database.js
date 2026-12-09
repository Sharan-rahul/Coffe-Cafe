const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const defaultDatabasePath = path.resolve(__dirname, '../../database/cafe.db');

const products = [
  ['espresso', 'Espresso', 'A bold, single shot with rich crema and intense flavor.', 'Coffee', 3.00, 'https://images.unsplash.com/photo-1541167760496-1628856ab772?auto=format&fit=crop&w=720&q=70'],
  ['cappuccino', 'Cappuccino', 'Steamed milk and espresso topped with velvety foam.', 'Coffee', 4.20, 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=720&q=70'],
  ['iced-americano', 'Iced Americano', 'Refreshing espresso poured over ice for a crisp finish.', 'Coffee', 3.80, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=720&q=70'],
  ['flat-white', 'Flat White', 'Rich espresso blended with smooth steamed milk.', 'Coffee', 4.50, 'https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&w=720&q=70'],
  ['cold-brew', 'Cold Brew', 'Slow-steeped coffee served cold for a mellow, bold taste.', 'Coffee', 4.20, 'https://images.unsplash.com/photo-1521302080382-11a6a7cfeca3?auto=format&fit=crop&w=720&q=70'],
  ['mocha', 'Mocha', 'Chocolatey espresso blended with steamed milk and whipped cream.', 'Coffee', 4.75, 'https://images.unsplash.com/photo-1505253218005-1c25f7ef1ae6?auto=format&fit=crop&w=720&q=70'],
  ['caramel-macchiato', 'Caramel Macchiato', 'Espresso and steamed milk finished with caramel.', 'Coffee', 4.95, 'https://images.unsplash.com/photo-1551782450-a2132b4ba21d?auto=format&fit=crop&w=720&q=70'],
  ['matcha-latte', 'Matcha Latte', 'Bright matcha and creamy steamed milk for a refreshing sip.', 'Tea', 4.60, 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=720&q=70']
];

function openDatabase(databasePath = defaultDatabasePath) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL CHECK(length(trim(full_name)) > 0),
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      phone TEXT UNIQUE,
      address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      product_name TEXT NOT NULL CHECK(length(trim(product_name)) > 0),
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      price REAL NOT NULL CHECK(price >= 0),
      image_url TEXT NOT NULL DEFAULT '',
      available INTEGER NOT NULL DEFAULT 1 CHECK(available IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      subtotal REAL NOT NULL CHECK(subtotal >= 0),
      tax REAL NOT NULL CHECK(tax >= 0),
      total REAL NOT NULL CHECK(total >= 0),
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cash')),
      payment_status TEXT NOT NULL DEFAULT 'Unpaid'
        CHECK(payment_status IN ('Unpaid', 'Pending', 'Paid', 'Refunded')),
      order_status TEXT NOT NULL DEFAULT 'Pending'
        CHECK(order_status IN ('Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled')),
      special_instructions TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100),
      unit_price REAL NOT NULL CHECK(unit_price >= 0),
      line_total REAL NOT NULL CHECK(line_total >= 0)
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(full_name COLLATE NOCASE);
  `);

  const insertProduct = db.prepare(`
    INSERT OR IGNORE INTO products (slug, product_name, description, category, price, image_url)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const seedProducts = db.transaction(() => {
    for (const product of products) insertProduct.run(...product);
  });
  seedProducts();
  return db;
}

module.exports = { openDatabase, defaultDatabasePath };
