process.env.GEMINI_API_KEY = '';
process.env.CONFIDENCE_THRESHOLD = '0.7';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
const { importTickets, report } = require('../services/imports');
const { routeTicket } = require('../services/router');
const db = new PGlite();
const tickets = [{ title: 'Refund', description: 'Please refund my last invoice.' },
  { title: 'Hi', description: 'A question' }];

before(async () => {
  await db.exec(readFileSync('db/schema.sql', 'utf8'));
  const migration = readFileSync('db/migrations/001_imports.sql', 'utf8');
  await db.exec(migration);
  await db.exec(readFileSync("db/migrations/002_workflow.sql","utf8"));
  await db.exec(migration);
  await db.exec(migration);
});
after(() => db.close());

test('invalid inputs rejected before classification', async () => {
  for (const input of [[], null, [...tickets, {}], Array(26).fill(tickets[0])]) {
    assert.equal((await importTickets(db, 'invalid', input, assert.fail)).status, 400);
  }
  assert.equal((await importTickets(db, undefined, tickets)).status, 400);
});

test('retries reuse response, changed payload conflicts, reports count unique writes', async () => {
  assert.equal((await importTickets(db, 'batch', tickets)).status, 201);
  assert.equal((await importTickets(db, 'batch', tickets, assert.fail)).status, 200);
  assert.equal((await importTickets(db, 'batch', tickets.slice(1))).status, 409);
  const summary = await report(db);
  assert.equal(summary.total, 2);
  assert.equal(summary.categories.reduce((n, r) => n + r.manual_review, 0), 1);
});

test('racing identical imports only store one batch', async () => {
  const results = await Promise.all(Array.from({ length: 10 }, () => importTickets(db, 'race', tickets)));
  assert.equal(results.filter(r => r.status === 201).length, 1);
  assert.equal(results.filter(r => r.status === 200).length, 9);
  assert.equal((await db.query("SELECT id FROM tickets WHERE import_key='race'")).rows.length, 2);
});

test('database failure rolls back key and tickets together', async () => {
  const invalid = async title => ({ category: title === 'Hi' ? 'x'.repeat(51) : 'OK', confidence: 1 });
  await assert.rejects(importTickets(db, 'retry', tickets, invalid), /too long/);
  assert.equal((await db.query("SELECT id FROM tickets WHERE import_key='retry'")).rows.length, 0);
  assert.equal((await importTickets(db, 'retry', tickets)).status, 201);
});

test('API failure and invalid confidence require review', () => {
  for (const confidence of [NaN, 2, -1]) assert.equal(routeTicket({ confidence }).routingDecision, 'manual_review');
  assert.equal(routeTicket({ confidence: 0.9, provider: 'fallback-rules-api-error' }).routingDecision, 'manual_review');
  assert.equal(routeTicket({ confidence: 0.7 }).routingDecision, 'auto_routed');
});

test('full fixture import and replay', async () => {
  const data = require('../data/test-tickets.json').filter(t => t.title?.trim() && t.description?.trim());
  const initial = (await report(db)).total;
  for (let i = 0; i < data.length; i += 25) {
    const batch = data.slice(i, i + 25);
    assert.equal((await importTickets(db, 'full-' + i, batch)).status, 201);
    assert.equal((await importTickets(db, 'full-' + i, batch)).status, 200);
  }
  assert.equal((await report(db)).total - initial, data.length);
});
