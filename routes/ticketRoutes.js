const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');

router.post('/tickets', ticketController.createTicket);
router.get('/tickets', ticketController.getTickets);

const db = require('../config/db');
const { importTickets, report } = require('../services/imports');

router.post('/tickets/bulk', async (req, res) => {
  const { status, ...result } = await importTickets(db, req.get('Idempotency-Key'), req.body?.tickets);
  res.status(status).json(result);
});

router.get('/reports/triage', async (req, res) => res.json(await report(db)));

module.exports = router;
