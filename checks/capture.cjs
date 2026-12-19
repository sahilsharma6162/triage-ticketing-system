const {chromium}=require('playwright')
const {execFileSync}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const fs=require('node:fs')
const url='http://127.0.0.1:3000/?demo=synthetic'
const stage=process.argv[2]
if(!['before','after'].includes(stage))throw Error('Specify before or after')
const folder='docs/screenshots/'+stage
fs.mkdirSync(folder,{recursive:true})
let failures=0
async function capture(page,name){
  const info=await page.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,headings:[...document.querySelectorAll('h1,h2')].slice(0,4).map(e=>e.innerText)}))
  console.log(name,info)
  if(info.content>info.width)failures++
  if(stage==='after'){
    await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'))
    const errors=await page.evaluate(async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]))
    console.log('AXE',name,JSON.stringify(errors))
    failures+=errors.length
  }
  await page.screenshot({path:folder+'/'+name+'.png'})
}
async function run(){
  const browser=await chromium.launch()
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}})
    await page.goto(url)
    await page.getByLabel('Email').waitFor()
    await capture(page,'landing')
    await page.getByText('Create a customer account').click()
    await capture(page,'register')
    const person={email:randomUUID()+'@example.org',password:randomUUID()}
    await page.getByLabel('Email').fill(person.email)
    await page.getByLabel('Password').fill(person.password)
    await page.getByRole('button',{name:'Register',exact:true}).click()
    await page.getByText('No tickets in this view.').waitFor()
    await capture(page,'customer')
    await page.route('**/api/tickets?*',r=>r.fulfill({status:503,body:'Offline'}))
    await page.getByLabel('Search',{exact:true}).fill('retry')
    await page.getByText('Try again').waitFor()
    await capture(page,'error')
    await page.unroute('**/api/tickets?*')
    await page.getByText('Try again').click()
    await page.getByText('No tickets in this view.').waitFor()
    await page.getByLabel('Subject').fill('Missing parcel')
    await page.getByLabel('Description').fill('My payment cleared but the package never arrived.')
    await page.getByText('Submit ticket').click()
    await page.getByText(/Shipping & Delivery/).first().waitFor()
    await page.setViewportSize({width:360,height:800})
    await capture(page,'mobile')
    execFileSync('docker',['compose','exec','-T','api','node','scripts/create-staff.js',person.email,'agent'])
    await page.setViewportSize({width:1440,height:960})
    await page.reload()
    await page.getByLabel('Email').fill(person.email)
    await page.getByLabel('Password').fill(person.password)
    await page.getByRole('button',{name:'Continue'}).click()
    await page.getByText('Support queue').waitFor()
    await page.getByText('Missing parcel').first().waitFor()
    await page.getByText('Live updates').waitFor()
    await capture(page,'queue')
    if(stage==='after'){
      const rows=page.locator('article .row')
      await rows.first().press('ArrowDown')
      if(!await rows.nth(1).evaluate(el=>document.activeElement===el))throw Error('Arrow navigation failed')
      await page.keyboard.press('Enter')
      await page.locator('article').nth(1).locator('.detail').waitFor()
      await page.keyboard.press('Escape')
      if(await page.locator('.detail').count())throw Error('Escape failed')
      await rows.first().press('Enter')
    }
    await page.getByText('Estimate incident priority').click()
    await capture(page,'advisor')
    await page.getByText('Estimate incident priority').click()
    await page.getByText('Review classification').first().click()
    await page.getByText('Agent activity').first().click()
    await capture(page,'review')
    await page.setViewportSize({width:360,height:800})
    await capture(page,'mobile-agent')
    if(stage==='after'){
      await page.getByRole('button',{name:'Dark mode'}).click()
      await page.getByRole('button',{name:'Review',exact:true}).click()
      await page.locator('.review[open]').waitFor()
      await capture(page,'focused')
      await page.getByText('Confirm review').click()
      await page.getByRole('button',{name:/Undo/}).click()
      await page.getByText('Review cancelled').waitFor()
      await page.getByText('Analytics',{exact:true}).click()
      await page.locator('.distribution').first().waitFor()
      await capture(page,'analytics-mobile')
      await page.setViewportSize({width:1440,height:960})
      await capture(page,'analytics')
      await require('./scores.cjs')(url,person)
      if(failures)throw Error('Accessibility or overflow failures '+failures)
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
