function createDashboardController(db) {
  return {
    stats: (req, res) => {
      const counts = db.prepare(`
        SELECT
          (SELECT COUNT(*) FROM orders) AS total_orders,
          (SELECT COUNT(*) FROM orders WHERE date(created_at) = date('now', 'localtime')) AS todays_orders,
          (SELECT COUNT(*) FROM customers) AS total_customers,
          (SELECT COALESCE(SUM(total), 0) FROM orders
            WHERE date(created_at) = date('now', 'localtime') AND order_status != 'Cancelled') AS todays_revenue,
          (SELECT COALESCE(SUM(total), 0) FROM orders WHERE order_status != 'Cancelled') AS total_revenue
      `).get();
      const popular_products = db.prepare(`
        SELECT oi.product_name_snapshot AS product_name, SUM(oi.quantity) AS quantity_sold
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.order_status != 'Cancelled'
        GROUP BY oi.product_name_snapshot ORDER BY quantity_sold DESC LIMIT 5
      `).all();
      res.json({ ...counts, popular_products });
    }
  };
}

module.exports = { createDashboardController };
