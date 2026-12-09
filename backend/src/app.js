const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { createAuthController } = require('./controllers/authController');
const { createCustomerController } = require('./controllers/customerController');
const { createProductController } = require('./controllers/productController');
const { createOrderController } = require('./controllers/orderController');
const { createDashboardController } = require('./controllers/dashboardController');
const { createBackupController } = require('./controllers/backupController');
const { createAuthRoutes } = require('./routes/authRoutes');
const { createCustomerRoutes } = require('./routes/customerRoutes');
const { createProductRoutes } = require('./routes/productRoutes');
const { createOrderRoutes } = require('./routes/orderRoutes');
const { createDashboardRoutes } = require('./routes/dashboardRoutes');
const { createBackupRoutes } = require('./routes/backupRoutes');
const { errorMiddleware } = require('./middleware/errorMiddleware');

function createApp(db) {
  const app = express();
  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3001,http://127.0.0.1:3001')
    .split(',').map(origin => origin.trim()).filter(Boolean);

  app.disable('x-powered-by');
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", 'https:', 'data:'],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"]
      }
    }
  }));
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('This origin is not allowed by the local API CORS policy.'));
    }
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false
  }));
  app.use('/api/auth/login', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please wait and try again.' }
  }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok', tax_rate: Number(process.env.TAX_RATE || 0.08) }));
  app.use('/api/auth', createAuthRoutes(createAuthController(db)));
  app.use('/api/customers', createCustomerRoutes(createCustomerController(db)));
  app.use('/api/products', createProductRoutes(createProductController(db)));
  app.use('/api/orders', createOrderRoutes(createOrderController(db, Number(process.env.TAX_RATE || 0.08))));
  app.use('/api/dashboard', createDashboardRoutes(createDashboardController(db)));
  const backupRoutes = createBackupRoutes(createBackupController(db));
  app.use('/api/backups', backupRoutes);
  app.use('/api/dashboard/backups', backupRoutes);

  app.use('/backend', (req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use(express.static(path.resolve(__dirname, '..', '..'), {
    index: 'index.html',
    dotfiles: 'ignore',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.script')) res.type('application/javascript');
    }
  }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
  app.use(errorMiddleware);
  return app;
}

module.exports = { createApp };
