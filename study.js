const Study = (() => {
  const {valid, same, merge} = Progress
  const configurationKey = key + ':cloud'
  const setting = name => { try { return JSON.parse(localStorage.getItem(name)) } catch { return null } }
  const approved = c => /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(c?.url) &&
    /^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(c?.publishableKey)
  const config = approved(window.studyCloud) ? window.studyCloud : setting(configurationKey)
  const configured = approved(config)
  const authKey = configured ? key + ':session:' + config.url : ''
  const homeURL = location.origin + location.pathname
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(key + ':changes') : null
  let db, auth, user, lastView, pending = 0, running = false, failure = '', lastSync, reminder
  let dirty = false, storageFailed = false, recovery = false, switching = false
  const account = () => user?.id || ''
  const slot = () => account() ? authKey + ':' + account() : 'guest'
  const empty = () => ({current:blank(), base:blank(), rev:0})
  const clone = v => JSON.parse(JSON.stringify(v))

  function openDatabase() {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open(key + ':progress',1)
      request.onupgradeneeded = () => request.result.createObjectStore('profiles')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  // Every read-modify-write runs in a single IndexedDB transaction, including
  // writes from other tabs and local edits made while a network call is pending.
  function record(name, update) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction('profiles',update ? 'readwrite' : 'readonly')
      const store = tx.objectStore('profiles')
      const request = store.get(name)
      let row
      request.onsuccess = () => {
        row = request.result || empty()
        if (update) {
          update(row, !!request.result)
          store.put(row,name)
        }
      }
      tx.oncomplete = () => resolve(row)
      tx.onabort = () => reject(tx.error)
    })
  }
  function status() {
    if (storageFailed || offline) return '保存异常'
    if (!user) return '本机学习'
    if (!navigator.onLine) return '离线学习'
    if (failure) return '同步失败'
    if (pending || dirty) return '待同步'
    return running || !lastSync ? '同步中' : '已同步'
  }
  function badge() {
    const button = $('syncBadge')
    if (button) {
      button.textContent = status()
      button.dataset.state = failure || storageFailed || offline ? 'error' : status()==='已同步' ? 'ok' : ''
    }
    if ($('syncDetail')) {
      $('syncDetail').textContent = status() + ' · ' + (storageFailed ? '请先导出备份。' :
        failure || (!navigator.onLine ? '恢复联网并打开应用后会自动重试。' :
        lastSync ? '最近同步 ' + lastSync.toLocaleTimeString('zh-CN') : '正在核对学习进度。'))
    }
  }
  function show(row) {
    if (pending || storageFailed) return
    dirty = !same(row.current,row.base)
    if (!same(lastView,row.current) && (!$('pop').open || $('syncDetail'))) {
      const changedWeek = page === 'home' && state.current !== row.current.current
      state = clone(row.current)
      lastView = row.current
      if (changedWeek) {
        w = state.current
        history.replaceState(null,'','#home/'+w)
      }
      render()
      const stats = $('pop').querySelector('.study-summary')
      if (stats) stats.outerHTML = summary()
    }
    badge()
  }
  async function refresh() {
    if (!db || switching) return
    const name = slot()
    const row = await record(name)
    if (name === slot()) show(row)
  }
  function storageError() {
    storageFailed = offline = true
    toast('本机保存失败，请立即导出备份')
    badge()
  }
  function save() {
    const local = clone(state)
    if (!db) {
      try { localStorage.setItem(key, JSON.stringify(local)); offline=false; return true }
      catch { storageError(); return false }
    }
    const name = slot(), before = lastView
    pending++
    lastView = local
    badge()
    record(name, row => {
      row.current = same(row.current,before) ? local : merge(before,local,row.current)
      if (name === 'guest') row.migrated = []
    }).then(row => {
      pending--
      channel?.postMessage(name)
      if (name !== slot()) return
      show(row)
      if (user) schedule()
    }).catch(() => {pending--;storageError()})
    return true
  }
  function schedule(delay=600) {
    clearTimeout(reminder)
    if (user && navigator.onLine) reminder=setTimeout(sync,delay)
    badge()
  }
  async function sync() {
    if (!user || running || switching || storageFailed || !navigator.onLine) return
    const name = slot(), owner = account()
    running = true
    failure = ''
    badge()
    try {
      for (let attempt=0;attempt<5;attempt++) {
        const sent = await record(name)
        const {data:{session},error} = await auth.getSession()
        if (slot() !== name || switching) return
        if (error || session?.user?.id !== owner) throw Error('session')
        const writing = !same(sent.current,sent.base)
        const res = await fetch(config.url + '/rest/v1/rpc/sync_study',{
          method:'POST',cache:'no-store',signal:AbortSignal.timeout(15000),
          headers:{'Content-Type':'application/json',apikey:config.publishableKey,
                   Authorization:'Bearer ' + session.access_token},
          body:JSON.stringify({expected:sent.rev,payload:writing ? sent.current : null})
        })
        if (!res.ok) throw Error(res.status===401?'session':res.status===404?'schema':'network')
        const result = await res.json()
        if (name !== slot() || switching) return
        const remote = result.revision === 0 && result.document === null ? blank() : result.document
        if (!Number.isSafeInteger(result.revision) || !valid(remote) || result.revision < sent.rev)
          throw Error('invalid')
        const row = await record(name, current => {
          if (current.rev >= result.revision) return
          // A successful write already includes sent.current. Only newer edits
          // should be applied on top of it. Stale writes use the common base.
          const base = result.saved ? sent.current : current.base
          current.current = same(current.current,base) ? remote : merge(base,current.current,remote)
          current.base = remote
          current.rev = result.revision
        })
        if (name !== slot()) return
        if (row.rev !== sent.rev) channel?.postMessage(name)
        show(row)
        if (same(row.current,row.base)) {
          lastSync = new Date()
          return
        }
      }
      throw Error('busy')
    } catch (e) {
      if (name === slot()) failure = ({
        session:'登录已失效，请重新登录。未同步的记录保留在此设备。',
        schema:'云端尚未建表，请先运行 schema.sql。',
        invalid:'云端数据格式或版本异常，已停止覆盖。请导出备份。',
        busy:'其他设备也在保存，稍后会自动重试。'
      })[e.message] || '请检查网络和项目设置。改动保留在本机，稍后自动重试。'
    } finally {
      running = false
      badge()
      if (dirty && !failure) schedule()
    }
  }

  const action = (label,fn,style='secondary') => btn(label,'Study.'+fn+'()',style).replace('<button ', '<button type="button" ')
  function summary() {
    const tasks=all()
    return `<div class="study-summary"><p>${esc(user?.email || '本机学习')} · ${week(state.current)}</p>
      <div class="row">${[[done(tasks)+'/'+tasks.length,'完成任务'],[marked(tasks).length,'待复习'],
        [state.notes.length,'项目记录'],[Object.values(state.audit).filter(Boolean).length+'/32','验收通过']]
        .map(([n,t])=>`<div><b>${n}</b><small>${t}</small></div>`).join('')}</div></div>`
  }
  async function panel() {
    menu(false)
    const manage = btn('导入或导出备份','dataPanel()','link')
    if (!user) {
      const option = !auth ? !db || location.protocol==='file:' || !isSecureContext ?
        '<p>请通过 HTTPS 网站并允许浏览器存储来使用同步。本机学习可继续使用。</p>' :
        `<p>云同步尚未连接。已有自己的 Supabase 项目时，可在这里设置。仅在本机学习无需配置。</p>${action('设置云同步','setup')}` :
        `<p>登录后可在多台设备上接着学。首次使用请注册研习室账号。本机进度单独保留，经你确认后才会合并。</p>
        <div class="study-actions">${action('登录账号','login','primary')}${action('注册账号','register')}</div>
        ${!approved(window.studyCloud) ? action('更改项目','setup','link') : ''}`
      modal('个人学习中心',summary()+option+`<div class="study-actions">${manage}</div>`)
      return
    }
    const owner = account()
    const guest = await record('guest')
    if (owner !== account()) return
    const hasGuest = !same(guest.current,blank()) && !guest.migrated?.includes(owner)
    modal('个人学习中心',summary()+`<p id="syncDetail" role="status"></p>
      <div class="study-actions">${action('立即同步','sync','primary')}${manage}</div>
      ${hasGuest?`<h3>发现本机进度</h3><p>本机有 ${Object.keys(guest.current.done).length} 项已完成任务、${guest.current.notes.length} 条记录。确认后合并到上方账号并上传，保留本机副本。</p>${action('合并本机进度','migrate')}`:''}
      <p>改动先存到这台设备，联网时自动同步。同时修改的笔记会保留冲突副本。请勿在公用设备上保存私人资料。</p>
      <div class="study-actions">${action('修改密码','password','link')}${action('退出登录','logout')}</div>`)
    badge()
  }
  async function migrate() {
    const owner = account()
    const guest = await record('guest')
    if (!owner || account() !== owner || guest.migrated?.includes(owner)) return
    try {
      const name=slot()
      // Save the account snapshot and the migration marker atomically.
      const row=await new Promise((resolve,reject)=>{
        const tx=db.transaction('profiles','readwrite')
        const store=tx.objectStore('profiles')
        const accountRequest=store.get(name), guestRequest=store.get('guest')
        let next
        guestRequest.onsuccess=()=>{
          const local=guestRequest.result
          next=accountRequest.result || empty()
          if (!same(local.current,guest.current) || local.migrated?.includes(owner)) return
          next.current=merge(blank(),local.current,next.current)
          local.migrated=[...(local.migrated||[]),owner]
          store.put(local,'guest')
          store.put(next,name)
        }
        tx.oncomplete=()=>resolve(next)
        tx.onabort=()=>reject(tx.error)
      })
      if (owner!==account()) return
      channel?.postMessage(name)
      closePop()
      show(row)
      go('home')
      toast('本机进度已合并')
      schedule(0)
    } catch {storageError()}
  }
  function setup() {
    modal('设置云同步',`<p>在自己的免费 Supabase 项目中运行 <a href="./schema.sql" target="_blank" rel="noopener">建表脚本</a>，再将认证设置中的 Site URL 设为 <strong>${esc(homeURL)}</strong>。每台设备使用同一个项目。</p>
      <form id="setupForm"><label>项目地址（Project URL）<input id="projectURL" type="url" required placeholder="https://项目编号.supabase.co" value="${esc(config?.url||'')}"></label>
      <label>公开密钥（Publishable key）<input id="publicKey" required autocomplete="off" placeholder="sb_publishable_…"></label>
      <p>只填写自己项目的公开密钥。请勿输入数据库密码或管理员密钥。配置仅保存在此浏览器。</p>
      <p id="accountMessage" role="alert"></p><button class="primary">保存并重新打开</button></form>`)
    $('setupForm').onsubmit=e=>{
      e.preventDefault()
      const c={url:$('projectURL').value.trim().replace(/\/$/,''),publishableKey:$('publicKey').value.trim()}
      if (!approved(c)) return message('请核对 Supabase 项目地址和 sb_publishable_ 开头的公开密钥。',true)
      localStorage.setItem(configurationKey,JSON.stringify(c))
      location.reload()
    }
  }
  function message(text,error=false) {
    const node = $('accountMessage')
    if (!node) return
    node.dataset.error = error
    node.textContent = text
  }
  function offerResend(email) {
    const button=document.createElement('button')
    button.type='button'
    button.className='link resend'
    button.textContent='重新发送验证邮件'
    $('accountMessage').after(button)
    $('email').addEventListener('input',()=>button.remove(),{once:true})
    button.onclick=async()=>{
      if (!navigator.onLine) return message('请联网后再试。',true)
      if ($('email').value.trim()!==email) return button.remove()
      button.disabled=true
      try {
        const {error}=await auth.resend({type:'signup',email,options:{emailRedirectTo:homeURL}})
        if(error)throw error
        if(!button.isConnected)return
        button.remove()
        message('已请求重发，请只打开最新邮件的链接。验证后回到这里重新登录。')
      }catch(e){
        if(!button.isConnected)return
        button.disabled=false
        message(e.status===429?'邮件发送次数已达限制，请稍后再试。':'发送失败，请检查网络后再试。',true)
      }
    }
  }
  function authForm(mode,prefill='') {
    const titles = {login:'登录账号',register:'注册账号',reset:'找回密码',password:'修改密码'}
    const login = mode === 'login'
    modal(titles[mode],`<form id="authForm">
      ${mode==='password'?'':'<label>邮箱<input id="email" autocomplete="email" type="email" required></label>'}
      ${mode==='reset'?'':`<label>${login?'密码':'新密码（至少 8 位）'}<input id="password" type="password" autocomplete="${login?'current':'new'}-password" minlength="${login?1:8}" required></label>`}
      <p>${mode==='reset'?'请在此浏览器打开重置邮件中的链接。':mode==='register'?'请为研习室单独设置密码，按邮件提示完成验证。':'账号仅用于同步个人学习进度。'}</p>
      <p id="accountMessage" role="alert"></p>
      <div class="study-actions"><button class="primary" id="submitAuth">${mode==='reset'?'发送重置邮件':titles[mode]}</button>
      ${login?action('忘记密码','reset','link'):action('返回','panel','link')}</div></form>`)
    if (login) $('email').value=prefill
    $('authForm').onsubmit = async event => {
      $('authForm').querySelector('button.link.resend')?.remove()
      event.preventDefault()
      if (!navigator.onLine) return message('请联网后再试。',true)
      const submit = $('submitAuth')
      submit.disabled=true
      const email=$('email')?.value.trim(), password=$('password')?.value
      message('正在连接…')
      try {
        const {data,error} = await ({
          login:()=>auth.signInWithPassword({email,password}),
          register:()=>auth.signUp({email,password,options:{emailRedirectTo:homeURL}}),
          reset:()=>auth.resetPasswordForEmail(email,{redirectTo:homeURL}),
          password:()=>auth.updateUser({password})
        })[mode]()
        if (error) throw error
        if ($('submitAuth')!==submit) return
        if (mode==='password') {closePop();toast('密码已更新');return}
        if (mode==='reset' || !data.session) {
          emailHelp(mode,email)
          return
        }
        await switchUser(data.session.user)
      } catch (e) {
        if ($('submitAuth')!==submit) return
        if (login && e.code==='email_not_confirmed') {
          message('邮箱尚未验证。请打开最新的验证邮件，点一次确认链接。若出现 localhost 无法访问，请关闭那个页面，回到这里再点一次「登录账号」。仍无法验证时再重发。',true)
          offerResend(email)
          return
        }
        message(({invalid_credentials:'邮箱或密码不正确。',weak_password:'请设置更强的密码。',
          same_password:'新密码须与当前密码不同。',user_already_exists:'此邮箱已注册，请直接登录。'})[e.code] ||
          (e.status===429?'请求频繁，请稍后重试。':'操作未完成，请检查网络、邮箱与项目设置。'),true)
      } finally {submit.disabled=false}
    }
  }
  function emailHelp(mode,email) {
    const reset = mode==='reset'
    modal('请查收邮件',`<p>如果邮箱符合条件，将收到${reset?'重置':'验证'}邮件。请在此浏览器打开链接，若未收到请检查垃圾邮件。</p>
      ${reset ? `<details><summary>重置链接跳到了 localhost？</summary>
        <p>仅在刚才发起重置的浏览器中操作。把跳转后以 http://localhost 开头的完整地址粘贴到下方，勿发给他人。研习室只向当前项目验证一次性授权码。</p>
        <form id="returnForm"><label>跳转后的地址<input type="url" id="returnURL" autocomplete="off" required></label>
        <p role="alert" id="accountMessage"></p><button class="primary">验证并修改密码</button></form></details>`
        : '<p>确认链接只点一次。若出现 localhost 无法连接或链接已失效，请先回到这里点「返回登录」，用原密码登录。无需重新注册。</p>'}
      <div class="study-actions">${action('返回登录','login')}</div>`)
    if (!reset) {
      $('pop').querySelector('.study-actions button').onclick=()=>authForm('login',email)
      return
    }
    $('returnForm').onsubmit=async e=>{
      e.preventDefault()
      const form=e.currentTarget
      try {
        const u=new URL($('returnURL').value)
        const code=u.searchParams.get('code')
        if (u.hostname!=='localhost' || !/^https?:$/.test(u.protocol) || !/^[a-zA-Z0-9_-]{16,160}$/.test(code||'')) throw Error()
        const flowId=u.searchParams.get('sb_flow_id')
        form.reset()
        message('正在验证…')
        const {error}=await auth.exchangeCodeForSession(code,flowId?{flowId}:undefined)
        if(error)throw error
      } catch {
        if (form.isConnected) message('请检查跳转地址，或重新申请重置邮件。',true)
      }
    }
  }
  async function logout() {
    if (pending || storageFailed) return modal('请先备份',`<p>本机仍有未保存的改动，请先导出备份。</p>${btn('导出备份','backup()','primary')}`)
    if (dirty || running) {
      modal('退出账号',`<p>可能还有未同步的改动。它们会留在本浏览器，下次登录同一账号时继续同步。</p>
        <div class="study-actions">${action('返回','panel')}${action('确认退出','signOut','primary')}</div>`)
    } else await signOut()
  }
  async function signOut() {
    const revoke = auth.signOut({scope:'local'}).catch(()=>{})
    await Promise.race([revoke,new Promise(resolve=>setTimeout(resolve,2000))])
    localStorage.removeItem(authKey)
    history.replaceState(null,'',homeURL)
    location.reload()
  }
  async function switchUser(next) {
    if (switching || account()===(next?.id||'')) return
    switching=true
    clearTimeout(reminder)
    closePop()
    user=next
    lastSync=null
    failure=''
    const row=await record(slot())
    state=clone(row.current)
    lastView=row.current
    dirty=!same(row.current,row.base)
    switching=false
    go('home')
    if (user) {
      schedule(0)
      if (!recovery) await panel()
    }
  }
  function connect() {
    auth = new StudyAuth.AuthClient({
      url:config.url+'/auth/v1',storageKey:authKey,headers:{apikey:config.publishableKey},
      flowType:'pkce',detectSessionInUrl:location.search.includes('code=')
    })
    auth.onAuthStateChange((event,session)=>{
      if (event==='PASSWORD_RECOVERY') recovery=true
      setTimeout(async()=>{
        if (event==='SIGNED_OUT') await switchUser(null)
        else if (session?.user) await switchUser(session.user)
        if (recovery && user) {
          recovery=false
          authForm('password')
        }
      },0)
    })
    window.addEventListener('storage',e=>{
      if (e.key===authKey && !e.newValue) switchUser(null)
    })
  }
  async function start() {
    const legacy=setting(key)
    const guest=valid(legacy)?legacy:blank()
    try {
      db=await openDatabase()
      const local=await record('guest',(row,exists)=>{if(!exists)row.current=guest})
      const canConnect = isSecureContext && location.protocol!=='file:' && typeof StudyAuth !== 'undefined'
      if (canConnect && configured) user=setting(authKey)?.user
      const row=user ? await record(slot()) : local
      lastView=row.current
      state=clone(row.current)
      dirty=!!user && !same(row.current,row.base)

    } catch {
      db=null
      user=null
      state=guest
      try { localStorage.getItem(key) } catch { offline=true }
    }
    if (db && configured && isSecureContext && location.protocol!=='file:' && typeof StudyAuth!=='undefined') {
      try { connect() } catch { auth=null;user=null;state=(await record('guest')).current;lastView=clone(state) }
    }
    const expired=[location.search,location.hash.slice(1)].some(part=>
      new URLSearchParams(part).get('error_code')==='otp_expired')
    if(expired)history.replaceState(null,'',homeURL)
    w=state.current
    route()
    if(expired && auth && !user) {
      authForm('login')
      message('链接已使用或已过期。邮箱可能已验证，请先用原密码登录。若是重置密码，请重新申请重置邮件。',true)
    }
    if (legacy && !valid(legacy)) toast('旧记录格式异常，已保留原始数据')
    if (channel) channel.onmessage=e=>{if(e.data===slot())refresh()}
    $('pop').addEventListener('close',()=>{
      if (!$('pop').open) {
        $('pop').replaceChildren()
        refresh()
      }
    })
    addEventListener('offline',badge)
    addEventListener('online',()=>schedule(0))
    document.addEventListener('visibilitychange',()=>{
      if (!document.hidden) {refresh();schedule(0)}
    })
    setInterval(()=>{if(!document.hidden && user && navigator.onLine)sync()},45000)
    schedule(0)
  }
  return {start,save,account,badge,panel,setup,migrate,sync,logout,signOut,
    login:()=>authForm('login'),register:()=>authForm('register'),
    reset:()=>authForm('reset'),password:()=>authForm('password')}
})()
Study.start()
