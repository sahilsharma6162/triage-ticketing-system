process.env.GEMINI_API_KEY = '';
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const app = require('../app');
const db = require('../config/db');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api';
    const key = randomUUID();
    const post = title => fetch(base + '/tickets/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ tickets: [{ title, description: 'Please refund this invoice.' }] })
    });
    const responses = await Promise.all(Array.from({ length: 10 }, () => post('Refund')));
    assert.equal(responses.filter(r => r.status === 201).length, 1);
    assert.equal(responses.filter(r => r.status === 200).length, 9);
    assert.equal((await post('Different')).status, 409);
    const result = await fetch(base + '/reports/triage');
    assert.equal((await result.json()).total, 1);
  } finally {
    server.close();
    await db.pool.end();
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; });
