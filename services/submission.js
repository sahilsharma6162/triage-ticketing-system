const { createHash } = require('node:crypto');

async function submit(db, customer, title, description, key) {
  if (key !== undefined && !/^[A-Za-z0-9._-]{1,128}$/.test(key)) {
    return {status:400, body:{error:'Invalid Idempotency-Key'}};
  }
  const hash = key ? createHash('sha256').update(customer+'|'+key).digest('hex') : null;
  const {rows} = await db.query(`
    INSERT INTO tickets(title,description,customer_id,routing_decision,routed_to,submission_hash)
    VALUES ($1,$2,$3,'pending','pending',$4)
    ON CONFLICT (customer_id,submission_hash) WHERE submission_hash IS NOT NULL DO NOTHING
    RETURNING *`, [title,description,customer,hash]);
  const ticket = rows[0] || (await db.query(
    'SELECT * FROM tickets WHERE customer_id=$1 AND submission_hash=$2',[customer,hash]
  )).rows[0];
  if (!ticket || ticket.title !== title || ticket.description !== description) {
    return {status:409, body:{error:'Submission key already used for another ticket'}};
  }
  delete ticket.submission_hash;
  return {status:rows.length ? 202 : 200, body:{ticket}};
}

module.exports = {submit};
