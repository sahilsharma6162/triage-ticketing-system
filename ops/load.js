import http from 'k6/http';
import {check,sleep} from 'k6';
export const options={...( __ENV.BURST ? {vus:100,iterations:100}:{vus:10,duration:'10s'}),thresholds:{checks:['rate==1'],'http_req_duration{phase:submit}':['p(95)<200']}};
const base='http://127.0.0.1:3000/api';
export function setup(){
  const body=JSON.stringify({email:'load'+Date.now()+'@example.org',password:'isolated-test-only'});
  const params={headers:{'Content-Type':'application/json'}};
  http.post(base+'/auth/register',body,params);
  return http.post(base+'/auth/login',body,params).json('accessToken');
}
export default function(token){
  const response=http.post(base+'/tickets',JSON.stringify({title:'Billing request',description:'Please check the invoice for my account'}),{headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},tags:{phase:'submit'}});
  check(response,{'accepted':r=>r.status===202});
  sleep(1);
}
