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
    const received=new Promise(ok=>socket.once('change',ok));
    const submitted=await request(server).post('/api/tickets').auth(one,{type:'bearer'}).send({title:'Test',description:'Private issue'}).expect(202);
    await received;
    const other=await request(server).get('/api/tickets').auth(two,{type:'bearer'}).expect(200);
    expect(other.body.tickets).toHaveLength(0);
    await request(server).patch('/api/tickets/'+submitted.body.ticket.id).auth(two,{type:'bearer'}).send({}).expect(403);
    await request(server).post('/api/auth/logout').auth(one,{type:'bearer'}).expect(204);
    await request(server).get('/api/me').auth(one,{type:'bearer'}).expect(401);
  }finally{socket.disconnect()}
},20000);
test('readiness, metrics and docs',async()=>{
  await request(server).get('/ready').expect(200);
  await request(server).get('/metrics').expect(200,/relay_pending/);
  await request(server).get('/docs/').expect(200);
});
