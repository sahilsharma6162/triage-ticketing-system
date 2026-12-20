const db=require('../config/db');
const [email,role]=process.argv.slice(2);
async function run(){
  if(!email || !['agent','admin'].includes(role)) throw Error('Usage: node scripts/create-staff.js EMAIL agent|admin');
  const result=await db.query("UPDATE users SET role=$2 WHERE email=$1 AND role='customer' RETURNING id,role",[email.toLowerCase(),role]);
  if(!result.rows.length)throw Error('No eligible registered customer');
  console.log(result.rows[0]);
}
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.pool.end());
