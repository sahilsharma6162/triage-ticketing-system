const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');

router.post('/tickets', ticketController.createTicket);
router.get('/tickets', ticketController.getTickets);

const db = require('../config/db');
const { importTickets, report } = require('../services/imports');

const { update } = require('../services/workflow');
router.patch('/tickets/:id', async (req,res) => {
  const result = await update(db,req.user,Number(req.params.id),req.body);
  res.status(result.status).json(result);
});
router.use((req,res,next) => req.user.role === 'customer' ? res.sendStatus(403) : next());
router.get('/queue', async (req,res) => {
  const { rows } = await db.query('SELECT *,due_at<now() AS overdue FROM open_queue ORDER BY due_at,id LIMIT 100');
  res.json(rows);
});
router.post('/tickets/bulk', async (req, res) => {
  const { status, ...result } = await importTickets(db, req.get('Idempotency-Key'), req.body?.tickets);
  res.status(status).json(result);
});

router.get('/reports/triage', async (req, res) => res.json(await require('../auth/jobs').cachedReport(()=>report(db))));

module.exports = router;
