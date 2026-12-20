// Run with node auth/benchmark-verification.js. No database or real credentials.
const { randomBytes, createSecretKey } = require('node:crypto');
const jwt = require('jsonwebtoken');
const raw = randomBytes(32).toString('hex');
const prepared = createSecretKey(Buffer.from(raw));
const token = jwt.sign({ sub: '1', sid: 'benchmark' }, raw, { algorithm: 'HS256', expiresIn: '15m' });
function sample(key) {
  const start = performance.now();
  for (let i = 0; i < 100; i++) jwt.verify(token, key, { algorithms: ['HS256'] });
  return performance.now() - start;
}
sample(raw);
sample(prepared);
const times = { raw: [], prepared: [] };
for (let i = 0; i < 9; i++) {
  for (const name of i % 2 ? ['prepared','raw'] : ['raw','prepared']) {
    times[name].push(sample(name === 'raw' ? raw : prepared));
  }
}
for (const [name, samples] of Object.entries(times)) {
  console.log(process.version, name, 'median ms per 100 verifications (9 samples)', samples.sort((a,b) => a-b)[4].toFixed(2));
}
