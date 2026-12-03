const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sqlite3 = require('sqlite3').verbose();
const { migrarUsuarios } = require('../migrations');

test('migration grants only the existing requested identity and remains idempotent', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'underfit-permanent-'));
  const file = path.join(directory, 'test.db');
  const db = new sqlite3.Database(file);
  const run = sql => new Promise((resolve, reject) => db.exec(sql, error => error ? reject(error) : resolve()));
  const read = () => new Promise((resolve, reject) => db.all('SELECT ci, acceso_permanente, fecha_vencimiento FROM usuarios ORDER BY ci', (error, rows) => error ? reject(error) : resolve(rows)));
  try {
    await run(`CREATE TABLE usuarios (ci INTEGER PRIMARY KEY, nombre TEXT, fecha_creacion TEXT, ultima_actualizacion TEXT, fecha_vencimiento TEXT);
      INSERT INTO usuarios VALUES (51335846, 'Amir Sholi', '2020-01-01', '2020-01-01', '2020-01-01'), (12345678, 'Otro socio', '2020-01-01', '2020-01-01', '2020-01-01');`);
    await migrarUsuarios(file);
    const first = await read();
    assert.deepEqual(first.map(row => row.acceso_permanente), [0, 1]);
    assert.ok(first.every(row => row.fecha_vencimiento === '2020-01-01'));
    await migrarUsuarios(file);
    assert.deepEqual(await read(), first);
  } finally {
    await new Promise((resolve, reject) => db.close(error => error ? reject(error) : resolve()));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
