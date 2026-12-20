const express = require('express');
const ticketRoutes = require('./routes/ticketRoutes');

const app = express();

if (process.env.SUBMISSION_TIMING === '1') {
  const { submissionTiming } = require('./services/submissionTiming');
  const { pool } = require('./config/db');
  app.post('/api/tickets', (req, res, next) => {
    req.timing = submissionTiming(pool);
    if (req.acceptedAt !== undefined) {
      res.set('X-Accept-To-Handler', (performance.now() - req.acceptedAt).toFixed(2));
    }
    next();
  });
}
require("./auth/ops")(app);
app.use(express.json({limit:'128kb',inflate:false}));

if (process.env.LOG_REQUESTS === '1') {
  app.use((req, res, next) => {
    res.once('finish', () => {
      console.log('[HTTP]', req.method, req.route?.path || 'unmatched', res.statusCode);
    });
    next();
  });
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date() });
});

app.use(express.static(require("node:path").join(__dirname,"web/dist")));
app.get("/api/me",require("./auth").requireUser,(req,res)=>res.json(req.user));
// REST Root Router registration
const auth = require('./auth');
app.use('/api/auth',auth.router);
app.use('/api',auth.requireUser,ticketRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Request failed", err.name);
  res.status(err.status || 500).json({
    error: "Request failed"
  });
});

module.exports = app;
