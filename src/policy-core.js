(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LianxuPolicy = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
  const DAY = 86400000;
  const QUALITIES = [
    { id: 'rare', name: '稀有', color: '#39c85a' },
    { id: 'super', name: '超稀有', color: '#248cff' },
    { id: 'epic', name: '史诗', color: '#9a35f0' },
    { id: 'mythic', name: '神话', color: '#f53d5c' },
    { id: 'legendary', name: '传奇', color: '#ffd43b' },
    { id: 'ultra', name: '超凡', color: '#68c9c5', finish: 'prismatic' }
  ];
  const EDIT_FIELDS = ['title', 'rule', 'trigger', 'criterion', 'notes', 'tags', 'kind', 'parentId', 'layoutParentId', 'groupId', 'additionalParentIds', 'layoutClusterId', 'relation', 'order', 'x', 'y', 'width', 'fontSize', 'fontWeight', 'shape', 'color', 'fill', 'textColor', 'borderColor', 'lineColor', 'lineStyle', 'lineWidth', 'qualityId', 'followQuality', 'inheritColor', 'colorStyle', 'collapsed', 'imageIds', 'imageHeight', 'imageMode', 'imageSize', 'imageOpacity', 'imageFit', 'passive', 'tolerance', 'levelRules', 'releaseMode', 'customFields', 'timerMinutes'];
  const clone = x => JSON.parse(JSON.stringify(x));
  const uid = () => 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  const need = (ok, message) => { if (!ok) throw new Error(message); };
  const str = (v, max, name, required = false) => { need(typeof v === 'string' && v.length <= max && (!required || v.trim().length > 0), T`${name}无效，最多${max}字`); return v; };
  const num = (v, min, max, name) => { need(Number.isFinite(v) && v >= min && v <= max, T`${name}超出范围`); return v; };
  const day = now => { const d = new Date(now); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  function imageDefaults(media) {
    return {imageSize:112,imageHeight:88,imageOpacity:36};
  }
  function imageFrame(n,media) {
    if(n.imageMode==='background')return {width:0,height:0};
    const ratio=media&&media.width>0&&media.height>0?media.width/media.height:4/3;
    const width=n.imageMode==='banner'?Math.max(1,n.width-26):Math.min(n.imageSize||112,Math.max(1,n.width-26));
    const limit=n.imageMode==='banner'&&n.imageHeight!==88?n.imageHeight:280,scale=Math.min(1,limit/(width/ratio));
    return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(width/ratio*scale))};
  }
  function cardWidth(n,media){if(n.kind==='group'||n.cardWidthApplied||!media||!n.imageIds.length)return n.width;const ratio=media.width/media.height;return Math.round(Math.max(150,Math.min(600,n.width*Math.max(.75,Math.min(1.35,Math.sqrt(ratio))))));}
  function cardMinHeight(n,media){return media&&n.imageIds.length&&n.imageMode==='background'?Math.round(Math.max(108,Math.min(320,n.width*media.height/media.width))):108;}
  function ensure(s) {
    if (s.policies == null) s.policies = [];
    if (s.policyEvents == null) s.policyEvents = [];
    if (s.policyLibrary == null) s.policyLibrary = [];
    if (s.policyRuns == null) s.policyRuns = [];
    if (s.policyLinks == null) s.policyLinks = [];
    if (s.policyPrompts == null) s.policyPrompts = [];
    if (s.policyMedia == null) s.policyMedia = [];
    if (s.policyIcons == null) s.policyIcons = [];
    ['policies','policyEvents','policyLibrary','policyRuns','policyLinks','policyPrompts','policyMedia','policyIcons'].forEach(k=>need(Array.isArray(s[k]),T`国策数据格式损坏：${k}`));
    if (s.policySettings == null) s.policySettings = {};
    need(s.policySettings && typeof s.policySettings === 'object' && !Array.isArray(s.policySettings), T('国策设置损坏'));
    const upgrade = s.policySettings.visualVersion == null || s.policySettings.visualVersion < 2;
    const defaults = { mode: 'strict', lastActivatedDay: '', runNumber: 1, runStartedAt: null, peak: 0, freezeEnabled: false, freezeRule: '', stableDays: 7, internalDays: 21, qualities: clone(QUALITIES), camera: { x: 50, y: 50, scale: 1 }, showAssociations: true };
    Object.keys(defaults).forEach(k => { if (s.policySettings[k] == null) s.policySettings[k] = defaults[k]; });
    if (s.policySettings.layoutDirection == null) s.policySettings.layoutDirection = 'down';
    if (s.policyAssociations == null) s.policyAssociations = [];
    need(Array.isArray(s.policyAssociations),T('国策数据格式损坏：policyAssociations'));
    const visualDefaults = { imageMode: 'icon', imageSize: 112, imageHeight:88, imageOpacity: 36, imageFit: 'contain', colorStyle: 'solid' };
    const fillVisuals = n => { if (!n || typeof n !== 'object') return;const preset=imageDefaults(Array.isArray(s.policyMedia)?s.policyMedia.find(m=>Array.isArray(n.imageIds)&&m.id===n.imageIds[0]):null);Object.entries(visualDefaults).forEach(([k, v]) => { if (n[k] == null) n[k] = k==='imageSize'?preset.imageSize:v; }); if (upgrade && n.lineStyle === 'curve') n.lineStyle = 'tree'; (n.versions || []).forEach(v => { if (v.data) fillVisuals(v.data); }); };
    if (Array.isArray(s.policies)) s.policies.forEach(fillVisuals);
    if (Array.isArray(s.policyLibrary)) s.policyLibrary.forEach(e => fillVisuals(e.node));
    if(s.policySettings.imageLayoutVersion!==1){
      const compact=n=>{if(!n||typeof n!=='object')return;const preset=imageDefaults(Array.isArray(s.policyMedia)?s.policyMedia.find(m=>Array.isArray(n.imageIds)&&m.id===n.imageIds[0]):null);if(n.imageSize===64)n.imageSize=preset.imageSize;if(n.imageHeight===120)n.imageHeight=preset.imageHeight;if(n.imageOpacity===20)n.imageOpacity=preset.imageOpacity;(n.versions||[]).forEach(v=>compact(v.data));};
      if(Array.isArray(s.policies))s.policies.forEach(compact);if(Array.isArray(s.policyLibrary))s.policyLibrary.forEach(e=>compact(e.node));s.policySettings.imageLayoutVersion=1;
    }
    if(s.policySettings.imageSlotVersion!==1){const uniform=n=>{if(!n)return;if(n.imageSize===52)n.imageSize=112;(n.versions||[]).forEach(v=>uniform(v.data));};if(Array.isArray(s.policies))s.policies.forEach(uniform);if(Array.isArray(s.policyLibrary))s.policyLibrary.forEach(e=>uniform(e.node));s.policySettings.imageSlotVersion=1;}
    if (upgrade && Array.isArray(s.policySettings.qualities)) {
      const old = [{ id: 'rare', name: '稀有', color: '#26994c' }, { id: 'super', name: '超稀有', color: '#2876df' }, { id: 'epic', name: '史诗', color: '#9954ce' }, { id: 'mythic', name: '神话', color: '#d64759' }, { id: 'legendary', name: '传奇', color: '#c58b08' }];
      if (JSON.stringify(s.policySettings.qualities) === JSON.stringify(old)) s.policySettings.qualities = clone(QUALITIES);
      else if (!s.policySettings.qualities.some(q => q.id === 'ultra')) s.policySettings.qualities.push(clone(QUALITIES.find(q => q.id === 'ultra')));
    }
    if (s.policySettings.visualVersion !== 3 && Array.isArray(s.policySettings.qualities)) {
      if (!s.policySettings.qualities.some(q => q.id === 'rare')) s.policySettings.qualities.unshift(clone(QUALITIES[0]));
      const gold = s.policySettings.qualities.find(q => q.id === 'legendary');
      if (gold && gold.name === '传奇' && ['#edbd09', '#c58b08'].includes(gold.color.toLowerCase())) gold.color = '#ffd43b';
    }
    if (Array.isArray(s.policies)) s.policies.forEach((n, i) => { if (n.order == null) n.order = i; initMaintenance(n); });
    if (Array.isArray(s.policyLibrary)) s.policyLibrary.forEach(e => { if (e.node.order == null) e.node.order = 0; initMaintenance(e.node, e.archivedAt); });
    s.policySettings.visualVersion = 3;
    migrateStructure(s); migrateGroupDependencies(s); reconcileLayoutLinks(s);
    return s;
  }
  function node(s, id) { const n = s.policies.find(n => n.id === id); need(n, T('这个国策节点已不存在')); return n; }
  function parentIds(n){return [...new Set([n.parentId,...(n.additionalParentIds||[])].filter(Boolean))];}
  function layoutParents(n) {
    const parents = parentIds(n);
    if (n.layoutParentId) parents.push(n.layoutParentId);
    return parents;
  }
  function reachesLayoutNode(byId, start, target) {
    if (!target) return false;
    const pending = [start], visited = new Set();
    while (pending.length) {
      const id = pending.pop();
      if (id === target) return true;
      if (visited.has(id)) continue;
      visited.add(id);
      const current = byId.get(id);
      if (current) pending.push(...layoutParents(current), current.groupId);
    }
    return false;
  }
  function layoutParentChoices(s, id, groupId) {
    const byId = new Map(s.policies.map(n => [n.id, n]));
    return s.policies.filter(n => (n.groupId || null) === (groupId || null) && !reachesLayoutNode(byId, n.id, id));
  }
  function assertLayoutLink(s, n) {
    if (n.layoutParentId == null) return;
    need(!n.parentId && layoutParentChoices(s, n.id, n.groupId).some(anchor => anchor.id === n.layoutParentId),
      T('仅连接需要同组的国策，且连线不能形成循环'));
    n.additionalParentIds = n.additionalParentIds.filter(id => id !== n.layoutParentId);
  }
  function reconcileLayoutLinks(s) {
    // A deleted anchor, a move, or independently edited devices can invalidate
    // a display link. Resolve those links in stable ID order after real edges.
    const links = s.policies.filter(n => n.layoutParentId != null)
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
      .map(n => [n, n.layoutParentId]);
    if (!links.length) return;
    const byId = new Map(s.policies.map(n => [n.id, n]));
    for (const [n] of links) n.layoutParentId = null;
    for (const [n, id] of links) {
      const anchor = byId.get(id);
      if (!n.parentId && anchor && (anchor.groupId || null) === (n.groupId || null) &&
          Array.isArray(n.additionalParentIds) && !n.additionalParentIds.includes(id) &&
          !reachesLayoutNode(byId, id, n.id)) {
        n.layoutParentId = id;
      }
    }
  }
  function children(s, id) { return s.policies.filter(n => id?parentIds(n).includes(id):!n.parentId).sort((a,b) => a.order-b.order); }
  function peers(s,n){return s.policies.filter(p=>(p.parentId||p.layoutParentId||null)===(n.parentId||n.layoutParentId||null)&&(p.groupId||null)===(n.groupId||null)).sort((a,b)=>a.order-b.order);}
  function groupMembers(s,id){const result=[],seen=new Set(),queue=[id];while(queue.length){const g=queue.shift();s.policies.filter(n=>n.groupId===g).sort((a,b)=>a.order-b.order).forEach(n=>{if(seen.has(n.id))return;seen.add(n.id);result.push(n);if(n.kind==='group')queue.push(n.id);});}return result;}
  function descendants(s, id) {
    const queue = [id], seen = new Set();
    while (queue.length) { const current = queue.shift();if(seen.has(current))continue;seen.add(current);children(s,current).forEach(n=>queue.push(n.id));const n=s.policies.find(p=>p.id===current);if(n&&n.kind==='group')s.policies.filter(p=>p.groupId===current).forEach(p=>queue.push(p.id)); }
    return [...seen];
  }
  function assertParent(s, id, parentId) {
    if (parentId == null) return;
    const p = node(s, parentId); need(p.id !== id && !descendants(s, id).includes(p.id), T('不能连接到自己或自己的后代'));
    const n=node(s,id);if(p.id===n.groupId){n.parentId=null;return;}need((p.groupId||null)===(n.groupId||null),T('前置国策应在同一个组内；组外的依赖请设置在国策组上'));
  }
  function parentChoices(s,id,groupId){const invalid=new Set(id?descendants(s,id):[]);return s.policies.filter(p=>!invalid.has(p.id)&&(p.id===groupId||(p.groupId||null)===(groupId||null)));}
  function extraParentChoices(s,n){const invalid=new Set(descendants(s,n.id));let id=n.groupId;while(id&&!invalid.has(id)){invalid.add(id);id=(s.policies.find(p=>p.id===id)||{}).groupId;}return s.policies.filter(p=>!invalid.has(p.id)&&p.id!==n.parentId&&(n.kind==='group'||(p.groupId||null)===(n.groupId||null)));}
  function migrateGroupDependencies(s){
    const fill=n=>{if(!n)return;if(n.additionalParentIds==null)n.additionalParentIds=[];if(n.layoutClusterId===undefined)n.layoutClusterId=null;if(n.layoutParentId===undefined)n.layoutParentId=null;(n.versions||[]).forEach(v=>fill(v.data));};s.policies.forEach(n=>{fill(n);if(n.groupId&&n.parentId===n.groupId)n.parentId=null;});s.policyLibrary.forEach(e=>fill(e.node));
    if(s.policySettings.groupDependencyVersion===1)return;s.policySettings.groupDependencyVersion=1;
    s.policies.forEach(n=>{const p=s.policies.find(p=>p.id===n.parentId);if(p&&(p.groupId||null)!==(n.groupId||null)){const before=editable(n);n.parentId=null;n.versions.unshift({at:Date.now(),data:before});n.versions=n.versions.slice(0,20);entry(s,'group_dependency_adjusted',n,Date.now(),{reason:T`保留分组，解除跨组前置关系：${p.title}`});}});
  }
  function assertGroup(s,id,groupId){if(!groupId)return;const g=node(s,groupId);need(g.kind==='group'&&g.id!==id&&!descendants(s,id).includes(g.id),T('不能放进自己、自己的下级或依赖自己的组'));}
  function migrateStructure(s){
    if(!Array.isArray(s.policies)||!Array.isArray(s.policyLibrary))return;
    const all=[...s.policies,...s.policyLibrary.map(e=>e.node)].filter(Boolean),lookup=new Map([...s.policyLibrary.map(e=>e.node),...s.policies].filter(Boolean).map(n=>[n.id,n]));
    const legacy=s.policySettings.structureVersion!==1;
    function oldGroup(n,seen=new Set()){if(n.groupId!==undefined)return n.groupId||null;if(seen.has(n.id))return null;seen.add(n.id);const p=lookup.get(n.parentId);if(!p)return null;if(p.kind==='group')return n.relation==='member'?p.id:null;return oldGroup(p,seen);}
    if(legacy)all.forEach(n=>{if(n.groupId===undefined)n.groupId=oldGroup(n);});
    function fields(n){if(!n)return;if(n.groupId===undefined)n.groupId=null;if(!Array.isArray(n.groupFailures))n.groupFailures=[];if(!Number.isFinite(n.failureCount))n.failureCount=n.status==='inactive'?1:0;if(legacy){const p=lookup.get(n.parentId);if(p&&p.kind==='group'&&n.relation==='member')n.parentId=null;n.relation='branch';}(n.versions||[]).forEach(v=>fields(v.data));}
    all.forEach(fields);
    if(!legacy)return;
    s.policySettings.structureVersion=1;
    s.policyLibrary.forEach(e=>{const p=lookup.get(e.originalParentId);if(p&&p.kind==='group'&&e.node.groupId===p.id)e.originalParentId=e.node.parentId||null;if(e.originalParentId===undefined)e.originalParentId=e.node.parentId||null;if(e.originalGroupId===undefined)e.originalGroupId=e.node.groupId||null;if(e.node.kind==='policy')e.node.failureCount=Math.max(1,e.node.failureCount);});
    s.policyLibrary.filter(e=>!e.deletedAt&&e.node.kind==='policy'&&e.node.everActivated).forEach(e=>recordGroupFailure(s,e.node,e.archivedAt,e.batchId,lookup));
  }
  function cleanReferences(s){const live=new Set(s.policies.map(n=>n.id));s.policyAssociations=s.policyAssociations.filter(l=>live.has(l.from)&&live.has(l.to));s.policyLinks=s.policyLinks.filter(l=>live.has(l.nodeId));s.policyPrompts=s.policyPrompts.filter(p=>live.has(p.nodeId));}
  function recordGroupFailure(s,n,now,batchId,lookup=new Map(s.policies.map(p=>[p.id,p]))){
    let id=n.groupId;const seen=new Set();while(id&&!seen.has(id)){seen.add(id);const g=lookup.get(id);if(!g)break;if(!Array.isArray(g.groupFailures))g.groupFailures=[];const key=n.originId||n.id,old=g.groupFailures.find(f=>f.originId===key);if(old)Object.assign(old,{at:now,batchId,nodeId:n.id});else g.groupFailures.push({originId:key,nodeId:n.id,at:now,batchId});id=g.groupId;}
  }
  // Where each library entry would land when restored "to its original place":
  // relations inside the restored batch are kept, relations to nodes still on
  // the tree are reconnected (by id, then by originId), and anything that no
  // longer exists or would break the same-group rule falls back to the root.
  function originalPlacement(s,entries,mapping){
    const oldParentOf=e=>e.originalParentId===undefined?e.node.parentId:e.originalParentId,oldGroupOf=e=>e.originalGroupId===undefined?e.node.groupId:e.originalGroupId;
    const live=(id,originId,group)=>s.policies.find(n=>n.id===id&&(!group||n.kind==='group'))||(originId?s.policies.find(n=>n.originId===originId&&(!group||n.kind==='group')):null);
    const groups=new Map();
    entries.forEach(e=>{const old=oldGroupOf(e);groups.set(e.id,!old?null:mapping.has(old)?mapping.get(old):(live(old,e.originalGroupOriginId,true)||{}).id||null);});
    const groupOfNew=new Map(entries.map(e=>[mapping.get(e.node.id),groups.get(e.id)]));
    const fits=(id,group)=>{if(!id)return false;if(groupOfNew.has(id))return (groupOfNew.get(id)||null)===(group||null);const p=s.policies.find(n=>n.id===id);return !!p&&(p.groupId||null)===(group||null);};
    const resolve=(id,originId)=>!id?null:mapping.has(id)?mapping.get(id):(live(id,originId)||{}).id||null;
    const result=new Map();
    entries.forEach(e=>{
      const group=groups.get(e.id),oldParent=oldParentOf(e);let parent=resolve(oldParent,e.originalParentOriginId);
      if(parent&&parent===group)parent=null;if(parent&&!fits(parent,group))parent=null;
      const extra=[...new Set((e.originalAdditionalParentIds||e.node.additionalParentIds||[]).map(id=>resolve(id)).filter(id=>id&&id!==parent&&id!==group&&fits(id,group)))];
      let layoutParent=parent?null:resolve(e.node.layoutParentId);if(layoutParent&&!fits(layoutParent,group))layoutParent=null;
      result.set(e.id,{parent,group,extra,layoutParent,lostParent:!!oldParent&&!parent,lostGroup:!!oldGroupOf(e)&&!group});
    });
    return result;
  }
  function libraryBranch(s,entryId){
    const entries=s.policyLibrary.filter(e=>!e.deletedAt),root=entries.find(e=>e.id===entryId);if(!root)return[];const result=[root],seen=new Set([root.id]);
    const related=(e,id)=>!id?null:entries.find(p=>p.id!==e.id&&p.node.id===id&&p.batchId===e.batchId)||entries.find(p=>p.id!==e.id&&p.node.id===id);
    let added=true;while(added){added=false;entries.forEach(e=>{if(seen.has(e.id))return;const ids=[e.originalParentId===undefined?e.node.parentId:e.originalParentId,...(e.originalAdditionalParentIds||e.node.additionalParentIds||[]),e.originalGroupId===undefined?e.node.groupId:e.originalGroupId];if(ids.some(id=>{const parent=related(e,id);return parent&&seen.has(parent.id);})){seen.add(e.id);result.push(e);added=true;}});}return result;
  }
  const ordinal = at => { const d=new Date(at); return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY; };
  function initMaintenance(n, archivedAt=null) {
    if (!n || typeof n!=='object') return;
    if (n.maintenanceVersion!==1) {
      const tracked=n.everActivated&&Number.isFinite(n.activatedAt);
      n.maintenanceBase=tracked?Math.max(0,(n.totalDays||0)-(n.currentDays||0)):(n.totalDays||0);
      n.maintenanceBaseLastDay=tracked?'':n.lastDoneDay||'';
      n.maintenanceSegments=tracked?[{start:n.activatedAt,end:Number.isFinite(archivedAt)?archivedAt:n.status==='active'?null:n.status==='frozen'&&n.freeze?n.freeze.from:n.updatedAt||n.activatedAt}]:[];
      n.maintenanceVersion=1;
    }
    if (Number.isFinite(archivedAt)) n.maintenanceSegments.forEach(r=>{if(r.end==null)r.end=Math.max(r.start,archivedAt);});
  }
  function maintenance(n, now=Date.now()) {
    const ranges=(n.maintenanceSegments||[]).filter(r=>r.start<=now).map(r=>[ordinal(r.start),ordinal(Math.max(r.start,Math.min(now,r.end==null?now:r.end)))]).sort((a,b)=>a[0]-b[0]),merged=[];
    ranges.forEach(r=>{const last=merged[merged.length-1];if(last&&r[0]<=last[1]+1)last[1]=Math.max(last[1],r[1]);else merged.push(r.slice());});
    const current=merged.reduce((sum,r)=>sum+r[1]-r[0]+1,0),baseDay=n.maintenanceBaseLastDay?Date.parse(n.maintenanceBaseLastDay+'T12:00:00'):NaN;
    const duplicate=n.maintenanceBase>0&&Number.isFinite(baseDay)&&merged.some(r=>ordinal(baseDay)>=r[0]&&ordinal(baseDay)<=r[1])?1:0;
    return {current,total:Math.max(0,(n.maintenanceBase||0)+current-duplicate),since:ranges.length?Math.min(...(n.maintenanceSegments||[]).map(r=>r.start)):null};
  }
  function settleTime(n, now) {
    initMaintenance(n);
    const open=n.maintenanceSegments.find(r=>r.end==null);
    if(n.status==='active'&&n.everActivated&&!open)n.maintenanceSegments.push({start:now,end:null});
    else if(n.status!=='active'&&open)open.end=Math.max(open.start,now);
    const m=maintenance(n,now);n.currentDays=m.current;n.totalDays=m.total;
    if(m.current){const last=n.maintenanceSegments[n.maintenanceSegments.length-1];n.lastDoneDay=day(last.end==null?now:last.end);}
  }
  function groupOwner(s,g){let result=g,p=g;const seen=new Set();while(p.groupId&&!seen.has(p.id)){seen.add(p.id);p=s.policies.find(n=>n.id===p.groupId);if(!p)break;if(p.kind==='group')result=p;}return result;}
  function refreshRuntime(s,now=Date.now(),emit=false){
    s.policies.filter(n=>n.kind!=='group').forEach(n=>settleTime(n,now));
    const depth=n=>{let d=0,p=n;const seen=new Set();while(p.groupId&&!seen.has(p.id)){seen.add(p.id);p=s.policies.find(g=>g.id===p.groupId);if(!p)break;d++;}return d;};
    let rolledBack=false;const groups=s.policies.filter(n=>n.kind==='group').sort((a,b)=>depth(b)-depth(a));
    for(let pass=0;pass<=groups.length;pass++){let more=false;for(const g of groups){
      if(!s.policies.includes(g))continue;if(g.status==='frozen'){settleTime(g,now);continue;}
      const h=groupHealth(s,g),next=!h.total?'draft':h.valid?'active':'inactive',before=g.status;
      if(next==='active'&&before!=='active'){
        if(g.everActivated&&!g.resumeMaintenance){g.maintenanceBase=maintenance(g,now).total;g.maintenanceBaseLastDay=g.lastDoneDay;g.maintenanceSegments=[];}
        const starts=groupMembers(s,g.id).filter(n=>n.kind==='policy'&&n.everActivated&&Number.isFinite(n.activatedAt)).map(n=>n.activatedAt),start=g.everActivated?now:Math.min(now,...starts);
        g.everActivated=true;if(!g.resumeMaintenance)g.activatedAt=start;g.maintenanceSegments.push({start,end:null});
      }
      g.status=next;g.resumeMaintenance=false;settleTime(g,now);if(emit&&before!==next&&h.total)entry(s,next==='active'?'group_activated':'group_extinguished',g,now,{failed:h.failed,tolerance:h.tolerance,days:g.currentDays});
      if(next==='inactive'&&before==='active'){const downstream=[...new Set(children(s,g.id).flatMap(n=>descendants(s,n.id)))];if(downstream.length&&extinguish(s,downstream,now,T('前置国策组超过容错'),'group_failed').length){rolledBack=true;more=true;}}
    }if(!more)break;}if(rolledBack)updateRun(s,now,T('国策组容错耗尽'));return s;
  }
  function maintenanceRecords(s,now=Date.now()) {
    const rows=s.policies.filter(n=>n.everActivated&&n.kind!=='note').map(n=>({id:n.id,nodeId:n.id,title:n.title,status:n.status,kind:n.kind,days:maintenance(n,now).current,totalDays:maintenance(n,now).total,at:n.activatedAt||n.createdAt}));
    const live=new Set(rows.map(r=>r.id));
    s.policyLibrary.filter(e=>!live.has(e.node.id)&&e.node.everActivated&&e.node.kind!=='note').forEach(e=>rows.push({id:e.id,nodeId:null,title:e.node.title,status:'inactive',archived:true,kind:e.node.kind,days:maintenance(e.node,e.archivedAt).current,totalDays:maintenance(e.node,e.archivedAt).total,at:e.archivedAt}));
    return rows.sort((a,b)=>b.at-a.at);
  }
  function make(input, now = Date.now()) {
    const n = { id: input.id || uid(), originId: input.originId || input.id || '', parentId: input.parentId || null, layoutParentId: null, groupId:input.groupId||null,additionalParentIds:[],layoutClusterId:null, groupFailures:[],failureCount:0,order:0, relation: input.relation || 'branch', kind: input.kind || 'policy',
      title: input.title || T('新国策'), rule: '', trigger: '', criterion: '', notes: '', tags: '', customFields: [],
      x: input.x == null ? 80 : input.x, y: input.y == null ? 80 : input.y, width: 240, fontSize: 17, fontWeight: 700, shape: 'round', color: '#248cff', fill: 'auto', textColor: 'auto', borderColor: 'auto', lineColor: 'auto', lineStyle: 'tree', lineWidth: 2,
      qualityId: '', followQuality: false, inheritColor: false, colorStyle: 'solid', collapsed: false, imageIds: [], imageHeight: 88, imageMode: 'icon', imageSize: 112, imageOpacity: 36, imageFit: 'contain', passive: false, tolerance: 0, levelRules: [], releaseMode: 'base', timerMinutes: 0,
      maintenanceVersion:1,maintenanceBase:0,maintenanceBaseLastDay:'',maintenanceSegments:[],status: 'draft', createdAt: now, updatedAt: now, everActivated: false, activatedAt: null, totalDays: 0, currentDays: 0, lastDoneDay: '', reinforcement: 0, maxReinforcement: 0, versions: [] };
    EDIT_FIELDS.forEach(k => { if (input[k] != null) n[k] = clone(input[k]); });
    n.originId = input.originId || n.id; return n;
  }
  function entry(s, type, n, now, extra = {}) {
    s.policyEvents.unshift(Object.assign({ id: uid(), type, at: now, nodeId: n ? n.id : null, originId: n ? n.originId : null, title: n ? n.title : '' }, extra));
    if (s.policyEvents.length > 50000) throw new Error(T('国策历史已满，请先备份整理'));
  }
  function editable(n) { const p = { id: n.id, originId: n.originId, createdAt: n.createdAt }; EDIT_FIELDS.forEach(k => p[k] = clone(n[k])); return p; }
  const editorSnapshot = s => ({ nodes: s.policies.map(editable), associations: clone(s.policyAssociations) });
  function getColor(s, n, seen = new Set()) {
    if (seen.has(n.id)) return n.color; seen.add(n.id);
    if (n.inheritColor && (n.parentId||n.groupId)) { const p = s.policies.find(x => x.id === (n.parentId||n.groupId)); if (p) return getColor(s, p, seen); }
    const q = s.policySettings.qualities.find(q => q.id === n.qualityId);
    return n.followQuality && q ? q.color : n.color;
  }
  function visible(s){
    const hidden=new Set();s.policies.filter(n=>n.collapsed).forEach(n=>{const ids=n.kind==='group'?groupMembers(s,n.id).map(p=>p.id):descendants(s,n.id).slice(1);ids.forEach(id=>hidden.add(id));});return s.policies.filter(n=>!hidden.has(n.id));
  }
  function layout(s,direction='down',heights={}){
    const nodes=visible(s).map(n=>({...n,width:cardWidth(n,s.policyMedia.find(m=>m.id===n.imageIds[0])),cardWidthApplied:true})),map=new Map(nodes.map(n=>[n.id,n])),positions=new Map(),frames=new Map(),units=new Map(),contexts=new Map(),measuring=new Set();
    const height=n=>heights[n.id]||(n.kind==='group'?44:112+(n.imageIds.length?imageFrame(n,s.policyMedia.find(m=>m.id===n.imageIds[0])).height:0));
    function unit(n){if(units.has(n.id))return units.get(n.id);if(measuring.has(n.id))return {width:n.width,height:height(n),inner:null};measuring.add(n.id);let inner=null,width=n.width,h=height(n);
      if(n.kind==='group'){if(!n.collapsed)inner=context(n.id);width=Math.max(n.width+36,inner&&inner.width?inner.width+36:0);h=height(n)+36+(inner&&inner.height?inner.height+22:0);}
      const u={width,height:h,inner};units.set(n.id,u);measuring.delete(n.id);return u;
    }
    function context(groupId){const key=groupId||'';if(contexts.has(key))return contexts.get(key);const ordered=nodes.filter(n=>(n.groupId||null)===(groupId||null)).sort((a,b)=>a.order-b.order),members=[],packed=new Set();ordered.forEach(n=>{if(packed.has(n.id))return;const bundle=n.layoutClusterId?ordered.filter(p=>p.layoutClusterId===n.layoutClusterId&&(p.parentId||null)===(n.parentId||null)):[n];bundle.forEach(p=>{packed.add(p.id);members.push(p);});});const memberIds=new Set(members.map(n=>n.id)),sizes=new Map(),levels=[],offsets=[],items=[];
      const layoutParent=n=>n.parentId||n.layoutParentId||(n.additionalParentIds||[]).find(id=>memberIds.has(id));
      const kids=n=>members.filter(p=>layoutParent(p)===n.id);
      const roots=members.filter(n=>!memberIds.has(layoutParent(n)));
      function measure(n,depth,seen=new Set()){if(seen.has(n.id))return unit(n).width;const next=new Set(seen);next.add(n.id);const u=unit(n),children=kids(n),w=Math.max(u.width,children.reduce((v,c)=>v+measure(c,depth+1,next),0)+Math.max(0,children.length-1)*38);sizes.set(n.id,w);levels[depth]=Math.max(levels[depth]||0,u.height);return w;}
      roots.forEach(n=>measure(n,0));levels.forEach((h,i)=>offsets[i]=i?offsets[i-1]+levels[i-1]+58:0);
      function walk(n,y,x){const u=unit(n),w=sizes.get(n.id)||u.width;items.push({n,x:x+(w-u.width)/2,y,u});const children=kids(n),total=children.reduce((v,c)=>v+(sizes.get(c.id)||unit(c).width),0)+Math.max(0,children.length-1)*38;let cursor=x+(w-total)/2;children.forEach(c=>{walk(c,y+u.height+58,cursor);cursor+=(sizes.get(c.id)||unit(c).width)+38;});}
      let x=0;roots.forEach(n=>{walk(n,0,x);x+=(sizes.get(n.id)||unit(n).width)+46;});const itemMap=new Map(items.map(i=>[i.n.id,i])),pending=new Map(members.map(n=>[n.id,layoutParents(n).filter(id=>memberIds.has(id)).length])),ready=members.filter(n=>pending.get(n.id)===0);for(let q=0;q<ready.length;q++){const n=ready[q],item=itemMap.get(n.id);if(!item)continue;layoutParents(n).forEach(id=>{const p=itemMap.get(id);if(p)item.y=Math.max(item.y,p.y+p.u.height+58);});members.filter(c=>layoutParents(c).includes(n.id)).forEach(c=>{pending.set(c.id,pending.get(c.id)-1);if(pending.get(c.id)===0)ready.push(c);});}const result={items,width:Math.max(0,x-(roots.length?46:0)),height:items.reduce((h,i)=>Math.max(h,i.y+i.u.height),0)};contexts.set(key,result);return result;
    }
    function place(ctx,ox,oy){ctx.items.forEach(i=>{const x=ox+i.x,y=oy+i.y;if(i.n.kind==='group'){frames.set(i.n.id,{id:i.n.id,x,y,width:i.u.width,height:i.u.height});positions.set(i.n.id,{x:x+18,y:y+10});if(i.u.inner)place(i.u.inner,x+18,y+height(i.n)+28);}else positions.set(i.n.id,{x,y});});}
    place(context(null),60,60);nodes.filter(n=>!positions.has(n.id)).forEach(n=>{const u=unit(n);positions.set(n.id,{x:60,y:60});if(n.kind==='group')frames.set(n.id,{id:n.id,x:42,y:44,width:u.width,height:u.height});});positions.frames=frames;return positions;
  }
  function activeCount(s) { return s.policies.filter(n => n.kind === 'policy' && ['active', 'frozen'].includes(n.status)).length; }
  function updateRun(s, now, reason, title) {
    const meta = s.policySettings, count = activeCount(s); meta.peak = Math.max(meta.peak, count);
    if (count && meta.runStartedAt == null) meta.runStartedAt = now;
    if (!count && meta.runStartedAt != null) {
      s.policyRuns.unshift({ id: uid(), number: meta.runNumber, startedAt: meta.runStartedAt, endedAt: now, peak: meta.peak, reason: reason || T('本轮结束'), nodeTitle: title || '' });
      meta.runNumber++; meta.runStartedAt = null; meta.peak = 0;
    }
  }
  function archiveOne(s,n,now,batchId,reason,counted=true){
    settleTime(n,now);n.failureCount=(n.failureCount||0)+(counted?1:0);const archived=clone(n);archived.maintenanceSegments.forEach(r=>{if(r.end==null)r.end=Math.max(r.start,now);});archived.status='inactive';archived.freeze=null;archived.timer=null;
    const parent=s.policies.find(p=>p.id===n.parentId),group=s.policies.find(p=>p.id===n.groupId);
    s.policyLibrary.unshift({id:uid(),node:archived,archivedAt:now,batchId,reason,originalParentId:n.parentId||null,originalAdditionalParentIds:clone(n.additionalParentIds||[]),originalGroupId:n.groupId||null,originalParentOriginId:parent?parent.originId:null,originalGroupOriginId:group?group.originId:null,originalParentTitle:parent?parent.title:'',originalGroupTitle:group?group.title:'',associations:clone(s.policyAssociations.filter(l=>l.from===n.id||l.to===n.id)),links:clone(s.policyLinks.filter(l=>l.nodeId===n.id))});n.status='inactive';n.freeze=null;n.timer=null;n.updatedAt=now;
  }
  function deactivate(s,ids,now,reason,type='violated',batchId=uid()){
    const chosen=new Set(ids),affected=s.policies.filter(n=>chosen.has(n.id)),root=s.policies.find(n=>n.id===ids[0])||affected[0];if(!root)return[];
    affected.filter(n=>n.kind==='policy'&&n.status!=='inactive'&&(n.everActivated||n.id===root.id)).forEach(n=>recordGroupFailure(s,n,now,batchId));
    affected.forEach(n=>archiveOne(s,n,now,batchId,reason,n.status!=='inactive'&&(n.everActivated||n.id===root.id)));s.policies=s.policies.filter(n=>!chosen.has(n.id));cleanReferences(s);entry(s,type,root,now,{reason,affected:affected.map(n=>n.id),batchId});return affected.map(n=>n.id);
  }
  function extinguish(s,ids,now,reason,type='violated',batchId=uid()){
    const root=s.policies.find(n=>n.id===ids[0]),affected=[];let lost=0;
    ids.forEach(id=>{const n=s.policies.find(n=>n.id===id);if(!n||n.kind==='group'||n.status==='inactive')return;if(n.kind==='policy'&&['active','frozen'].includes(n.status))lost+=1+(n.reinforcement||0);
      if(n.kind==='policy'&&(n.everActivated||id===ids[0])){recordGroupFailure(s,n,now,batchId);n.failureCount=(n.failureCount||0)+1;}
      n.status='inactive';n.freeze=null;n.timer=null;n.updatedAt=now;settleTime(n,now);affected.push(id);
    });if(root&&affected.length)entry(s,type,root,now,{reason,affected,batchId,lost});return affected;
  }
  function releaseGroup(s,g,now,archive,reason){
    const groupId=g.groupId||null,cluster=g.layoutClusterId||uid(),members=groupMembers(s,g.id).map(n=>n.id),batchId=uid();
    if(archive)archiveOne(s,g,now,batchId,reason,g.status!=='inactive'&&g.everActivated);
    s.policies.forEach(n=>{if(n.id===g.id)return;if(n.groupId===g.id){n.groupId=groupId;n.layoutClusterId=cluster;}if(n.parentId===g.id){n.parentId=null;n.layoutClusterId=cluster;}n.additionalParentIds=n.additionalParentIds.filter(id=>id!==g.id);});
    s.policies=s.policies.filter(n=>n.id!==g.id);cleanReferences(s);entry(s,archive?'archived':'deleted',g,now,{reason,affected:[g.id],preservedMembers:members,groupOnly:true,batchId});updateRun(s,now,reason,g.title);
  }
  function isTopGroup(s,g){return !!g&&g.kind==='group'&&!g.groupId;}
  function groupHealth(s,g){
    // Failure history stays in the ledger; only current, practiced members use
    // the group's tolerance. Removing or replacing a member releases its slot.
    const members=groupMembers(s,g.id).filter(n=>n.kind==='policy'&&(n.everActivated||n.status==='inactive'));
    const alive=members.filter(n=>['active','frozen'].includes(n.status)).length,failed=members.length-alive,tolerance=groupOwner(s,g).tolerance;
    return {total:members.length,alive,failed,tolerance,valid:failed<=tolerance};
  }
  function violate(s,n,now,reason='',manualArchive=false,forceExtinguish=false){
    need(['active','frozen'].includes(n.status)||manualArchive,T('请对已点亮的国策进行判定'));
    if(!manualArchive&&!forceExtinguish&&n.reinforcement>0){const oldLevel=n.reinforcement;n.reinforcement=n.releaseMode==='one'?oldLevel-1:0;if(n.status==='frozen'){n.status='active';n.freeze=null;}n.updatedAt=now;entry(s,'reinforcement_used',n,now,{from:oldLevel,to:n.reinforcement,reason});return;}
    const ids=descendants(s,n.id),changed=manualArchive?deactivate(s,ids,now,reason,'archived'):extinguish(s,ids,now,reason);
    updateRun(s,now,reason||(manualArchive?T('手动移入国策库'):T('熄灭并回滚分支，保留在树上')),n.title);return changed;
  }
  function done(s, n, now, notes = '', emitLinks = true) {
    need(n.status === 'active', n.status === 'frozen' ? T('冻结的国策需先复验恢复') : T('请先正式点亮该国策'));
    const today = day(now);
    if (s.policyEvents.some(e => e.originId === n.originId && e.day === today && ['executed', 'activated'].includes(e.type))) { if (emitLinks) onEvent(s, 'policy_executed', n.id, now); return false; }
    settleTime(n,now); n.updatedAt = now;
    entry(s, 'executed', n, now, { day: today, notes });
    if (emitLinks) onEvent(s, 'policy_executed', n.id, now); return true;
  }
  function onEvent(s, trigger, targetId, now) {
    const today = day(now);
    s.policyLinks.filter(l => l.enabled && l.trigger === trigger && (trigger === 'policy_executed' ? l.nodeId === targetId : l.targetId === targetId)).forEach(l => {
      if (l.lastDay === today) return; l.lastDay = today;
      const n = s.policies.find(n => n.id === l.nodeId);
      if (!n || n.status !== 'active') { entry(s, 'link_skipped', n, now, { linkId: l.id, reason: T('关联国策未点亮或已冻结') }); return; }
      if (l.mode === 'auto' && ['mark_done', 'mark_failed'].includes(l.effect)) {
        if (l.effect === 'mark_done') done(s, n, now, T('来自任务联动'), false);
        else violate(s, n, now, T('来自任务中断联动'));
        entry(s, 'link_executed', n, now, { linkId: l.id, targetId, trigger });
      } else {
        s.policyPrompts.unshift({ id: uid(), linkId: l.id, nodeId: n.id, nodeTitle: n.title, targetId: l.targetId, effect: l.effect, at: now });
        if (s.policyPrompts.length > 200) s.policyPrompts.length = 200;
      }
    });
  }
  function activationAllowed(s, n, now) {
    need(n.kind === 'policy', T('正式点亮适用于国策；分组和便签可直接自由编辑'));
    need(['draft','inactive'].includes(n.status), T('这个国策已点亮或已暂停'));
    str(n.rule, 2000, T('精准规则'), true);
    const seen=new Set([n.id]),queue=[...parentIds(n),n.groupId].filter(Boolean);
    while(queue.length){const id=queue.shift();if(seen.has(id))continue;seen.add(id);const p=node(s,id);if(p.kind==='policy')need(p.status==='active',T`请先点亮前置国策：${p.title}`);queue.push(...parentIds(p));if(p.groupId)queue.push(p.groupId);}
    need(s.policySettings.mode !== 'strict' || s.policySettings.lastActivatedDay !== day(now), T('严格模式今天已经点亮过一个国策；草稿仍可自由编辑'));
  }
  // ---- Drag-and-drop placement (2.9.7) ----
  // A drop follows the same rules as the editor: parents stay in the same
  // group, nothing can move into itself or its own branch, a lit policy only
  // sits under lit prerequisites, and a move may not push a lit group past its
  // tolerance. Modes: child (under a card), into (into a group), before/after
  // (beside a card, same level), root (outermost level).
  const DROP_MODES = ['child', 'into', 'before', 'after', 'root'];
  const placementKey = n => [n.parentId || '', n.layoutParentId || '', n.groupId || ''].join('|');
  function movingSubtree(s, n) {
    // The card plus the cards drawn under it inside its current group.
    const group = n.groupId || null, result = [], seen = new Set(), queue = [n.id];
    while (queue.length) {
      const id = queue.shift();
      if (seen.has(id)) continue;
      seen.add(id);
      const item = s.policies.find(p => p.id === id);
      if (!item) continue;
      result.push(item);
      s.policies.filter(p => (p.groupId || null) === group && (p.parentId === id || p.layoutParentId === id)).forEach(p => queue.push(p.id));
    }
    return result;
  }
  function litPrerequisites(s, n) {
    if (!['active', 'frozen'].includes(n.status)) return;
    const seen = new Set([n.id]), queue = [...parentIds(n), n.groupId].filter(Boolean);
    while (queue.length) {
      const id = queue.shift();
      if (seen.has(id)) continue;
      seen.add(id);
      const p = s.policies.find(x => x.id === id);
      if (!p) continue;
      if (p.kind === 'policy') need(['active', 'frozen'].includes(p.status), T`已点亮的国策只能放在已点亮的前置下：「${p.title}」还没点亮`);
      queue.push(...parentIds(p));
      if (p.groupId) queue.push(p.groupId);
    }
  }
  function structureCheck(s) {
    const byId = new Map(s.policies.map(n => [n.id, n]));
    s.policies.forEach(n => {
      if (n.groupId) need((byId.get(n.groupId) || {}).kind === 'group', T('所属国策组不存在'));
      if (n.parentId) { const p = byId.get(n.parentId); need(p && (p.groupId || null) === (n.groupId || null), T('前置国策需要在同一个组内')); }
      let g = n.groupId; const seen = new Set();
      while (g && !seen.has(g)) { seen.add(g); need(n.parentId !== g, T('组内国策不能把所属组设为前置')); g = (byId.get(g) || {}).groupId; }
    });
    const visiting = new Set(), finished = new Set();
    const walk = id => {
      if (finished.has(id)) return;
      need(!visiting.has(id), T('不能放进自己或自己的下级里'));
      visiting.add(id);
      const n = byId.get(id);
      if (n) { parentIds(n).forEach(walk); if (n.layoutParentId) walk(n.layoutParentId); if (n.groupId) walk(n.groupId); }
      visiting.delete(id); finished.add(id);
    };
    s.policies.forEach(n => walk(n.id));
  }
  function planDrop(s, a) {
    need(DROP_MODES.includes(a.mode), T('拖放位置无效'));
    const n = node(s, a.id), target = a.mode === 'root' ? null : node(s, a.targetId);
    const blocked = new Set(descendants(s, n.id));
    movingSubtree(s, n).forEach(p => blocked.add(p.id));
    if (target) need(!blocked.has(target.id), target.id === n.id ? T('不能放到自己身上') : T('不能放进自己的下级里'));
    const mode = a.mode === 'child' && target.kind === 'group' ? 'into' : a.mode;
    let groupId = null, parentId = null, layoutParentId = null;
    if (mode === 'child') { groupId = target.groupId || null; parentId = target.id; }
    else if (mode === 'into') groupId = target.id;
    else if (mode === 'before' || mode === 'after') {
      groupId = target.groupId || null; parentId = target.parentId || null;
      layoutParentId = parentId ? null : target.layoutParentId || null;
    }
    need(!groupId || !blocked.has(groupId), T('不能放进自己或自己下级的组里'));
    need(!parentId || !blocked.has(parentId), T('不能放进自己的下级里'));
    need(!layoutParentId || !blocked.has(layoutParentId), T('不能排到自己的下级下面'));
    if (!['before', 'after'].includes(mode)) need(placementKey({ parentId, layoutParentId, groupId }) !== placementKey(n), mode === 'root' ? T('已经在最外层') : T('已经在这里了'));
    const beforeKey = placementKey(n), beforePeers = peers(s, n).map(p => p.id).join();
    const healthy = s.policies.filter(g => g.kind === 'group' && g.status === 'active' && groupHealth(s, g).valid);
    if ((n.groupId || null) !== groupId) movingSubtree(s, n).forEach(p => { p.groupId = groupId; p.layoutClusterId = null; });
    n.parentId = parentId; n.layoutParentId = layoutParentId; n.relation = 'branch';
    // Relations that would now cross a group boundary are released.
    const byId = new Map(s.policies.map(p => [p.id, p])), chain = new Set();
    for (let g = groupId; g && !chain.has(g); g = (byId.get(g) || {}).groupId) chain.add(g);
    s.policies.forEach(p => {
      if (p.parentId) { const q = byId.get(p.parentId); if (!q || (q.groupId || null) !== (p.groupId || null)) p.parentId = null; }
      if (p.layoutParentId) { const q = byId.get(p.layoutParentId); if (!q || p.parentId || (q.groupId || null) !== (p.groupId || null)) p.layoutParentId = null; }
      p.additionalParentIds = (p.additionalParentIds || []).filter(id => {
        const q = byId.get(id);
        if (!q || id === p.id || id === p.parentId || id === p.groupId) return false;
        if (p.id === n.id && (blocked.has(id) || chain.has(id))) return false;
        return p.kind === 'group' || (q.groupId || null) === (p.groupId || null);
      });
    });
    const list = s.policies.filter(p => p.id !== n.id && (p.parentId || p.layoutParentId || null) === (n.parentId || n.layoutParentId || null) && (p.groupId || null) === (n.groupId || null)).sort((x, y) => x.order - y.order);
    let index = list.length;
    if (mode === 'before' || mode === 'after') { const i = list.findIndex(p => p.id === target.id); if (i >= 0) index = i + (mode === 'after' ? 1 : 0); }
    list.splice(index, 0, n); list.forEach((p, i) => { p.order = i; });
    need(placementKey(n) !== beforeKey || peers(s, n).map(p => p.id).join() !== beforePeers, T('位置没有变化'));
    litPrerequisites(s, n);
    structureCheck(s);
    healthy.forEach(g => { if (s.policies.includes(g)) need(groupHealth(s, g).valid, T`放进去会让「${g.title}」超出容错并熄灭，已阻止`); });
    return { mode, groupId, parentId };
  }
  // Dry runs on shallow copies: planDrop only reassigns top-level fields.
  const dropCopy = s => ({ policies: s.policies.map(n => Object.assign({}, n, { additionalParentIds: (n.additionalParentIds || []).slice() })) });
  function dropCheck(s, a) {
    try { planDrop(dropCopy(s), a); return ''; } catch (error) { return error.message; }
  }
  function dropPreview(s, a, heights = {}) {
    // Where every card and group frame would stand after this drop, so the
    // canvas can make room before the finger is lifted. Null if not allowed.
    try {
      const t = dropCopy(s); planDrop(t, a); reconcileLayoutLinks(t);
      return layout(Object.assign({}, s, { policies: t.policies }), 'down', heights);
    } catch (_) { return null; }
  }
  function apply(s, a, now = Date.now()) {
    ensure(s); refreshRuntime(s,now);let n;
    switch (a.type) {
      case 'policy_create': {
        (a.media || []).forEach(file => { if (!s.policyMedia.some(f => f.id === file.id)) s.policyMedia.push(clone(file)); });
        n = make(a.node || {}, now); need(!s.policies.some(x => x.id === n.id), T('节点编号已存在'));
        if(n.imageIds.length&&a.node.imageSize==null)n.imageSize=imageDefaults(s.policyMedia.find(m=>m.id===n.imageIds[0])).imageSize;
        if(n.parentId){const p=node(s,n.parentId);if(p.kind==='group'&&a.node.relation==='member'){n.groupId=p.id;n.parentId=null;}else if(!Object.prototype.hasOwnProperty.call(a.node,'groupId'))n.groupId=p.groupId||null;}assertGroup(s,n.id,n.groupId);
        if(a.node.order==null)n.order=Math.max(-1,...children(s,n.parentId).map(p=>p.order))+1;
        s.policies.push(n); assertParent(s, n.id, n.parentId); assertLayoutLink(s,n); break;
      }
      case 'policy_edit': {
        n = node(s, a.id); const before = editable(n), patch = a.patch || {};
        if(patch.groupId!==undefined)assertGroup(s,n.id,patch.groupId);
        if(patch.kind&&patch.kind!=='group'&&n.kind==='group')need(!groupMembers(s,n.id).length,T('请先移出组内成员，或使用仅移除这个组'));
        if(patch.groupId!==undefined&&(patch.groupId||null)!==(n.groupId||null)){
          const previous=n.groupId||null,queue=[n.id],seen=new Set();while(queue.length){const id=queue.shift();if(seen.has(id))continue;seen.add(id);children(s,id).filter(p=>(p.groupId||null)===previous).forEach(p=>queue.push(p.id));const item=node(s,id);item.groupId=patch.groupId||null;}
          const parent=s.policies.find(p=>p.id===n.parentId);if(parent&&(parent.groupId||null)!==(n.groupId||null))n.parentId=null;n.layoutClusterId=null;
        }
        EDIT_FIELDS.forEach(k => { if (Object.prototype.hasOwnProperty.call(patch, k)) n[k] = clone(patch[k]); });
        assertParent(s,n.id,n.parentId);n.additionalParentIds=[...new Set(n.additionalParentIds)].filter(id=>id!==n.parentId);
        if (Object.prototype.hasOwnProperty.call(patch, 'layoutParentId')) assertLayoutLink(s, n);
        n.updatedAt = now;
        if (['title', 'rule', 'trigger', 'criterion', 'notes', 'imageIds', 'levelRules', 'customFields'].some(k => JSON.stringify(before[k]) !== JSON.stringify(n[k]))) {
          n.versions.unshift({ at: now, data: before }); if (n.versions.length > 20) n.versions.length = 20;
        }
        break;
      }
      case 'policy_move': (a.positions || []).forEach(p => { const item = node(s, p.id); item.x = p.x; item.y = p.y; }); break;
      case 'policy_reparent': {n=node(s,a.id);assertParent(s,n.id,a.parentId||null);const p=a.parentId?node(s,a.parentId):null;if(p&&p.kind==='group'&&a.relation==='member'){assertGroup(s,n.id,p.id);n.groupId=p.id;n.parentId=null;}else n.parentId=p&&p.id===n.groupId?null:a.parentId||null;n.layoutParentId=null;n.relation='branch';n.order=Math.max(-1,...peers(s,n).filter(p=>p.id!==n.id).map(p=>p.order))+1;break;}
      case 'policy_drop': n = node(s, a.id); planDrop(s, a); n.updatedAt = now; break;
      case 'policy_reorder': {n=node(s,a.id);need(a.direction===-1||a.direction===1,T('左右顺序方向无效'));const list=peers(s,n),i=list.findIndex(p=>p.id===n.id),j=i+a.direction;need(j>=0&&j<list.length,T('已经在这一侧的最边上'));[list[i],list[j]]=[list[j],list[i]];list.forEach((p,index)=>p.order=index);break;}
      case 'policy_delete':
      case 'policy_delete_drafts': {
        n=node(s,a.id);if(n.kind==='group'&&a.groupOnly===true){releaseGroup(s,n,now,false,T('仅删除国策组，保留成员与内部关系'));break;}const ids=descendants(s,a.id);if(a.type==='policy_delete_drafts')need(ids.every(id=>!node(s,id).everActivated),T('这个分支已点亮，请确认删除整支国策'));
        ids.map(id=>node(s,id)).filter(p=>p.kind==='policy'&&p.everActivated).forEach(p=>recordGroupFailure(s,p,now,'permanent-delete'));entry(s,'deleted',n,now,{affected:ids,days:maintenance(n,now).current});
        s.policies=s.policies.filter(p=>!ids.includes(p.id));s.policyAssociations=s.policyAssociations.filter(l=>!ids.includes(l.from)&&!ids.includes(l.to));
        s.policyLinks=s.policyLinks.filter(l=>!ids.includes(l.nodeId));s.policyPrompts=s.policyPrompts.filter(p=>!ids.includes(p.nodeId));updateRun(s,now,T('主动删除国策'),n.title);break;
      }
      case 'policy_restore_editor': {
        const snapshot = Array.isArray(a.snapshot) ? a.snapshot : a.snapshot && a.snapshot.nodes; need(Array.isArray(snapshot), T('撤销快照无效')); const keep = new Set(snapshot.map(p => p.id));
        s.policies = s.policies.filter(n => keep.has(n.id) || n.everActivated);
        snapshot.forEach(p => { let item = s.policies.find(n => n.id === p.id); if (!item) { item = make(p, p.createdAt || now); s.policies.push(item); } EDIT_FIELDS.forEach(k => { if (p[k] !== undefined) item[k] = clone(p[k]); }); });
        if (a.snapshot.associations) s.policyAssociations = clone(a.snapshot.associations);
        s.policyAssociations = s.policyAssociations.filter(l => s.policies.some(n => n.id === l.from) && s.policies.some(n => n.id === l.to)); break;
      }
      case 'policy_copy_branch': {
        const ids = descendants(s, a.id), mapping = new Map(ids.map(id => [id, uid()]));
        ids.forEach(id => { const old = node(s, id), item = make(Object.assign(editable(old), { id: mapping.get(id), originId: mapping.get(id), parentId:mapping.get(old.parentId)||old.parentId,layoutParentId:mapping.get(old.layoutParentId)||old.layoutParentId,additionalParentIds:old.additionalParentIds.map(id=>mapping.get(id)||id),groupId:mapping.get(old.groupId)||old.groupId,title: id === a.id ? T`${old.title} 副本` : old.title, x: old.x + 50, y: old.y + 50 }), now); s.policies.push(item); }); break;
      }
      case 'policy_layout': { const p = layout(s, a.direction, a.heights); p.forEach((pos, id) => Object.assign(node(s, id), pos)); s.policySettings.layoutDirection = a.direction === 'down' ? 'down' : 'right'; break; }
      case 'policy_activate': {
        n = node(s, a.id); activationAllowed(s, n, now); need(a.verified === true, T('请确认今天已经做到了这条国策的要求'));
        if(n.status==='inactive'){n.maintenanceBase=maintenance(n,now).total;n.maintenanceBaseLastDay=n.lastDoneDay||'';n.maintenanceSegments=[];}
        n.status='active';n.everActivated=true;n.activatedAt=now;n.updatedAt=now;let groupId=n.groupId;const healed=new Set();while(groupId&&!healed.has(groupId)){healed.add(groupId);const g=s.policies.find(p=>p.id===groupId);if(!g)break;g.groupFailures=g.groupFailures.filter(f=>f.originId!==n.originId);groupId=g.groupId;}
        const today = day(now), seen = s.policyEvents.some(e => e.originId === n.originId && e.day === today && ['activated', 'executed'].includes(e.type));
        settleTime(n,now);
        s.policySettings.lastActivatedDay = today; entry(s, 'activated', n, now, { day: today }); updateRun(s, now); if (!seen) onEvent(s, 'policy_executed', n.id, now); break;
      }
      case 'policy_done': n = node(s, a.id); done(s, n, now, str(a.notes || '', 600, T('备注'))); break;
      case 'policy_not_triggered': n = node(s, a.id); need(n.status === 'active', T('请先点亮国策')); entry(s, 'not_triggered', n, now, { day: day(now), notes: str(a.notes || '', 600, T('备注')) }); break;
      case 'policy_review': { const e = s.policyEvents.find(e => e.id === a.eventId); need(e && LOSS_TYPES.includes(e.type), T('这条记录不能写复盘')); const text = str(a.text || '', 2000, T('复盘笔记')).trim(); if (text) { e.review = text; e.reviewedAt = e.reviewedAt || now; } else { delete e.review; delete e.reviewedAt; } break; }
      case 'policy_review_hide': {
        // Removing a review keeps its text, so it can be brought back.
        const found = s.policyEvents.filter(e => LOSS_TYPES.includes(e.type) && (a.all === true ? e.reviewHidden : e.id === a.eventId)); need(found.length, T('这条复盘记录已不存在'));
        found.forEach(e => { if (a.hidden === false) delete e.reviewHidden; else e.reviewHidden = true; }); break;
      }
      case 'policy_fail':n=node(s,a.id);violate(s,n,now,str(a.reason||'',600,T('原因')),false,true);break;
      case 'policy_archive': n=node(s,a.id);if(n.kind==='group'&&a.groupOnly===true)releaseGroup(s,n,now,true,str(a.reason||T('仅归档国策组，保留成员与内部关系'),600,T('原因')));else violate(s,n,now,str(a.reason||T('手动归档'),600,T('原因')),true);break;
      case 'policy_remove_inactive': {
        const ids = descendants(s, a.id); need(ids.every(id => ['draft', 'inactive'].includes(node(s, id).status)), T('请先归档仍在执行的分支'));
        s.policies = s.policies.filter(n => !ids.includes(n.id)); s.policyAssociations = s.policyAssociations.filter(l => !ids.includes(l.from) && !ids.includes(l.to)); s.policyLinks = s.policyLinks.filter(l => !ids.includes(l.nodeId)); break;
      }
      case 'policy_restore_library': {
        const old=s.policyLibrary.find(e=>e.id===a.entryId&&!e.deletedAt);need(old,T('这条国策库记录已不存在'));const entries=a.branch?libraryBranch(s,old.id):[old],selected=new Set(entries.map(e=>e.id));
        if(a.parentId)node(s,a.parentId);if(a.groupId)need(node(s,a.groupId).kind==='group',T('请选择仍在树中的国策组'));
        const mapping=new Map(entries.map(e=>[e.node.id,s.policies.some(n=>n.id===e.node.id)?uid():e.node.id]));
        const target=id=>!id?null:mapping.get(id)||(s.policies.find(n=>n.id===id)||{}).id||null,original=a.original===true?originalPlacement(s,entries,mapping):null;
        entries.forEach(e=>{const oldParent=e.originalParentId===undefined?e.node.parentId:e.originalParentId,oldGroup=e.originalGroupId===undefined?e.node.groupId:e.originalGroupId;
          let place;if(original){const o=original.get(e.id);place={parentId:o.parent,layoutParentId:o.layoutParent,additionalParentIds:o.extra,groupId:o.group};}
          else{const internalGroup=a.keepGroups===true&&mapping.has(oldGroup),group=internalGroup?mapping.get(oldGroup):a.groupId||null,parent=a.keepHierarchy===true&&mapping.has(oldParent)?mapping.get(oldParent):internalGroup?null:a.parentId||null;
            place={parentId:parent,layoutParentId:!parent&&a.keepReferences===true?target(e.node.layoutParentId):null,additionalParentIds:a.keepHierarchy===true?(e.originalAdditionalParentIds||e.node.additionalParentIds||[]).filter(id=>mapping.has(id)).map(id=>mapping.get(id)):[],groupId:group};}
          const restored=make(Object.assign(editable(e.node),{id:mapping.get(e.node.id),originId:e.node.originId},place,{relation:'branch'}),now);restored.totalDays=maintenance(e.node,e.archivedAt).total;restored.maintenanceBase=restored.totalDays;restored.maintenanceBaseLastDay=e.node.lastDoneDay||'';restored.maxReinforcement=e.node.maxReinforcement;restored.failureCount=e.node.failureCount||0;restored.versions=[{at:now,data:editable(e.node)},...clone(e.node.versions||[])].slice(0,20);s.policies.push(restored);});
        entries.forEach(e=>{(e.links||[]).forEach(l=>{const link=clone(l);link.nodeId=target(l.nodeId);if(link.nodeId&&!s.policyLinks.some(p=>p.id===link.id))s.policyLinks.push(link);});if(a.keepReferences===true||original)(e.associations||[]).forEach(l=>{const from=target(l.from),to=target(l.to);if(from&&to&&from!==to&&!s.policyAssociations.some(p=>p.from===from&&p.to===to||p.from===to&&p.to===from))s.policyAssociations.push({...clone(l),id:uid(),from,to});});});
        s.policyLibrary=s.policyLibrary.filter(e=>!selected.has(e.id));entry(s,'restored',s.policies.find(n=>n.id===mapping.get(old.node.id)),now,{affected:entries.map(e=>mapping.get(e.node.id)),reason:original?T('恢复候选；回到归档前的位置与关系'):a.keepHierarchy===true?T('恢复候选；保留所选节点内部父子关系，位置另选'):T('恢复候选；拆开原父子关系，位置另选')});break;
      }
      case 'policy_delete_library': {const entries=a.branch?libraryBranch(s,a.entryId):s.policyLibrary.filter(e=>e.id===a.entryId);need(entries.length,T('这条国策库记录已不存在'));const ids=new Set(entries.map(e=>e.id));s.policyLibrary=s.policyLibrary.filter(e=>!ids.has(e.id));break;}
      case 'policy_icon_import': {
        (a.media||[]).forEach(f=>{if(!s.policyMedia.some(m=>m.id===f.id))s.policyMedia.push(clone(f));});
        for(const icon of a.icons||[]){if(!s.policyIcons.some(i=>!i.deletedAt&&i.mediaId===icon.mediaId&&i.game===icon.game&&i.category===icon.category&&i.name===icon.name))s.policyIcons.push(Object.assign({id:uid(),createdAt:now,deletedAt:null},clone(icon)));}break;
      }
      case 'policy_icon_edit': { const icon=s.policyIcons.find(i=>i.id===a.id);need(icon,T('图标不存在'));['name','game','category'].forEach(k=>{if(a.patch&&a.patch[k]!=null)icon[k]=a.patch[k];});break; }
      case 'policy_icon_category': { s.policyIcons.filter(i=>i.game===a.game&&(i.category===a.category||i.category.startsWith(a.category+'/'))).forEach(i=>{i.game=a.newGame;i.category=a.newCategory+i.category.slice(a.category.length);});break; }
      case 'policy_icon_delete': { need(s.policyIcons.some(i=>i.id===a.id),T('图标不存在'));s.policyIcons=s.policyIcons.filter(i=>i.id!==a.id);break; }
      case 'policy_refresh': break;
      case 'policy_reinforce': n = node(s, a.id); need(n.status === 'active', T('请先点亮国策')); need(a.verified === true, T('请确认已满足本级强化条件')); need(n.reinforcement < n.levelRules.length, T('请先在属性中填写下一等级的强化条件')); n.reinforcement++; n.maxReinforcement = Math.max(n.maxReinforcement, n.reinforcement); entry(s, 'reinforced', n, now, { level: n.reinforcement, rule: n.levelRules[n.reinforcement - 1] }); break;
      case 'policy_freeze': {
        need(s.policySettings.freezeEnabled, T('请先在国策设置中启用冻结机制')); need(Number.isFinite(a.until) && a.until > now, T('请选择未来的复验时间')); const rule = str(a.rule || s.policySettings.freezeRule, 600, T('冻结依据'), true);
        const ids = a.ids || descendants(s, a.id); need(ids.length, T('请选择冻结范围'));
        ids.forEach(id => { const p = node(s, id); if (p.status === 'active') { p.status = 'frozen'; p.freeze = { from: now, until: a.until, rule }; } });
        entry(s, 'frozen', a.id ? node(s, a.id) : null, now, { affected: ids, until: a.until, rule }); break;
      }
      case 'policy_thaw': {
        const root=s.policies.find(n=>n.id===a.id),ids=a.ids||descendants(s,a.id),passed=new Set(a.passedIds||[]);
        ids.forEach(id=>{const p=s.policies.find(n=>n.id===id);if(!p)return;if(p.kind==='group'&&p.status==='frozen'){p.status='draft';p.freeze=null;p.resumeMaintenance=true;}else if(p.status==='frozen'&&passed.has(id)){p.status='active';p.freeze=null;}});
        ids.forEach(id=>{const p=s.policies.find(n=>n.id===id);if(p&&p.status==='frozen'&&!passed.has(id))violate(s,p,now,T('冻结复验未满足'));});entry(s,'reviewed',root||null,now,{affected:ids,passed:[...passed]});break;
      }
      case 'policy_timer': n = node(s, a.id); need(n.timerMinutes > 0, T('请先设置触发后的限时')); n.timer = a.stop ? null : { from: now, due: now + n.timerMinutes * 60000 }; entry(s, a.stop ? 'timer_stopped' : 'timer_started', n, now); break;
      case 'policy_associate': {
        node(s, a.from); node(s, a.to); need(a.from !== a.to, T('关联线需要两个节点'));
        if (!s.policyAssociations.some(l => l.from === a.from && l.to === a.to || l.from === a.to && l.to === a.from)) s.policyAssociations.push({ id: uid(), from: a.from, to: a.to, color: a.color || '#8b8b80', label: str(a.label || '', 100, T('关联说明')) }); break;
      }
      case 'policy_remove_association': { const old = s.policyAssociations.find(l => l.id === a.id); if (old) s.policyAssociations = s.policyAssociations.filter(l => !(l.from === old.from && l.to === old.to || l.from === old.to && l.to === old.from)); break; }
      case 'policy_link': {
        const l = clone(a.link); node(s, l.nodeId); need(s.chains.some(c => c.id === l.targetId) || s.nodes.some(n => n.id === l.targetId && n.nodeType === 'group'), T('关联任务不存在'));
        const valid = { task_completed: ['mark_done', 'mark_failed'], task_interrupted: ['mark_done', 'mark_failed'], group_cycle_completed: ['mark_done', 'mark_failed'], policy_executed: ['prompt_start', 'prompt_reserve'] };
        need(valid[l.trigger] && valid[l.trigger].includes(l.effect), T('联动事件与效果不匹配')); need(['auto', 'confirm'].includes(l.mode), T('联动方式无效'));
        const old = s.policyLinks.find(x => x.id === l.id); if (old) Object.assign(old, l); else { l.id = uid(); l.enabled = true; l.lastDay = ''; s.policyLinks.push(l); } break;
      }
      case 'policy_unlink': s.policyLinks = s.policyLinks.filter(l => l.id !== a.id); break;
      case 'policy_prompt': {
        const p = s.policyPrompts.find(p => p.id === a.id); need(p, T('这个联动提示已处理'));
        if (a.accept) { if (p.effect === 'mark_done') done(s, node(s, p.nodeId), now, T('确认任务联动')); else if (p.effect === 'mark_failed') violate(s, node(s, p.nodeId), now, T('确认任务中断联动')); }
        s.policyPrompts = s.policyPrompts.filter(p => p.id !== a.id); break;
      }
      case 'policy_media': {
        const file = clone(a.media); if (!s.policyMedia.some(f => f.id === file.id)) s.policyMedia.push(file);
        n = node(s, a.id); if(!n.imageIds.length&&n.imageSize===112)n.imageSize=imageDefaults(file).imageSize;if (!n.imageIds.includes(file.id)) n.imageIds.push(file.id); break;
      }
      case 'policy_settings': {
        const allowed = ['mode', 'freezeEnabled', 'freezeRule', 'stableDays', 'internalDays', 'qualities', 'showAssociations', 'camera'];
        allowed.forEach(k => { if (Object.prototype.hasOwnProperty.call(a.patch || {}, k)) s.policySettings[k] = clone(a.patch[k]); }); break;
      }
      default: throw new Error(T('未知国策操作'));
    }
    reconcileLayoutLinks(s);refreshRuntime(s,now,true);validate(s);return s;
  }
  function mediaIds(s) {
    const ids = new Set();
    const collect = n => { (n.imageIds || []).forEach(id => ids.add(id)); (n.versions || []).forEach(v => (v.data.imageIds || []).forEach(id => ids.add(id))); };
    s.policies.forEach(collect); s.policyLibrary.forEach(e => collect(e.node));s.policyIcons.forEach(i=>ids.add(i.mediaId)); return [...ids];
  }
  function validate(s) {
    ensure(s); const ids = new Set(), media = new Set();
    ['policies', 'policyEvents', 'policyLibrary', 'policyRuns', 'policyLinks', 'policyPrompts', 'policyMedia', 'policyAssociations', 'policyIcons'].forEach(k => need(Array.isArray(s[k]), T`国策数据格式损坏：${k}`));
    need(s.policies.length <= 3000 && s.policyEvents.length <= 50000 && s.policyLibrary.length <= 10000, T('国策数据超过容量'));
    const safeId = id => need(typeof id === 'string' && /^[a-zA-Z0-9_-]{1,160}$/.test(id), T('国策数据编号包含无效字符'));
    ['policyMedia', 'policyEvents', 'policyLibrary', 'policyRuns', 'policyLinks', 'policyPrompts', 'policyAssociations', 'policyIcons'].forEach(k => s[k].forEach(item => safeId(item.id))); s.policySettings.qualities.forEach(q => safeId(q.id));
    s.policyMedia.forEach(f => { str(f.id, 160, T('图片编号'), true); need(!media.has(f.id), T('图片编号重复')); media.add(f.id); need(['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(f.mime), T('图片格式无效')); str(f.name || '', 200, T('图片名称')); num(f.size, 0, 6 * 1024 * 1024, T('图片大小')); num(f.width, 1, 10000, T('图片宽度')); num(f.height, 1, 10000, T('图片高度')); });
    function checkNode(n, main = false) {
      str(n.id, 100, T('国策编号'), true); str(n.originId, 100, T('原始编号'), true); need(/^[a-zA-Z0-9_-]+$/.test(n.id), T('国策编号只允许字母、数字、下划线和短横线'));
      if (main) { need(!ids.has(n.id), T('国策编号重复')); ids.add(n.id); }
      str(n.title, 100, T('国策名称'), true); ['rule', 'trigger', 'criterion'].forEach(k => str(n[k], k === 'rule' ? 2000 : 1000, k)); str(n.notes, 12000, T('备注')); str(n.tags, 300, T('标签'));
      need(['policy', 'group', 'note'].includes(n.kind) && ['draft', 'active', 'frozen', 'inactive'].includes(n.status) && ['branch', 'member'].includes(n.relation), T('国策类型或状态无效'));
      ['color'].forEach(k => need(color(n[k]), T('颜色格式应为#RRGGBB'))); ['fill', 'textColor', 'borderColor', 'lineColor'].forEach(k => need(n[k] === 'auto' || color(n[k]), T('样式颜色无效')));
      need(Array.isArray(n.additionalParentIds)&&n.additionalParentIds.length<=100&&n.additionalParentIds.every(id=>typeof id==='string')&&new Set(n.additionalParentIds).size===n.additionalParentIds.length,T('其他上级最多100项且不能重复'));num(n.order,0,1e9,T('同级顺序'));need(n.groupId==null||typeof n.groupId==='string',T('国策组引用无效'));num(n.failureCount||0,0,1e8,T('失约次数'));need(Array.isArray(n.groupFailures)&&n.groupFailures.length<=50000,T('组失约记录无效'));
      need(n.maintenanceVersion===1&&Array.isArray(n.maintenanceSegments)&&n.maintenanceSegments.length<=10000,T('维持时间记录损坏'));num(n.maintenanceBase,0,1e8,T('历史维持天数'));n.maintenanceSegments.forEach(r=>need(Number.isFinite(r.start)&&r.start>=0&&(r.end==null||Number.isFinite(r.end)&&r.end>=r.start),T('维持时间段无效')));
      num(n.x, -100000, 100000, T('横坐标')); num(n.y, -100000, 100000, T('纵坐标')); num(n.width, 150, 600, T('节点宽度')); num(n.fontSize, 12, 40, T('字号')); num(n.fontWeight, 400, 900, T('字重')); num(n.lineWidth, 1, 8, T('连线宽度')); num(n.imageHeight, 60, 400, T('图片高度'));
      need(['round', 'square', 'pill'].includes(n.shape) && ['tree', 'curve', 'straight', 'step', 'dashed'].includes(n.lineStyle), T('节点或连线样式无效'));
      need(['icon', 'banner', 'background'].includes(n.imageMode) && ['contain', 'cover'].includes(n.imageFit), T('图片排版方式无效')); num(n.imageSize, 32, 160, T('图标尺寸')); num(n.imageOpacity, 0, 65, T('背景图片浓度'));
      need(['solid', 'tint'].includes(n.colorStyle), T('卡片配色方式无效'));
      ['collapsed', 'passive', 'followQuality', 'inheritColor', 'everActivated'].forEach(k => need(typeof n[k] === 'boolean', T('国策开关无效')));
      need(Array.isArray(n.imageIds) && n.imageIds.length <= 30 && n.imageIds.every(id => media.has(id)), T('节点图片引用无效'));
      need(Array.isArray(n.levelRules) && n.levelRules.length <= 30 && n.levelRules.every(v => typeof v === 'string' && v.length <= 1000), T('强化规则无效'));
      need(Array.isArray(n.customFields) && n.customFields.length <= 30, T('自定义字段无效')); n.customFields.forEach(f => { str(f.name, 80, T('字段名称')); str(f.value, 2000, T('字段内容')); });
      num(n.tolerance, 0, 1000, T('容错名额')); num(n.reinforcement, 0, n.levelRules.length, T('强化等级')); num(n.totalDays, 0, 1e8, T('累计天数')); num(n.currentDays, 0, 1e8, T('本轮天数')); num(n.timerMinutes, 0, 10080, T('限时分钟'));
      need(['one', 'base'].includes(n.releaseMode), T('强化回退方式无效')); need(Array.isArray(n.versions) && n.versions.length <= 20, T('版本记录无效'));
      if (n.status === 'frozen') need(n.freeze && Number.isFinite(n.freeze.until) && Number.isFinite(n.freeze.from) && n.freeze.until >= n.freeze.from && typeof n.freeze.rule === 'string', T('冻结数据无效'));
    }
    s.policies.forEach(n => checkNode(n, true));
    s.policies.forEach(n => { if (n.parentId) need(ids.has(n.parentId), T('国策上级节点不存在')); const seen = new Set(); let current = n; while (current) { need(!seen.has(current.id), T('国策依赖不能循环')); seen.add(current.id); current = current.parentId ? s.policies.find(x => x.id === current.parentId) : null; } });
    s.policies.forEach(n=>{if(n.groupId){const g=s.policies.find(p=>p.id===n.groupId);need(g&&g.kind==='group',T('所属国策组不存在'));}if(n.parentId){const p=s.policies.find(p=>p.id===n.parentId);need((p.groupId||null)===(n.groupId||null),T('前置国策跨越了分组，请选择同组前置国策，或调整恢复时的分组选择'));}});
    s.policies.forEach(n=>{let g=n.groupId;const seen=new Set();while(g&&!seen.has(g)){seen.add(g);need(n.parentId!==g,T('组内国策不能把所属组同时设为前置条件'));g=(s.policies.find(p=>p.id===g)||{}).groupId;}});
    const visiting=new Set(),complete=new Set(),walk=id=>{if(complete.has(id))return;need(!visiting.has(id),T('父子依赖与国策分组不能形成循环'));visiting.add(id);const n=s.policies.find(p=>p.id===id);if(n){parentIds(n).forEach(parent=>{need(ids.has(parent),T('上级节点已不存在'));walk(parent);});if(n.groupId)walk(n.groupId);}visiting.delete(id);complete.add(id);};s.policies.forEach(n=>walk(n.id));
    s.policies.forEach(n=>n.additionalParentIds.forEach(id=>{const p=s.policies.find(p=>p.id===id);need(p&&id!==n.id&&id!==n.groupId,T('其他上级无效'));if(n.kind!=='group')need((p.groupId||null)===(n.groupId||null),T('普通国策的前置关系不能跨组'));}));
    s.policyLibrary.forEach(e => { str(e.id, 100, T('国策库编号'), true); checkNode(e.node); need(Number.isFinite(e.archivedAt), T('归档时间无效'));need(e.deletedAt==null||Number.isFinite(e.deletedAt)&&e.deletedAt>0,T('国策库删除时间无效')); });
    need(s.policyIcons.length<=10000,T('图标库最多10000张图片'));const iconIds=new Set();s.policyIcons.forEach(i=>{need(!iconIds.has(i.id)&&media.has(i.mediaId),T('图标编号重复或图片缺失'));iconIds.add(i.id);str(i.name,160,T('图标名称'),true);str(i.game,100,T('游戏名称'),true);str(i.category,400,T('图标分类'),true);need(Number.isFinite(i.createdAt),T('图标创建时间无效'));need(i.deletedAt==null||Number.isFinite(i.deletedAt)&&i.deletedAt>0,T('图标删除时间无效'));});
    s.policyAssociations.forEach(l => need(ids.has(l.from) && ids.has(l.to) && l.from !== l.to && color(l.color), T('关联线数据无效')));
    const meta = s.policySettings; need(['strict', 'free'].includes(meta.mode) && typeof meta.freezeEnabled === 'boolean' && ['down','right'].includes(meta.layoutDirection), T('国策运行设置无效')); str(meta.freezeRule, 600, T('冻结规则')); str(meta.lastActivatedDay, 20, T('点亮日期')); num(meta.stableDays, 1, 3650, T('稳定阶段天数')); num(meta.internalDays, meta.stableDays, 10000, T('熟练阶段天数'));
    need(Array.isArray(meta.qualities) && meta.qualities.length > 0 && meta.qualities.length <= 50, T('品质色分类无效')); const qids = new Set(); meta.qualities.forEach(q => { str(q.id, 100, T('分类编号'), true); str(q.name, 30, T('分类名称'), true); need(!qids.has(q.id) && color(q.color), T('分类颜色或编号无效')); qids.add(q.id); });
    need(meta.camera && Number.isFinite(meta.camera.x) && Number.isFinite(meta.camera.y) && meta.camera.scale >= .15 && meta.camera.scale <= 3, T('画布位置无效'));
    const validLinks = { task_completed: ['mark_done', 'mark_failed'], task_interrupted: ['mark_done', 'mark_failed'], group_cycle_completed: ['mark_done', 'mark_failed'], policy_executed: ['prompt_start', 'prompt_reserve'] };
    s.policyLinks.forEach(l => { str(l.id, 100, T('联动编号'), true); need(ids.has(l.nodeId) && ['auto', 'confirm'].includes(l.mode) && typeof l.enabled === 'boolean' && validLinks[l.trigger] && validLinks[l.trigger].includes(l.effect), T('联动引用无效')); need(s.chains.some(c => c.id === l.targetId) || s.nodes.some(n => n.id === l.targetId && n.nodeType === 'group'), T('关联任务不存在')); });
    s.policyEvents.forEach(e => { str(e.id, 100, T('国策历史编号'), true); str(e.type, 80, T('国策事件'), true); need(Number.isFinite(e.at), T('国策记录时间无效')); });
    return s;
  }
  function insights(s, now = Date.now()) {
    const active = s.policies.filter(n => n.kind === 'policy' && ['active', 'frozen'].includes(n.status)), owned = ownedPolicies(s), recent = s.policyEvents.filter(e => now - e.at <= 14 * DAY && owned(e)), passes = new Set(recent.filter(e => ['executed', 'activated'].includes(e.type)).map(e => e.originId + ':' + e.day)).size, failures = recent.filter(e => ['violated','archived'].includes(e.type)).length;
    return { active: active.length, passive: active.filter(n => n.passive).length, strengthened: active.filter(n => n.reinforcement > 0).length, passes, failures, successRate: passes + failures ? Math.round(100 * passes / (passes + failures)) : null, frozen: active.filter(n => n.status === 'frozen').length, reviews: active.filter(n => n.status === 'frozen' && n.freeze.until <= now).length, library: s.policyLibrary.filter(e=>!e.deletedAt).length, runs: s.policyRuns.length };
  }
  // 2.11 cultivation. 修为 is the strength of the tree as it stands now: every
  // lit policy counts 1 and every reinforcement level 1 more, so it falls when
  // policies go out. 历练 is what a loss is worth once it has been reviewed:
  // writing a review note on the loss claims the points that were lost.
  const REALMS = [T('凡人'), T('练气'), T('筑基'), T('金丹'), T('元婴'), T('化神'), T('炼虚'), T('合体'), T('大乘'), T('渡劫')];
  const STAGES = [T('初期'), T('中期'), T('后期'), T('巅峰')];
  const DAN = [T('未入段'), T('初段'), T('二段'), T('三段'), T('四段'), T('五段'), T('六段'), T('七段'), T('八段'), T('九段')];
  const TRIALS = [T('温室花朵'), T('初出茅庐'), T('历经风雨'), T('身经百战'), T('千锤百炼'), T('处变不惊'), T('举重若轻'), T('独当一面'), T('宠辱不惊'), T('返璞归真')];
  const LOSS_TYPES = ['violated', 'reinforcement_used'];
  function lossOf(e) { return e.type === 'reinforcement_used' ? Math.max(0, (e.from || 0) - (e.to || 0)) : Number.isFinite(e.lost) ? e.lost : (e.affected || []).length || 1; }
  // Permanently deleted policies keep their old events in the ledger, but those
  // no longer belong to anything the user has, so nothing shown may read them.
  function ownedPolicies(s) {
    const ids = new Set();
    s.policies.concat(s.policyLibrary.filter(e => !e.deletedAt).map(e => e.node)).forEach(n => { ids.add(n.id); if (n.originId) ids.add(n.originId); });
    return e => ids.has(e.originId) || ids.has(e.nodeId);
  }
  // Every day a policy stays lit is worth 0.01: to 修为 while it is still lit
  // (this round), and to 历练 for good (all rounds, archived ones included).
  // Points are whole hundredths, so sums never drift.
  function litDays(s, now = Date.now()) {
    const lit = s.policies.filter(n => n.kind === 'policy' && ['active', 'frozen'].includes(n.status));
    const round = lit.reduce((t, n) => t + maintenance(n, now).current, 0);
    const ever = s.policies.filter(n => n.kind === 'policy').reduce((t, n) => t + maintenance(n, now).total, 0)
      + s.policyLibrary.filter(e => !e.deletedAt && e.node.kind === 'policy').reduce((t, e) => t + maintenance(e.node, e.archivedAt).total, 0);
    return { lit, round, ever, daily: lit.filter(n => n.status === 'active').length };
  }
  function cultivation(s, now = Date.now()) {
    const { lit, round, ever, daily } = litDays(s, now), owned = ownedPolicies(s);
    const points = lit.reduce((t, n) => t + 1 + (n.reinforcement || 0), 0) * 100 + round;
    const realm = points <= 0 ? 0 : Math.min(REALMS.length - 1, Math.ceil(points / 1000));
    const here = points <= 0 ? 0 : Math.min(1000, points - (realm - 1) * 1000);
    const stage = points <= 0 ? '' : here >= 1000 ? STAGES[3] : STAGES[Math.max(0, Math.min(2, Math.floor((here - 100) / 300)))];
    const all = s.policyEvents.filter(e => LOSS_TYPES.includes(e.type) && lossOf(e) > 0);
    const losses = all.filter(e => !e.reviewHidden && (e.review || owned(e))).map(e => ({ id: e.id, at: e.at, title: e.title, type: e.type, lost: lossOf(e), review: e.review || '', reviewedAt: e.reviewedAt || null }));
    const trial = losses.reduce((t, l) => t + (l.review ? l.lost : 0), 0) * 100 + ever, rank = Math.min(TRIALS.length - 1, Math.floor(trial / 1000));
    return { value: points / 100, lit: lit.length, daily, days: round, realm, realmName: REALMS[realm], stage, label: REALMS[realm] + stage, dan: DAN[realm], current: here / 100, progress: here / 1000,
      trial: trial / 100, trialDays: ever, trialRank: rank, trialName: TRIALS[rank], trialCurrent: trial >= TRIALS.length * 1000 ? 10 : (trial % 1000) / 100, losses, pending: losses.filter(l => !l.review), hidden: all.filter(e => e.reviewHidden && (e.review || owned(e))).length };
  }
  // What was changed on the tree and when, for the records calendar. Edits are
  // read from the saved versions; several edits on one day count as one.
  const CHANGE_NAMES = { activated: T.as('点亮', 'Lit'), reinforced: T.as('强化', 'Reinforced'), violated: T.as('熄灭', 'Went out'), reinforcement_used: T('消耗强化'), archived: T.as('归档', 'Archived'), restored: T.as('恢复', 'Restored'), frozen: T.as('暂停', 'Paused'), reviewed: T('复验') };
  function policyChanges(s) {
    const owned = ownedPolicies(s), seen = new Set(), list = [];
    const push = (at, type, name, title, origin) => { const key = day(at) + '|' + type + '|' + origin; if (seen.has(key)) return; seen.add(key); list.push({ at, type, name, title, origin }); };
    s.policyEvents.forEach(e => { if (CHANGE_NAMES[e.type] && owned(e)) push(e.at, e.type, CHANGE_NAMES[e.type], e.title, e.originId || e.nodeId); });
    s.policies.concat(s.policyLibrary.filter(e => !e.deletedAt).map(e => e.node)).filter(n => n.kind !== 'note').forEach(n => {
      const origin = n.originId || n.id, restored = at => seen.has(day(at) + '|restored|' + origin);
      if (Number.isFinite(n.createdAt) && !restored(n.createdAt)) push(n.createdAt, 'created', T.as('新建', 'Created'), n.title, origin);
      (n.versions || []).forEach(v => { if (Number.isFinite(v.at) && !restored(v.at) && !seen.has(day(v.at) + '|created|' + origin)) push(v.at, 'edited', T.as('修改', 'Edited'), n.title, origin); });
    });
    return list.sort((a, b) => a.at - b.at);
  }
  // 补充信息 is one free text. Titled fields from before 2.15 are read as lines
  // of it and become part of the text the next time it is edited.
  function infoText(n) { return [n.notes].concat(n.customFields.map(f => f.name && f.value ? f.name + T('：') + f.value : f.name || f.value)).filter(Boolean).join('\n'); }
  return { infoText, REALMS, STAGES, DAN, TRIALS, cultivation, ownedPolicies, policyChanges, QUALITIES, EDIT_FIELDS, imageDefaults, imageFrame, cardWidth, cardMinHeight, maintenance, maintenanceRecords, refreshRuntime, groupOwner, groupMembers, libraryBranch, originalPlacement, peers, parentIds, parentChoices, layoutParentChoices, extraParentChoices, ensure, validate, apply, make, node, children, descendants, assertParent, editable, editorSnapshot, getColor, visible, layout, isTopGroup, groupHealth, insights, mediaIds, onEvent, day, uid, clone, activationAllowed, dropCheck, dropPreview };
});
