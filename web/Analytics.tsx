import {useEffect,useState} from 'react'

type RecordRow={
  category:string|null
  subcategory:string|null
  routing_decision:string
  status:string
  provider:string|null
  confidence:number|null
  escalated_at:string|null
}

export function Analytics({load,revision}:{load:(path:string)=>Promise<{tickets:RecordRow[],nextBefore:number|null}>,revision:unknown}){
  const [rows,setRows]=useState<RecordRow[]>()
  const [failed,setFailed]=useState(false)
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    let live=true
    async function read(){
      const all:RecordRow[]=[]
      let cursor:number|null=null
      do{
        const page=await load('tickets?limit=100'+(cursor?'&before='+cursor:''))
        if(!live)return
        all.push(...page.tickets)
        cursor=page.nextBefore
      }while(cursor)
      setRows(all)
      setFailed(false)
    }
    read().catch(()=>{if(live)setFailed(true)})
    return ()=>{live=false}
  },[load,revision,retry])
  if(failed)return <div role="alert">Analytics unavailable. <button className="underline" onClick={()=>{setFailed(false);setRetry(n=>n+1)}}>Retry analytics</button></div>
  if(!rows)return <p role="status">Loading analytics…</p>
  if(!rows.length)return <p>No tickets to analyse.</p>
  const routes=rows.map(t=>t.routing_decision)
  const scores=rows.flatMap(t=>t.provider==='distilbert'&&t.routing_decision!=='human_reviewed'&&t.confidence!==null?[t.confidence]:[])
  const active=rows.filter(t=>['open','in_progress'].includes(t.status))
  const tags=new Map<string,number>()
  for(const row of rows){
    if(row.routing_decision!=='human_reviewed'||!row.subcategory)continue
    const key=row.category+' · '+row.subcategory
    tags.set(key,(tags.get(key)||0)+1)
  }
  const sections:[string,[string,number][],number][]=[
    ['Current routing',(['auto_routed','manual_review','human_reviewed','pending']).map(key=>[key.replace('_',' '),routes.filter(r=>r===key).length]),rows.length],
    ['DistilBERT confidence',[
      ['Below 70%',scores.filter(s=>s<.7).length],
      ['70% to under 90%',scores.filter(s=>s>=.7&&s<.9).length],
      ['90% and above',scores.filter(s=>s>=.9).length]
    ],scores.length],
    ['Reviewer-assigned tags',[...tags].sort((a,b)=>b[1]-a[1]),[...tags.values()].reduce((a,b)=>a+b,0)],
    ['Active SLA',[
      ['Escalated',active.filter(t=>t.escalated_at).length],
      ['No escalation recorded',active.filter(t=>!t.escalated_at).length]
    ],active.length]
  ]
  return <section className="panel space-y-5">
    <h2>All accessible tickets · {rows.length}</h2>
    <p className="hint">Current state across pages. Staff reviews replace earlier routing decisions. Only available DistilBERT scores before staff review are counted.</p>
    {sections.map(([title,groups,total])=><div key={title}>
      <h3 className="font-semibold">{title} · {total}</h3>
      {!total?<p>No matching data</p>:groups.map(([name,count])=><div className="distribution" key={name}>
        <span>{name}</span><div aria-hidden="true"><div style={{width:100*count/total+'%'}}/></div><code>{count}</code>
      </div>)}
    </div>)}
  </section>
}
