const categories = [...require('./classifier').CATEGORIES,'Shipping & Delivery','Returns & Exchanges','Privacy & Data'];
async function review(db,actor,id,input) {
  if (!['admin','agent'].includes(actor.role)) return {status:403};
  const {version,category,urgency}=input||{};
  if (![id,version].every(v=>Number.isInteger(v)&&v>=0&&v<2147483647) ||
    !categories.includes(category)||!['low','medium','high'].includes(urgency)) return {status:400};
  const {rows}=await db.query(`
    WITH prior AS (
      SELECT id,category FROM tickets WHERE id=$1 AND version=$2 AND status IN ('open','in_progress')
        AND routing_decision!='pending' AND ($3 OR agent_id IS NULL OR agent_id=$4) FOR UPDATE
    ), changed AS (
      UPDATE tickets t SET category=$5,urgency=$6,routing_decision='human_reviewed',routed_to=$5,
        agent_id=coalesce(t.agent_id,CASE WHEN NOT $3 THEN $4 END), version=t.version+1
      FROM prior WHERE t.id=prior.id AND t.version=$2 RETURNING t.*,prior.category AS original
    ), recorded AS (
      INSERT INTO reviews(ticket_id,version,reviewer,previous_category,corrected_category,urgency)
      SELECT id,version,$4,original,category,urgency FROM changed
    ) SELECT * FROM changed`,[id,version,actor.role==='admin',actor.id,category,urgency]);
  if (rows.length) delete rows[0].submission_hash;
  return rows.length?{status:200,ticket:rows[0]}:{status:409};
}

async function escalate(db) {
  return db.query(`UPDATE tickets SET escalated_at=now(),version=version+1
    WHERE escalated_at IS NULL AND status IN ('open','in_progress')
      AND id IN (SELECT id FROM open_queue WHERE due_at<now() AND escalated_at IS NULL)
    RETURNING id`);
}
module.exports={review,escalate};
