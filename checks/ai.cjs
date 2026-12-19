const {chromium}=require('playwright')
const {execFileSync}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:3100/?demo=synthetic'
const compose=(...args)=>execFileSync('docker',['compose','exec','-T',...args],{encoding:'utf8'}).trim()
const sql=query=>compose('db','psql','-U','postgres','-d','ticket_triage','-Atc',query)
async function register(page,agent=false){
  const email=randomUUID()+'@example.org',password=randomUUID()
  await page.goto(base)
  await page.getByText('Create a customer account').click()
  async function fill(){
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
  }
  await fill()
  await page.getByRole('button',{name:'Register',exact:true}).click()
  await page.getByText('My tickets').waitFor()
  if(agent){
    compose('api','node','scripts/create-staff.js',email,'agent')
    await page.reload()
    await fill()
    await page.getByText('Continue',{exact:true}).click()
    await page.getByText('Support queue').waitFor()
  }
  await page.getByText('Live updates').waitFor()
}
async function run(){
  const browser=await chromium.launch()
  try{
    const agent=await browser.newPage(),customer=await browser.newPage()
    await register(agent,true)
    await register(customer)
    for(const [subject,description,expected] of [
      ['Extra charge','My card was billed twice for this month.','distilbert|auto_routed'],
      ['Late parcel','I paid last week but my order is missing.','qwen-review|manual_review']
    ]){
      await customer.getByLabel('Subject').fill(subject)
      await customer.getByLabel('Description').fill(description)
      await customer.getByText('Submit ticket').click()
      const row=agent.locator('article').filter({hasText:subject})
      await row.waitFor({timeout:12000})
      await row.locator('.decision').filter({hasText:/auto routed|manual review/}).waitFor({timeout:100000})
      const result=sql("SELECT provider,routing_decision FROM tickets WHERE title='"+subject+"'")
      console.log(subject,result)
      assert.equal(result,expected)
    }
    await agent.getByRole('button',{name:'Review',exact:true}).click()
    await agent.getByText(/AI suggestion · Qwen3:4B/).waitFor()
    const category=agent.getByLabel('Correct category')
    const target=await category.inputValue()==='Shipping & Delivery'?'General Inquiry':'Shipping & Delivery'
    await category.selectOption(target)
    assert.equal(await category.inputValue(),target)
    await agent.getByText('Confirm review').click()
    await agent.getByRole('button',{name:/Undo/}).click()
    await agent.waitForTimeout(5500)
    assert.equal(sql('SELECT count(*) FROM reviews'),'0')
    assert.equal(await category.inputValue(),target)
    await agent.getByRole('button',{name:'Refresh',exact:true}).click()
    await agent.getByText(/AI suggestion · Qwen3:4B/).waitFor()
    assert.equal(await category.inputValue(),target)
    await agent.getByText('Confirm review').click()
    await customer.getByText('human reviewed').waitFor({timeout:15000})
    assert.equal(sql('SELECT corrected_category FROM reviews'),target)
    console.log('PASS cancellation, correction, feedback and customer update')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
