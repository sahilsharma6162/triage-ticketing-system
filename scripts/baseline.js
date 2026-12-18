process.env.GEMINI_API_KEY = '';
const { classifyTicket, CATEGORIES } = require('../services/classifier');
const { routeTicket } = require('../services/router');
const source = require('../data/test-tickets.json');
const tickets = source.filter(t => t.title?.trim() && t.description?.trim());
console.log('Excluded incomplete records:', source.length - tickets.length);

async function run() {
  const rows = await Promise.all(tickets.map(async t => {
    const prediction = await classifyTicket(t.title, t.description);
    if (prediction.provider !== 'fallback-rules' || !CATEGORIES.includes(t.expectedCategory)) throw Error('Invalid baseline');
    return { ...prediction, expected: t.expectedCategory, correct: prediction.category === t.expectedCategory };
  }));
  console.log('Keyword rules');
  summarize(rows);
  const { train } = require('../services/centroid');
  const { createHash } = require('node:crypto');
  const fold = t => createHash('sha256').update(t.title.trim().toLowerCase()).digest().readUInt32BE() % 5;
  const predictions = [];
  for (let i = 0; i < 5; i++) {
    const predict = train(tickets.filter(t => fold(t) !== i));
    const before = predictions.length;
    for (const t of tickets.filter(t => fold(t) === i)) {
      const result = predict(t);
      predictions.push({ ...result, expected: t.expectedCategory, correct: result.category === t.expectedCategory });
    }
    if (i === 0) { console.log("TF-IDF on DistilBERT holdout"); summarize(predictions.slice(before)); }
  }
  console.log('TF-IDF nearest centroid, five-fold out-of-sample predictions');
  summarize(predictions);
}

function summarize(rows) {
  const hits = rows.filter(r => r.correct).length;
  const scores = CATEGORIES.map(c => {
    const actual = rows.filter(r => r.expected === c).length;
    const predicted = rows.filter(r => r.category === c).length;
    const tp = rows.filter(r => r.correct && r.category === c).length;
    return { category: c, actual, predicted, tp, f1: 2 * tp / (actual + predicted || 1) };
  });
  console.table(scores);
  console.log({ hits, total: rows.length, accuracy: hits / rows.length,
    macroF1: scores.reduce((sum, r) => sum + r.f1, 0) / scores.length });
  if ('margin' in rows[0]) return;
  console.table([0.5, 0.7, 0.8, 0.85, 0.9].map(threshold => {
    const auto = rows.filter(r => routeTicket(r, { threshold }).routingDecision === 'auto_routed');
    const wrong = auto.filter(r => !r.correct).length;
    return { threshold, automatic: auto.length, review: rows.length - auto.length, wrong,
      autoAccuracy: auto.length ? 1 - wrong / auto.length : null };
  }));
}

run().catch(error => { console.error(error); process.exitCode = 1; });
