const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const {submit}=require('../services/submission');

test('submission replay preserves routing and supports legacy clients',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  for(const path of ['schema','migrations/001_imports','migrations/002_workflow','migrations/006_submission','migrations/006_submission'])
    await db.exec(readFileSync('db/'+path+'.sql','utf8'));
  await db.exec("INSERT INTO users(email,password_hash,role) VALUES ('a','x','customer')");
  await db.exec("INSERT INTO sessions VALUES ('live',1,now()+interval '1 day'),('expired',1,now()-interval '1 day')");
  const claims = {sid:'live',sub:'1'};
  const send=key=>submit(db,claims,'Sign in','Locked out',key);
  for (const invalid of [{sid:'missing',sub:'1'},{sid:'expired',sub:'1'},{sid:'live',sub:'2'}]) {
    assert.equal((await submit(db,invalid,'Sign in','Locked out','key')).status,401);
    assert.equal((await submit(db,invalid,'','')).status,401);
  }
  assert.equal((await db.query('SELECT count(*)::int AS n FROM tickets')).rows[0].n,0);
  assert.equal((await send('bad key')).status,400);
  let statements = 0;
  const counted = {query(...args) { statements++; return db.query(...args); }};
  const created = await submit(counted,claims,' Sign in ',' Locked out ','key');
  assert.equal(created.status,202);
  assert.equal(statements,1);
  assert.equal(created.body.ticket.customer_id,1);
  assert.equal(created.body.ticket.title,'Sign in');
  assert.equal('submission_hash' in created.body.ticket,false);
  await db.exec("UPDATE tickets SET routing_decision='manual_review'");
  const replay=await send('key');
  assert.equal(replay.status,200);
  assert.equal(replay.body.ticket.routing_decision,'manual_review');
  assert.equal((await submit(db,claims,'Sign in','Changed','key')).status,409);
  assert.equal((await send()).status,202);
  assert.equal((await send()).status,202);
  assert.equal((await db.query('SELECT * FROM tickets')).rows.length,3);
});
