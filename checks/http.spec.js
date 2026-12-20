const request=require('supertest');
const { randomUUID }=require('crypto');
const { io }=require('socket.io-client');
const app=require('../app');
const db=require('../config/db');
let server,stop;
beforeAll(async()=>{
  server=app.listen(0,'127.0.0.1');
  stop=await require('../auth/live')(server);
});
afterAll(async()=>{
  stop();
  server.close();
  await db.pool.end();
});
async function login(){
  const body={email:randomUUID()+'@example.org',password:randomUUID()};
  await request(server).post('/api/auth/register').send(body).expect(201);
  return (await request(server).post('/api/auth/login').send(body).expect(200)).body.accessToken;
}
test('authenticated notifications and customer isolation',async()=>{
  const one=await login(),two=await login();
  const socket=io('http://127.0.0.1:'+server.address().port,{auth:{token:one},transports:['websocket']});
  try{
    await new Promise((ok,fail)=>{socket.once('connect',ok);socket.once('connect_error',fail)});
    await request(server).post('/api/priority/estimate').auth(one,{type:'bearer'}).send({}).expect(403);
    await request(server).get("/api/reports/desk").auth(two,{type:"bearer"}).expect(403);
    const received=new Promise(ok=>socket.once('change',ok));
    await request(server).post('/api/tickets').send({title:'No',description:'Token'}).expect(401);
    await request(server).post('/api/tickets').auth(one,{type:'bearer'}).send({}).expect(400);
    const submitted=await request(server).post('/api/tickets').auth(one,{type:'bearer'}).send({title:'Test',description:'Private issue'}).expect(202);
    expect(submitted.headers['x-accept-to-handler']).toBeUndefined();
    expect(submitted.headers['server-timing']).toBeUndefined();
    expect(submitted.headers['x-submit-ready']).toBeUndefined();
    await received;
    const other=await request(server).get('/api/tickets').auth(two,{type:'bearer'}).expect(200);
    expect(other.body.tickets).toHaveLength(0);
    await request(server).patch('/api/tickets/'+submitted.body.ticket.id).auth(two,{type:'bearer'}).send({}).expect(403);
    const disconnected=new Promise(ok=>socket.once('disconnect',ok));
    await request(server).post('/api/auth/logout').auth(one,{type:'bearer'}).expect(204);
    expect(await disconnected).toBe('io server disconnect');
    await request(server).get('/api/me').auth(one,{type:'bearer'}).expect(401);
    await request(server).post('/api/tickets').auth(one,{type:'bearer'})
      .send({title:'Revoked',description:'Must not be submitted'}).expect(401);
    await request(server).post('/api/tickets').auth(one,{type:'bearer'}).send({}).expect(401);
  }finally{socket.disconnect()}
},20000);
test('readiness, metrics and docs',async()=>{
  await request(server).get('/ready').expect(200);
  await request(server).get('/metrics').expect(404);
  await request(require('../auth/ops').metricsApp()).get('/metrics').expect(200,/relay_pending/);
  await request(server).get('/docs/').expect(200);
});
test('cursor pagination, validation and literal text search',async()=>{
  const token=await login();
  const post=title=>request(server).post('/api/tickets').auth(token,{type:'bearer'}).send({title,description:'Some description'}).expect(202);
  await post('One');
  await post('100% complete');
  const get=path=>request(server).get('/api/tickets?'+path).auth(token,{type:'bearer'});
  const first=await get('limit=1').expect(200);
  expect(first.body.tickets[0].title).toBe('100% complete');
  const second=await get('limit=1&before='+first.body.nextBefore).expect(200);
  expect(second.body.tickets[0].title).toBe('One');
  expect(second.body.nextBefore).toBeNull();
  expect((await get('q=%25').expect(200)).body.count).toBe(1);
  await get('min_confidence=invalid').expect(400);
  await get('before=-1').expect(400);
});
test('concurrent retries create one ticket per customer',async()=>{
  const one=await login(),two=await login(),key=randomUUID();
  const send=(token,title='Payment failed')=>request(server).post('/api/tickets')
    .auth(token,{type:'bearer'}).set('Idempotency-Key',key).send({title,description:'Card declined'});
  const results=await Promise.all(Array.from({length:5},()=>send(one)));
  expect(results.map(r=>r.status).sort()).toEqual([200,200,200,200,202]);
  const ids=new Set(results.map(r=>r.body.ticket.id));
  expect(ids.size).toBe(1);
  await send(one,'Another issue').expect(409);
  const other=await send(two).expect(202);
  expect(ids.has(other.body.ticket.id)).toBe(false);
},20000);
test('browser policy, malformed input and customer permissions',async()=>{
  await request(server).options('/api/tickets').set('Origin','https://outside.invalid').expect(403);
  await request(server).options('/api/tickets').set('Origin','http://localhost:3000')
    .expect('Access-Control-Allow-Origin','http://localhost:3000').expect(204);
  await request(server).get('/health').expect(200).expect('Content-Security-Policy',/frame-ancestors 'none'/);
  await request(server).post('/api/auth/login').send({email:'a\0@b.org',password:randomUUID()}).expect(400);
  await request(server).post('/api/tickets').send({title:'a'.repeat(140000)}).expect(413);
  const token=await login();
  for(const path of ['tickets/1/review','tickets/bulk'])
    await request(server).post('/api/'+path).auth(token,{type:'bearer'}).send({}).expect(403);
  for(const path of ['queue','tickets/1/history','reports/triage'])
    await request(server).get('/api/'+path).auth(token,{type:'bearer'}).expect(403);
});
test('review validates tag pairs and the queue filters by both fields',async()=>{
  const email=randomUUID()+'@example.org',password=randomUUID();
  await request(server).post('/api/auth/register').send({email,password}).expect(201);
  await db.query("UPDATE users SET role='agent' WHERE email=$1",[email]);
  const token=(await request(server).post('/api/auth/login').send({email,password}).expect(200)).body.accessToken;
  const {rows:[{id}]}=await db.query("INSERT INTO tickets(title,description,routing_decision,routed_to) VALUES('Test','Test','manual_review','manual_queue') RETURNING id");
  const review=subcategory=>request(server).post('/api/tickets/'+id+'/review').auth(token,{type:'bearer'}).send({version:0,category:'Technical Support',urgency:'high',subcategory});
  await review('Invoice').expect(400);
  const result=await review('Outage').expect(200);
  expect(result.body.ticket.subcategory).toBe('Outage');
  const get=subcategory=>request(server).get('/api/tickets').auth(token,{type:'bearer'}).query({category:'Technical Support',subcategory});
  await get('Invoice').expect(400);
  expect((await get('Outage').expect(200)).body.tickets.some(t=>t.id===id)).toBe(true);
  expect((await get('Bug').expect(200)).body.tickets.some(t=>t.id===id)).toBe(false);
});

test('auth requests are rate limited before password verification',async()=>{
  for(let i=0;i<31;i++){
    const response=await request(server).post('/api/auth/login').send({});
    if(response.status===429){
      expect(response.headers['retry-after']).toBeDefined();
      return;
    }
    expect(response.status).toBe(400);
  }
  throw Error('Missing auth rate limit');
});
