const $=id=>document.getElementById(id), key='study.ai.lab.v1:'+location.pathname.replace(/index[.]html$/,''),nav={home:'学习仪表盘',road:'学习路线',task:'任务清单',prompt:'提示词库',project:'项目记录',review:'复习区',pass:'阶段验收'},roles=['ChatGPT','Codex'],blank=Progress.blank
let state=blank(),offline=false
let page='home',w=state.current,filter='全部',scope=-1,query='',opened='',timer
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const pad=n=>String(n).padStart(2,'0'),week=n=>'第 '+(n+1)+' 周',stage=n=>Math.floor(n/3),all=()=>weeks.flatMap((v,i)=>v[4].map((t,j)=>({w:i,id:i+'-'+j,t})).concat(state.custom.filter(t=>t.w===i))),items=i=>all().filter(a=>a.w===i),done=a=>a.filter(t=>state.done[t.id]).length,pct=a=>Math.round(done(a)*100/a.length),marked=a=>a.filter(t=>state.marks[t.id]),first=n=>items(n).find(t=>!state.done[t.id]),today=()=>new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'})
function toast(s){$('toast').textContent=s;$('toast').className='show';clearTimeout(timer);timer=setTimeout(()=>$('toast').className='',2400)}
function save(){return Study.save()}
function btn(label,action,cl='',title=''){return `<button class="${cl}" ${title?'title="'+title+'" aria-label="'+title+'"':''} onclick="${action}">${label}</button>`}
const ib=(name,fn,label,cl='')=>btn(icon(name,18),fn,'ib '+cl,label),bar=a=>`<div class="bar"><i style="width:${pct(a)}%"></i></div>`
function menu(v){document.body.classList.toggle('mobile',v)}
function go(p,n=state.current){$('pop').close();menu(false);if(location.hash==='#'+p+'/'+n)route();else location.hash=p+'/'+n}
function route(){let [p,n]=location.hash.slice(1).split('/');page=Object.hasOwn(nav,p)||p==='lesson'?p:'home';w=Number.isInteger(+n)&&weeks[+n]?+n:state.current;filter='全部';scope=-1;opened=query='';render();window.scrollTo(0,0)}
window.addEventListener('hashchange',route)
function render(){
let a=all(),v=weeks[w]
$('rail').innerHTML=`<div class="brand">${logo}AI 研习室${ib('x','menu(false)','关闭导航','mob')}</div><nav>${Object.entries(nav).map(([p,t],i)=>(i===0?'<small>学习空间</small>':i===3?'<small>实战工具</small>':'')+btn(icon(p)+t+(p==='review'&&marked(a).length?' <em>'+marked(a).length+'</em>':''),`go('${p}')`,(page==='lesson'?'road':page)===p?'active':'')).join('')}</nav><div class="foot">${btn(icon('help')+'使用指南','help()')}${btn(icon('data')+'数据管理','dataPanel()')}</div>`
$('top').innerHTML=`<div class="flex">${ib('menu','menu(true)','展开导航','mob')}<h1>${nav[page]||'每周实战'}</h1></div><div class="flex"> <button id="syncBadge" class="pwa-status" onclick="Study.panel()" aria-label="个人学习中心"></button><button class="pwa-status" id="pwaStatus" onclick="installInfo()">离线设置</button><span class="date">${icon('cal',17)}${today()}</span>${btn(icon('data',18),'dataPanel()','avatar','个人学习数据')}</div>`
$('view').innerHTML=(offline?'<p class="warning">当前浏览器无法保存，请及时导出备份。</p>':'')+({home,road,lesson,task,prompt:library,project,review,pass})[page]()
Study.badge();if(typeof window.updateBadge==='function')window.updateBadge();paint();document.title=(nav[page]||week(w)+' · '+v[0])+' | AI 研习室'
}
function home(){
let a=all(),b=items(w),v=weeks[w],k=stage(w),m=marked(a).length
return `<section class="hero"><canvas id="cover"></canvas><div class="herotext"><div class="flex meta"><b>第 ${pad(w+1)} 周</b><span>阶段${'一二三四'[k]} · ${stages[k][0]}</span></div><h2>${v[0]}</h2><p>${v[1]}</p>${btn(icon('play',16,true)+(done(b)===0?'开始学习':first(w)?'继续学习':'回顾本周'),`go('lesson',${w})`,'mint')}</div><div class="turn"><strong>${pad(w+1)} <span>/ 12</span></strong>${ib('left','change(-1)','上一周')}${ib('right','change(1)','下一周')}</div></section>
<div class="cols"><section class="card current"><div class="row"><h2>本周任务</h2>${btn('全部任务',`go('task',${w})`,'link')}</div><div class="taskbar">${bar(b)}<span>${done(b)} / ${b.length} 已完成</span></div>${b.map(t=>taskRow(t)).join('')}<div class="add">${btn(icon('plus',17)+'添加任务','addTask()','link')}</div></section>
<div class="stack"><section class="card"><div class="row"><h2>学习进度</h2>${btn('查看路线',`go('road')`,'link')}</div><div class="progress"><div class="ring" style="--pct:${pct(a)}%"><div><strong>${pct(a)}<small>%</small></strong><span>总进度</span></div></div><div class="legend">${['已完成','未完成','待复习'].map((x,i)=>btn(`<i></i>${x}<b>${[done(a),a.length-done(a),m][i]}</b>`,i===2?"go('review')":`showTasks('${x}')`)).join('')}</div></div></section>
<section class="card quick"><div class="row"><h2>本周提示词</h2>${btn('提示词库',`go('prompt')`,'link')}</div>${roles.map((r,i)=>`<div class="quickrow">${btn(`<span class="tool t${i}">${icon(i?'code':'spark')}</span><span>${i?'代码实现':'需求与设计'}<small>${r}</small></span>`,'showPrompt('+w+','+i+')')}${ib('copy','copyPrompt('+w+','+i+')','复制 '+r+' 提示词')}</div>`).join('')}</section></div></div>
<section class="card below"><div class="row"><h2>AI 投资研究助手</h2>${btn('项目记录',"go('project')",'link')}</div><p>从零基础到独立开发 AI 产品 · 12 周实战路线</p><div class="track">${weeks.map((v,i)=>btn(pad(i+1),`go('lesson',${i})`,(i===w?'selected ':'')+(first(i)?'':'passed'),week(i)+' · '+v[0])).join('')}</div></section>`}
function change(n){w=(w+n+12)%12;state.current=w;save();history.replaceState(null,'','#home/'+w);opened='';render()}
function taskRow(a,full=false){
let {id,t}=a,yes=!!state.done[id],mark=!!state.marks[id]
return `<div class="taskline ${yes?'done':''}"><div class="taskrow"><input type="checkbox" aria-label="完成${esc(t[0])}" ${yes?'checked':''} onchange="toggle('done','${id}')">${btn(esc(t[0]),`expandTask('${id}')`,'taskname')}<span class="duration">${icon('clock',15)}${t[1]} 分钟</span>${btn(icon('book',18,mark),`toggle('marks','${id}')`,'ib '+(mark?'marked':''),mark?'移出待复习':'标记待复习')}</div>${full||opened===id?`<div class="detail">${esc(t[2])}${id.startsWith('u')?btn('编辑任务',`addTask('${id}')`,'link'):''}${page==='review'||page==='task'?btn('查看本周实战',`go('lesson',${a.w})`,'link'):''}</div>`:''}</div>`}
function expandTask(id){opened=opened===id?'':id;render()}
function toggle(k,id){let b=state[k];if(b[id])delete b[id];else b[id]=true;save();render();if(k==='marks')toast(b[id]?'已加入复习区':'已移出复习区')}
function road(){return `<div class="intro"><h2>从零基础到独立开发 AI 产品</h2><p>用 12 周做出 AI 投资研究助手。选择任意一周，查看具体步骤、提示词与验收要求。</p></div>${stages.map(([name,title,desc],s)=>`<section class="card block"><div class="row"><h2>阶段${'一二三四'[s]} · ${name}</h2>${btn('阶段验收',`go('pass',${s*3})`,'link')}</div><p>${desc}</p>${weeks.map((v,i)=>stage(i)===s?btn(`<b>${week(i)}</b><span>${v[0]}${i===state.current?'<em>当前</em>':''}<small>${v[2]}</small></span>${bar(items(i))}<strong>${pct(items(i))}%</strong>${icon('right',16)}`,`go('lesson',${i})`,'roadrow'):'').join('')}</section>`).join('')}`}
function selector(fn,n,allow=true){return `<select aria-label="选择周次" onchange="${fn}">${allow?'<option value="-1">全部周次</option>':''}${weeks.map((v,i)=>`<option value="${i}" ${n===i?'selected':''}>${week(i)} · ${v[0]}</option>`).join('')}</select>`}
function lesson(){
let v=weeks[w],b=items(w)
return `<div class="row tools">${selector("go('lesson',+this.value)",w,false)}${w===state.current?'<em>当前学习周</em>':btn('设为当前周','chooseWeek()','primary')}</div><section class="card block intro"><h2>${v[0]}</h2><p>${v[1]}${v[3]}</p><strong>本周交付 · ${v[2]}　约 ${b.reduce((s,t)=>s+Number(t.t[1]),0)} 分钟</strong></section>
<section class="card block"><div class="row"><h2>实战步骤 · ${done(b)}/${b.length}</h2>${btn(icon('plus',16)+'添加任务','addTask()','link')}</div>${b.map(t=>taskRow(t,true)).join('')}</section><h2 class="sep">协作分工与提示词</h2><div class="pair">${promptCard(w,0)}${promptCard(w,1)}</div>
<section class="card block"><div class="row"><h2>本周验收 · ${v[2]}</h2>${btn('记录成果',`note('成果',${w})`,'link')}</div>${checks(v[5],'w'+w)}<div class="row end">${btn('写复盘',`note('复盘',${w})`,'secondary')}${w%3===2?btn('阶段验收',`go('pass',${w})`,'primary'):btn('学习下一周',`nextWeek(${w+1})`,'primary')}</div></section>`}
function chooseWeek(){state.current=w;save();render()}
function nextWeek(n){state.current=n;save();go('lesson',n)}
function checks(arr,pre){return arr.map((s,j)=>`<label class="criterion"><input type="checkbox" ${state.audit[pre+'-'+j]?'checked':''} onchange="toggle('audit','${pre}-${j}')">${s}</label>`).join('')}
function tabs(options){return `<div class="tabs">${options.map(t=>btn(t,`filter='${t}';render()`,filter===t?'chosen':'')).join('')}</div>`}
function group(rows,full=false){return weeks.map((v,i)=>{let b=rows.filter(t=>t.w===i);return b.length?`<section class="card block"><div class="row"><h3>${week(i)} · ${v[0]}</h3>${btn('本周实战',`go('lesson',${i})`,'link')}</div>${b.map(t=>taskRow(t,full)).join('')}</section>`:''}).join('')||empty('当前筛选下没有任务')}
function showTasks(t){history.pushState(null,'','#task/'+w);page='task';filter=t;scope=-1;render();window.scrollTo(0,0)}
function task(){let b=all().filter(t=>(scope<0||t.w===scope)&&(filter==='全部'||(filter==='待复习'?state.marks[t.id]:filter==='已完成'?state.done[t.id]:!state.done[t.id])))
return `<div class="row tools">${selector('scope=+this.value;render()',scope)}${btn(icon('plus',17)+'添加任务','addTask()','primary')}</div><div class="row tools">${tabs(['全部','未完成','已完成','待复习'])}<span>${b.length} 项</span></div>${group(b)}`}
function promptText(n,r){return '我正在从零开发中文 AI 投资研究助手。'+weeks[n][6+r]+(r?' 我是 Windows 初学者。说明改动文件、执行步骤、预期结果与出错时如何恢复。':' 请用中文和初学者能理解的例子说明。')}
function promptCard(n,r){return `<section class="card promptcard"><div class="row"><h3 class="flex"><span class="tool t${r}">${icon(r?'code':'spark')}</span>${roles[r]}</h3>${btn(icon('copy',16)+'复制提示词',`copyPrompt(${n},${r})`,'link')}</div><small>${r?'编写代码、运行测试与修复问题':'拆解需求、解释概念与设计测试'}</small><p>${promptText(n,r)}</p></section>`}
function showPrompt(n,r){modal(week(n)+' · '+weeks[n][0],promptCard(n,r))}
async function copyPrompt(n,r){let str=promptText(n,r);try{await navigator.clipboard.writeText(str);toast('已复制 '+roles[r]+' 提示词')}catch{modal('请手动复制提示词','<textarea id="manual" rows="9" readonly>'+esc(str)+'</textarea>');$('manual').select();if(document.execCommand('copy')){closePop();toast('提示词已复制')}}}
function library(){return `<div class="row tools">${selector('scope=+this.value;render()',scope)}<input class="search" placeholder="搜索主题或提示词" aria-label="搜索提示词" value="${esc(query)}" oninput="query=this.value;$('results').innerHTML=results()"></div>${tabs(['全部',...roles])}<div id="results">${results()}</div>`}
function results(){return weeks.map((v,n)=>{if(scope>=0&&scope!==n)return '';let html=roles.map((r,i)=>(filter==='全部'||filter===r)&&(r+v[0]+promptText(n,i)).toLowerCase().includes(query.trim().toLowerCase())?promptCard(n,i):'').join('');return html?`<h3 class="sep">${week(n)} · ${v[0]}</h3><div class="pair">${html}</div>`:''}).join('')||empty('没有匹配的提示词，请试试其他关键词。')}

function empty(t){return '<div class="card empty">'+t+'</div>'}
function records(list){return list.map(a=>`<section class="card block"><div class="row"><h3>${esc(a.title)}</h3>${ib('edit',`note('${a.kind}',${a.w},'${a.id}')`,'编辑记录')}</div><small>${week(a.w)} · ${a.kind} · ${esc(a.date)}</small><p class="pre">${esc(a.body)}</p>${a.ref?'<div class="ref">成果位置　'+esc(a.ref)+'</div>':''}</section>`).join('')||empty('暂无记录。完成一次实战后，把结果和下一步写在这里。')}
function project(){return `<div class="intro row"><div><h2>AI 投资研究助手</h2><p>按周保存成果、问题与版本变化。</p></div>${btn(icon('plus',17)+'新增记录',`note('成果',scope<0?w:scope)`,'primary')}</div><div class="row tools">${tabs(['全部','成果','问题','复盘'])}${selector('scope=+this.value;render()',scope)}</div>${records(state.notes.filter(a=>(scope<0||a.w===scope)&&(filter==='全部'||a.kind===filter)))}`}
function review(){let b=marked(all()).filter(t=>scope<0||scope===t.w);return `<div class="row tools">${selector('scope=+this.value;render()',scope)}${btn(icon('plus',17)+'写复盘',`note('复盘',scope<0?w:scope)`,'primary')}</div><h2>待复习 · ${b.length}</h2><p>在任务旁点书签加入复习。掌握后再次点击书签移出，完成状态保持不变。</p>${b.length?group(b,true):empty(btn('前往任务清单',"go('task')",'link'))}<h2 class="sep">复盘记录</h2>${records(state.notes.filter(a=>a.kind==='复盘'&&(scope<0||a.w===scope)))}`}
function pass(){let s=stage(w),v=stages[s],ns=[s*3,s*3+1,s*3+2],b=all().filter(t=>ns.includes(t.w)),status=ns.every(n=>weeks[n][5].every((t,j)=>state.audit['w'+n+'-'+j]))&&[0,1].every(j=>state.audit['s'+s+'-'+j])
return `<div class="tabs stagetabs">${stages.map((a,i)=>btn('阶段'+'一二三四'[i]+' · '+a[0],`go('pass',${3*i})`,i===s?'chosen':'')).join('')}</div><section class="card block intro"><div class="row"><h2>${v[1]}</h2><em>${status?'已通过':'待验收'}</em></div><p>${v[2]}完成下方 8 项自检后，本阶段标为已通过。</p><strong>实战任务 · ${done(b)} / ${b.length}</strong>${bar(b)}</section>${ns.map(n=>`<section class="card block"><div class="row"><h3>${week(n)} · ${weeks[n][2]}</h3>${btn('查看步骤',`go('lesson',${n})`,'link')}</div>${checks(weeks[n][5],'w'+n)}</section>`).join('')}<section class="card block"><h3>阶段演示</h3>${checks(v.slice(3),'s'+s)}<div class="row end">${btn('记录验收结果',`note('复盘',${ns[2]})`,'secondary')}${s===3?btn('查看项目记录',"go('project')",'primary'):btn('进入下一阶段',`nextWeek(${ns[2]+1})`,'primary')}</div></section>`}
function closePop(){$('pop').close()}
function modal(title,html){$('pop').innerHTML=`<div class="row"><h2>${title}</h2>${ib('x','closePop()','关闭')}</div>${html}`;if(!$('pop').open)$('pop').showModal()}
const uid=Progress.uid
function addTask(id){let old=state.custom.find(a=>a.id===id),n=old?.w??(scope<0?w:scope)
modal(old?'编辑任务':'添加任务',`<form id="form"><label>所属周次${selector('',n,false)}</label><label>任务名称<input id="title" required maxlength="90" placeholder="例如，核对报告期和币种" value="${esc(old?.t[0])}"></label><label>预计分钟数<input type="number" min="1" max="999" id="duration" value="${old?.t[1]||15}" required></label><label>操作说明<textarea rows="3" id="body" placeholder="如何操作？怎样算完成？">${esc(old?.t[2])}</textarea></label><div class="row">${old?'<button type="button" class="danger" id="delete">删除任务</button>':'<span></span>'}<button class="primary">保存任务</button></div></form>`)
$('form').onsubmit=e=>{e.preventDefault();let title=$('title').value.trim();if(!title)return $('title').focus();let t={w:+$('form').querySelector('select').value,id:id||uid(),t:[title,+$('duration').value,$('body').value.trim()||'按任务名称完成并记录结果。']};if(old)Object.assign(old,t);else state.custom.push(t);if(page==='task'){scope=t.w;filter='全部'}finish('任务已保存至'+week(t.w))}
if(old)$('delete').onclick=()=>removeRecord('custom',id)}
function removeRecord(k,id){modal('确认删除？',`<p>删除后无法撤销。</p><div class="row">${btn('取消','closePop()','secondary')}${btn('确认删除',`erase('${k}','${id}')`,'primary')}</div>`)}
function erase(k,id){state[k]=state[k].filter(a=>a.id!==id);delete state.done[id];delete state.marks[id];finish('已删除')}
function finish(msg){let ok=save();closePop();render();if(ok)toast(msg)}
function note(kind,n,id){
let old=state.notes.find(a=>a.id===id)
modal(old?'编辑记录':kind==='复盘'?'写复盘':'新增项目记录',`<form id="form"><label>关联周次${selector('',n,false)}</label><label>记录类型<select id="kind">${['成果','问题','复盘'].map(t=>'<option '+(t===kind?'selected':'')+'>'+t+'</option>').join('')}</select></label><label>标题<input id="title" maxlength="100" required value="${esc(old?.title??(weeks[n][2]+' · '+kind))}"></label><label>内容<textarea id="body" rows="6" required placeholder="${kind==='复盘'?'这周做成了什么？\n哪里还不熟悉？\n下次要验证什么？':'写下版本、测试结果、遇到的问题和下一步。'}">${esc(old?.body)}</textarea></label><label>成果位置（选填）<input id="ref" placeholder="文件路径或演示链接" value="${esc(old?.ref)}"></label><div class="row">${old?'<button type="button" class="danger" id="delete">删除记录</button>':'<span></span>'}<button class="primary">保存记录</button></div></form>`)
$('form').onsubmit=e=>{e.preventDefault();let a={id:id||uid(),w:+$('form').querySelector('select').value,kind:$('kind').value,title:$('title').value.trim(),body:$('body').value.trim(),ref:$('ref').value.trim(),date:new Date().toLocaleString('zh-CN')};if(!a.body||!a.title)return $(!a.title?'title':'body').focus();state.notes=[a,...state.notes.filter(t=>t.id!==id)];if(page==='project'||page==='review'){scope=-1;filter='全部'}finish('已保存到项目记录')}
if(old)$('delete').onclick=()=>removeRecord('notes',id)}
function help(){modal('使用指南',`<h3>从一张研究卡片开始</h3><p>点“开始学习”，按顺序完成操作。先复制 ChatGPT 提示词讨论需求，再把 Codex 提示词发到你的项目里。本站负责学习和记录，开发操作在对应工具中完成。</p><h3>跟踪进度</h3><p>勾选任务会更新总进度。书签可以独立标记待复习项。点击首页周次切换按钮会更新当前周，在学习路线中也能指定当前周。</p><h3>每三周做一次演示</h3><p>按实际结果勾选验收标准，在项目记录中保存成果。模拟数据只用于练习，请勿填写密钥、真实持仓或账户信息。</p>${btn('进入当前周',"go('lesson')",'primary')}`)}
function dataPanel(){modal('数据管理',`<p>${Study.account()?'正在管理登录账号的进度。导出的文件只含学习记录。':'正在管理本机进度。登录后可以选择将它合并到个人账号。'}</p><p>当前在${week(state.current)}，已完成 ${done(all())} 项任务，共有 ${state.notes.length} 条项目记录。</p><div class="row">${btn('导入备份',"$('restore').click()",'secondary')}${btn('导出备份','backup()','primary')}</div><p>${btn('个人学习中心','Study.panel()','link')}</p>`)}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));a.download='AI研习室-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
$('restore').onchange=async e=>{
  let f=e.target.files[0];if(!f)return;e.target.value=''
  const owner=Study.account()
  try{
    const b=JSON.parse(await f.text())
    if(!Progress.valid(b))throw Error()
    if(owner!==Study.account())return
    modal('恢复学习备份',`<p>备份中有 ${b.notes.length} 条记录和 ${b.custom.length} 个自定义任务。恢复将替换${owner?'此账号的记录，并同步到其他已登录设备':'本机的现有记录'}。建议先导出备份。</p><div class="row">${btn('取消','closePop()','secondary')}<button id="confirm" class="primary">确认恢复</button></div>`)
    $('confirm').onclick=()=>{if(owner!==Study.account())return;state=b;let ok=save();go('home');if(ok)toast('已恢复备份')}
  }catch{modal('无法读取备份','<p>请选择从本学习站导出的完整 JSON 文件。</p>')}
}
