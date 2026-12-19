const {chromium}=require('playwright')
const puppeteer=require('puppeteer-core')
module.exports=async function scores(url,person){
  const {startFlow}=await import('lighthouse')
  const browser=await puppeteer.launch({executablePath:chromium.executablePath(),headless:true,args:process.env.GITHUB_ACTIONS==='true'?['--no-sandbox']:[]})
  try{
    const page=await browser.newPage()
    const flow=await startFlow(page,{configContext:{settingsOverrides:{formFactor:'desktop',screenEmulation:{disabled:true}}}})
    await flow.navigate(url,{name:'Landing'})
    await page.type('[name=email]',person.email)
    await page.type('[name=password]',person.password)
    await page.click('[data-slot=button]')
    await page.waitForSelector('article')
    await flow.snapshot({name:'Queue and detail'})
    for(const [index,selector,name] of [[2,'.review[open]','Review'],[3,'.distribution','Analytics']]){
      await page.click('.tabs button:nth-child('+index+')')
      await page.waitForSelector(selector)
      await flow.snapshot({name})
    }
    const result=await flow.createFlowResult()
    for(const {name,lhr} of result.steps){
      if(lhr.runtimeError)throw Error(lhr.runtimeError.message)
      console.log('AUDITS',name,lhr.categories.accessibility.auditRefs.filter(ref=>lhr.audits[ref.id]?.score===0).map(ref=>ref.id))
      console.log('LIGHTHOUSE',name,JSON.stringify(Object.fromEntries(Object.entries(lhr.categories).map(([k,v])=>[k,v.score]))))
    }
  }finally{await browser.close()}
}
