const { createBackup, listBackups } = require('../services/backupService');

function createBackupController(db) {
  return {
    create: async (req, res) => res.status(201).json({ backup: await createBackup(db) }),
    list: (req, res) => res.json({ backups: listBackups() })
  };
}

module.exports = { createBackupController };
