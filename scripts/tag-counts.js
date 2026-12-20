const taxonomy=require('../web/taxonomy.json');
const {valid}=require('../services/tags');

function counts(rows){
  const totals=Object.entries(taxonomy).flatMap(([category,options])=>
    Object.keys(options).map(subcategory=>({category,subcategory,reviewed:0})));
  for(const row of rows){
    if(!valid(row.category,row.subcategory)||!Number.isSafeInteger(row.reviewed)||row.reviewed<0) throw Error('Invalid review count');
    const match=totals.find(item=>item.category===row.category&&item.subcategory===row.subcategory);
    if(!match)throw Error('Missing reviewer tag');
    match.reviewed+=row.reviewed;
  }
  return totals;
}

async function report(db){
  const {rows}=await db.query(`
    SELECT corrected_category AS category,subcategory,count(*)::int AS reviewed
    FROM (
      SELECT DISTINCT ON (ticket_id) ticket_id,corrected_category,subcategory
      FROM reviews ORDER BY ticket_id,version DESC
    ) latest WHERE subcategory IS NOT NULL GROUP BY corrected_category,subcategory`);
  return counts(rows);
}
if(require.main===module){
  const db=require('../config/db');
  report(db).then(rows=>console.table(rows)).catch(error=>{
    console.error(error.message);
    process.exitCode=1;
  }).finally(()=>db.pool.end());
}
module.exports={report};
