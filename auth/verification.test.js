const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

test('prepared key accepts existing HS256 sessions and rejects invalid tokens before SQL', async t => {
  // This test file runs in its own node --test child process.
  const key = randomBytes(32).toString('hex');
  process.env.JWT_SECRET = key;
  const { requireUser } = require('./index');
  const lookup = t.mock.method(db, 'query', async () => ({ rows: [{ id: 7, role: 'customer' }] }));
  const claims = { sub: '7', sid: 'example' };
  async function verify(token) {
    const req = { get: () => 'Bearer ' + token };
    let allowed = false;
    const result = await requireUser(req, { sendStatus: code => code }, () => { allowed = true; });
    return allowed ? req.user.id : result;
  }
  assert.equal(await verify(jwt.sign(claims, key, { algorithm: 'HS256' })), 7);
  assert.equal(await verify(jwt.sign(claims, key, { expiresIn: -1 })), 401);
  assert.equal(await verify(jwt.sign(claims, key, { algorithm: 'HS384' })), 401);
  assert.equal(await verify(jwt.sign(claims, randomBytes(32))), 401);
  assert.equal(lookup.mock.callCount(), 1);
  assert.deepEqual(lookup.mock.calls[0].arguments[1], ['example', '7']);
});
