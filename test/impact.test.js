const {test}=require('node:test');
const assert=require('node:assert/strict');
const {estimate,logits,fields}=require('../services/impact');
const weights=require('../services/impact.json');
const base=Object.fromEntries(fields.map(k=>[k,0]));
test('reference predictions match the Python estimator',()=>{
  assert.equal(weights.cases.length,5);
  for (const c of weights.cases) {
    const actual=logits(c.values);
    assert.equal(actual.length,3);
    actual.forEach((v,i)=>assert.ok(Math.abs(v-c.logits[i])<1e-8));
  }
});
test('incomplete or out-of-range measurements never get an estimate',()=>{
  for(const data of [{},{...base,downtime_min:-1},{...base,error_rate_pct:101},{...base,security_incident_flag:2}])
    assert.equal(estimate(data).status,400);
  for(const data of [{...base,security_incident_flag:1},{...base,data_loss_flag:1},{...base,customers_affected:8000}])
    assert.equal(estimate(data).priority,undefined);
  assert.ok(weights.labels.includes(estimate(base).priority));
});
