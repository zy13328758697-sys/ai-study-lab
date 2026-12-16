(() => {
  let promptEvent, registration, ready=false, update=false, pending=true, switching=false;
  const local=location.protocol==='file:';
  const standalone=()=>matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const status=()=>local?'本地离线版':update?'有新版本':pending?'准备离线中':!ready?'离线未就绪':!navigator.onLine?'离线使用中':standalone()?'可离线使用':'安装与离线';
  window.updateBadge=()=>{
    const node=document.getElementById('pwaStatus');
    if(!node)return;
    node.textContent=status();
    node.classList.toggle('notready',!local&&!pending&&!ready);
    node.title='查看离线状态和安装说明';
  };
  window.installInfo=()=>{
    let stateText=local?'已从本地打开，可直接断网使用。安装到主屏幕需要访问发布后的 HTTPS 网站。':ready?'离线内容已就绪。关闭页面后即使断网，也能从原地址或应用图标再次进入。':pending?'正在准备离线资源，请保持联网。':'尚未确认所有文件都已缓存。请使用普通浏览模式，联网刷新后再试。';
    let install=local?'':standalone()?'<h3>正在独立窗口中使用</h3>':'<h3>安装到桌面或主屏幕</h3><p>电脑上用 Edge 或 Chrome 打开，点击地址栏中的安装图标，或在浏览器菜单中选择安装应用。iPhone 上用 Safari 打开，点分享，再选“添加到主屏幕”。安装后先联网打开一次，确认离线内容就绪。</p>';
    let action=update?btn('更新并重新打开','activateNew()','primary'):promptEvent&&!standalone()&&ready?btn('安装 AI 研习室','installNow()','primary'):(!ready&&!local)?btn('重新加载','location.reload()','primary'):'';
    modal('安装与离线使用','<p>'+stateText+'</p>'+install+'<h3>学习记录</h3><p>进度只保存在此浏览器或应用的数据中。首次迁移时，请从旧版“数据管理”导出备份，再到这里导入。清除网站数据前也请备份。</p><p>课程和记录可以离线使用。调用外部 AI 工具、查看新财报及更新应用需要联网。</p><div class="row">'+btn('数据管理','dataPanel()','secondary')+action+'</div>');
  };
  window.installNow=async()=>{
    if(!promptEvent)return;
    const e=promptEvent;promptEvent=null;closePop();
    try{await e.prompt();await e.userChoice}catch{toast('请使用浏览器菜单安装')}
    updateBadge();
  };
  window.activateNew=()=>{
    if(!registration?.waiting){location.reload();return}
    switching=true;registration.waiting.postMessage('activate-update');
  };
  addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;updateBadge()});
  addEventListener('appinstalled',()=>{promptEvent=null;updateBadge();toast('已安装 AI 研习室')});
  addEventListener('offline',updateBadge);
  addEventListener('online',()=>{updateBadge();registration?.update().catch(()=>{})});
  updateBadge();
  if(local||!('serviceWorker' in navigator)||!isSecureContext){pending=false;updateBadge();return}
  let watchdog=setTimeout(()=>{pending=false;updateBadge()},20000);
  async function inspect(){
    const worker=registration?.active;
    if(!worker)return;
    const channel=new MessageChannel();
    channel.port1.onmessage=e=>{
      clearTimeout(watchdog);
      ready=!!e.data.ready;pending=false;update=!!registration.waiting;
      updateBadge();channel.port1.close();
    };
    worker.postMessage('check-offline',[channel.port2]);
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(switching)location.reload();else inspect()});
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(async reg=>{
    registration=reg;
    reg.addEventListener('updatefound',()=>{
      const installing=reg.installing;
      installing?.addEventListener('statechange',()=>{
        if(installing.state==='installed'&&reg.active){update=true;updateBadge()}
      });
    });
    await navigator.serviceWorker.ready;
    await inspect();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)inspect()});
  }).catch(()=>{pending=false;updateBadge()});
})();
