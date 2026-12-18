const prom=require('prom-client');
const swagger=require('swagger-ui-express');
const {rateLimit}=require('express-rate-limit');
const db=require('../config/db');
const registry=new prom.Registry();
prom.collectDefaultMetrics({register:registry});
const duration=new prom.Histogram({name:'relay_http_seconds',help:'Duration by route',labelNames:['route','method','status'],registers:[registry],buckets:[.01,.05,.1,.2,.5,1,2,5]});
new prom.Gauge({name:'relay_pending',help:'Unclassified tickets',registers:[registry],async collect(){
  this.set((await db.query("SELECT count(*)::int AS n FROM tickets WHERE routing_decision='pending'")).rows[0].n);
}});
module.exports=function setup(app){
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
    res.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.set('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'");
    if(req.path.startsWith('/api/')) res.set('Cache-Control','no-store');
    next();
  });
  app.use('/api',require('./origins').origins);
  app.use('/api',rateLimit({windowMs:60000,limit:600,standardHeaders:true,legacyHeaders:false}));
  app.use('/api/auth',rateLimit({windowMs:60000,limit:30,standardHeaders:true,legacyHeaders:false}));
  app.use('/api',(req,res,next)=>{
    const end=duration.startTimer();
    res.once('finish',()=>end({route:String(req.route?.path||'unknown'),method:req.method,status:String(res.statusCode)}));
    next();
  });
  app.get('/ready',async(req,res)=>{
    await db.query('SELECT 1 FROM ticket_events LIMIT 1');
    res.json({database:'ready'});
  });

  app.use('/docs',swagger.serve,swagger.setup(require('../ops/openapi.json')));
};

module.exports.metricsApp=function metricsApp(){
  const metrics=require('express')();
  metrics.disable('x-powered-by');
  metrics.get('/metrics',async(req,res)=>{
    try {
      res.type(registry.contentType).send(await registry.metrics());
    } catch {
      res.status(503).send('Metrics temporarily unavailable');
    }
  });
  return metrics;
};
