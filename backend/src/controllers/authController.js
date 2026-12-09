const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createHttpError } = require('../middleware/errorMiddleware');

function createAuthController(db) {
  return {
    login: async (req, res) => {
      const admin = db.prepare('SELECT id, username, password_hash FROM admin_users WHERE username = ?').get(req.body.username);
      const matches = admin ? await bcrypt.compare(req.body.password, admin.password_hash) : false;
      if (!matches) throw createHttpError(401, 'Username or password is incorrect.');

      const token = jwt.sign(
        { role: 'admin', username: admin.username },
        process.env.JWT_SECRET,
        { subject: String(admin.id), expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
      );
      res.json({ token, admin: { id: admin.id, username: admin.username } });
    },
    me: (req, res) => res.json({ admin: req.admin })
  };
}

module.exports = { createAuthController };
