import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {io} from 'socket.io-client'
import Chart from 'chart.js/auto'
import {Layers,ArrowRight,LogOut} from 'lucide-react'
import './style.css'
import {Badge,Button} from './ui'

type User={id:number,role:string}
type Ticket={id:number,title:string,description:string,status:string,urgency:string,category:string|null,version:number,agent_id:number|null,routing_decision:string,created_at:string,escalated_at:string|null}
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
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const chart=new Chart(ref.current!,{type:'bar',data:{labels:buckets.map(b=>b.category),datasets:[{data:buckets.map(b=>b.total),backgroundColor:'#5145ce',borderRadius:4}]},options:{animation:false,indexAxis:'y',maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{precision:0}}}}})
    return ()=>chart.destroy()
  },[buckets])
  return <div className="panel"><h2>All tickets by category</h2><div className="h-56"><canvas ref={ref} aria-label="Ticket counts by category"/></div></div>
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

function App(){
  const [user,setUser]=useState<User|null>(null),[tickets,setTickets]=useState<Ticket[]>([])
  const [error,setError]=useState(''),[register,setRegister]=useState(false),[busy,setBusy]=useState(false)
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('All')
  async function run(action:()=>Promise<void>){
    setBusy(true);setError('')
    try{await action()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  const [buckets,setBuckets]=useState<Bucket[]>([])
  const [pages,setPages]=useState<number[]>([])
  const [next,setNext]=useState<number|null>(null)
  const [loading,setLoading]=useState(false)
  const [notice,setNotice]=useState('')
  const request=useRef(0)
  const draft=useRef<{payload:string,key:string}|null>(null)
  const criteria=useRef('')
  const params=new URLSearchParams({limit:'20'})
  if(query.trim())params.set('q',query.trim())
  if(filter==='Review')params.set('routing_decision','manual_review')
  else if(filter!=='All')params.set('status',filter)
  if(pages.length)params.set('before',String(pages.at(-1)))
  const key=params.toString()
  async function refresh(){
    const id=++request.current
    const data=await api('tickets?'+criteria.current)
    if(id!==request.current)return
    setTickets(data.tickets)
    setNext(data.nextBefore)
    setLoading(false)
  }
  async function totals(){
    if(user&&user.role!=='customer')setBuckets(await api('reports/desk'))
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
    socket.on('disconnect',reason=>{if(reason==='io server disconnect')load().then(()=>socket.connect())})
    totals().catch(e=>setError(e.message))
    const timer=setInterval(load,30000)
    return ()=>{clearInterval(timer);clearTimeout(pending);socket.removeAllListeners();socket.disconnect()}
  },[user])
  const count=(field:'total'|'active'|'review'|'breached')=>buckets.reduce((sum,b)=>sum+b[field],0)
  const brand=<div className="flex items-center gap-2 font-bold text-xl tracking-tight"><Layers className="text-indigo-600"/>Relay</div>
  const warning=error&&<p role="alert" className="text-red-700 text-sm my-3">{error}</p>
  if(!user)return <main className="min-h-screen grid place-items-center px-5"><form className="panel grid gap-4 w-full max-w-sm" onSubmit={e=>{
    e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget))
    run(async()=>{if(register)await api('auth/register',body);session=await api('auth/login',body);setUser(await api('me'))})
  }}>{brand}<h1>{register?'Create account':'Sign in'}</h1>
  <input aria-label="Email" name="email" type="email" placeholder="Email address" required/>
  <input aria-label="Password" name="password" type="password" placeholder="Password · 10+ characters" minLength={10} required/>
  {warning}<Button disabled={busy}>{register?'Register':'Continue'}</Button>
  <button type="button" className="text-sm text-indigo-700" onClick={()=>setRegister(!register)}>{register?'Already registered? Sign in':'Create a customer account'}</button></form></main>
  const staff=user.role!=='customer'
  const visible=loading?[]:tickets
  return <><header className="border-b border-slate-200 bg-white"><div className="max-w-6xl mx-auto p-5 flex justify-between">{brand}<button className="flex items-center gap-3 text-sm capitalize" onClick={async()=>{try{await api('auth/logout',{})}finally{session=null;location.reload()}}}>{user.role} #{user.id}<LogOut size={17}/></button></div></header>
  <main className="max-w-6xl mx-auto p-5 space-y-6"><h1>{staff?'Support queue':'My tickets'}</h1>{warning}
  {staff&&<div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['Active',count('active')],['Awaiting review',count('review')],['SLA breached',count('breached')],['Resolved or closed',count('total')-count('active')]].map(([name,count])=><div key={name} className="panel"><div className="label">{name}</div><p className="text-3xl font-semibold mt-2 tabular-nums">{count}</p></div>)}</div>}
  <div className="grid md:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start"><section className="space-y-3 min-w-0">
  <div className="flex gap-2"><input className="flex-1" placeholder="Search all tickets" maxLength={255} aria-label="Search" value={query} onChange={e=>{setQuery(e.target.value);setPages([])}}/><select aria-label="Filter" value={filter} onChange={e=>{setFilter(e.target.value);setPages([])}}>{['All','open','in_progress','resolved','closed','Review'].map(x=><option key={x}>{x}</option>)}</select></div>
  {notice&&<p role="status" className="text-sm text-indigo-700">{notice}</p>}
  {loading&&<p className="panel">Loading tickets…</p>}
  {!loading&&!visible.length&&<p className="panel text-slate-500">No tickets in this view.</p>}
  {visible.map(t=><article key={t.id} className="panel space-y-2 break-words">
    <div className="flex gap-3 flex-wrap label"><span>#{t.id}</span>{t.escalated_at&&<span className="text-red-700">SLA breached</span>}<span className="text-indigo-700">{t.status.replace('_',' ')}</span><Badge variant={t.urgency==='high'?'danger':t.urgency==='medium'?'warning':'muted'}>{t.urgency}</Badge><span>{t.routing_decision.replace('_',' ')}</span></div>
    <h2>{t.title}</h2><p className="text-sm text-slate-600">{t.description}</p>
    <p className="text-sm text-slate-500">{t.category||'Awaiting classification'} · {new Date(t.created_at).toLocaleString()}</p>
    {staff&&['open','in_progress'].includes(t.status)&&t.routing_decision!=='pending'&&
    <details><summary className="cursor-pointer text-indigo-700 text-sm">Review classification</summary>
    <form className="flex gap-2 flex-wrap mt-3" key={'review'+t.version} onSubmit={e=>{
      e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget))
      run(async()=>{await api('tickets/'+t.id+'/review',{...data,version:t.version});await refresh()})
    }}>
    <select name="category" aria-label="Correct category" defaultValue={t.category||''} required><option value="">Select category</option>
    {['Technical Support','Billing & Payments','Account Access & Security','Feature Request','General Inquiry','Shipping & Delivery','Returns & Exchanges','Privacy & Data'].map(x=><option key={x}>{x}</option>)}</select>
    <select aria-label="Correct urgency" name="urgency" defaultValue={t.urgency}>{['low','medium','high'].map(x=><option key={x}>{x}</option>)}</select>
    <Button disabled={busy}>Confirm review</Button></form></details>}
    {staff&&t.status!=='closed'&&<form className="flex flex-wrap gap-2" key={t.version} onSubmit={e=>{
      e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget))
      run(async()=>{await api('tickets/'+t.id,{...fields,agentId:Number(fields.agentId||user.id),version:t.version},'PATCH');await refresh()})
    }}>
    {user.role==='admin'&&<input className="w-28" name="agentId" required type="number" min="1" aria-label="Agent ID" placeholder="Agent ID" defaultValue={t.agent_id||''}/>}
    <select name="urgency" aria-label="Urgency" defaultValue={t.urgency}>{['low','medium','high'].map(x=><option key={x}>{x}</option>)}</select>
    <select name="status" aria-label="Status">{[t.status,...(t.status==='open'?['in_progress']:t.status==='in_progress'?['resolved']:['closed','in_progress'])].map(x=><option key={x}>{x}</option>)}</select>
    <Button disabled={busy}>Update</Button></form>}
    {staff&&<History ticket={t}/>}
  </article>)}
  {(pages.length>0||next!==null)&&<nav className="flex items-center justify-between text-sm" aria-label="Ticket pages">
    <Button variant="outline" disabled={!pages.length||loading} onClick={()=>setPages(p=>p.slice(0,-1))}>Newer</Button>
    <span>Page {pages.length+1}</span>
    <Button variant="outline" disabled={next===null||loading} onClick={()=>{if(next!==null)setPages([...pages,next])}}>Older</Button>
  </nav>}</section>
  <aside className="space-y-4 row-start-1 min-w-0 md:row-start-1 md:col-start-2">
  <form className="panel grid grid-cols-1 gap-3" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const fields=Object.fromEntries(new FormData(form));run(async()=>{
    const payload=JSON.stringify(fields)
    if(draft.current?.payload!==payload) draft.current={payload,key:crypto.randomUUID()}
    const created=await api('tickets',fields,'POST',true,draft.current.key)
    draft.current=null
    form.reset();setQuery('');setFilter('All');setPages([]);setNotice('Ticket #'+created.ticket.id+' submitted.');await refresh()})}}>
  <h2>New ticket</h2><input name="title" aria-label="Subject" placeholder="Subject" maxLength={255} required/><textarea name="description" aria-label="Description" placeholder="Describe the issue" rows={4} maxLength={4000} required/>
  <button className="primary flex items-center justify-between" disabled={busy}>Submit ticket<ArrowRight size={16}/></button></form>
  {staff&&<ImpactAdvisor/>}
  {staff&&buckets.length>0&&<Breakdown buckets={buckets}/>}</aside></div></main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
