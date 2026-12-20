const {test}=require('node:test');
const assert=require('node:assert/strict');
const {legacyPrediction,validatePrediction}=require('../services/prediction');
const {routeTicket}=require('../services/router');

test('unsupported categories bypass automatic routing on offline and bulk paths', async()=>{
  for(const [title,expected] of [['Please return this jacket','Returns & Exchanges'],['Lost parcel','Shipping & Delivery'],['Export my personal data','Privacy & Data']]){
    const prediction=await legacyPrediction(title,'Charged to my account.');
    assert.equal(prediction.category,expected);
    assert.equal(routeTicket(prediction,{threshold:0}).routingDecision,'manual_review');
  }
});

test('provider and category must agree, review confidence is never trusted',()=>{
  const prediction={category:'Shipping & Delivery',confidence:1,urgency:'high'};
  for(const provider of ['distilbert','unknown',undefined])assert.throws(()=>validatePrediction({...prediction,provider}));
  const checked=validatePrediction({...prediction,provider:'qwen-review'});
  assert.equal(checked.confidence,0);
  assert.equal(routeTicket(checked).routingDecision,'manual_review');
  assert.throws(()=>validatePrediction({...checked,confidence:-1}));
  assert.throws(()=>validatePrediction({...checked,urgency:'invalid'}));
});
