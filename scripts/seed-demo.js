const {randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {setTimeout:delay}=require('node:timers/promises');
const base='http://127.0.0.1:3000/api';
const examples=[
  ['Receipt needed','Please send a receipt for my annual subscription.'],
  ['Locked out','I lost my authenticator and cannot access my account.'],
  ['Export error','PDF generation fails with HTTP 500 in Chrome.'],
  ['Suggestion','I would like a dark theme for the dashboard.'],
  ['Return shipping','Can I exchange this jacket for a bigger one?'],
  ['Personal records','How can I obtain a copy of my personal information?']
];

async function request(path,body,token){
  const res=await fetch(base+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:body?JSON.stringify(body):undefined
  });
  if(!res.ok)throw Error(path+' returned '+res.status);
  if(path==='/auth/register'&&res.status===201)return res.text();
  return res.json();
}

async function seed(){
  if(!/^relaydemo[a-z0-9]+$/.test(process.env.COMPOSE_PROJECT_NAME||''))throw Error('Use a dedicated relaydemo project');
  const port=execFileSync('docker',['compose','port','api','3000'],{encoding:'utf8'}).trim();
  if(port!=='127.0.0.1:3000')throw Error('Expected the local demo API');
  const suffix=randomUUID().slice(0,8);
  const customer={email:'customer-'+suffix+'@example.org',password:randomUUID()};
  const agent={email:'agent-'+suffix+'@example.org',password:randomUUID()};
  for(const user of [customer,agent])await request('/auth/register',user);
  execFileSync('docker',['compose','exec','-T','api','node','scripts/create-staff.js',agent.email,'agent']);
  const {accessToken}=await request('/auth/login',customer);
  const ids=[];
  for(const [title,description] of examples){
    const {ticket}=await request('/tickets',{title,description},accessToken);
    ids.push(ticket.id);
  }
  console.log('Synthetic tickets',ids);
  if(!process.env.CI)console.log('Demo sign-ins. Keep off camera.',{customer,agent});
  for(let i=0;i<100;i++){
    const {tickets}=await request('/tickets',null,accessToken);
    const rows=tickets.filter(t=>ids.includes(t.id));
    if(rows.length===ids.length&&rows.every(t=>t.routing_decision!=='pending')){
      console.table(rows.map(({id,category,provider,routing_decision})=>({id,category,provider,routing_decision})));
      if(rows.some(t=>t.provider==='failed'))throw Error('Worker reported a failed prediction');
      return;
    }
    await delay(1000);
  }
  throw Error('Check worker logs for pending tickets');
}
seed().catch(e=>{console.error(e.message);process.exitCode=1});
