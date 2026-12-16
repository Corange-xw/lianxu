(function(root){'use strict';
  const T = globalThis.LianxuT;
 const Y=root.LianxuSync,S=root.LianxuStorage,P=root.LianxuPolicy,C=root.LianxuCore;
 const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const LOCAL='corange.lianxu.sync-local.v1',UNDO='corange.lianxu.before-sync.v1';
 const button=(name,action,extra='')=>'<button type="button" class="button small" data-sync="'+action+'" '+extra+'>'+name+'</button>';
 async function create(ctx){
  let prefs;try{prefs=JSON.parse(await S.load(LOCAL)||'null');}catch(_){}if(!prefs||!prefs.deviceId)prefs={deviceId:Y.id(),name:root.LianxuAndroid?(/Mobile/.test(navigator.userAgent)?T('手机'):T('平板')):T('电脑'),enabled:false};
  let info=null,status=T('各自离线保存'),working=false,starting=null,queue=[],lastHello=new Map(),peers=new Map(),timer=null,changeTimer=null,undoAvailable=!!await S.load(UNDO);const calls=new Map();let transfer=null;const servedImages=new Map();
  const pendingPeers = new Set();
  const state=()=>ctx.getState(),busy=()=>!!(state().session||state().groupRun||state().groupReservation),nativeAvailable=()=>!!(root.LianxuAndroid&&root.LianxuAndroid.syncCommand||root.chrome&&root.chrome.webview);
  const meta=()=>state().syncMeta||null;
  function own(m){m.deviceId=prefs.deviceId;m.deviceName=prefs.name;let max=m.serial||0;for(const row of Object.values(m.rows))for(const v of Object.keys(row.versions))if(v.startsWith(m.deviceId+':'))max=Math.max(max,Number(v.split(':')[1]));for(const v of Object.keys(m.ops))if(v.startsWith(m.deviceId+':'))max=Math.max(max,Number(v.split(':')[1]));m.serial=max;return m;}
  if(meta())try{Y.validate(meta());own(meta());}catch(error){await S.putRaw('corange.lianxu.sync-invalid.v1',JSON.stringify(state()));delete state().syncMeta;prefs.enabled=false;delete prefs.secret;delete prefs.targetDatasetId;status=T('同步数据检查失败，已暂停同步；本机任务与国策保留。请重新建立资料库。');}
  let preferenceWrite = Promise.resolve();
  function savePrefs() {
   const snapshot = JSON.stringify(prefs);
   const write = preferenceWrite.then(() => S.putRaw(LOCAL,snapshot));
   preferenceWrite = write.catch(() => {});
   return write;
  }
  await savePrefs();
  function native(action,data={}){return new Promise((resolve,reject)=>{if(!nativeAvailable())return reject(new Error(T('局域网连接需要安卓或Windows程序；网页版可使用文件同步')));const id=Y.id();const timeout=setTimeout(()=>{calls.delete(id);reject(new Error(T('连接超时，请确认另一台已打开软件且配对码相同')));},35000);calls.set(id,{resolve,reject,timeout,request:data});const raw=JSON.stringify({action,id,...data});if(root.LianxuAndroid&&root.LianxuAndroid.syncCommand)root.LianxuAndroid.syncCommand(raw);else root.chrome.webview.postMessage({type:'sync-native',...JSON.parse(raw)});});}
  const tokens=new WeakMap(),views=new WeakMap(),availableImages=new Set();
  const scopeName=value=>value==='all'?'all':'core';
  function wire(scope='core',m=meta()){if(!m)return null;if(scope==='all')return m;const cached=views.get(m);if(cached&&cached.serial===m.serial&&cached.name===m.deviceName)return cached.data;const data=Y.scoped(m,'core');views.set(m,{serial:m.serial,name:m.deviceName,data});return data;}
  function mergedEntry(entry){const m=Y.merge(localFor(entry.data.datasetId),entry.data);if(!meta()&&entry.scope!=='all')Y.keepLocalGallery(m,state());return m;}
  const networkReady = () => !info || !Array.isArray(info.addresses) || info.addresses.length > 0;
  const livePeer = peer => networkReady() && (peer.manual || Date.now() - peer.seen < 25000);
  const sameEndpoint = (a,b) => !!a && a.host === b.host && a.port === b.port && a.epoch === b.epoch;
  function rememberPeer(value, restored = false) {
   if (!value || value.deviceId === prefs.deviceId || !/^[a-f0-9]{32}$/.test(value.deviceId || '') ||
       !/^[a-f0-9]{32}$/.test(value.epoch || '') || !Number.isInteger(value.port) || value.port < 1 || value.port > 65535 ||
       typeof value.host !== 'string' || !/^\d{1,3}(\.\d{1,3}){3}$/.test(value.host)) return null;
   const old = peers.get(value.deviceId);
   const peer = {
    deviceId:value.deviceId, name:String(value.name || T('已配对设备')).slice(0,40), host:value.host, port:value.port, epoch:value.epoch,
    seen:restored ? 0 : Date.now(), manual:!!(value.manual || old?.manual), verified:!!(value.verified || (sameEndpoint(old,value) && old.verified))
   };
   peers.set(peer.deviceId,peer);
   if (value.verified && !restored && prefs.targetDatasetId) {
    if (prefs.savedPeers?.datasetId !== prefs.targetDatasetId || !prefs.savedPeers.devices) prefs.savedPeers={datasetId:prefs.targetDatasetId,devices:{}};
    const saved = prefs.savedPeers.devices[peer.deviceId];
    if (!sameEndpoint(saved,peer) || saved.name !== peer.name) {
     prefs.savedPeers.devices[peer.deviceId]={deviceId:peer.deviceId,name:peer.name,host:peer.host,port:peer.port,epoch:peer.epoch};
     savePrefs().catch(() => {});
    }
   }
   return peer;
  }
  function inLocalSubnet(host) {
   const ipv4 = ip => {
    if (typeof ip !== 'string' || !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return NaN;
    const octets = ip.split('.').map(Number);
    return octets.some(n => n > 255) ? NaN : octets.reduce((number, octet) => number*256+octet, 0);
   };
   const address = ipv4(host);
   return (Array.isArray(info?.subnets) ? info.subnets : []).some(subnet => {
    if (!Number.isInteger(subnet.prefix) || subnet.prefix < 1 || subnet.prefix > 32) return false;
    const size = 2 ** (32 - subnet.prefix);
    return Math.floor(ipv4(subnet.ip)/size) === Math.floor(address/size);
   });
  }
  function drainPeers() {
   if (working || starting || transfer || !prefs.enabled || prefs.auto === false || document.hidden || !networkReady()) return;
   for (const id of pendingPeers) {
    pendingPeers.delete(id);
    const peer = peers.get(id);
    if (!peer || !livePeer(peer)) continue;
    lastHello.set(id, Date.now());
    synchronize(peer).finally(drainPeers);
    return;
   }
  }
  function queuePeer(peer, refresh = false) {
   if (Array.isArray(info?.subnets) && !inLocalSubnet(peer.host)) return;
   if (refresh) lastHello.delete(peer.deviceId);
   if (livePeer(peer) && (!lastHello.has(peer.deviceId) || Date.now() - lastHello.get(peer.deviceId) >= 12000)) pendingPeers.add(peer.deviceId);
   drainPeers();
  }
  const serviceKey = value => value && JSON.stringify([value.port,value.epoch,value.networkRevision,[...(value.addresses||[])].sort()]);
  function updateService(value) {
   if (value?.datasetId && value.datasetId !== prefs.targetDatasetId) return;
   const changed = serviceKey(info) !== serviceKey(value);
   info = value;
   if (!changed) { repaint(); return; }
   lastHello.clear();
   pendingPeers.clear();
   for (const [id, peer] of peers) if (!peer.verified && !peer.manual) peers.delete(id);
   if (prefs.savedPeers?.datasetId === prefs.targetDatasetId) {
    for (const endpoint of Object.values(prefs.savedPeers.devices || {})) {
     if (endpoint && !peers.has(endpoint.deviceId) && inLocalSubnet(endpoint.host)) rememberPeer({...endpoint,manual:true,verified:true},true);
    }
   }
   setStatus(networkReady() ? T('等待发现设备 · 支持手机热点和 USB 网卡') : T('等待连接局域网'));
   wakeTransfer();
   for (const peer of peers.values()) queuePeer(peer);
  }
  const text=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value;};
  function repaint(){text(document.getElementById('sync-status'),status+(busy()?T(' · 当前任务结算后再合并'):''));const q=document.getElementById('sync-queue');if(q&&q.dataset.pending!==String(queue.length)){q.dataset.pending=String(queue.length);q.textContent=queue.length?T`有 ${queue.length} 份待确认内容 `:'';if(queue.length){const b=document.createElement('button');b.type='button';b.className='button small';b.dataset.sync='pending';b.textContent=T('查看并合并');q.append(b);}}const header=document.querySelector('.header-actions');if(header){let b=header.querySelector('.header-sync');if(queue.length){if(!b){b=document.createElement('button');b.className='link-button header-sync';b.dataset.sync='pending';header.prepend(b);}text(b,T`同步 ${queue.length}`);}else if(b)b.remove();}const list=document.getElementById('sync-peers');if(list){const html=[...peers.values()].filter(livePeer).map(p=>'<div class="sync-peer"><span>'+esc(p.name)+'<small>'+esc((Date.now()-p.seen>=25000?T('上次地址 '):'')+p.host+':'+p.port)+'</small></span>'+button(T('同步'),'peer','data-peer="'+esc(p.deviceId)+'"')+'</div>').join('')||(prefs.secret?T('<p class="small-muted">等待发现已配对设备</p>'):'');if(list._syncHtml!==html){list.innerHTML=html;list._syncHtml=html;}}if(transfer)updateTransfer(transfer);else if(document.querySelectorAll)for(const box of document.querySelectorAll('[data-sync-progress]'))box.hidden=true;text(document.getElementById('sync-address'),info&&(info.addresses||[]).length?T`本机连接地址：${info.addresses.map(ip=>ip+':'+info.port).join(' / ')}`:'');}
  function setStatus(text){status=text;repaint();}
  function token(m=meta(),scope='core'){if(!m)return '';let cached=tokens.get(m);if(!cached||cached.serial!==m.serial){cached={serial:m.serial};tokens.set(m,cached);}if(cached[scope])return cached[scope];const data=wire(scope,m),value=C.checksum({rows:Object.keys(data.rows).sort().map(k=>[k,Object.keys(data.rows[k].versions).sort()]),ops:Object.keys(data.ops).sort()});cached[scope]=value;return value;}
  function decode(code){try{const p=JSON.parse(atob(code.trim().replace(/^LXS1\./,'')));if(!/^[a-f0-9]{32}$/.test(p.d)||!/^[a-f0-9]{64}$/.test(p.k))throw 0;return p;}catch(_){throw new Error(T('配对码无效，请复制完整的LXS1开头内容'));}}
  function invitation(){if(!meta()||!prefs.secret)return '';return 'LXS1.'+btoa(JSON.stringify({d:meta().datasetId,k:prefs.secret}));}
  async function start() {
   if (!prefs.enabled || !prefs.secret || !prefs.targetDatasetId) return false;
   if (starting) return starting;
   starting = (async () => {
    try {
     updateService(await native('start',{config:{datasetId:prefs.targetDatasetId,deviceId:prefs.deviceId,name:prefs.name,secret:prefs.secret}}));
     return true;
    } catch (error) { info=null;setStatus(error.message);return false; }
    finally { starting=null; }
   })();
   return starting;
  }
  function progressHTML(cancel=true){return T`<div class="sync-transfer" data-sync-progress hidden role="status" aria-live="polite"><strong data-sync-progress-title></strong><progress data-sync-progress-bar max="100" aria-label="同步进度"></progress><span data-sync-progress-detail></span><small>日常仅补齐国策缺图；手动同步图库才检查全部图片。传输时请保持两端前台。</small>${cancel?button(T('取消本次同步'),'cancel-transfer'):''}</div>`;}
  function updateTransfer(job,patch={}){if(transfer!==job)return;Object.assign(job,patch);if(job.stage==='saving'&&job.dialog&&job.dialog.querySelectorAll&&!job.lockedButtons){job.lockedButtons=[...job.dialog.querySelectorAll('button[type="button"]')].map(b=>[b,b.disabled]);for(const [b]of job.lockedButtons)b.disabled=true;}if(!document.querySelectorAll)return;for(const box of document.querySelectorAll('[data-sync-progress]')){box.hidden=false;const title=box.querySelector('[data-sync-progress-title]'),detail=box.querySelector('[data-sync-progress-detail]'),bar=box.querySelector('[data-sync-progress-bar]');if(title)title.textContent=job.title;if(detail)detail.textContent=job.detail;if(bar){if(job.stage==='checking')bar.removeAttribute('value');else bar.value=Math.min(100,job.total?100*(job.done+(job.partial||0))/job.total:job.stage==='saving'?100:0);}}}
  function checkTransfer(job){if(job.cancelled){const error=new Error(T('已取消本次同步；已收到的图片保留，再次确认可继续'));error.code='SYNC_CANCELLED';throw error;}}
  function cancelTransfer(){if(!transfer)return;if(transfer.stage==='saving'){ctx.toast(T('正在保存完整记录，请稍候'));return;}transfer.cancelled=true;if(transfer.wake)transfer.wake();setStatus(T('已取消本次同步；已收到的图片保留，再次确认可继续'));}
  const dialog=document.getElementById('dialog');if(dialog)dialog.addEventListener('cancel',e=>{if(transfer&&transfer.stage==='saving')e.preventDefault();});if(dialog)dialog.addEventListener('close',()=>{if(transfer&&transfer.dialog===dialog&&!transfer.finished)cancelTransfer();});
  function wakeTransfer(peer=null){if(transfer&&transfer.wake&&(!peer||!transfer.peer||transfer.peer.deviceId===peer.deviceId||transfer.peer.host===peer.host))transfer.wake();}
  function resumeDiscovery() {
   if (document.hidden) return;
   wakeTransfer();
   repaint();
   for (const peer of peers.values()) queuePeer(peer);
  }
  root.addEventListener('focus', resumeDiscovery);
  root.addEventListener('online', resumeDiscovery);
  document.addEventListener('visibilitychange', resumeDiscovery);
  async function call(peer,method,args={}){const latest=peer.deviceId&&peers.get(peer.deviceId)||peer;const result=await native('request',{host:latest.host,port:latest.port,epoch:latest.epoch||'',body:JSON.stringify({method,args,self:info?{deviceId:prefs.deviceId,name:prefs.name,port:info.port,epoch:info.epoch}:null})});if(result&&result.error){const error=new Error(T.native(result.error));error.code=result.code||'SYNC_ERROR';throw error;}return result;}
  function transient(error){return ['PEER_PAUSED','PEER_DISCONNECTED','UNREACHABLE','CONNECTION_TIMEOUT','CONNECTION_LOST','LOCAL_PAUSED'].includes(error.code)||/离开前台|连接中断|连接已更新|连接失败|连接超时|连接被|未响应|connection.*(?:closed|refused|reset)|timed out|disconnected|left the foreground|did not respond|closed the connection|was renewed/i.test(error.message);}
  async function transferCall(job,peer,args){let tries=0;while(true){checkTransfer(job);try{const wasWaiting=job.offlineSince,part=await call(peer,'image',args);job.offlineSince=0;if(wasWaiting)setStatus(T('连接已恢复，正在继续接收图片…'));checkTransfer(job);return part;}catch(error){checkTransfer(job);if(!transient(error))throw error;if(!job.offlineSince)job.offlineSince=Date.now();if(Date.now()-job.offlineSince>300000)throw new Error(T('等待手机恢复已超过5分钟；已收到图片保留，手机回到链序后可再次确认继续'));updateTransfer(job,{stage:'waiting',title:T('等待来源设备回到链序…'),detail:T`已接收 ${job.done} / ${job.total} 张图片；连接恢复后自动继续，无需重新配对。`});setStatus(T('同步已暂停，等待来源设备回到链序前台'));await new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);if(job.wake===finish)job.wake=null;resolve();};const timer=setTimeout(finish,Math.min(10000,1000*Math.pow(2,Math.min(tries++,3))));job.wake=finish;});checkTransfer(job);}}}
  async function filesFor(candidate,supplied=[],peer=null,job){const wanted=job.scope==='all'?P.mediaIds(candidate):Y.policyMediaIds(candidate),provided=new Map(supplied.map(f=>[f.id,f])),missing=[];job.total=wanted.length;let scanned=0;for(const id of wanted){checkTransfer(job);if(job.scope!=='all'&&availableImages.has(id)){job.done++;}else try{await S.getMedia(id);availableImages.add(id);job.done++;}catch(_){missing.push(id);}updateTransfer(job,{stage:'checking',title:job.scope==='all'?T('正在核对完整图库…'):T('正在核对国策引用的图片…'),detail:T`已检查 ${++scanned} / ${wanted.length} 张图片`});}
   for(const id of missing){checkTransfer(job);let f=provided.get(id);const description=candidate.policyMedia.find(m=>m.id===id);updateTransfer(job,{stage:'receiving',partial:0,title:T('正在接收图库图片…'),detail:T`已接收 ${job.done} / ${job.total} 张 · ${String(description&&description.name||T('图片')).slice(0,70)}`});if(!f&&peer){if(!description)throw new Error(T('图片描述缺失'));const chunks=[];let offset=0;do{const part=await transferCall(job,peer,{id,offset});if(typeof part.chunk!=='string'||part.chunk.length>196608||!Number.isInteger(part.total)||part.total<1||part.total>9*1024*1024)throw new Error(T('图片传输格式无效'));if(part.chunk.length===0&&offset<part.total)throw new Error(T('图片传输未完成'));chunks.push(part.chunk);offset+=part.chunk.length;updateTransfer(job,{stage:'receiving',title:T('正在接收图库图片…'),partial:Math.min(1,offset/part.total),detail:T`已接收 ${job.done} / ${job.total} 张 · 当前图片 ${Math.min(100,Math.floor(100*offset/part.total))}%`});if(offset>=part.total)break;}while(true);f={...description,data:chunks.join('')};if(/^img-[a-f0-9]{64}$/.test(id))f.digest=id.slice(4);}
    checkTransfer(job);if(!f)throw new Error(T('同步包缺少图片，请在来源设备重新导出包含图片的包'));await S.importMedia([f]);availableImages.add(id);job.done++;updateTransfer(job,{partial:0,detail:T`已接收 ${job.done} / ${job.total} 张图片`});
   }
  }
  async function imageData(id){if(servedImages.has(id))return servedImages.get(id);const pending=S.getMedia(id).then(f=>S.readDataURL(f.blob));servedImages.set(id,pending);while(servedImages.size>2)servedImages.delete(servedImages.keys().next().value);try{return await pending;}catch(error){if(servedImages.get(id)===pending)servedImages.delete(id);throw error;}}
  function localFor(dataset){const m=meta()?Y.copy(meta()):Y.fresh(prefs.name);own(m);if(!m.datasetId)m.datasetId=dataset;return m;}
  async function apply(m,files,peer,scope='core'){if(busy())throw new Error(T('请先结算本机任务、预约和排程，同步内容已保留待处理'));if(transfer)throw new Error(T('正在接收同步内容，请稍候'));const job={peer,scope,dialog:document.querySelector('dialog[open]'),stage:'checking',title:T('正在准备同步…'),detail:scope==='all'?T('手动核对完整图库，完成后再保存。'):T('只核对国策引用的图片，未使用的图库不会扫描。'),done:0,total:0,partial:0,cancelled:false};transfer=job;updateTransfer(job);try{if(root.requestAnimationFrame)await new Promise(resolve=>root.requestAnimationFrame(()=>root.requestAnimationFrame(resolve)));checkTransfer(job);const next=Y.materialize(m,state());await filesFor(next,files,peer,job);checkTransfer(job);updateTransfer(job,{stage:'saving',title:T('正在保存链条、国策和记录…'),detail:T('图片已接收完成，请稍候。'),partial:0,done:job.total});await S.putRaw(UNDO,JSON.stringify(state()));checkTransfer(job);undoAvailable=true;next.syncMeta=own(m);await ctx.replace(next);job.finished=true;setStatus(T`同步完成 · ${new Date().toLocaleTimeString(T.locale)}`);if(peer)call(peer,'received',{datasetId:m.datasetId}).catch(()=>{});}catch(error){if(error.code!=='SYNC_CANCELLED')setStatus(T`同步未完成，原记录保留：${error.message}`);throw error;}finally{job.finished=true;if(job.lockedButtons)for(const [b,disabled]of job.lockedButtons)b.disabled=disabled;if(job.wake)job.wake();if(transfer===job)transfer=null;repaint();}}
  const deviceOf = version => version.id.split(':', 1)[0];
  function conflictSignature(conflicts) {
   return JSON.stringify(conflicts.map(conflict => [conflict.key, conflict.versions.map(v => v.id).sort()]).sort());
  }
  async function review(entry) {
   if (busy()) {
    setStatus(T('收到变化，待本机任务结算'));
    ctx.toast(T('请先结算本机任务、预约和排程'));
    return;
   }
   const preview = mergedEntry(entry);
   const conflicts = Y.conflicts(preview);
   const signature = conflictSignature(conflicts);
   const summary = Y.summary(wire(entry.scope, preview));
   const first = !meta();
   const devices = new Map();
   const choicesByDevice = conflicts.map(conflict => {
    const latest = new Map();
    for (const version of conflict.versions) {
     const device = deviceOf(version), previous = latest.get(device);
     const serial = Number(version.id.split(':')[1]);
     if (!previous || version.at > previous.at || (version.at === previous.at && serial > Number(previous.id.split(':')[1]))) latest.set(device,version);
     if (!devices.has(device)) devices.set(device, String(version.device || T('设备')).slice(0,40));
    }
    return latest;
   });
   const names = [...devices.values()];
   const bulk = conflicts.length ? T`<div class="sync-preference"><strong>按设备批量选择</strong><div class="sync-preference-actions">${[...devices].map(([id,name]) => button(T`以${esc(name)}为主${names.filter(n => n === name).length > 1 ? ' · '+id.slice(-4) : ''}`, 'prefer-device', 'data-device="'+id+'"')).join('')}</div><p class="small-muted" data-choice-status role="status">批量选择后可逐项调整，再确认合并。</p></div>` : '';
   const rows = conflicts.map((conflict,index) => T`<label class="field sync-conflict-row"><span>${esc(conflict.title)}</span><select name="choice${index}" required><option value="">选择保留版本</option>${conflict.versions.map(version => '<option value="'+version.id+'">'+esc(version.device)+' · '+new Date(version.at).toLocaleString(T.locale)+' · '+esc(version.value === null ? T('删除此项') : String(version.value.rule || version.value.title || version.value.name || T('修改内容')).slice(0,70))+'</option>').join('')}</select></label>`).join('');
   const note = first ? T('<p class="small-muted">首次加入前会保存本机副本。</p>') : '';
   const totals = T`<p class="sync-review-count">${summary.chains} 条链 · ${summary.policies} 个国策 · ${summary.records} 条记录${conflicts.length?T` · ${conflicts.length} 项冲突`:''}</p>`;
   ctx.form(first?T('首次加入资料库'):conflicts.length?T('处理同步冲突'):T('合并同步内容'), note+totals+bulk+rows+progressHTML(false), T('确认合并'), async data => {
    const candidate = mergedEntry(entry);
    if (conflictSignature(Y.conflicts(candidate)) !== signature) throw new Error(T('冲突内容已变化，请重新打开预览'));
    if (conflicts.length) Y.resolveMany(candidate, conflicts.map((conflict,index) => ({key:conflict.key,versionId:data['choice'+index]})));
    try { await apply(candidate,entry.files,entry.peer,entry.scope); }
    catch (error) { if (error.code === 'SYNC_CANCELLED') return; throw error; }
    queue = queue.filter(item => item !== entry);
    ctx.closeDialog();
    ctx.render();
   }, 'dialog');
   const form = document.getElementById('modal-form');
   form?.addEventListener('click', event => {
    const control = event.target.closest('[data-sync="prefer-device"]');
    if (!control) return;
    let picked = 0;
    for (const [index, choices] of choicesByDevice.entries()) {
     const version = choices.get(control.dataset.device);
     if (!version) continue;
     const select = form.elements['choice'+index];
     select.value = version.id;
     select.dispatchEvent(new Event('change', {bubbles:true}));
     picked++;
    }
    const remaining = conflicts.filter((_, index) => !form.elements['choice'+index].value).length;
    form.querySelector('[data-choice-status]').textContent = T`已选择 ${picked} 项${remaining?T` · 还有 ${remaining} 项待选`:T(' · 可确认合并')}`;
   });
  }
  async function receive(entry,automatic,allowApply=true){Y.validate(entry.data);entry.scope=scopeName(entry.scope);entry.data=wire(entry.scope,entry.data);if(meta()&&meta().datasetId!==entry.data.datasetId)throw new Error(T('这是另一份资料库，请先备份并在同步设置中退出当前资料库'));const m=mergedEntry(entry);if(meta()&&!entry.forceFiles&&token(m,entry.scope)===token(meta(),entry.scope))return {same:true};
   if(automatic&&allowApply&&meta()&&!busy()&&!Y.conflicts(m).length&&!document.querySelector('dialog[open]')){await apply(m,entry.files,entry.peer,entry.scope);ctx.render();return {applied:true};}
   const existing=queue.find(q=>q.scope===entry.scope&&token(q.data,q.scope)===token(entry.data,entry.scope));if(existing)entry=existing;else{if(queue.length>=8)throw new Error(T('待确认内容较多，请先处理后再同步'));queue.push(entry);if(automatic)ctx.toast(!meta()?T('收到资料库，请在设置里确认首次加入'):T('收到同步内容，待确认或结算后合并'));}repaint();if(!automatic)await review(entry);else setStatus(!meta()?T('发现手机资料库，请到设置确认首次加入'):busy()?T('收到变化，任务结算后再合并'):T('有冲突或待确认内容，请到设置处理'));return {pending:true};
  }
  async function synchronize(peer,force=false,scope='core'){
   if(working||transfer||!prefs.enabled||!force&&prefs.auto===false||document.hidden)return;working=true;
   try{setStatus((scope==='all'?T('正在手动同步完整图库 · '):T('正在连接 '))+peer.name);const hello=await call(peer,'hello',{scope});
    if(hello.self){const known=rememberPeer({...hello.self,host:peer.host,manual:peer.manual,verified:true});if(known)peer=known;}
    if(!hello.ready){if(meta()){const response=await call(peer,'offer',{data:wire(scope),scope});setStatus(response.busy?T('对方正在处理同步，请稍后重试'):T`已向 ${peer.name} 提供资料库，请在对方确认首次加入`);}else setStatus(T('等待手机提供资料库'));return;}
    if(scope==='all'||hello.token!==token(meta(),scope)){
     const remote=await call(peer,'pull',{scope});await receive({data:remote.data,files:[],peer,from:peer.name,scope,forceFiles:scope==='all'},true);
     if(meta()&&!queue.length){const response=await call(peer,'offer',{data:wire(scope),scope});if(response.pending||response.busy){setStatus(T('本机已合并，对方需确认或等待任务结算'));return;}}
    }setStatus(queue.length?T('有待确认内容，请到设置处理'):scope==='all'?T`已与 ${peer.name} 同步完整图库`:T`已与 ${peer.name} 对齐 · 未扫描完整图库`);
   }catch(e){setStatus(e.message);}finally{working=false;}
  }

  async function incoming(e){const r=e.body||{},peer=r.self?rememberPeer({...r.self,host:e.host,verified:true}):null;try{let result;if(r.method==='hello')result={ready:!!meta(),token:token(meta(),scopeName(r.args&&r.args.scope)),scope:scopeName(r.args&&r.args.scope),summary:meta()?Y.summary(wire(scopeName(r.args&&r.args.scope))):null,self:info?{deviceId:prefs.deviceId,name:prefs.name,port:info.port,epoch:info.epoch}:null};else if(r.method==='pull'){if(!meta())throw new Error(T('还未建立资料库'));result={data:wire(scopeName(r.args&&r.args.scope)),scope:scopeName(r.args&&r.args.scope)};}else if(r.method==='offer'){if(working||transfer)result={busy:true};else{working=true;try{result=await receive({data:r.args.data,files:[],peer,from:peer?peer.name:T('配对设备'),scope:scopeName(r.args.scope),forceFiles:r.args.scope==='all'},true,prefs.auto!==false);}finally{working=false;}}}else if(r.method==='image'){if(!meta())throw new Error(T('没有可提供的图片'));const id=r.args.id,offset=r.args.offset;const row=meta().rows['policyMedia/'+id];if(!row||!state().policyMedia.some(m=>m.id===id)||!Number.isInteger(offset)||offset<0)throw new Error(T('图片请求无效'));setStatus(T`正在向 ${peer?peer.name:T('另一端')} 发送图库图片，请保持链序前台`);const data=await imageData(id);result={total:data.length,chunk:data.slice(offset,offset+131072)};}else if(r.method==='received'){if(meta()&&r.args&&r.args.datasetId===meta().datasetId)setStatus(T`${peer?peer.name:T('另一端')} 已接收完成`);result={ok:true};}else throw new Error(T('未知同步请求'));await native('reply',{requestId:e.id,body:JSON.stringify(result)});}catch(error){native('reply',{requestId:e.id,body:JSON.stringify({error:error.message})}).catch(()=>{});}}
  function event(kind, value) {
   if (kind === 'response') {
    const pending = calls.get(value.id);
    if (!pending) return;
    calls.delete(value.id);
    clearTimeout(pending.timeout);
    if (!value.error && !(value.result&&value.result.error) && /^[a-f0-9]{32}$/.test(value.epoch||'') && pending.request?.host) {
     for (const peer of peers.values()) if (peer.host===pending.request.host && peer.port===pending.request.port) peer.epoch=value.epoch;
    }
    if (value.error) {
     const error=new Error(T.native(value.error));error.code=value.code||'SYNC_ERROR';pending.reject(error);
    } else pending.resolve(value.result);
   } else if (kind === 'service') updateService(value);
   else if (kind === 'peer') {
    if (value.datasetId !== prefs.targetDatasetId) return;
    const previous=peers.get(value.deviceId), peer=rememberPeer(value);
    if (!peer) return;
    wakeTransfer(peer);
    repaint();
    queuePeer(peer, !sameEndpoint(previous, peer));
   } else if (kind === 'request') incoming(value);
   else if (kind === 'status') setStatus(value.message||T('等待设备连接'));
  }
  root.addEventListener('lianxu-sync-native',e=>event(e.detail.kind,e.detail.value));if(root.chrome&&root.chrome.webview)root.chrome.webview.addEventListener('message',e=>{if(e.data&&e.data.type==='sync-native')event(e.data.kind,e.data.detail);});
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.multiple=true;input.hidden=true;input.id='sync-package-files';document.body.append(input);
  input.addEventListener('change',async()=>{try{
   if(!input.files.length)return;let merged=null,files=[],scope='core',forceFiles=false;
   for(const file of input.files){if(file.size>256*1024*1024)throw new Error(T('单个同步包超过256MB'));const p=JSON.parse(await file.text()),partScope=p.scope==='core'?'core':'all',incoming=wire(partScope,Y.parse(p));if(partScope==='all')scope='all';if(p.gallery===true)forceFiles=true;merged=merged?Y.merge(merged,incoming):Y.merge(localFor(incoming.datasetId),incoming);files.push(...(p.media||[]));}
   const result=await receive({data:merged,files,peer:null,from:T('文件同步包'),scope,forceFiles},false);if(result.same){setStatus(T('内容已是最新，无需重复合并'));ctx.toast(T('相同记录已跳过，不会重复累计'));}
  }catch(e){ctx.toast(e.message);}finally{input.value='';}});

  async function exportPackage(share,scope='core'){
   if(!meta())throw new Error(T('请先建立资料库'));if(busy())throw new Error(T('请先结算本机正在进行的任务和排程'));setStatus(scope==='all'?T('正在整理完整图库同步包…'):T('正在整理国策与任务同步包…'));
   const p=Y.packet(wire(scope));p.scope=scope;p.gallery=scope==='all';p.media=await S.exportMedia(scope==='all'?P.mediaIds(state()):Y.policyMediaIds(state()));const contents=JSON.stringify(p);if(new Blob([contents]).size>256*1024*1024)throw new Error(T('同步包超过256MB，请先整理图片'));
   const name=T`链序_${scope==='all'?T('完整图库同步包_'):T('同步包_')}${new Date().toISOString().replace(/[:.]/g,'-')}.lxsync.json`;if(share&&root.LianxuAndroid&&root.LianxuAndroid.syncCommand){await native('share',{name,contents});setStatus(T('已打开系统分享，请自行选择微信或QQ'));}else{ctx.download(name,contents);setStatus(T('已交给系统保存，可通过微信或QQ发送'));}
  }

  async function action(name,target){if(transfer&&!['cancel-transfer','pending'].includes(name)){ctx.toast(T('正在接收同步内容，请先等待完成或取消本次同步'));return;}if(name==='new-code'){if(!meta())throw new Error(T('请先建立资料库'));prefs.targetDatasetId=meta().datasetId;prefs.secret=Y.id()+Y.id();prefs.enabled=true;await savePrefs();await start();ctx.render();await action('code',target);}
   else if(name==='create'){if(busy())throw new Error(T('先结算当前任务'));if(meta())throw new Error(T('已有资料库'));const next=Y.copy(state());next.syncMeta=own(Y.seed(next,prefs.name));await ctx.replace(next);prefs.targetDatasetId=meta().datasetId;prefs.secret=Y.id()+Y.id();prefs.enabled=true;await savePrefs();await start();ctx.render();}
   else if(name==='join'){ctx.form(T('输入手机的配对码'),T('<p>在主要数据所在的手机先建立资料库并复制配对码，再粘贴到这里。首次收到内容会预览并备份后再合并。</p><label class="field"><span>配对码</span><textarea name="code" required rows="3" placeholder="LXS1.开头的完整内容"></textarea></label>'),T('加入连接'),async d=>{const p=decode(d.code);if(meta()&&meta().datasetId!==p.d)throw new Error(T('请先退出当前资料库，已有数据不会被删除'));prefs.targetDatasetId=p.d;prefs.secret=p.k;prefs.enabled=true;await savePrefs();await start();ctx.closeDialog();ctx.render();});}
   else if(name==='code'){const code=invitation();ctx.form(T('复制配对码'),T`<p>配对码相当于资料库钥匙，只提供给自己的设备；不要放入公共群聊。</p><label class="field"><span>完整配对码（可长按复制）</span><textarea name="code" rows="4" readonly>${esc(code)}</textarea></label>`,T('关闭'),()=>ctx.closeDialog(),'dialog');}
   else if(name==='toggle'){prefs.auto=!(prefs.enabled&&prefs.auto!==false);if(prefs.auto)prefs.enabled=true;await savePrefs();if(prefs.auto)await start();else setStatus(T('自动同步已暂停，可用一键同步手动合并'));ctx.render();}
   else if(name==='name'){ctx.form(T('本设备名称'),T`<label class="field"><span>设备名称</span><input name="name" value="${esc(prefs.name)}" maxlength="40" required></label>`,T('保存'),async d=>{prefs.name=d.name.trim();if(!prefs.name)throw new Error(T('请输入名称'));await savePrefs();if(meta())own(meta());if(prefs.enabled)await start();ctx.closeDialog();ctx.render();});}
   else if(name==='manual'){prefs.enabled=true;await savePrefs();if(!await start())return;ctx.form(T('手动连接设备'),T('<p>填写对方「连接与配对」中的本机连接地址。</p><label class="field"><span>局域网地址和端口</span><input name="address" placeholder="192.168.1.20:12345" required></label>'),T('连接'),async d=>{const match=/^((?:\d{1,3}\.){3}\d{1,3}):(\d{1,5})$/.exec(d.address.trim());if(!match||match[1].split('.').some(n=>Number(n)>255)||Number(match[2])<1||Number(match[2])>65535)throw new Error(T('请输入有效的IP:端口，例如192.168.8.1:45678'));const p={host:match[1],port:Number(match[2]),epoch:'',name:T('手动连接设备'),manual:true};ctx.closeDialog();await synchronize(p,true);});}
   else if(name==='peer'){const p=peers.get(target.dataset.peer);if(p)await synchronize(p,true);}
   else if(name==='sync'){prefs.enabled=true;await savePrefs();if(!await start())return;for(const p of peers.values())if(livePeer(p))await synchronize(p,true);if(!peers.size)setStatus(T('尚未发现设备，请连接手机热点或同一Wi-Fi，也可手动输入本机连接地址'));}
   else if(name==='gallery'){if(!prefs.secret)throw new Error(T('请先建立局域网配对；也可保存完整图库同步包后手动发送'));prefs.enabled=true;await savePrefs();if(!await start())return;let found=false;for(const p of peers.values())if(livePeer(p)){found=true;await synchronize(p,true,'all');}if(!found)setStatus(T('未发现已连接设备，也可以保存完整图库同步包后手动发送'));}
   else if(name==='export-gallery')await exportPackage(false,'all');
   else if(name==='export'||name==='share')await exportPackage(name==='share');
   else if(name==='import')input.click();
   else if(name==='cancel-transfer'){const current=transfer;cancelTransfer();if(current&&current.cancelled&&current.dialog&&current.dialog.open)ctx.closeDialog();}
   else if(name==='pending'){if(transfer){ctx.toast(T('正在接收同步内容，可在进度下方取消'));return;}if(queue.length)await review(queue[0]);}
   else if(name==='undo'){if(busy())throw new Error(T('先结算当前任务'));const raw=await S.load(UNDO);if(!raw)throw new Error(T('没有可撤销的同步'));ctx.form(T('撤销上次同步'),T('<p>恢复本机同步前的副本；不会删除其他设备的数据。将暂停局域网自动同步，避免立即再次合入。</p>'),T('恢复副本'),async()=>{prefs.enabled=false;await savePrefs();if(nativeAvailable())await native('stop');await ctx.replace(C.validateState(JSON.parse(raw),true));queue=[];ctx.closeDialog();ctx.render();});}
   else if(name==='leave'){if(busy())throw new Error(T('先结算当前任务'));ctx.form(T('退出同步资料库'),T('<p>本机内容全部保留。只解除同步身份和网络配对；以后可重新建立或加入资料库。</p>'),T('退出'),async()=>{prefs.enabled=false;delete prefs.secret;delete prefs.targetDatasetId;delete prefs.savedPeers;await savePrefs();if(nativeAvailable())await native('stop');const next=Y.copy(state());delete next.syncMeta;await ctx.replace(next);queue=[];peers.clear();pendingPeers.clear();lastHello.clear();info=null;ctx.closeDialog();ctx.render();});}
  }
  document.addEventListener('click',e=>{const target=e.target.closest('[data-sync]');if(target&&target.dataset.sync!=='prefer-device'){e.preventDefault();action(target.dataset.sync,target).catch(e=>ctx.toast(e.message));}});
  const openSettings = new Set();
  document.addEventListener('toggle', event => {
   const key = event.target.dataset?.syncSection;
   if (!key || !event.target.isConnected) return;
   if (event.target.open) openSettings.add(key);
   else openSettings.delete(key);
  }, true);
  function fold(key, title, content) {
   return '<details class="settings-fold option-fold" data-sync-section="'+key+'" '+(openSettings.has(key)?'open':'')+'><summary>'+title+'</summary><div class="settings-fold-content option-fold-body">'+content+'</div></details>';
  }
  function section() {
   const initialized = !!meta(), paired = !!prefs.secret, auto = paired && prefs.enabled && prefs.auto !== false;
   const primary = paired ? button(T('立即同步'),'sync','data-emphasis="primary"') : initialized ?
    button(T('建立配对'),'new-code','data-emphasis="primary"') : button(T('建立资料库'),'create','data-emphasis="primary"') + button(T('输入配对码'),'join');
   const connection = fold('connection',T('连接与配对'), '<div class="settings-buttons">'+button(T('设备改名'),'name')+
    (paired?button(T('查看配对码'),'code')+button(auto?T('暂停自动同步'):T('开启自动同步'),'toggle')+button(T('手动连接'),'manual'):'')+
    ((paired||initialized)?button(T('输入配对码'),'join'):'')+'</div><small id="sync-address"></small>');
   const packages = initialized ? fold('packages',T('同步包与图库'), '<div class="settings-buttons">'+button(T('发送同步包'),'share')+button(T('保存同步包'),'export')+button(T('同步完整图库'),'gallery')+button(T('保存完整图库包'),'export-gallery')+'</div>') : '';
   const history = initialized || undoAvailable ? fold('sync-history',T('同步恢复'), '<div class="settings-buttons">'+(undoAvailable?button(T('撤销上次同步'),'undo'):'')+(initialized?button(T('退出资料库'),'leave'):'')+'</div>') : '';
   return T`<section class="settings-section settings-compact sync-panel"><div class="section-line"><h2>设备同步</h2><span class="sync-mode">${auto?T('自动同步'):paired?T('手动同步'):T('未配对')}</span></div><div class="sync-device"><strong>${esc(prefs.name)}</strong><p id="sync-status" role="status">${esc(status)}</p></div><div id="sync-queue" class="sync-attention">${queue.length?T`有 ${queue.length} 份待确认内容 ${button(T('查看并合并'),'pending')}`:''}</div><div class="settings-buttons sync-primary">${primary}${button(T('接收同步包'),'import')}</div><div id="sync-peers"></div>${progressHTML()}${connection}${packages}${history}</section>`;
  }
  function record(next,before){if(!before.syncMeta)return;const m=next.syncMeta||Y.copy(before.syncMeta);m.deviceId=prefs.deviceId;m.deviceName=prefs.name;Y.capture(m,next,before);next.syncMeta=m;}
  function afterSaved(){clearTimeout(changeTimer);changeTimer=setTimeout(async()=>{if(!transfer&&prefs.auto!==false&&queue.length&&meta()&&!busy()&&!document.querySelector('dialog[open]')){try{const e=queue[0],m=mergedEntry(e);if(!Y.conflicts(m).length){await apply(m,e.files,e.peer,e.scope);queue=queue.filter(q=>q!==e);}}catch(e){setStatus(e.message);}}if(prefs.auto!==false)for(const peer of peers.values())queuePeer(peer,true);},1000);}
  function validateRestore(restored){if(restored.syncMeta){Y.validate(restored.syncMeta);own(restored.syncMeta);Y.capture(restored.syncMeta,restored,null);}}
  function reset(restored){validateRestore(restored);if(!restored.syncMeta||prefs.targetDatasetId!==restored.syncMeta.datasetId){prefs.enabled=false;delete prefs.secret;delete prefs.targetDatasetId;delete prefs.savedPeers;savePrefs().catch(()=>{});if(nativeAvailable())native('stop').catch(()=>{});}queue=[];peers.clear();pendingPeers.clear();lastHello.clear();availableImages.clear();}
  timer=setInterval(()=>{if(prefs.enabled)resumeDiscovery();},15000);
  setTimeout(()=>start(),0);return {section,record,afterSaved,reset,validateRestore,repaint,meta:()=>meta()};
 }
 root.LianxuSyncUI={create};
})(window);
