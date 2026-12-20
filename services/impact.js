const weights = require('./impact.json');
const fields = ['customers_affected','error_rate_pct','downtime_min','payment_impact_flag','security_incident_flag','data_loss_flag'];

function logits(values) {
  const [customers,rate,minutes] = values;
  const raw = [customers,rate,minutes];
  const x = [
    ...raw.map(Math.log1p), ...values.slice(3),
    Math.min(customers,1000), Math.min(rate,100), Math.min(minutes,240), ...raw,
    ...[0,10,50,100,500].map(n=>Number(customers>n)),
    ...[0,1,5,10,20].map(n=>Number(rate>n)),
    ...[0,5,15,30,60].map(n=>Number(minutes>n))
  ];
  return weights.coef.map((coef,i)=>coef.reduce((sum,w,j)=>sum+w*x[j],weights.intercept[i]));
}

function estimate(input) {
  const values=fields.map(field=>input?.[field]);
  const [customers,rate,minutes,payment,security,loss]=values;
  if (!values.every(v=>Number.isFinite(v)&&v>=0) || !Number.isSafeInteger(customers) ||
      !Number.isSafeInteger(minutes) || rate>100 || ![payment,security,loss].every(v=>v===0||v===1)) {
    return {status:400,error:'Provide six valid incident measurements.'};
  }
  if (security || loss) return {status:200,advice:'Security or data loss reported. Escalate for immediate human review.'};
  if (customers>5757 || rate>79.81 || minutes>196) return {status:200,advice:'Outside the training range. Review manually.'};
  const scores=logits(values);
  const priority=weights.labels[scores.indexOf(Math.max(...scores))];
  return {status:200,priority,advice:'Suggested priority: '+priority+'. Confirm the impact before updating the ticket.'};
}
module.exports={estimate,logits,fields};
