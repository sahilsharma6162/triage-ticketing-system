const { test } = require('node:test');
const assert = require('node:assert/strict');
const { train } = require('../services/centroid');

test('centroid predictions use training vocabulary and report zero margin for unknown text', () => {
  const predict = train([
    { title: 'Refund', description: 'card invoice', expectedCategory: 'Billing' },
    { title: 'Login', description: 'password reset', expectedCategory: 'Access' }
  ]);
  assert.equal(predict({ title: 'My card', description: 'invoice' }).category, 'Billing');
  assert.equal(predict({ title: 'Reset', description: 'my password' }).category, 'Access');
  assert.equal(predict({ title: 'Hello', description: 'world' }).margin, 0);
});
