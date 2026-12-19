const {test}=require('node:test');
const assert=require('node:assert/strict');
process.env.ALLOWED_ORIGINS='https://desk.example.org';
const {accepts}=require('../auth/origins');
test('only exact origins or clients without Origin pass the browser policy',()=>{
  assert.equal(accepts(undefined),true);
  assert.equal(accepts('https://desk.example.org'),true);
  for(const origin of ['null','','http://desk.example.org','https://desk.example.org.invalid','https://desk.example.org:1234'])
    assert.equal(accepts(origin),false);
});
