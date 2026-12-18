const express = require('express');
const ticketRoutes = require('./routes/ticketRoutes');

const app = express();

require("./auth/ops")(app);
app.use(express.json({limit:'128kb',inflate:false}));

// Log requests
app.use((req, res, next) => {
  console.log(`[HTTP] ${req.method} ${req.path}`);
  next();
});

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
