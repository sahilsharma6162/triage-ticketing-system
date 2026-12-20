const allowed = new Set((process.env.ALLOWED_ORIGINS ?? 'http://127.0.0.1:3000,http://localhost:3000')
  .split(',').map(value=>value.trim()).filter(Boolean));
for (const value of allowed) {
  const url = new URL(value);
  if (url.origin!==value || !['https:','http:'].includes(url.protocol)) throw Error('Invalid ALLOWED_ORIGINS');
}

function accepts(origin) {
  return origin===undefined || allowed.has(origin);
}

function origins(req,res,next) {
  res.vary('Origin');
  const origin=req.get('Origin');
  if (!accepts(origin)) return res.sendStatus(403);
  if (origin) {
    res.set('Access-Control-Allow-Origin',origin);
    if (req.method==='OPTIONS') {
      res.set('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS');
      res.set('Access-Control-Allow-Headers','Authorization, Content-Type, Idempotency-Key');
      return res.sendStatus(204);
    }
  }
  next();
}

module.exports={accepts,origins};
