const taxonomy=require('../web/taxonomy.json');
function valid(category,subcategory){
  return typeof category==='string' && Object.hasOwn(taxonomy,category) &&
    (subcategory===null || (typeof subcategory==='string' && Object.hasOwn(taxonomy[category],subcategory)));
}
async function sync(db){
  await db.query(`INSERT INTO reviewer_tags(category,subcategory)
    SELECT c.key,s.key FROM jsonb_each($1::jsonb) c CROSS JOIN LATERAL jsonb_each(c.value) s
    ON CONFLICT DO NOTHING`,[JSON.stringify(taxonomy)]);
  const {rows}=await db.query('SELECT category,subcategory FROM reviewer_tags');
  if(rows.some(r=>!valid(r.category,r.subcategory))) throw Error('Unexpected reviewer tag in database');
}
module.exports={valid,sync};
