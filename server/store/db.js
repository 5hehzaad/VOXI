const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../data/db.json');

/**
 * Returns fresh seed data with current ISO timestamps.
 * @returns {{ bays: Array<object>, voiceLogs: Array<object> }}
 */
function getSeedData() {
  const now = new Date().toISOString();
  return {
    bays: [
      {
        id: 'bay-1',
        registration: 'MP-04-AB-3402',
        vehicle: 'Honda Activa 6G',
        vehicleType: '2W',
        rtoLocation: 'Bhopal, MP',
        reportedProblem: '',
        customerName: 'Rajesh Sharma',
        customerPhone: '9876543210',
        status: 'In Progress',
        items: [],
        labourCharge: 0,
        createdAt: now,
      },
      {
        id: 'bay-2',
        registration: 'MP-04-XX-1234',
        vehicle: 'Hero Splendor Plus',
        vehicleType: '2W',
        rtoLocation: 'Bhopal, MP',
        reportedProblem: '',
        customerName: 'Amit Patel',
        customerPhone: '9876543211',
        status: 'Inspecting',
        items: [],
        labourCharge: 0,
        createdAt: now,
      },
      {
        id: 'bay-3',
        registration: 'MP-04-YY-5678',
        vehicle: 'Royal Enfield Classic 350',
        vehicleType: '2W',
        rtoLocation: 'Bhopal, MP',
        reportedProblem: '',
        customerName: 'Vikram Singh',
        customerPhone: '9876543212',
        status: 'Inspecting',
        items: [],
        labourCharge: 0,
        createdAt: now,
      },
    ],
    voiceLogs: [],
  };
}

/**
 * Atomically writes data to db.json by writing to a temp file and renaming.
 * @param {object} data
 */
function writeDB(data) {
  const dir = path.dirname(DB_PATH);
  fs.mkdirSync(dir, { recursive: true });

  const tempPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  const serialized = JSON.stringify(data, null, 2);

  try {
    fs.writeFileSync(tempPath, serialized, 'utf8');
    fs.renameSync(tempPath, DB_PATH);
  } catch (err) {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
    throw err;
  }
}

/**
 * Reads db.json and returns parsed data. Seeds and returns seed data if missing.
 * @returns {{ bays: Array<object>, voiceLogs: Array<object> }}
 */
function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    const seed = getSeedData();
    writeDB(seed);
    return seed;
  }

  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw);
}

/**
 * Resets db.json to fresh seed data and returns it.
 * @returns {{ bays: Array<object>, voiceLogs: Array<object> }}
 */
function resetDB() {
  const seed = getSeedData();
  writeDB(seed);
  return seed;
}

module.exports = {
  readDB,
  writeDB,
  resetDB,
  getSeedData,
};
