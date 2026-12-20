const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

async function run(){
  const browser=await chromium.launch()
  try{
    const page=await browser.newPage({offline:true})
    await page.goto(pathToFileURL('private-feedback/review.html').href)
    await page.locator('section button').first().waitFor()
    assert.equal(await page.locator('section button').count(),8)
    assert.equal(await page.locator('#next').isDisabled(),true)
    await page.goto(pathToFileURL('private-feedback/dummy.html').href)
    const expected={}
    for(let i=0;i<27;i++){
      assert.equal(await page.locator('h2').innerText(),'DUMMY '+i)
      const button=page.locator('section button').nth(i%8)
      expected['dummy-'+i]=await button.innerText()
      await button.click()
      if(i!==26)await page.locator('#next').click()
    }
    const [file]=await Promise.all([page.waitForEvent('download'),page.getByText('Save reviews.json').click()])
    assert.equal(file.suggestedFilename(),'reviews.json')
    const chunks=[]
    for await(const chunk of await file.createReadStream())chunks.push(chunk)
    assert.deepEqual(JSON.parse(Buffer.concat(chunks).toString()),expected)
    console.log('Blank form opened offline. DUMMY ONLY export verified.')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
