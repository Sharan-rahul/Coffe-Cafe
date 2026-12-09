const bcrypt = require('bcrypt');
const { createHttpError } = require('../middleware/errorMiddleware');

async function createAdminUser(db, username, password) {
  const cleanUsername = username.trim();
  if (cleanUsername.length < 3 || cleanUsername.length > 80) {
    throw createHttpError(400, 'Username must be between 3 and 80 characters.');
  }
  if (password.length < 12 || password.length > 200) {
    throw createHttpError(400, 'Password must be between 12 and 200 characters.');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const result = db.prepare('INSERT INTO admin_users (username, password_hash) VALUES (?, ?)').run(cleanUsername, passwordHash);
  return { id: Number(result.lastInsertRowid), username: cleanUsername };
}

module.exports = { createAdminUser };
