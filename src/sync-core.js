(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.LianxuSync=factory(root.LianxuCore);})(typeof globalThis==='object'?globalThis:this,function(C){
 'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
 const collections=['chains','nodes','categories','events','policies','policyEvents','policyLibrary','policyRuns','policyLinks','policyAssociations','policyIcons','policyMedia'];
 const counts=['streak','best','total','cycle'],transient=new Set(['reserved','paused','resumed','group_reserved','group_started','group_stopped','reservation_instant']);
 const copy=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw new Error(m);};
 function id(){const b=new Uint8Array(16);if(typeof crypto==='object'&&crypto.getRandomValues)crypto.getRandomValues(b);else for(let i=0;i<16;i++)b[i]=Math.random()*256;return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');}
 function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
 function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&equal(a[k],b[k]));}
 function fresh(name){return {schema:1,deviceId:id(),deviceName:String(name||T('我的设备')).slice(0,40),datasetId:'',serial:0,rows:{},ops:{},bases:{},clocks:{},seenPackages:[],updatedAt:0};}
 function key(c,n){return c+'/'+n.id;}
 function statistics(n){const r={};if(n&&Number.isFinite(n.streak)){counts.forEach(k=>r[k]=n[k]);if(n.aux)r.aux=Object.fromEntries(counts.map(k=>[k,n.aux[k]]));}return r;}
 function project(c,n){if(!['chains','nodes','policies'].includes(c))return n;const v=copy(n);if(c==='chains'||c==='nodes'){counts.forEach(k=>delete v[k]);if(v.aux)counts.forEach(k=>delete v.aux[k]);if(v.aux&&!Object.keys(v.aux).length)delete v.aux;if(Array.isArray(v.rules))v.rules.forEach(r=>delete r.usageCount);}
  if(c==='policies'){delete v.currentDays;delete v.totalDays;delete v.lastDoneDay;if(v.kind==='group'){delete v.groupFailures;delete v.status;delete v.activatedAt;delete v.maintenanceSegments;delete v.maintenanceBase;delete v.maintenanceBaseLastDay;delete v.everActivated;}}
  return v;
 }
 function records(s){const rows={};for(const c of collections)for(const n of s[c]||[]){if(c==='events'&&transient.has(n.type))continue;rows[key(c,n)]={value:project(c,n),stats:statistics(n)};}
  for(const g of s.policies||[])if(g.kind==='group')for(const f of g.groupFailures||[])rows['$failures/'+g.id+'--'+f.originId]={value:{groupId:g.id,record:copy(f)},stats:{}};
  rows['$settings/policy']={value:Object.fromEntries(['mode','freezeEnabled','freezeRule','stableDays','internalDays','qualities'].map(k=>[k,copy(s.policySettings[k])])),stats:{}};return rows;
 }
 function ancestors(row,head,result=new Set()){if(result.has(head))return result;result.add(head);const v=row.versions[head];if(v)(v.parents||[]).forEach(p=>ancestors(row,p,result));return result;}
 function heads(row){const used=new Set();Object.values(row.versions).forEach(v=>(v.parents||[]).forEach(p=>used.add(p)));return Object.keys(row.versions).filter(k=>!used.has(k));}
 function version(m,row,value,now){const v={id:m.deviceId+':'+(++m.serial),parents:heads(row),at:now,device:m.deviceName,value:copy(value)};row.versions[v.id]=v;return v;}
 function choose(row){const h=heads(row);if(h.length===1)return row.versions[h[0]];return h.map(id=>row.versions[id]).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).pop();}
 function policyMediaIds(state){
  const ids=new Set(),collect=n=>{if(!n)return;(n.imageIds||[]).forEach(id=>ids.add(id));(n.versions||[]).forEach(v=>{if(v.data)(v.data.imageIds||[]).forEach(id=>ids.add(id));});};
  (state.policies||[]).forEach(collect);(state.policyLibrary||[]).forEach(e=>collect(e.node));return [...ids];
 }
 function scoped(m,scope='core'){
  if(scope==='all')return m;
  const rows={},wanted=new Set();
  for(const [k,row]of Object.entries(m.rows))if(!k.startsWith('policyMedia/')&&!k.startsWith('policyIcons/')){rows[k]=row;if(k.startsWith('policies/')||k.startsWith('policyLibrary/'))for(const h of heads(row)){const v=row.versions[h].value;if(v){const state=k.startsWith('policies/')?{policies:[v]}:{policyLibrary:[v]};policyMediaIds(state).forEach(id=>wanted.add(id));}}}
  for(const id of wanted){const k='policyMedia/'+id;if(m.rows[k])rows[k]=m.rows[k];}
  // Only labels for icons actually used by a policy accompany the core data.
  for(const [k,row]of Object.entries(m.rows))if(k.startsWith('policyIcons/')&&heads(row).some(h=>{const v=row.versions[h].value;return v&&wanted.has(v.mediaId);}))rows[k]=row;
  return {...m,rows};
 }
 function keepLocalGallery(m,state,now=Date.now()){
  for(const c of ['policyMedia','policyIcons'])for(const n of state[c]||[]){const k=key(c,n);if(!m.rows[k]){const row=m.rows[k]={versions:{}};version(m,row,n,now);}}
  return m;
 }
 function compact(m){for(const row of Object.values(m.rows)){const active=new Set(heads(row));for(const v of Object.values(row.versions))if(!active.has(v.id)){delete v.value;v.compacted=true;}}return m;}
 function counters(m,k,before,after,now){if(!m.bases[k])m.bases[k]=copy(after);if(!before)return;
  const changes={};for(const family of ['', 'aux']){const a=family?after.aux:after,b=family?before.aux:before;if(!a||!b)continue;const reset=(a.cycle>b.cycle&&a.streak===0)||a.cycle<b.cycle;for(const f of counts){if(a[f]===b[f]&&!(f==='streak'&&reset))continue;const path=(family?'aux.':'')+f;changes[path]={kind:f==='best'?(a[f]<b[f]?'set':'max'):a[f]<b[f]||f==='streak'&&reset?'set':'add',n:f==='best'||a[f]<b[f]||f==='streak'&&reset?a[f]:a[f]-b[f]};}}
  if(Object.keys(changes).length){const previous=Object.values(m.ops).filter(o=>o.key===k),used=new Set(previous.flatMap(o=>o.parents||[]));const o={id:m.deviceId+':'+(++m.serial),key:k,at:now,device:m.deviceName,parents:previous.filter(o=>!used.has(o.id)).map(o=>o.id),changes};m.ops[o.id]=o;}
 }
 function seed(state,name,now=Date.now()){const m=fresh(name);m.datasetId=id();m.policyBaseline={runNumber:state.policySettings.runNumber,runStartedAt:state.policySettings.runStartedAt,peak:state.policySettings.peak};capture(m,state,null,now);return m;}
 function capture(m,state,before,now=Date.now()){
  if(!m.datasetId)return m;const current=records(state),old=new Map();if(before)for(const c of ['chains','nodes'])for(const n of before[c]||[])old.set(key(c,n),statistics(n));
  for(const [k,r]of Object.entries(current)){let row=m.rows[k];if(!row){row=m.rows[k]={versions:{}};version(m,row,r.value,now);if(Object.keys(r.stats).length)m.bases[k]=copy(r.stats);}
   else if(heads(row).length===1&&!equal(choose(row).value,r.value))version(m,row,r.value,now);
   if(old.has(k)&&Object.keys(r.stats).length)counters(m,k,old.get(k),r.stats,now);
  }
  for(const [k,row]of Object.entries(m.rows))if(!current[k]&&heads(row).length===1&&choose(row).value!==null)version(m,row,null,now);
  for(const n of state.policies||[])if(n.kind==='group'&&!m.clocks['policies/'+n.id])m.clocks['policies/'+n.id]={fields:Object.fromEntries(['status','activatedAt','maintenanceSegments','maintenanceBase','maintenanceBaseLastDay','everActivated'].map(k=>[k,copy(n[k])])),known:(state.policyEvents||[]).filter(e=>e.nodeId===n.id).map(e=>e.id)};for(const n of [...state.chains,...state.nodes.filter(n=>n.nodeType==='group')])for(const r of n.rules||[]){const k='rules/'+n.id+'--'+r.id,old=before&&[...before.chains,...before.nodes].find(x=>x.id===n.id),rule=old&&(old.rules||[]).find(x=>x.id===r.id),after={total:r.usageCount||0};if(!m.bases[k])m.bases[k]=copy(after);if(rule)counters(m,k,{total:rule.usageCount||0},after,now);}m.updatedAt=now;return compact(m);
 }
 function validate(m){let scanned=0;const scan=(v,d)=>{need(++scanned<=2500000&&d<=100,T('同步数据过大或嵌套过深'));if(v&&typeof v==='object')for(const k of Object.keys(v)){need(!['__proto__','constructor','prototype'].includes(k),T('同步数据包含无效属性'));scan(v[k],d+1);}};scan(m,0);need(m&&m.schema===1&&typeof m.datasetId==='string'&&/^[a-f0-9]{32}$/.test(m.datasetId),T('不是有效的链序资料库'));need(m.rows&&m.ops&&m.bases&&m.clocks&&/^[a-f0-9]{32}$/.test(m.deviceId)&&Number.isSafeInteger(m.serial)&&m.serial>=0&&m.serial<1e12,T('同步数据不完整'));const allowed=new Set(collections.concat('$settings','$failures'));for(const k of Object.keys(m.rows)){const p=k.split('/');need(p.length===2&&allowed.has(p[0])&&/^[a-zA-Z0-9_-]{1,240}$/.test(p[1]),T('同步对象编号无效'));}need(Object.keys(m.rows).length<=160000&&Object.keys(m.ops).length<=160000,T('同步记录过多，请先整理备份'));
  const validId=/^[a-f0-9]{32}:\d+$/;let total=0;for(const [k,row]of Object.entries(m.rows)){need(typeof k==='string'&&k.length<300&&row&&row.versions,T('同步对象无效'));for(const [vid,v]of Object.entries(row.versions)){need(++total<=400000&&validId.test(vid)&&v.id===vid&&Array.isArray(v.parents)&&v.parents.length<=100&&v.parents.every(p=>validId.test(p))&&Number.isFinite(v.at),T('同步版本无效'));}const visit=new Set(),done=new Set();for(const start of Object.keys(row.versions)){const stack=[[start,false]];while(stack.length){const [x,exit]=stack.pop();if(done.has(x))continue;if(exit){visit.delete(x);done.add(x);continue;}need(!visit.has(x),T('同步版本不能循环'));const v=row.versions[x];need(v,T('同步版本缺少前置版本'));visit.add(x);stack.push([x,true]);for(let i=v.parents.length-1;i>=0;i--)stack.push([v.parents[i],false]);}}need(heads(row).every(h=>Object.prototype.hasOwnProperty.call(row.versions[h],'value')),T('同步包缺少当前内容'));}
  for(const [oid,o]of Object.entries(m.ops)){need(validId.test(oid)&&o.id===oid&&typeof o.key==='string'&&Array.isArray(o.parents)&&o.parents.every(p=>validId.test(p))&&Number.isFinite(o.at)&&o.changes,T('计数记录损坏'));for(const [path,x]of Object.entries(o.changes))need(/^(aux\.)?(streak|best|total|cycle)$/.test(path)&&['set','add','max'].includes(x.kind)&&Number.isInteger(x.n)&&x.n>=0&&x.n<=1e9,T('计数变化无效'));}
  return m;
 }
 function merge(local,incoming){validate(incoming);need(!local.datasetId||local.datasetId===incoming.datasetId,T('这是另一个资料库，请使用“加入资料库”预览后再初始化，不能直接覆盖'));const m=copy(local);m.datasetId=incoming.datasetId;
  for(const [k,row]of Object.entries(incoming.rows)){if(!m.rows[k])m.rows[k]={versions:{}};for(const [vid,v]of Object.entries(row.versions)){const old=m.rows[k].versions[vid];if(old){need(canonical({...old,value:undefined,compacted:undefined})===canonical({...v,value:undefined,compacted:undefined}),T('相同版本编号的内容不一致'));if(!old.compacted&&!v.compacted)need(canonical(old.value)===canonical(v.value),T('相同版本编号包含不同内容'));if(v.compacted){delete old.value;old.compacted=true;}}else m.rows[k].versions[vid]=copy(v);}}
  for(const [k,v]of Object.entries(incoming.ops)){if(m.ops[k])need(canonical(m.ops[k])===canonical(v),T('相同任务计数编号有不同内容'));else m.ops[k]=copy(v);}
  if(incoming.policyBaseline){if(!m.policyBaseline)m.policyBaseline=copy(incoming.policyBaseline);else need(canonical(m.policyBaseline)===canonical(incoming.policyBaseline),T('国策初始轮次不一致'));}
  for(const [k,v]of Object.entries(incoming.clocks||{})){if(!m.clocks[k])m.clocks[k]=copy(v);else need(canonical(m.clocks[k])===canonical(v),T('国策组初始历史不一致'));}
  for(const [k,v]of Object.entries(incoming.bases)){if(m.bases[k])need(canonical(m.bases[k])===canonical(v),T('初始统计不一致，不能直接相加'));else m.bases[k]=copy(v);}
  for(const row of Object.values(m.rows))for(const vid of Object.keys(row.versions))if(vid.startsWith(m.deviceId+':'))m.serial=Math.max(m.serial,Number(vid.split(':')[1]));for(const oid of Object.keys(m.ops))if(oid.startsWith(m.deviceId+':'))m.serial=Math.max(m.serial,Number(oid.split(':')[1]));return compact(m);
 }
 function conflicts(m){return Object.entries(m.rows).filter(([k,row])=>heads(row).length>1).map(([k,row])=>({key:k,versions:heads(row).map(id=>copy(row.versions[id])),title:(heads(row).map(id=>row.versions[id].value).find(Boolean)||{}).title||(heads(row).map(id=>row.versions[id].value).find(Boolean)||{}).name||k}));}
 function resolveMany(m, choices, now = Date.now()) {
  const keys = new Set();
  const selected = choices.map(({key, versionId}) => {
   const row = m.rows[key];
   need(!keys.has(key) && row && heads(row).includes(versionId), T('冲突版本已变化，请重新选择'));
   keys.add(key);
   return {row, value:row.versions[versionId].value};
  });
  for (const item of selected) version(m, item.row, item.value, now);
  return compact(m);
 }
 function resolve(m, key, versionId, now = Date.now()) {
  return resolveMany(m, [{key, versionId}], now);
 }
 function stats(m,k){const r=copy(m.bases[k]||{}),ops=Object.values(m.ops).filter(o=>o.key===k),all=new Map(ops.map(o=>[o.id,o])),done=new Set();
  function run(first){const visiting=new Set(),stack=[[first,false]];while(stack.length){const [o,exit]=stack.pop();if(done.has(o.id))continue;if(!exit){need(!visiting.has(o.id),T('计数版本循环'));visiting.add(o.id);stack.push([o,true]);for(let i=o.parents.length-1;i>=0;i--){const parent=all.get(o.parents[i]);need(parent,T('缺少任务计数前置记录'));stack.push([parent,false]);}continue;}for(const [path,x]of Object.entries(o.changes)){const pair=path.split('.'),v=pair.length===2?(r.aux||(r.aux={streak:0,best:0,total:0,cycle:1})):r,f=pair.pop();v[f]=x.kind==='set'?x.n:x.kind==='max'?Math.max(v[f]||0,x.n):(v[f]||0)+x.n;if(f==='streak')v.best=Math.max(v.best||0,v.streak);}visiting.delete(o.id);done.add(o.id);}}
  ops.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).forEach(o=>run(o));return r;
 }
 function materialize(m,local,now=Date.now()){
  need(conflicts(m).length===0,T('请先选择冲突内容'));const s=copy(local),failures=[];for(const c of collections)s[c]=[];
  for(const [k,row]of Object.entries(m.rows)){const v=choose(row).value;if(v===null)continue;const c=k.slice(0,k.indexOf('/'));if(c==='$failures'){failures.push(v);continue;}if(c==='$settings'){Object.assign(s.policySettings,copy(v));continue;}need(collections.includes(c),T('未知同步对象类型'));const n=copy(v);if(c==='chains'||c==='nodes'){Object.assign(n,stats(m,k));if(Array.isArray(n.rules))n.rules.forEach(rule=>{rule.usageCount=stats(m,'rules/'+n.id+'--'+rule.id).total||0;});}
   if(c==='policies'){if(n.currentDays==null)n.currentDays=0;if(n.totalDays==null)n.totalDays=0;if(n.lastDoneDay==null)n.lastDoneDay='';if(n.kind==='group'){Object.assign(n,copy((m.clocks[k]||{}).fields||{status:'draft',activatedAt:null,maintenanceSegments:[],maintenanceBase:0,maintenanceBaseLastDay:'',everActivated:false}));n.groupFailures=[];if(n.freeze){n.status='frozen';n.maintenanceSegments.forEach(r=>{if(r.end==null)r.end=Math.max(r.start,n.freeze.from);});}}}
   s[c].push(n);
  }
  s.policyEvents.sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id));for(const n of s.policies.filter(n=>n.kind==='group')){const clock=m.clocks['policies/'+n.id]||{known:[]};n.groupFailures=failures.filter(f=>f.groupId===n.id).map(f=>f.record);for(const e of s.policyEvents.filter(e=>e.nodeId===n.id&&!clock.known.includes(e.id)&&['group_activated','group_extinguished'].includes(e.type)).sort((a,b)=>a.at-b.at)){const open=n.maintenanceSegments.find(r=>r.end==null);if(e.type==='group_activated'){if(!open)n.maintenanceSegments.push({start:e.at,end:null});n.status='active';n.everActivated=true;n.activatedAt=e.at;}else{if(open)open.end=Math.max(open.start,e.at);n.status='inactive';}}}const activated=s.policyEvents.filter(e=>e.type==='activated'&&e.day).map(e=>e.day);s.policySettings.lastActivatedDay=[s.policySettings.lastActivatedDay||'',...activated].sort().pop();
  const chainIds=new Set(s.chains.map(c=>c.id)),nodeIds=new Set(s.nodes.map(n=>n.id)),policyIds=new Set(s.policies.map(n=>n.id));
  for(const c of s.chains){if(!chainIds.has(c.baseChainId))c.baseChainId=null;if(!chainIds.has(c.successorId))c.successorId=null;}
  s.events.push(...(local.events||[]).filter(e=>transient.has(e.type)&&(!e.chainId||chainIds.has(e.chainId))));s.events=s.events.filter(e=>!e.chainId||chainIds.has(e.chainId));s.events.sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id));
  for(const n of s.nodes)if(n.parentId&&!nodeIds.has(n.parentId))n.parentId=null;
  s.groupProgress=(s.groupProgress||[]).filter(p=>nodeIds.has(p.rootId)&&s.nodes.some(n=>n.id===p.rootId&&!n.archived));
  for(const n of s.policies){if(n.parentId&&!policyIds.has(n.parentId))n.parentId=null;if(n.groupId&&!policyIds.has(n.groupId))n.groupId=null;n.additionalParentIds=(n.additionalParentIds||[]).filter(id=>policyIds.has(id));}
  s.policyLinks=s.policyLinks.filter(l=>policyIds.has(l.nodeId)&&(chainIds.has(l.targetId)||nodeIds.has(l.targetId)));s.policyAssociations=s.policyAssociations.filter(l=>policyIds.has(l.from)&&policyIds.has(l.to));s.policyPrompts=(local.policyPrompts||[]).filter(l=>policyIds.has(l.nodeId));

  const active=s.policies.filter(n=>n.kind==='policy'&&['active','frozen'].includes(n.status)),baseline=m.policyBaseline||{runNumber:1,runStartedAt:null,peak:0};s.policySettings.runNumber=Math.max(baseline.runNumber||1,...s.policyRuns.map(r=>r.number+1));s.policySettings.runStartedAt=active.length?(s.policySettings.runNumber===baseline.runNumber&&baseline.runStartedAt||Math.min(...active.map(n=>n.activatedAt||n.createdAt))):null;s.policySettings.peak=Math.max(active.length,s.policySettings.runNumber===baseline.runNumber?baseline.peak||0:0);return C.validateState(s,true);
 }
 function summary(m){const r={objects:0,records:0,images:0,chains:0,policies:0,conflicts:conflicts(m).length};for(const [k,row]of Object.entries(m.rows)){const v=choose(row);if(!v||v.value===null)continue;r.objects++;if(k.startsWith('chains/'))r.chains++;if(k.startsWith('policies/'))r.policies++;if(k.startsWith('events/'))r.records++;if(k.startsWith('policyMedia/'))r.images++;}return r;}
 function packet(m){validate(m);const data=compact(copy(m));return {format:'lianxu-sync',version:1,packageId:id(),datasetId:m.datasetId,from:m.deviceName,exportedAt:Date.now(),checksum:C.checksum(data),data};}
 function parse(p){need(p&&p.data&&p.format==='lianxu-sync'&&p.version===1&&p.datasetId===p.data.datasetId,T('请选择链序同步包，不是普通备份'));need(p.checksum===C.checksum(p.data),T('同步包校验失败，请重新发送完整文件'));return validate(p.data);}
 return {collections,fresh,seed,capture,merge,conflicts,resolve,resolveMany,materialize,summary,packet,parse,validate,canonical,id,copy,stats,scoped,policyMediaIds,keepLocalGallery};
});
