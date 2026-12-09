require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env') });
const { openDatabase } = require('../src/config/database');
const { createBackup } = require('../src/services/backupService');

async function main() {
  const db = openDatabase();
  try {
    const backup = await createBackup(db);
    console.log(`Database backup created: backend/backups/${backup.filename}`);
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error('Database backup failed:', error.message);
  process.exitCode = 1;
});
