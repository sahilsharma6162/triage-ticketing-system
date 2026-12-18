process.env.GEMINI_API_KEY = '';
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const app = require('../app');
const db = require('../config/db');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let stop;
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
    const desk=await fetch(base+"/reports/desk",{headers});
    assert.equal((await desk.json())[0].active,1);
    const submit = async title => {
      const r=await fetch(base+'/tickets',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({title,description:'Refund this payment please'})});
      assert.equal(r.status,202);
      return (await r.json()).ticket.id;
    };
    const good=await submit('Refund');
    const bad=await submit('Fail');
    const recovering=await submit('Temporary database failure');
    const query=db.query;
    let reads=0;
    db.query=async(sql,args)=>{
      if(sql.startsWith('SELECT * FROM tickets WHERE id=') && args?.[0]===recovering && ++reads<=3)
        throw Error('Injected database read failure');
      return query(sql,args);
    };
    let attempts=0;
    stop=require('../auth/jobs').start(async t=>{
      if(t.id===bad){attempts++;throw Error('Injected failure');}
      return {category:'Billing & Payments',confidence:0.9,provider:'test'};
    });
    for(let i=0;i<60;i++){
      const pending=await db.query("SELECT id FROM tickets WHERE routing_decision='pending'");
      if(!pending.rows.length) break;
      await new Promise(r=>setTimeout(r,250));
    }
    const status=async id=>(await db.query('SELECT routing_decision FROM tickets WHERE id=$1',[id])).rows[0].routing_decision;
    assert.equal(await status(good),'auto_routed');
    assert.equal(await status(bad),'manual_review');
    db.query=query;
    assert.equal(attempts,3);
    assert.equal(await status(recovering),'auto_routed');
    assert.ok(reads>=4);
  } finally {
    if(stop) await stop();
    require('../auth/jobs').closeCache();
    server.close();
    await db.pool.end();
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; });
