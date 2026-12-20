const {submit} = require('../services/submission');
const { verifiedClaims } = require('../auth');
const db = require('../config/db');

async function createTicket(req, res) {
  const claims = verifiedClaims(req);
  if (!claims) return res.sendStatus(401);
  const { title, description } = req.body || {};
  const result = await submit(req.timing ?? db, claims, title, description, req.get('Idempotency-Key'));
  if (result.status === 401) return res.sendStatus(401);
  if (req.timing) {
    res.set('Server-Timing',req.timing.header());
    res.set('X-Submit-Ready',String(Date.now()));
  }
  res.status(result.status).json(result.body);
}

async function getTickets(req, res) {
  const { category, subcategory, routing_decision, min_confidence, limit='50', before, q, status, urgency } = req.query;
  if (Object.values(req.query).some(v=>typeof v!=='string'||v.length>255||v.includes('\0'))) return res.sendStatus(400);
  if (!/^\d+$/.test(limit) || +limit<1 || +limit>100) return res.sendStatus(400);
  if (subcategory!==undefined && !require('../services/tags').valid(category,subcategory)) return res.sendStatus(400);
  const where = ['true'];
  const args = [];
  const bind = value => '$'+args.push(value);
  if (req.user.role==='customer') where.push('customer_id='+bind(req.user.id));
  for (const [field,value] of Object.entries({category,subcategory,routing_decision,status,urgency})) {
    if(value) where.push(field+'='+bind(value));
  }
  if (min_confidence!==undefined) {
    if (!min_confidence.trim() || !Number.isFinite(+min_confidence) || +min_confidence<0 || +min_confidence>1) return res.sendStatus(400);
    where.push('confidence>='+bind(+min_confidence));
  }
  if (before!==undefined) {
    if(!/^\d+$/.test(before) || +before<1 || +before>2147483647) return res.sendStatus(400);
    where.push('id<'+bind(+before));
  }
  if (q?.trim()) where.push("strpos(lower(title || ' ' || description),lower("+bind(q.trim())+'))>0');
  const {rows}=await db.query('SELECT * FROM tickets WHERE '+where.join(' AND ')+' ORDER BY id DESC LIMIT '+bind(+limit+1),args);
  const tickets=rows.slice(0,+limit);
  for (const ticket of tickets) delete ticket.submission_hash;
  res.json({count:tickets.length,tickets,nextBefore:rows.length>+limit?tickets.at(-1).id:null});
}

module.exports={createTicket,getTickets};
