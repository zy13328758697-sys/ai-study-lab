const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const http=require('node:http')
const path=require('node:path')
const {blank}=require(process.cwd()+'/progress.js')
const legacy={...blank(),current:1,done:{'1-0':true},notes:[{id:'u123',w:1,kind:'成果',title:'测试成果',body:'旧笔记',date:'12月',ref:''}]}
let data={}, fail=false, delay=0
const errors=[]
const server=http.createServer((req,res)=>{
  let file=req.url.split('?')[0].replace(/^\/ai-study-lab\//,'')||'index.html'
  if(!/^[\w-]+[.](js|html|css|webmanifest|png)$/.test(file) && file!=='vendor/auth.js'){res.writeHead(404);res.end();return}
  const type={'.js':'text/javascript','.html':'text/html','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'}
  res.writeHead(200,{'content-type':type[path.extname(file)]||'text/plain'})
  res.end(file==='config.js'?'window.studyCloud = {}':fs.readFileSync(file))
})
const mock='https://abcdefghijklmnopqrst.supabase.co'
const key='study.ai.lab.v1:/ai-study-lab/'
let url
async function setup(browser,initial,phone=false) {
  const c=await browser.newContext({viewport:phone?{width:375,height:810}:{width:1300,height:850}})
  await c.route(mock+'/**',async route=>{
    const req=route.request(), p=new URL(req.url()).pathname
    const body=req.postDataJSON()||{}
    const reply=(json,status=200)=>route.fulfill({status,json,headers:{'Access-Control-Allow-Origin':'*'}})
    if(p==='/auth/v1/recover')return reply({})
    if(p==='/auth/v1/resend'){
      assert.equal(body.type,'signup')
      assert.equal(body.email,'pending@example.com')
      assert.ok(new URL(req.url()).searchParams.get('redirect_to').startsWith(url))
      return reply({})
    }
    if(p==='/auth/v1/signup')return reply({id:'c',email:body.email})
    if(p==='/auth/v1/token'){
      if(body.email==='pending@example.com')return reply({error_code:'email_not_confirmed',message:'Email not confirmed'},400)
      if(body.auth_code) {
        assert.ok(body.code_verifier)
        body.email='c@example.com'
      }
      const id=body.email.startsWith('b')?'b':'a'
      return reply({access_token:'test-'+id,refresh_token:'mock',token_type:'bearer',expires_in:3600,user:{id,email:body.email,role:'authenticated'}})
    }
    if(p==='/auth/v1/logout')return reply({})
    if(p.endsWith('/rpc/sync_study')){
      const id=req.headers().authorization.split('-').pop()
      assert.ok(['a','b'].includes(id))
      if(fail || !await c.pages()[0].evaluate(()=>navigator.onLine))return reply({},503)
      if(delay)await new Promise(r=>setTimeout(r,delay))
      let row=data[id]||{revision:0,document:null}
      let saved=!!body.payload && body.expected===row.revision
      if(saved)data[id]=row={revision:row.revision+1,document:body.payload}
      return reply({...row,saved})
    }
    console.log('unexpected endpoint',p)
    return reply({},400)
  })
  const page=await c.newPage()
  page.setDefaultTimeout(5500)
  page.on('pageerror',e=>{console.error(e);errors.push(e)})
  page.on('console',msg=>{if(msg.type()==='warning')console.log(msg.text().slice(0,120))})
  if(initial)await page.addInitScript(({legacy,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(legacy))},{legacy,key})
  await page.goto(url)
  await page.waitForSelector('#syncBadge')
  if(initial)assert.equal(await page.locator('input:checked').count(),1)
  await page.click('#syncBadge')
  await page.getByText('设置云同步',{exact:true}).click()
  await page.fill('#projectURL',mock)
  await page.fill('#publicKey','sb_publishable_test1111111111111')
  await Promise.all([page.waitForEvent('load'),page.click('#setupForm button')])
  return page
}
async function login(page,email='a@example.com') {
  await page.click('#syncBadge')
  await page.locator('#pop').getByRole('button',{name:'登录账号'}).click()
  await page.fill('#email',email)
  await page.fill('#password','test123456')
  await page.click('#submitAuth')
  await page.waitForSelector('#syncDetail')
}
async function synced(page) {
  await page.waitForFunction(()=>document.querySelector('#syncBadge')?.textContent==='已同步')
}
const close=p=>p.locator('#pop button[aria-label="关闭"]').click()
async function run(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port+'/ai-study-lab/'
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)})
  try {
    const pending=await setup(browser,false)
    await pending.goto(url+'?error_code=otp_expired#error=access_denied&error_code=otp_expired')
    await pending.getByText(/链接已使用或已过期/).waitFor()
    assert.equal(pending.url(),url)
    await pending.fill('#email','pending@example.com')
    await pending.fill('#password','test123456')
    await pending.click('#submitAuth')
    await pending.getByText(/邮箱尚未验证/).waitFor()
    await pending.getByText('重新发送验证邮件',{exact:true}).click()
    await pending.getByText(/已请求重发/).waitFor()
    await pending.context().close()
    console.log('PASS: expired link, retry and targeted resend')
    const recovery=await setup(browser,false)
    await recovery.click('#syncBadge')
    await recovery.getByRole('button',{name:'注册账号'}).click()
    await recovery.fill('#email','c@example.com')
    await recovery.fill('#password','test123456')
    await recovery.click('#submitAuth')
    await recovery.getByText('返回登录',{exact:true}).click()
    assert.equal(await recovery.inputValue('#email'),'c@example.com')
    assert.equal(await recovery.inputValue('#password'),'')
    await recovery.getByText('忘记密码',{exact:true}).click()
    await recovery.fill('#email','c@example.com')
    await recovery.click('#submitAuth')
    await recovery.click('summary')
    await recovery.fill('#returnURL','https://example.org/?code=12345678123456781234')
    await recovery.click('#returnForm button')
    await recovery.getByText(/请检查跳转地址/).waitFor()
    await recovery.fill('#returnURL','http://localhost:3000/?code=12345678123456781234')
    await recovery.click('#returnForm button')
    await recovery.waitForSelector('#authForm #password')
    await recovery.context().close()
    console.log('PASS: sign-up email guidance and password recovery callback')
    const a=await setup(browser,true)
    await login(a)
    await synced(a)
    assert.equal(data.a,undefined)
    await a.getByText('合并本机进度',{exact:true}).click()
    await a.waitForFunction(()=>!document.querySelector('dialog').open)
    await synced(a)
    assert.deepEqual(data.a.document,legacy)
    console.log('PASS: guest preserved, opt-in migration')
    const b=await setup(browser,false,true)
    await login(b)
    await synced(b)
    await close(b)
    await b.waitForFunction(()=>state.notes.length===1)
    assert.equal(await b.evaluate(()=>state.current),1)
    assert.ok(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await b.waitForFunction(()=>!!navigator.serviceWorker.controller)
    await b.context().setOffline(true)
    await b.reload({waitUntil:'domcontentloaded'})
    await b.waitForFunction(()=>document.querySelector('#syncBadge')?.innerText==='离线学习')
    await b.locator('.taskrow input').nth(1).click()
    await b.evaluate(()=>go('project'))
    await b.click('[aria-label="编辑记录"]')
    await b.fill('#body','手机离线')
    await b.getByText('保存记录',{exact:true}).click()
    await b.reload()
    await b.getByText('手机离线',{exact:true}).waitFor()
    console.log('PASS: 375px viewport, offline reload, persisted edits')
    await a.locator('.taskrow input').nth(2).click()
    await a.evaluate(()=>go('project'))
    await a.click('[aria-label="编辑记录"]')
    await a.fill('#body','电脑在线')
    await a.getByText('保存记录',{exact:true}).click()
    await synced(a)
    await b.context().setOffline(false)
    await synced(b)
    assert.deepEqual(Object.keys(data.a.document.done).sort(),['1-0','1-1','1-2'])
    assert.deepEqual(data.a.document.notes.map(n=>n.body).sort(),['手机离线','电脑在线'])
    await a.evaluate(()=>Study.sync())
    await a.getByText('手机离线',{exact:true}).waitFor()
    console.log('PASS: concurrent task updates, both versions of edits')
    fail=true
    await a.evaluate(()=>toggle('audit','w0-0'))
    await a.waitForFunction(()=>document.querySelector('#syncBadge').textContent==='同步失败')
    fail=false
    await a.evaluate(()=>Study.sync())
    await synced(a)
    assert.ok(data.a.document.audit['w0-0'])
    delay=500
    await a.evaluate(()=>toggle('marks','1-0'))
    const syncing=a.evaluate(()=>Study.sync())
    await new Promise(r=>setTimeout(r,200))
    await a.evaluate(()=>toggle('marks','1-1'))
    await syncing
    await synced(a)
    assert.ok(data.a.document.marks['1-1'] && data.a.document.marks['1-0'])
    delay=0
    console.log('PASS: service error retry, edits while syncing')
    await b.click('#syncBadge')
    await b.getByText('退出登录',{exact:true}).click()
    await b.waitForFunction(()=>document.querySelector('#syncBadge')?.textContent==='本机学习')
    await b.waitForLoadState('load')
    await login(b,'b@example.com')
    await synced(b)
    await close(b)
    assert.deepEqual(await b.evaluate(()=>state),blank())
    assert.equal(data.b,undefined)
    console.log('PASS: sign out and account isolation')
    assert.equal(errors.length,0)
  }catch(e){
    for(const c of browser.contexts())for(const p of c.pages()){
      console.log(await p.evaluate(()=>[location.href,document.querySelector('#syncBadge')?.innerText,document.querySelector('dialog')?.innerText,typeof state!=='undefined'?state:null]).catch(()=>{}))
    }
    throw e
  }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exit(1)})
