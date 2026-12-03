const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getDataPath(filename) {
  return path.join(DATA_DIR, filename);
}

function readJson(filename, fallback = null) {
  const filePath = getDataPath(filename);
  try {
    if (!fs.existsSync(filePath)) {
      if (fallback !== null) {
        writeJson(filename, fallback);
        return fallback;
      }
      return null;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${filename}:`, err.message);
    return fallback;
  }
}

function writeJson(filename, data) {
  ensureDir(DATA_DIR);
  const filePath = getDataPath(filename);
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

module.exports = {
  DATA_DIR,
  ensureDir,
  getDataPath,
  readJson,
  writeJson
};

