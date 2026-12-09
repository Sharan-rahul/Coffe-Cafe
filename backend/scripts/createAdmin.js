require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env') });
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const { openDatabase } = require('../src/config/database');
const { createAdminUser } = require('../src/services/authService');

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    let value = '';
    const onData = chunk => {
      const char = chunk.toString();
      if (char === '\u0003') {
        stdin.off('data', onData);
        stdin.setRawMode(false);
        stdin.pause();
        reject(new Error('Admin setup cancelled.'));
      } else if (char === '\r' || char === '\n') {
        stdin.off('data', onData);
        stdin.setRawMode(false);
        stdin.pause();
        stdout.write('\n');
        resolve(value);
      } else if (char === '\u007f' || char === '\b') {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  if (!stdin.isTTY) throw new Error('Run this command in a terminal to enter the admin password securely.');
  const reader = readline.createInterface({ input: stdin, output: stdout });
  const username = await reader.question('Admin username: ');
  reader.close();
  const password = await askHidden('Admin password (12+ characters, input hidden): ');
  const confirm = await askHidden('Confirm password: ');
  if (password !== confirm) throw new Error('Passwords do not match.');

  const db = openDatabase();
  try {
    const admin = await createAdminUser(db, username, password);
    console.log(`Admin account "${admin.username}" created.`);
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
