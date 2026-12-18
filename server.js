require('dotenv').config();
const app = require('./app');
const db = require('./config/db');

const PORT = parseInt(process.env.PORT || '3000', 10);

const server = app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`[+] Smart Ticket Triage System Running at: http://localhost:${PORT}`);
});

const metrics = require('./auth/ops').metricsApp().listen(9464,process.env.METRICS_HOST || '127.0.0.1');
const live = require("./auth/live")(server).catch(()=>null);
// Graceful Shut-Down
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

async function gracefulShutdown() {
  console.log('\n[*] Signal received. Shutting down server gracefully...');
  metrics.close();
  require('./auth/jobs').closeCache();
  (await live)?.();
  server.close(() => {
    console.log('[*] Server shut down.');
    db.pool.end(() => {
      console.log('[*] Database Pool connections drained. Process exit.');
      process.exit(0);
    });
  });
}
