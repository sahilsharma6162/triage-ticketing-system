const {classifyTicket, CATEGORIES} = require('./classifier');
const definitions = require('../ml/review_rules.json');
const rules = Object.entries(definitions).map(([label,pattern])=>[label,new RegExp(pattern,'i')]);

async function legacyPrediction(title,description) {
  const text=(title+' '+description).replace(/\s+/g,' ');
  const match=rules.find(([,pattern])=>pattern.test(text));
  if(match) return {category:match[0],confidence:0,provider:'manual-review'};
  return classifyTicket(title,description);
}

function validatePrediction(data) {
  if (!data || !['low','medium','high'].includes(data.urgency) ||
      !Number.isFinite(data.confidence) || data.confidence<0 || data.confidence>1) throw Error('Invalid classifier result');
  if(data.provider==='distilbert' && CATEGORIES.includes(data.category)) return data;
  if(['manual-review','qwen-review'].includes(data.provider) &&
     (CATEGORIES.includes(data.category)||Object.hasOwn(definitions,data.category))) return {...data,confidence:0};
  throw Error('Unrecognized classifier result');
}

module.exports={legacyPrediction,validatePrediction};
