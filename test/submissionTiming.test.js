const { test } = require('node:test');
const assert = require('node:assert/strict');
const { submissionTiming } = require('../services/submissionTiming');

test('per-request profiles separate pool acquisition and query time without logging inputs', async () => {
  let clock = 0;
  let releases = 0;
  const pool = { async connect() {
    clock += 3;
    return {
      async query(text, params) { clock += 5; return params; },
      release(err) { assert.equal(err, undefined); releases++; }
    };
  }};
  const timing = submissionTiming(pool, () => clock);
  const params = ['sensitive'];
  assert.equal(await timing.session.query('session lookup', params), params);
  await timing.write.query('insert', params);
  await timing.write.query('replay lookup', params);
  assert.equal(releases, 3);
  assert.equal(timing.header(), 'pool;dur=9.00, session;dur=5.00, write;dur=10.00, handler;dur=24.00');
  assert.equal(submissionTiming(pool, () => clock).header(), 'pool;dur=0.00, session;dur=0.00, write;dur=0.00, handler;dur=0.00');
});

test('profiling forwards query errors and discards a failed connection', async () => {
  const failure = new Error('unavailable');
  const releases = [];
  const timing = submissionTiming({ async connect() {
    return { async query() { throw failure; }, release(err) { releases.push(err); } };
  }});
  await assert.rejects(timing.session.query('select'), failure);
  assert.deepEqual(releases, [failure]);
});
