import http from 'k6/http';
import {check,sleep} from 'k6';
import {Trend} from 'k6/metrics';
const phases = ['pool','session','write','handler'];
const trends = phases.map(name => new Trend('submit_' + name, true));
export const options={...( __ENV.BURST ? {vus:100,iterations:100}:{vus:10,duration:'10s'}),thresholds:{checks:['rate==1'],'http_req_duration{phase:submit}':['p(95)<200']}};
const acceptToHandler = new Trend('submit_accept_to_handler', true);
const before = new Trend('submit_before_handler', true);
const after = new Trend('submit_after_handler', true);
const receiving = new Trend('submit_receiving', true);
const base=__ENV.DIRECT ? 'http://api:3000/api' : 'http://127.0.0.1:3000/api';
export function setup(){
  const body=JSON.stringify({email:'load'+Date.now()+'@example.org',password:'isolated-test-only'});
  const params={headers:{'Content-Type':'application/json'}};
  http.post(base+'/auth/register',body,params);
  return http.post(base+'/auth/login',body,params).json('accessToken');
}
export default function(token){
  const response=http.post(base+'/tickets',JSON.stringify({title:'Billing request',description:'Please check the invoice for my account'}),{headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},tags:{phase:'submit'}});
  const returned = Date.now();
  check(response,{'accepted':r=>r.status===202});
  const timing = response.headers['Server-Timing'];
  if (timing) {
    const accepted = response.headers['X-Accept-To-Handler'];
    if (accepted !== undefined) acceptToHandler.add(Number(accepted));
    for (const entry of timing.split(', ')) {
      const [name, ms] = entry.split(';dur=');
      const index = phases.indexOf(name);
      // Approximate boundaries only on a shared clock. k6 excludes connection setup.
      if (name === 'handler' && response.headers['X-Submit-Ready']) {
        const tail = returned - Number(response.headers['X-Submit-Ready']);
        before.add(response.timings.duration - Number(ms) - tail);
        after.add(tail);
        receiving.add(response.timings.receiving);
      }
      if (index >= 0 && Number.isFinite(Number(ms))) trends[index].add(Number(ms));
    }
  }
  sleep(1);
}
