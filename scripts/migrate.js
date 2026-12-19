const fs=require('node:fs');
const {pool}=require('../config/db');
async function migrate(){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(415016)');
    for(const name of fs.readdirSync('db/migrations').filter(n=>n.endsWith('.sql')).sort()){
      if(process.argv.includes('--tags-only') && name!=='007_subcategories.sql') continue;
      await client.query(fs.readFileSync('db/migrations/'+name,'utf8'));
    }
    await require('../services/tags').sync(client);
    await client.query('COMMIT');
  }catch(error){
    await client.query('ROLLBACK');
    throw error;
  }finally{client.release()}
}
migrate().catch(error=>{console.error(error.message);process.exitCode=1}).finally(()=>pool.end());
