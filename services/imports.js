const { createHash } = require('node:crypto');
const { legacyPrediction } = require('./prediction');
const { routeTicket } = require('./router');

function valid(value, max) {
  return typeof value === 'string' && value.trim() && value.length <= max && !value.includes('\0');
}

async function importTickets(db, key, items, classify = legacyPrediction) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_.:-]{1,100}$/.test(key)) {
    return { status: 400, error: 'Supply a valid Idempotency-Key header.' };
  }
  if (!Array.isArray(items) || !items.length || items.length > 25 ||
      items.some(t => !valid(t?.title, 255) || !valid(t?.description, 4000))) {
    return { status: 400, error: 'Expected 1–25 tickets with nonempty title (≤255) and description (≤4000).' };
  }
  const tickets = items.map(t => ({ title: t.title.trim(), description: t.description.trim() }));
  const hash = createHash('sha256').update(JSON.stringify(tickets)).digest('hex');
  const lookup = async () => {
    const { rows } = await db.query('SELECT fingerprint, ticket_count FROM ticket_imports WHERE import_key=$1', [key]);
    if (!rows.length) return null;
    if (rows[0].fingerprint !== hash) return { status: 409, error: 'Key already used for different tickets.' };
    return { status: 200, key, count: rows[0].ticket_count, replay: true };
  };
  const previous = await lookup();
  if (previous) return previous;
  const records = [];
  for (let i = 0; i < tickets.length; i += 4) {
    const group = await Promise.all(tickets.slice(i, i + 4).map(async t => {
      const result = await classify(t.title, t.description);
      const route = routeTicket(result);
      return { ...t, category: result.category, confidence: result.confidence,
        decision: route.routingDecision, destination: route.routedTo };
    }));
    records.push(...group);
  }
  const { rows } = await db.query(`
    WITH claim AS (
      INSERT INTO ticket_imports(import_key, fingerprint, ticket_count)
      VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING import_key
    )
    INSERT INTO tickets(import_key,title,description,category,confidence,routing_decision,routed_to)
    SELECT claim.import_key,t.title,t.description,t.category,t.confidence,t.decision,t.destination
    FROM claim CROSS JOIN jsonb_to_recordset($4::jsonb) AS t(
      title text, description text, category text, confidence float8, decision text, destination text
    ) RETURNING id`, [key, hash, records.length, JSON.stringify(records)]);
  if (!rows.length) return lookup();
  return { status: 201, key, count: rows.length, replay: false };
}

async function report(db) {
  const { rows } = await db.query(`
    SELECT category, count(*)::int AS total,
      count(*) FILTER (WHERE routing_decision='manual_review')::int AS manual_review,
      count(*) FILTER (WHERE routing_decision='human_reviewed')::int AS human_reviewed,
      count(*) FILTER (WHERE routing_decision='pending')::int AS pending,
      avg(extract(epoch FROM resolved_at-created_at))::float8 AS mean_resolution_seconds,
      count(*) FILTER (WHERE routing_decision='auto_routed')::int AS auto_routed
    FROM tickets GROUP BY category ORDER BY total DESC, category`);
  return { total: rows.reduce((sum, row) => sum + row.total, 0), categories: rows };
}

module.exports = { importTickets, report };
