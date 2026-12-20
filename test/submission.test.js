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
  const send=key=>submit(db,1,'Sign in','Locked out',key);
  assert.equal((await send('bad key')).status,400);
  assert.equal((await send('key')).status,202);
  await db.exec("UPDATE tickets SET routing_decision='manual_review'");
  const replay=await send('key');
  assert.equal(replay.status,200);
  assert.equal(replay.body.ticket.routing_decision,'manual_review');
  assert.equal((await submit(db,1,'Sign in','Changed','key')).status,409);
  assert.equal((await send()).status,202);
  assert.equal((await send()).status,202);
  assert.equal((await db.query('SELECT * FROM tickets')).rows.length,3);
});
