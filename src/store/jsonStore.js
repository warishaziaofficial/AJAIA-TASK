const fs = require('fs');
const path = require('path');

const SEED_PATH = path.join(process.cwd(), 'data', 'seed.json');
const RUNTIME_DB_PATH = process.env.VERCEL
  ? path.join('/tmp', 'ajaia-db.json')
  : path.join(process.cwd(), 'data', 'db.json');

function ensureDbFile() {
  if (!fs.existsSync(RUNTIME_DB_PATH)) {
    fs.mkdirSync(path.dirname(RUNTIME_DB_PATH), { recursive: true });
    if (fs.existsSync(SEED_PATH)) {
      fs.copyFileSync(SEED_PATH, RUNTIME_DB_PATH);
    } else {
      const initialData = {
        users: [
          { id: 'usr_warisha', name: 'Warisha (Product Eng)', email: 'warisha@ajaia.ai', role: 'Product Engineer' },
          { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@ajaia.ai', role: 'Design Lead' },
          { id: 'usr_sam', name: 'Samira Patel', email: 'samira@ajaia.ai', role: 'Engineering Manager' }
        ],
        documents: []
      };
      fs.writeFileSync(RUNTIME_DB_PATH, JSON.stringify(initialData, null, 2), 'utf8');
    }
  }
}

function readDb() {
  ensureDbFile();
  const raw = fs.readFileSync(RUNTIME_DB_PATH, 'utf8');
  return JSON.parse(raw);
}

function writeDb(data) {
  ensureDbFile();
  const tempPath = `${RUNTIME_DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, RUNTIME_DB_PATH);
}

module.exports = { readDb, writeDb };
