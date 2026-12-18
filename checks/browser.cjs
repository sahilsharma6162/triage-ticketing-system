const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const base='http://127.0.0.1:3000';
async function register(page,email){
  const response=await page.goto(base);
  if(!response.ok() || !response.headers()['content-security-policy']?.includes("frame-ancestors 'none'"))
    throw Error('Dashboard security policy missing');
  await page.getByText('Create a customer account').click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(randomUUID());
  await page.getByRole('button',{name:'Register',exact:true}).click();
  await page.getByText('My tickets').waitFor();
}
async function run(){
  const browser=await chromium.launch();
  try{
    const customer=await browser.newPage({viewport:{width:390,height:844}});
    const agent=await browser.newPage();
    await agent.goto(base);
    const password=randomUUID();
    const staff=randomUUID()+'@example.org';
    const res=await agent.request.post(base+'/api/auth/register',{data:{email:staff,password}});
    if(res.status()!==201)throw Error('Agent registration failed');
    execFileSync('docker',['compose','exec','-T','db','psql','-U','postgres','-d','ticket_triage','-c',"UPDATE users SET role='agent' WHERE email='"+staff+"'"]);
    await agent.getByLabel('Email').fill(staff);
    await agent.getByLabel('Password').fill(password);
    await agent.getByRole('button',{name:'Continue'}).click();
    await agent.getByText('Support queue').waitFor();
    await agent.getByText('Estimate incident priority').click();
    await agent.getByLabel('Customers affected').fill('17');
    await agent.getByLabel('Downtime (minutes)').fill('12');
    await agent.getByLabel('Error rate (%)').fill('3');
    for(const label of ['Payments affected','Security incident','Data loss']) await agent.getByLabel(label).selectOption('0');
    await agent.getByRole('button',{name:'Estimate priority'}).click();
    await agent.getByText(/Suggested priority/).waitFor();
    await agent.getByText('Estimate incident priority').click();
    await register(customer,randomUUID()+'@example.org');
    await customer.getByLabel('Subject').fill('Duplicate invoice');
    await customer.getByLabel('Description').fill('Please refund the second card payment.');
    await customer.getByText('Submit ticket').click();
    await customer.getByText('Duplicate invoice').waitFor();
    await agent.getByRole('button',{name:'Older'}).click();
    await agent.getByText('Page 2',{exact:true}).waitFor();
    await agent.getByPlaceholder('Search all tickets').fill('Duplicate invoice');
    const ticket=agent.locator('article').filter({hasText:'Duplicate invoice'});
    await ticket.getByText('Review classification').click({timeout:15000});
    await ticket.getByLabel('Correct category').selectOption('Billing & Payments');
    await ticket.getByLabel('Correct urgency').selectOption('high');
    await ticket.getByText('Confirm review').click();
    await ticket.getByText('human reviewed').waitFor();
    await ticket.getByLabel('Status',{exact:true}).selectOption('in_progress');
    await ticket.getByRole('button',{name:'Update'}).click();
    await customer.getByText('in progress').waitFor({timeout:15000});
    await ticket.getByText('Agent activity').click();
    await ticket.getByText(/Reviewed · Billing/).waitFor();
    await ticket.getByText(/Status · in progress/).waitFor();
    if(await customer.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) throw Error('Mobile overflow');
    await customer.getByLabel('Subject').fill('Missing parcel');
    await customer.getByLabel('Description').fill('My invoice was paid but the package never arrived.');
    await customer.getByText('Submit ticket').click();
    const shipment=customer.locator('article').filter({hasText:'Missing parcel'});
    await shipment.getByText('manual review').waitFor({timeout:15000});
    await shipment.getByText(/Shipping & Delivery/).waitFor();
    await agent.screenshot({path:'desk.png'});
    await customer.screenshot({path:'mobile.png'});
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
