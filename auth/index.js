const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { randomBytes, createHash, createSecretKey } = require('node:crypto');
const db = require('../config/db');
const router = require('express').Router();
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw Error('Set JWT_SECRET to a random secret of at least 32 bytes');
// Parse the HS256 key once. Signature, expiry and live session checks still run per request.
const signingKey = createSecretKey(Buffer.from(secret));
const digest = s => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('hex');
function respond(res, id, refreshToken) {
  const accessToken = jwt.sign({ sub: String(id), sid: digest(refreshToken) },signingKey,{ expiresIn:'15m', algorithm:'HS256' });
  res.set('Cache-Control','no-store').json({ accessToken, refreshToken });
}

router.post(['/register','/login'], async (req,res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || email.includes('\0') || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
      || typeof password !== 'string' || password.length < 10 || Buffer.byteLength(password)>72) return res.sendStatus(400);
  const address = email.toLowerCase();
  if (req.path === '/register') {
    const result = await db.query('INSERT INTO users(email,password_hash) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id',[address,await bcrypt.hash(password,12)]);
    return res.sendStatus(result.rows.length ? 201 : 409);
  }
  const user = (await db.query('SELECT * FROM users WHERE email=$1',[address])).rows[0];
  if (!user || !await bcrypt.compare(password,user.password_hash)) return res.sendStatus(401);
  const refresh = token();
  await db.query("INSERT INTO sessions VALUES ($1,$2,now()+interval '7 days')",[digest(refresh),user.id]);
  respond(res,user.id,refresh);
});

router.post('/refresh',async (req,res) => {
  const old = req.body?.refreshToken;
  if (typeof old !== 'string' || !/^[a-f0-9]{64}$/.test(old)) return res.sendStatus(401);
  const next = token();
  const { rows } = await db.query(`
    WITH rotated AS (
      UPDATE sessions SET token_hash=$1 WHERE token_hash=$2 AND expires_at>now() RETURNING user_id
    ) SELECT user_id,pg_notify('session_revoked',$2) FROM rotated`,[digest(next),digest(old)]);
  if (!rows.length) return res.sendStatus(401);
  respond(res,rows[0].user_id,next);
});

const activeSession = require('./session');
function verifiedClaims(req) {
  try {
    return jwt.verify(req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1],signingKey,{algorithms:['HS256']});
  } catch { return null; }
}

async function requireUser(req,res,next) {
  const claims = verifiedClaims(req);
  if (!claims) return res.sendStatus(401);
  const { rows } = await db.query(activeSession,[claims.sid,claims.sub]);
  if (!rows.length) return res.sendStatus(401);
  req.user = rows[0];
  req.sid = claims.sid;
  req.expiresAt = claims.exp * 1000;
  next();
}
router.post('/logout',requireUser,async (req,res) => {
  await db.query(`
    WITH removed AS (DELETE FROM sessions WHERE token_hash=$1 RETURNING token_hash)
    SELECT pg_notify('session_revoked',token_hash) FROM removed`,[req.sid]);
  res.sendStatus(204);
});
module.exports = { router, requireUser, verifiedClaims };
