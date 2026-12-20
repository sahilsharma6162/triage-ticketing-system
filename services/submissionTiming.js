// Opt-in CI profiling. Keep durations request-local, never include SQL or parameters.
function submissionTiming(pool, now = () => performance.now()) {
  const start = now();
  const elapsed = { pool: 0, session: 0, write: 0 };
  function measure(stage) {
    return {
      async query(text, params) {
        const waiting = now();
        const client = await pool.connect();
        const acquired = now();
        elapsed.pool += acquired - waiting;
        let failure;
        try {
          return await client.query(text, params);
        } catch (error) {
          failure = error;
          throw error;
        } finally {
          elapsed[stage] += now() - acquired;
          client.release(failure);
        }
      }
    };
  }
  return {
    session: measure('session'),
    write: measure('write'),
    header() {
      return Object.entries({ ...elapsed, handler: now() - start })
        .map(([name, value]) => name + ';dur=' + value.toFixed(2)).join(', ');
    }
  };
}

module.exports = { submissionTiming };
