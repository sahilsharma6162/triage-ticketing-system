const { createHash } = require('node:crypto');
const activeSession = require('../auth/session');

function validate(title, description, key) {
  const valid = (value,max) => typeof value === 'string' && value.trim() && value.length<=max && !value.includes('\0');
  if (!valid(title,255) || !valid(description,4000)) {
    return 'Supply a subject (1–255 characters) and description (1–4000 characters).';
  }
  if (key !== undefined && !/^[A-Za-z0-9._-]{1,128}$/.test(key)) return 'Invalid Idempotency-Key';
}

async function submit(db, { sid, sub }, title, description, key) {
  const error = validate(title, description, key);
  if (error) {
    // Keep authentication ahead of validation errors, even for a revoked token.
    const { rows } = await db.query(activeSession, [sid, sub]);
    return rows.length ? {status:400, body:{error}} : {status:401};
  }
  title = title.trim();
  description = description.trim();
  const hash = key ? createHash('sha256').update(sub+'|'+key).digest('hex') : null;
  // No live session yields zero rows. A conflicting key yields one row with a null ID.
  const { rows } = await db.query(`
    WITH authorized AS (${activeSession}), created AS (
      INSERT INTO tickets(title,description,customer_id,routing_decision,routed_to,submission_hash)
      SELECT $3,$4,id,'pending','pending',$5 FROM authorized WHERE true
      ON CONFLICT (customer_id,submission_hash) WHERE submission_hash IS NOT NULL DO NOTHING
      RETURNING *
    )
    SELECT created.* FROM authorized LEFT JOIN created ON true`, [sid,sub,title,description,hash]);
  if (!rows.length) return {status:401};
  const inserted = rows[0].id != null;
  // A concurrent winner may only become visible to a new statement after ON CONFLICT.
  const ticket = inserted ? rows[0] : (await db.query(
    'SELECT * FROM tickets WHERE customer_id=$1 AND submission_hash=$2',[sub,hash]
  )).rows[0];
  if (!ticket || ticket.title !== title || ticket.description !== description) {
    return {status:409, body:{error:'Submission key already used for another ticket'}};
  }
  delete ticket.submission_hash;
  return {status:inserted ? 202 : 200, body:{ticket}};
}

module.exports = {submit};
