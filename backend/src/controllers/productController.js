const { createHttpError } = require('../middleware/errorMiddleware');

function createProductController(db) {
  return {
    list: (req, res) => {
      const category = (req.query.category || '').trim();
      const showUnavailable = req.query.includeUnavailable === 'true' && req.admin?.role === 'admin';
      const products = db.prepare(`
        SELECT * FROM products
        WHERE (? = '' OR category = ? COLLATE NOCASE) AND (? = 1 OR available = 1)
        ORDER BY category COLLATE NOCASE, product_name COLLATE NOCASE
      `).all(category, category, showUnavailable ? 1 : 0);
      res.json({ products });
    },
    get: (req, res) => {
      const product = db.prepare('SELECT * FROM products WHERE id = ? OR slug = ?').get(req.params.id, req.params.id);
      if (!product) throw createHttpError(404, 'Product not found.');
      res.json({ product });
    },
    create: (req, res) => {
      const result = db.prepare(`
        INSERT INTO products (slug, product_name, description, category, price, image_url, available)
        VALUES (@slug, @product_name, @description, @category, @price, @image_url, @available)
      `).run({ ...req.body, available: req.body.available ? 1 : 0 });
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
      res.status(201).json({ product });
    },
    update: (req, res) => {
      const current = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
      if (!current) throw createHttpError(404, 'Product not found.');
      const product = { ...current, ...req.body, available: Number(req.body.available ?? current.available) };
      db.prepare(`
        UPDATE products
        SET slug = @slug, product_name = @product_name, description = @description,
            category = @category, price = @price, image_url = @image_url,
            available = @available, updated_at = datetime('now')
        WHERE id = @id
      `).run({ ...product, id: current.id });
      res.json({ product: db.prepare('SELECT * FROM products WHERE id = ?').get(current.id) });
    },
    remove: (req, res) => {
      const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
      if (!result.changes) throw createHttpError(404, 'Product not found.');
      res.json({ message: 'Product deleted.' });
    }
  };
}

module.exports = { createProductController };
