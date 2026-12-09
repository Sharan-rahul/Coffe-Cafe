require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env') });
const { openDatabase } = require('./config/database');
const { createApp } = require('./app');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be set in backend/.env and contain at least 32 characters.');
  process.exit(1);
}

const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be a valid TCP port.');
  process.exit(1);
}

const db = openDatabase();
const app = createApp(db);
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Coffee Cafey API and website running at http://localhost:${port}`);
  console.log('Database: backend/database/cafe.db');
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
