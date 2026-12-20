const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');

// Creation verifies the token, then checks the session in the INSERT itself.
router.post('/tickets', ticketController.createTicket);
router.use(require('../auth').requireUser);
router.get('/tickets', ticketController.getTickets);

const db = require('../config/db');
const { importTickets, report } = require('../services/imports');

const { update } = require('../services/workflow');
router.patch('/tickets/:id', async (req,res) => {
  const result = await update(db,req.user,Number(req.params.id),req.body);
  res.status(result.status).json(result);
});
router.use((req,res,next) => req.user.role === 'customer' ? res.sendStatus(403) : next());
router.post('/priority/estimate',(req,res)=>{
  const {status,...result}=require('../services/impact').estimate(req.body);
  res.status(status).json(result);
});
router.post('/tickets/:id/review',async(req,res)=>{
  const result=await require('../services/review').review(db,req.user,Number(req.params.id),req.body);
  res.status(result.status).json(result);
});
router.get('/tickets/:id/history',async(req,res)=>{
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)||id<1||id>2147483647)return res.sendStatus(400);
  const events=await db.query(`SELECT version,actor,status,urgency,agent_id,occurred_at,NULL::text AS correction
      FROM ticket_events WHERE ticket_id=$1 UNION ALL
      SELECT version,reviewer,NULL,urgency,NULL,recorded_at,corrected_category FROM reviews WHERE ticket_id=$1 ORDER BY version`,[id]);
  res.json(events.rows);
});
router.get('/reports/desk',async(req,res)=>{
  const {rows}=await db.query(`SELECT coalesce(category,'Pending') AS category,
    count(*)::int AS total,
    count(*) FILTER(WHERE status IN ('open','in_progress'))::int AS active,
    count(*) FILTER(WHERE status IN ('open','in_progress') AND routing_decision='manual_review')::int AS review,
    count(*) FILTER(WHERE status IN ('open','in_progress') AND escalated_at IS NOT NULL)::int AS breached
    FROM tickets GROUP BY 1 ORDER BY total DESC,category`);
  res.json(rows);
});
router.get('/queue', async (req,res) => {
  const { rows } = await db.query('SELECT q.*,t.subcategory,q.due_at<now() AS overdue FROM open_queue q JOIN tickets t ON t.id=q.id ORDER BY q.due_at,q.id LIMIT 100');
  res.json(rows);
});
router.post('/tickets/bulk', async (req, res) => {
  const { status, ...result } = await importTickets(db, req.get('Idempotency-Key'), req.body?.tickets);
  res.status(status).json(result);
});

router.get('/reports/triage', async (req, res) => res.json(await require('../auth/jobs').cachedReport(()=>report(db))));

module.exports = router;
