// Opt-in CI profiling. Only aggregate durations leave this request.
function submissionTiming(pool, now = () => performance.now()) {
  const start = now();
  let waitingMs = 0;
  let queryMs = 0;
  return {
    async query(text, params) {
      const waiting = now();
      const client = await pool.connect();
      const acquired = now();
      waitingMs += acquired - waiting;
      let failure;
      try {
        return await client.query(text, params);
      } catch (error) {
        failure = error;
        throw error;
      } finally {
        queryMs += now() - acquired;
        client.release(failure);
      }
    },
    header() {
      const elapsed = { pool: waitingMs, sql: queryMs, handler: now() - start };
      return Object.entries(elapsed)
        .map(([name, value]) => name + ';dur=' + value.toFixed(2)).join(', ');
    }
  };
}

module.exports = { submissionTiming };
