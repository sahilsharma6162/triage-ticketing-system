const transitions = { open: ['in_progress'], in_progress: ['resolved'], resolved: ['closed','in_progress'], closed: [] };

async function update(db, actor, id, input) {
  if (!['admin','agent'].includes(actor.role)) return { status: 403 };
  const { version, status, urgency, agentId } = input || {};
  if (![version,id,agentId].every(v => Number.isInteger(v) && v >= 0 && v < 2147483647)
    || !Object.hasOwn(transitions,status) || !['high','medium','low'].includes(urgency)) return { status: 400 };
  if (actor.role === 'agent' && agentId !== actor.id) return { status: 403 };
  const allowed = Object.keys(transitions).filter(s => s !== 'closed' && (s === status || transitions[s].includes(status)));
  const { rows } = await db.query(`
    WITH changed AS (
      UPDATE tickets SET status=$1, urgency=$2, agent_id=$3, version=version+1,
        resolved_at=CASE WHEN $1 IN ('resolved','closed') THEN coalesce(resolved_at,now()) END
      WHERE id=$4 AND version=$5 AND status=ANY($6::text[])
        AND ($7 OR agent_id IS NULL OR agent_id=$8)
        AND EXISTS (SELECT 1 FROM users WHERE id=$3 AND role='agent')
      RETURNING *
    ), logged AS (
      INSERT INTO ticket_events(ticket_id,version,actor,status,urgency,agent_id)
      SELECT id,version,$8,status,urgency,agent_id FROM changed
    ) SELECT * FROM changed`, [status,urgency,agentId,id,version,allowed,actor.role === 'admin',actor.id]);
  if (rows.length) delete rows[0].submission_hash;
  return rows.length ? { status: 200, ticket: rows[0] } : { status: 409 };
}
module.exports = { update };
