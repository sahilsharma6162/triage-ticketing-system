function words(t) {
  return (t.title + ' ' + t.description).toLowerCase().match(/[a-z]{2,}/g) || [];
}

function unit(vector) {
  const length = Math.hypot(...vector.values()) || 1;
  for (const [word, value] of vector) vector.set(word, value / length);
  return vector;
}

function add(vector, word, weight) {
  vector.set(word, (vector.get(word) || 0) + weight);
}

function train(samples) {
  const df = new Map();
  for (const t of samples) for (const word of new Set(words(t))) add(df, word, 1);
  function encode(t) {
    const result = new Map();
    for (const word of words(t)) {
      if (df.has(word)) add(result, word, Math.log((samples.length + 1) / (df.get(word) + 1)));
    }
    return unit(result);
  }
  const centers = new Map();
  for (const t of samples) {
    if (!centers.has(t.expectedCategory)) centers.set(t.expectedCategory, new Map());
    const center = centers.get(t.expectedCategory);
    for (const [word, value] of encode(t)) add(center, word, value);
  }
  for (const center of centers.values()) unit(center);
  return t => {
    const vector = encode(t);
    const scores = Array.from(centers, ([category, center]) => {
      let score = 0;
      for (const [word, value] of vector) score += value * (center.get(word) || 0);
      return { category, score };
    }).sort((a, b) => b.score - a.score);
    return { category: scores[0].category, margin: scores[0].score - scores[1].score };
  };
}

module.exports = { train };
