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
    const credentials = {email:key+'@example.org', password:randomUUID()};
    const auth = (path,body) => fetch(base+'/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await fetch(base+'/tickets')).status,401);
    assert.equal((await auth('register',{...credentials,role:'admin'})).status,201);
    const session = await (await auth('login',credentials)).json();
    const headers = { Authorization:'Bearer '+session.accessToken };
    assert.equal((await fetch(base+'/reports/triage',{headers})).status,403);
    const rotated = await (await auth('refresh',session)).json();
    assert.equal((await auth('refresh',session)).status,401);
    assert.equal((await fetch(base+'/tickets',{headers})).status,401);
    headers.Authorization = 'Bearer '+rotated.accessToken;
    await db.query("UPDATE users SET role='admin' WHERE email=$1",[credentials.email]);
    const post = title => fetch(base + '/tickets/bulk', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ tickets: [{ title, description: 'Please refund this invoice.' }] })
    });
    const responses = await Promise.all(Array.from({ length: 10 }, () => post('Refund')));
    assert.equal(responses.filter(r => r.status === 201).length, 1);
    assert.equal(responses.filter(r => r.status === 200).length, 9);
    assert.equal((await post('Different')).status, 409);
    const result = await fetch(base + '/reports/triage',{headers});
    assert.equal((await result.json()).total, 1);
  } finally {
    server.close();
    await db.pool.end();
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; });
