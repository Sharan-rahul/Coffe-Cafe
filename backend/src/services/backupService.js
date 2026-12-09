const fs = require('node:fs');
const path = require('node:path');
const { defaultDatabasePath } = require('../config/database');

const defaultBackupDirectory = path.resolve(__dirname, '../../backups');

function getBackupDirectory() {
  return path.resolve(process.env.BACKUP_DIR || defaultBackupDirectory);
}

async function createBackup(db) {
  const backupDirectory = getBackupDirectory();
  fs.mkdirSync(backupDirectory, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
  const filename = `cafe-${stamp}.db`;
  await db.backup(path.join(backupDirectory, filename));
  return { filename, created_at: new Date().toISOString() };
}

function listBackups() {
  const backupDirectory = getBackupDirectory();
  fs.mkdirSync(backupDirectory, { recursive: true });
  return fs.readdirSync(backupDirectory, { withFileTypes: true })
    .filter(entry => entry.isFile() && /^cafe-[\dTZ-]+\.db$/.test(entry.name))
    .map(entry => {
      const filePath = path.join(backupDirectory, entry.name);
      const stats = fs.statSync(filePath);
      return { filename: entry.name, size_bytes: stats.size, created_at: stats.mtime.toISOString() };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

module.exports = { createBackup, listBackups, defaultBackupDirectory, defaultDatabasePath };
