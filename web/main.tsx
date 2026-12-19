import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {io} from 'socket.io-client'
import type Chart from 'chart.js/auto'
import {Layers,ArrowRight,LogOut} from 'lucide-react'
import './style.css'
import tags from './taxonomy.json'
const taxonomy:Record<string,Record<string,string>>=tags
import {Analytics} from './Analytics'
import {Badge,Button} from './ui'

type User={id:number,role:string}
type Ticket={subcategory?:string|null,confidence:number|null,provider:string|null,id:number,title:string,description:string,status:string,urgency:string,category:string|null,version:number,agent_id:number|null,routing_decision:string,created_at:string,escalated_at:string|null}
type Session={accessToken:string,refreshToken:string}
let session:Session|null=null
let renewal:Promise<void>|null=null
async function api(path:string,body?:object,method=body?'POST':'GET',retry=true,key?:string):Promise<any>{
  const sent=session
  const response=await fetch('/api/'+path,{method,headers:{...(key?{"Idempotency-Key":key}:{}),'Content-Type':'application/json',Authorization:'Bearer '+session?.accessToken},body:body?JSON.stringify(body):undefined})
  if(response.status===401 && retry && session && !path.startsWith('auth/')){
    if(sent!==session)return api(path,body,method,false,key)
    renewal??=api('auth/refresh',{refreshToken:session.refreshToken},'POST',false).then(data=>{session=data}).finally(()=>{renewal=null})
    await renewal
    return api(path,body,method,false,key)
  }
  if(!response.ok) throw Error(response.status===409?'Conflict. Refresh the ticket or check your email address.':response.status===401?'Check credentials or sign in again.':'Request failed ('+response.status+')')
  return response.headers.get('content-type')?.includes('json')?response.json():null
}

type Bucket={category:string,total:number,active:number,review:number,breached:number}
type Activity={version:number,actor:number,occurred_at:string,urgency:string,correction:string|null,status:string|null,agent_id:number|null}
function History({ticket}:{ticket:Ticket}){
  const [expanded,setExpanded]=useState(false)
  const [events,setEvents]=useState<Activity[]|null>(null)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    if(!expanded)return
    let live=true
    setFailed(false)
    setEvents(null)
    api('tickets/'+ticket.id+'/history').then(data=>{if(live)setEvents(data)}).catch(()=>{if(live)setFailed(true)})
    return ()=>{live=false}
  },[expanded,ticket.id,ticket.version])
  return <details onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary className="cursor-pointer text-sm text-slate-600">Agent activity</summary>
    {expanded&&<div className="border-l-2 border-indigo-100 pl-3 mt-2 text-sm space-y-2">
      {failed?'Could not load activity. Reopen to retry.':!events?'Loading…':!events.length?'No agent changes yet.':events.map(event=>
        <div key={event.version}>
          <div>{event.correction?'Reviewed · '+event.correction:'Status · '+event.status?.replace('_',' ')} · {event.urgency}</div>
          <div className="text-slate-500 text-xs">By #{event.actor}{event.agent_id?' · assigned to #'+event.agent_id:''} · {new Date(event.occurred_at).toLocaleString()}</div>
        </div>)}
    </div>}
  </details>
}

function Breakdown({buckets}:{buckets:Bucket[]}){
  const [unavailable,setUnavailable]=useState(false)
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    let active=true
    let chart:Chart|undefined
    import('chart.js/auto').then(({default:BarChart})=>{
      const ink=getComputedStyle(document.body).getPropertyValue('--ink')
      if(active&&ref.current)chart=new BarChart(ref.current,{type:'bar',data:{labels:buckets.map(b=>b.category.split(/ (?=& )| (?=Support$|Request$|Inquiry$)/)),datasets:[{data:buckets.map(b=>b.total),backgroundColor:getComputedStyle(document.body).getPropertyValue('--route'),borderRadius:4}]},options:{animation:false,color:getComputedStyle(document.body).getPropertyValue('--ink'),indexAxis:'y',maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{color:ink,precision:0}},y:{ticks:{color:ink,autoSkip:false,font:{size:11}}}}}})
    }).catch(()=>{if(active)setUnavailable(true)})
    return ()=>{active=false;chart?.destroy()}
  },[buckets])
  return <div className="panel"><h2>All tickets by category</h2><div className="relative" style={{height:Math.max(224,buckets.length*48)}}>{!unavailable&&<canvas ref={ref} aria-hidden="true"/>}<ul className={unavailable?"overflow-auto h-full":"sr-only"}>{buckets.map(b=><li key={b.category}>{b.category} {b.total}</li>)}</ul></div></div>
}

function ImpactAdvisor(){
  const [suggestion,setSuggestion]=useState('')
  const [pending,setPending]=useState(false)
  const seq=useRef(0)
  return <details className="panel">
    <summary className="cursor-pointer font-semibold">Estimate incident priority</summary>
    <p className="text-sm text-slate-600 mt-2">For service incidents with known impact. This estimate never changes a ticket.</p>
    <form className="grid grid-cols-1 gap-3 mt-4" onChange={()=>{seq.current++;setSuggestion('');setPending(false)}} onSubmit={async e=>{
      e.preventDefault()
      const current=++seq.current
      const data=new FormData(e.currentTarget)
      const fields=Object.fromEntries(Array.from(data,([k,v])=>[k,Number(v)]))
      setPending(true)
      try{
        const response=await api('priority/estimate',fields)
        if(current===seq.current)setSuggestion(response.advice)
      }catch(e){if(current===seq.current)setSuggestion((e as Error).message)}
      finally{if(current===seq.current)setPending(false)}
    }}>
      {([['customers_affected','Customers affected',10000000,1],['downtime_min','Downtime (minutes)',525600,1],['error_rate_pct','Error rate (%)',100,0.01]] as const).map(([key,label,max,step])=>
        <label className="grid gap-1 text-sm" key={key}>{label}<input type="number" min="0" max={max} step={step} required name={key}/></label>)}
      {[['payment_impact_flag','Payments affected'],['security_incident_flag','Security incident'],['data_loss_flag','Data loss']].map(([key,label])=>
        <label key={key} className="grid gap-1 text-sm">{label}<select name={key} required defaultValue=""><option value="">Select</option><option value="0">No</option><option value="1">Yes</option></select></label>)}
      <Button disabled={pending}>Estimate priority</Button>
      {suggestion&&<output className="rounded-lg bg-indigo-50 text-indigo-950 p-3 text-sm">{suggestion}</output>}
    </form>
  </details>
}

function Classification({ticket:t}:{ticket:Ticket}){
  if(t.routing_decision==='pending')return <span>Waiting for classification</span>
  if(t.routing_decision==='human_reviewed')return <span>Confirmed by staff</span>
  if(t.provider==='failed')return <span>Classifier unavailable · Staff review required</span>
  if(t.provider==='qwen-review')return <span>Qwen suggestion · Needs confirmation</span>
  if(t.provider==='manual-review')return <span>Staff review required</span>
  const score=t.confidence
  const name=t.provider==='distilbert'?'DistilBERT confidence':t.provider?.startsWith('fallback-rules')?'Rule score':t.provider==='gemini-api'?'Gemini score':''
  if(!name||score===null||!Number.isFinite(score)||score<0||score>1)return null
  return <span className="score">{name} <meter aria-label={name} min={0} max={1} value={score}/>{(score*100).toFixed(1)}%</span>
}

function deadline(t:Ticket,now:number){
  if(!['open','in_progress'].includes(t.status))return t.escalated_at?'SLA breached':'SLA inactive'
  const hours=t.urgency==='high'?4:t.urgency==='medium'?24:72
  const minutes=Math.ceil((Date.parse(t.created_at)+hours*3600000-now)/60000)
  if(!Number.isFinite(minutes))return 'SLA unavailable'
  if(t.escalated_at)return 'SLA breached'
  return minutes<=0?'SLA due':Math.floor(minutes/60)+'h '+minutes%60+'m left'
}

function Decision({ticket:t}:{ticket:Ticket}){
  const human=t.routing_decision==='human_reviewed'
  const auto=t.routing_decision==='auto_routed'
  const pending=t.routing_decision==='pending'
  const qwen=t.provider==='qwen-review'&&!human
  const ml=t.provider==='distilbert'
  const score=t.confidence
  const measured=!human&&!pending&&(ml||t.provider?.startsWith('fallback-rules'))&&score!==null&&Number.isFinite(score)&&score>=0&&score<=1
  return <section className="trace">
    <h2>Why this routing?</h2>
    <strong>{human?'Staff decision':auto?'Automatically routed':pending?'Waiting for classification':'Human decision needed'}</strong>
    {!pending&&<p>{human?'Final category':qwen?'AI suggestion · Qwen3:4B':auto?'Predicted category':'Proposed category'} · {t.category||'Unavailable'}</p>}
    {measured&&<><div className="track"><span style={{width:score*100+'%'}}/><i style={{left:ml?'90%':'70%'}}/></div>
    <p>{ml?'Model score':'Heuristic'} {(score*100).toFixed(1)}% · {ml?'90% model':'70% router'} default. The active threshold is unavailable.</p></>}
    <p>{human?'A staff member confirmed the category. Open the history below for changes.':
      pending?'The worker has not returned a result yet.':
      auto?'The score met the routing policy.':
      qwen||t.provider==='manual-review'?'The automatic path was skipped. A policy flag or insufficient confidence can trigger review. The original score is unavailable.':
      t.provider==='failed'||t.provider==='fallback-rules-api-error'?'Classification failed. Staff must verify this ticket.':'The routing policy requires staff confirmation.'}</p>
  </section>
}

function App(){
  const [analytics,setAnalytics]=useState(false)
  const [reviewing,setReviewing]=useState(false)
  const [edit,setEdit]=useState<{id:number,version:number,category:string,subcategory:string,urgency:string}|null>(null)
  function draftFor(t:Ticket){
    return edit?.id===t.id&&edit.version===t.version?edit:{id:t.id,version:t.version,category:t.category||'',subcategory:t.subcategory||'',urgency:t.urgency}
  }
  const [queued,queue]=useState<{id:number,category:string,timer:number}|null>(null)
  useEffect(()=>{
    if(!queued)return
    const cancel=(e:KeyboardEvent)=>{if(e.altKey&&e.code==='KeyZ')queue(null)}
    window.addEventListener('keydown',cancel)
    return ()=>{clearTimeout(queued.timer);window.removeEventListener('keydown',cancel)}
  },[queued])
  const [now,setNow]=useState(Date.now)
  const [selected,select]=useState<number|null>(null)
  const [dark,setDark]=useState(()=>localStorage.getItem('theme')==='dark')
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light'
    localStorage.setItem('theme',dark?'dark':'light')
  },[dark])
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),15000)
    return ()=>clearInterval(timer)
  },[])
  const theme=<button type="button" className="theme" aria-pressed={dark} onClick={()=>setDark(!dark)}>Dark mode</button>
  const [user,setUser]=useState<User|null>(null),[tickets,setTickets]=useState<Ticket[]>([])
  const [error,setError]=useState(''),[register,setRegister]=useState(false),[busy,setBusy]=useState(false)
  const [tag,setTag]=useState('')
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('All')
  async function run(action:()=>Promise<void>){
    setBusy(true);setError('')
    try{await action()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  const [connected,setConnected]=useState(false)
  const [reportReady,setReportReady]=useState(false)
  const [listError,setListError]=useState(false)
  const [reportError,setReportError]=useState(false)
  const reportSeq=useRef(0)
  const [buckets,setBuckets]=useState<Bucket[]>([])
  const [pages,setPages]=useState<number[]>([])
  const [next,setNext]=useState<number|null>(null)
  const [loading,setLoading]=useState(true)
  const [notice,setNotice]=useState('')
  const request=useRef(0)
  const draft=useRef<{payload:string,key:string}|null>(null)
  const criteria=useRef('')
  const params=new URLSearchParams({limit:'20'})
  if(reviewing){params.set('routing_decision','manual_review');params.set('limit','1')}
  else if(query.trim())params.set('q',query.trim())
  if(!reviewing&&filter==='Review')params.set('routing_decision','manual_review')
  else if(!reviewing&&filter!=='All')params.set('status',filter)
  if(!reviewing&&tag&&user&&user.role!=='customer'){
    const [category,subcategory]=tag.split('|')
    params.set('category',category)
    params.set('subcategory',subcategory)
  }
  if(pages.length)params.set('before',String(pages.at(-1)))
  const key=params.toString()
  async function refresh(){
    const id=++request.current
    const data=await api('tickets?'+criteria.current).catch(()=>{
      if(id===request.current){setLoading(false);setListError(true)}
    })
    if(!data)return
    if(id!==request.current)return
    setListError(false)
    setTickets(data.tickets)
    setNext(data.nextBefore)
    setLoading(false)
  }
  async function totals(){
    if(!user||user.role==='customer')return
    const id=++reportSeq.current
    try{
      const data=await api('reports/desk')
      if(id===reportSeq.current){setBuckets(data);setReportReady(true);setReportError(false)}
    }catch{if(id===reportSeq.current)setReportError(true)}
  }
  useEffect(()=>{
    if(!user)return
    criteria.current=key
    ++request.current
    setLoading(true)
    setNext(null)
    const timer=setTimeout(()=>refresh().catch(e=>{setError(e.message);setLoading(false)}),query?220:0)
    return ()=>clearTimeout(timer)
  },[user,key])
  useEffect(()=>{
    if(!user)return
    const socket=io({auth:cb=>cb({token:session?.accessToken})})
    const load=()=>Promise.all([refresh(),totals()]).catch(e=>setError(e.message))
    let pending:ReturnType<typeof setTimeout>|undefined
    socket.on('change',()=>{
      if(pending===undefined)pending=setTimeout(()=>{pending=undefined;load()},150)
    })
    socket.on('connect',()=>{setConnected(true);load()})
    socket.on('disconnect',reason=>{setConnected(false);if(reason==='io server disconnect')load().then(()=>socket.connect())})
    totals().catch(e=>setError(e.message))
    const timer=setInterval(load,30000)
    return ()=>{clearInterval(timer);clearTimeout(pending);socket.removeAllListeners();socket.disconnect()}
  },[user])
  const count=(field:'total'|'active'|'review'|'breached')=>buckets.reduce((sum,b)=>sum+b[field],0)
  const brand=<div className="flex items-center gap-2 font-bold text-xl tracking-tight"><Layers className="text-indigo-600"/>Triage</div>
  const warning=error&&<p role="alert" className="text-red-700 text-sm my-3">{error}</p>
  if(!user)return <main className="welcome">
  <section>{brand}<div className="intro">
    <h1>One place to ask for help.</h1><p>DistilBERT routes confident matches directly. When a ticket needs human review, Qwen3:4B suggests a category and a support agent decides.</p>
    <div className="benchmark">
      <div><strong>94.64%</strong>automatic accuracy</div><div><strong>86.15%</strong>coverage</div>
    </div>
    <p>159 correct out of 168 automatic decisions on 195 screened repository tickets. The other 27 need human review.</p>
    <p>Across all 195, DistilBERT scored 90.77% and the hybrid suggestions scored 89.23%. These are offline results.</p>
  </div></section><form className="panel grid gap-4 w-full max-w-sm"  onSubmit={e=>{
    e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget))
    run(async()=>{if(register)await api('auth/register',body);session=await api('auth/login',body);setUser(await api('me'))})
  }}><h2 className="text-2xl">{register?'Create account':'Sign in'}</h2>
  <label className="field">Email<input autoComplete="email" aria-label="Email" name="email" type="email" placeholder="you@example.com" required/></label>
  <label className="field">Password<input autoComplete={register?'new-password':'current-password'} aria-label="Password"  name="password" type="password" placeholder="Password · 10+ characters" minLength={10} required/></label>
  {warning}<Button disabled={busy}>{register?'Register':'Continue'}</Button>
  <button type="button" className="text-sm text-indigo-700" onClick={()=>setRegister(!register)}>{register?'Already registered? Sign in':'Create a customer account'}</button>{theme}
  <div className="flex gap-4 justify-center text-sm underline">
    <a href="https://github.com/sahilsharma6162/triage-ticketing-system/blob/feature/frontend-upgrade/README.md">README</a>
    <a href="https://github.com/sahilsharma6162/triage-ticketing-system/blob/feature/frontend-upgrade/MODEL_CARD.md">Model card</a>
  </div></form></main>
  const staff=user.role!=='customer'
  const visible=loading||listError?[]:tickets
  const active=selected===-1?-1:visible.find(t=>t.id===selected)?.id??visible[0]?.id
  return <><a href="#tickets" className="skip">Skip to tickets</a><header className="border-b border-slate-200 bg-white"><div className="max-w-6xl mx-auto p-5 flex justify-between">{brand}{theme}<button aria-label={user.role+' #'+user.id+' · Sign out'} className="flex items-center gap-3 text-sm capitalize" onClick={async()=>{try{await api('auth/logout',{})}finally{session=null;location.reload()}}}>{user.role} #{user.id}<LogOut size={17}/></button></div></header>
  <main className="max-w-6xl mx-auto p-5 space-y-6"><div className="flex flex-wrap justify-between items-center gap-3"><div><h1>{staff?'Support queue':'My tickets'}</h1></div>
  <div className="flex items-center gap-3"><span className={connected?'live':'poll'}>{connected?'Live updates':'Polling every 30s'}</span>
  <Button variant="outline" disabled={loading} onClick={()=>{setError('');setLoading(true);refresh();totals()}}>Refresh</Button></div></div>{warning}
  {staff&&reportError&&<p role="alert">Queue totals unavailable. Select Refresh to retry.</p>}
  {staff&&!reportReady&&!reportError&&<p role="status">Loading queue totals…</p>}
  {staff&&reportReady&&!reportError&&<div aria-label="Queue totals" role="group" aria-live="polite" className="stats grid grid-cols-2 md:grid-cols-4 gap-3">{[['Active',count('active')],['Awaiting review',count('review')],['SLA breached',count('breached')],['Resolved or closed',count('total')-count('active')]].map(([name,count])=><div key={name} className="panel"><div className="label">{name}</div><p className="text-3xl font-semibold mt-2 tabular-nums">{count}</p></div>)}</div>}
  <div className="grid md:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start"><section id="tickets" tabIndex={-1} aria-label="Tickets" aria-busy={loading} className="space-y-3 min-w-0">
  {staff&&<nav className="tabs" aria-label="Workspace">{['Queue','Review','Analytics'].map((name,i)=><button key={name} aria-pressed={i===2?analytics:!analytics&&reviewing===!!i} onClick={()=>{setReviewing(i===1);setAnalytics(i===2);setPages([]);select(null);setNotice('')}}>{name}</button>)}</nav>}
  {queued&&<div role="status" className="undo">Saving #{queued.id} as {queued.category} in 5 seconds. <Button onClick={()=>{queue(null);setNotice('Review cancelled')}}>Undo (Alt+Z)</Button></div>}
  {analytics?<Analytics load={api} revision={buckets}/>:<>
  {!reviewing&&<div className="flex gap-2"><input className="flex-1" placeholder="Search all tickets" maxLength={255} aria-label="Search" value={query} onChange={e=>{setQuery(e.target.value);setPages([])}}/><select aria-label="Filter" value={filter} onChange={e=>{setFilter(e.target.value);setPages([])}}>{['All','open','in_progress','resolved','closed','Review'].map(x=><option key={x}>{x}</option>)}</select></div>}
  {staff&&!reviewing&&<label className="field">Reviewer tag<select value={tag} onChange={e=>{setTag(e.target.value);setPages([]);select(null)}}>
    <option value="">All subcategories</option>
    {Object.entries(taxonomy).map(([category,options])=><optgroup key={category} label={category}>
      {Object.keys(options).map(name=><option value={category+'|'+name} key={name}>{category} · {name}</option>)}
    </optgroup>)}
  </select></label>}
  {notice&&<p role="status" className="text-sm text-indigo-700">{notice}</p>}
  {listError&&!loading&&<p role="alert" className="panel">Could not load tickets. <button className="underline" onClick={()=>{setLoading(true);refresh()}}>Try again</button></p>}
  {loading&&<p role="status" className="panel">Loading tickets…</p>}
  {!loading&&!listError&&!visible.length&&<p className="panel text-slate-500">No tickets in this view.</p>}
  {visible.length>0&&<p className="hint">↑ ↓ Move between tickets · Enter toggles details · Esc closes</p>}
  <div className="rows">{visible.map((t,index)=><article key={t.id} data-route={t.routing_decision} onKeyDown={e=>{
    if(e.key==='Escape'){
      select(-1)
      e.currentTarget.querySelector('button')?.focus()
    }
  }}>
    <button className="row" aria-expanded={active===t.id} onClick={()=>select(active===t.id?-1:t.id)} onKeyDown={e=>{
      if(!['ArrowDown','ArrowUp'].includes(e.key))return
      e.preventDefault()
      const rows=e.currentTarget.closest('.rows')!.querySelectorAll<HTMLButtonElement>('.row')
      rows[index+(e.key==='ArrowDown'?1:-1)]?.focus()
    }}>
      <span><strong>{t.title}</strong><small><code>#{t.id}</code> · {t.provider==='qwen-review'&&t.routing_decision==='manual_review'?'AI suggestion · ':''}{t.category||'Awaiting classification'}{t.subcategory?' · '+t.subcategory:''}</small></span>
      <span><Badge variant={t.urgency==='high'?'danger':t.urgency==='medium'?'warning':'muted'}>{t.urgency}</Badge><small><code>{deadline(t,now)}</code></small></span>
      <span><span>{t.status.replace('_',' ')}</span><small className="decision">{t.routing_decision.replace('_',' ')}</small></span>
      {staff&&<Classification ticket={t}/>}
    </button>
    {active===t.id&&<div className="detail space-y-3">
    <p className="text-sm text-slate-600">{t.description}</p>
    <small>{new Date(t.created_at).toLocaleString()}</small>
    {staff&&<Decision ticket={t}/>}
    {staff&&['open','in_progress'].includes(t.status)&&t.routing_decision!=='pending'&&
    <details className="review" open={reviewing||undefined}><summary className="cursor-pointer text-indigo-700 text-sm">Review classification</summary>
    <p className="text-sm mt-2">Check the original message before confirming. Accept the selection or correct it. Alt+C focuses category. Alt+Enter confirms within this form.</p>
    <form className="flex gap-2 flex-wrap mt-3" key={'review'+t.version} onKeyDown={e=>{
      if(!e.altKey)return
      if(e.code==='KeyC')e.currentTarget.querySelector('select')?.focus()
      if(e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}
    }} onSubmit={e=>{
      e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget))
      if(queued||busy)return
      setNotice('')
      queue({id:t.id,category:String(data.category),timer:window.setTimeout(()=>{
      queue(null)
      run(async()=>{await api('tickets/'+t.id+'/review',{...data,subcategory:data.subcategory||null,version:t.version});setNotice('Review saved for ticket #'+t.id);await Promise.all([refresh(),totals()])})
      },5000)})
    }}>
    <label className="field">Category<select name="category" aria-label="Correct category" value={draftFor(t).category} onChange={e=>setEdit({...draftFor(t),category:e.target.value,subcategory:''})} required><option value="">Select category</option>
    {Object.keys(taxonomy).map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="field">Subcategory (optional)<select name="subcategory" value={draftFor(t).subcategory} onChange={e=>setEdit({...draftFor(t),subcategory:e.target.value})}>
      <option value="">No tag</option>
      {Object.entries(taxonomy[draftFor(t).category]||{}).map(([name,definition])=><option value={name} key={name}>{name} · {definition}</option>)}
    </select></label>
    <label className="field">Urgency<select aria-label="Correct urgency" name="urgency" value={draftFor(t).urgency} onChange={e=>setEdit({...draftFor(t),urgency:e.target.value})}>{['low','medium','high'].map(x=><option key={x}>{x}</option>)}</select></label>
    <Button disabled={busy||!!queued}>Confirm review</Button></form></details>}
    {staff&&t.status!=='closed'&&<form className="flex flex-wrap gap-2" key={t.version} onSubmit={e=>{
      e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget))
      run(async()=>{await api('tickets/'+t.id,{...fields,agentId:Number(fields.agentId||user.id),version:t.version},'PATCH');await refresh()})
    }}>
    {user.role==='admin'&&<input className="w-28" name="agentId" required type="number" min="1" aria-label="Agent ID" placeholder="Agent ID" defaultValue={t.agent_id||''}/>}
    <select name="urgency" aria-label="Urgency" defaultValue={t.urgency}>{['low','medium','high'].map(x=><option key={x}>{x}</option>)}</select>
    <select name="status" aria-label="Status">{[t.status,...(t.status==='open'?['in_progress']:t.status==='in_progress'?['resolved']:['closed','in_progress'])].map(x=><option key={x}>{x}</option>)}</select>
    <Button disabled={busy}>Update</Button></form>}
    {staff&&<History ticket={t}/>}
  </div>}</article>)}</div>
  {(pages.length>0||next!==null)&&<nav className="flex items-center justify-between text-sm" aria-label="Ticket pages">
    <Button variant="outline" disabled={!pages.length||loading} onClick={()=>setPages(p=>p.slice(0,-1))}>Newer</Button>
    <span>Page {pages.length+1}</span>
    <Button variant="outline" disabled={next===null||loading} onClick={()=>{if(next!==null)setPages([...pages,next])}}>Older</Button>
  </nav>}</>}</section>
  <aside className={(staff?"":"row-start-1 ")+"space-y-4 min-w-0 md:row-start-1 md:col-start-2"}>
  <form className="panel grid grid-cols-1 gap-3" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const fields=Object.fromEntries(new FormData(form));run(async()=>{
    const payload=JSON.stringify(fields)
    if(draft.current?.payload!==payload) draft.current={payload,key:crypto.randomUUID()}
    const created=await api('tickets',fields,'POST',true,draft.current.key)
    draft.current=null
    form.reset();setAnalytics(false);setReviewing(false);select(null);setQuery('');setFilter('All');setTag('');setPages([]);setNotice('Ticket #'+created.ticket.id+' submitted.');await refresh()})}}>
  <h2>New ticket</h2><label className="field">Subject<input name="title" aria-label="Subject" placeholder="Subject" maxLength={255} required/></label><label className="field">Description<textarea name="description" aria-label="Description" placeholder="Describe the issue" rows={4} maxLength={4000} required/></label>
  <button className="primary flex items-center justify-between" disabled={busy}>Submit ticket<ArrowRight size={16}/></button></form>
  {staff&&<ImpactAdvisor/>}
  {staff&&analytics&&!reportError&&buckets.length>0&&<Breakdown key={String(dark)} buckets={buckets}/>}</aside></div></main></>
}
createRoot(document.getElementById('root')!).render(<>{new URLSearchParams(location.search).get('demo')==='synthetic'&&<div className="demo">Synthetic demo data</div>}<App/></>)
