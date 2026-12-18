const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');
const db = require('../config/db');
const { classifyTicket } = require('../services/classifier');
const { routeTicket } = require('../services/router');
const connection = { host:process.env.REDIS_HOST || '127.0.0.1', port:6379 };
let cache;
function redis() {
  if (!cache) {
    cache = new Redis({...connection,maxRetriesPerRequest:1,enableOfflineQueue:false});
    cache.on('error',()=>{});
  }
  return cache;
}
async function cachedReport(load) {
  const client = redis();
  const hit = await client.get('reports:v1').catch(()=>null);
  if (hit) return JSON.parse(hit);
  const result = await load();
  await client.set('reports:v1', JSON.stringify(result),'EX',10).catch(()=>{});
  return result;
}
async function predict(ticket) {
  if (!process.env.AI_URL) return classifyTicket(ticket.title,ticket.description);
  const response = await fetch(process.env.AI_URL+'/predict',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({title:ticket.title,description:ticket.description}),
    signal:AbortSignal.timeout(45000)
  });
  if (!response.ok) throw Error('Prediction unavailable');
  const prediction = await response.json();
  if (!prediction.category || !Number.isFinite(prediction.confidence) ||
      !['low','medium','high'].includes(prediction.urgency)) throw Error('Invalid prediction');
  return prediction;
}
function start(predictor=predict) {
  const queue = new Queue('triage',{connection});
  const worker = new Worker('triage',async job=>{
    const {id} = job.data;
    const ticket = (await db.query("SELECT * FROM tickets WHERE id=$1 AND routing_decision='pending'",[id])).rows[0];
    if (!ticket) return;
    try {
      const result = await predictor(ticket);
      const route = routeTicket(result);
      await db.query(`UPDATE tickets SET category=$2,confidence=$3,routing_decision=$4,routed_to=$5,
        provider=$6,urgency=CASE WHEN version=0 THEN coalesce($7,urgency) ELSE urgency END,version=version+1
        WHERE id=$1 AND routing_decision='pending'`,
        [id,result.category,result.confidence,route.routingDecision,route.routedTo,result.provider,result.urgency]);
    } catch (error) {
      if (job.attemptsMade+1 >= job.opts.attempts)
        await db.query("UPDATE tickets SET routing_decision='manual_review',routed_to='manual_queue',provider='failed',version=version+1 WHERE id=$1 AND routing_decision='pending'",[id]);
      throw error;
    }
    await redis().del('reports:v1').catch(()=>{});
  },{connection,concurrency:4});
  for (const part of [queue,worker]) part.on('error',e=>console.error('Queue connection:',e.name));
  const sla = setInterval(()=>require('../services/review').escalate(db).catch(e=>console.error('SLA:',e.name)),60000);
  let active;
  async function dispatch() {
    const {rows} = await db.query("SELECT id FROM tickets WHERE routing_decision='pending' ORDER BY id LIMIT 100");
    if (rows.length) await queue.addBulk(rows.map(({id})=>({name:'classify',data:{id},opts:{
      jobId:'ticket-'+id,attempts:3,backoff:{type:'exponential',delay:500},removeOnComplete:true,removeOnFail:500
    }})));
  }
  const timer = setInterval(()=>{
    if (!active) active=dispatch().catch(e=>console.error('Dispatcher:',e.name)).finally(()=>{active=null});
  },500);
  return async ()=>{clearInterval(timer);clearInterval(sla);await active;await worker.close();await queue.close();cache?.disconnect();};
}
module.exports={start,cachedReport,closeCache:()=>cache?.disconnect()};
if (require.main===module) {
  const stop=start();
  const shutdown=async()=>{await stop();await db.pool.end();};
  process.once('SIGTERM',shutdown);
  process.once('SIGINT',shutdown);
}
