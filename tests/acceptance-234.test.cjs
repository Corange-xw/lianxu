const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const C=require('../src/core.js'),P=require('../src/policy-core.js'),G=require('../src/policy-geometry.js'),I=require('../src/importer.js');
const T=Date.parse('2026-10-27T12:00:00+08:00'),M=60000,D=86400000;
const act=(s,type,args={},at=T)=>C.apply(s,{type,...args},at);
const policy=(s,id,args={})=>act(s,'policy_create',{node:{id,title:id,rule:'独立完成本条要求',...args}});
const free=s=>act(s,'policy_settings',{patch:{mode:'free'}});
const light=(s,id,at=T)=>act(s,'policy_activate',{id,verified:true},at);
function taskGroup(){let s=C.initial(T),id=s.chains[0].id;s=act(s,'create_node',{nodeType:'group',name:'验收任务群'});const g=s.nodes.at(-1).id;s=act(s,'configure_group',{nodeId:g,windowMinutes:1});s=act(s,'create_node',{nodeType:'unit',parentId:g,chainId:id,name:'验收单元',goalMinutes:1});return {s,id,g};}
function nestedPolicies(){let s=free(C.initial(T));s=policy(s,'g',{kind:'group',tolerance:1});s=policy(s,'inner',{kind:'group',groupId:'g'});s=policy(s,'d',{groupId:'inner'});s=policy(s,'c',{parentId:'d',groupId:'inner'});s=policy(s,'other',{groupId:'g'});for(const id of ['d','c','other'])s=light(s,id);return s;}

test('最近选择写入备份，恢复后仍保留；已归档或删除的旧偏好不损坏备份',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=act(s,'settings',{lastChainId:id});assert.equal(C.importBackup(C.exportBackup(s,T)).settings.lastChainId,id);
 s=act(s,'archive_chain',{chainId:id});assert.doesNotThrow(()=>C.importBackup(C.exportBackup(s,T)));
 s=act(s,'purge_chain',{chainId:id});const restored=C.importBackup(C.exportBackup(s,T));assert.equal(restored.settings.lastChainId,id);assert.ok(!restored.chains.some(c=>c.id===id));
 const legacy=C.initial(T);delete legacy.settings.lastChainId;assert.equal(C.validateState(legacy).settings.lastChainId,'');assert.throws(()=>act(legacy,'settings',{lastChainId:'missing'}));
});
test('当前会话优先最近链；从预约开始、结束及失败后仍保留实际使用链',()=>{
 let s=C.initial(T),id=s.chains[1].id;s=act(s,'reserve',{chainId:id,reservationMinutes:5});assert.equal(s.settings.lastChainId,id);
 s=act(s,'settings',{lastChainId:s.chains[0].id});assert.equal(s.settings.lastChainId,id);
 s=act(s,'start_reserved',{},T+7*M);s=act(s,'fail_focus',{},T+8*M);assert.equal(s.session,null);assert.equal(s.settings.lastChainId,id);
 s=act(s,'start_direct',{chainId:id,goalMinutes:1},T+9*M);s=act(s,'complete_focus',{},T+10*M);assert.equal(s.settings.lastChainId,id);
});
test('任务群预约实际开始后记住当前链，下一个单元开始后更新最近链',()=>{
 let {s,id,g}=taskGroup();const second=s.chains[1].id;s=act(s,'create_node',{nodeType:'unit',parentId:g,chainId:second,name:'第二单元',goalMinutes:1});s=act(s,'reserve_group',{nodeId:g,reservationMinutes:5});s=act(s,'start_reserved_group',{},T+6*M);
 assert.equal(s.settings.lastChainId,id);s=act(s,'complete_focus',{},T+7*M);assert.equal(s.groupRun.index,1);
 s=act(s,'extend_group',{minutes:10,behavior:'窗口内继续',condition:'本次验收'},T+7*M+1);
 s=act(s,'start_direct',{chainId:second,groupRunId:s.groupRun.id},T+7*M+2);assert.equal(s.settings.lastChainId,second);
});
test('普通预约到原截止和缓冲终点仍可开始，超过1毫秒才逾期',()=>{
 const initial=C.initial(T),id=initial.chains[0].id,reserved=act(initial,'reserve',{chainId:id,reservationMinutes:5});
 assert.equal(reserved.session.deadline,T+5*M);assert.equal(C.reservationDeadline(reserved.session),T+7*M);assert.equal(C.overdue(reserved.session,T+5*M+1),false);assert.equal(C.reservationInGrace(reserved.session,T+5*M+1),true);
 for(const at of [T+5*M,T+5*M+1,T+7*M]){const s=act(reserved,'start_reserved',{},at);assert.equal(s.session.startedAt,at);assert.equal(s.chains[0].aux.streak,1);assert.equal(s.chains[0].rules.length,initial.chains[0].rules.length);}
 assert.equal(C.overdue(reserved.session,T+7*M+1),true);assert.throws(()=>act(reserved,'start_reserved',{},T+7*M+1),/逾期/);
});
test('预约及2分钟缓冲不计入专注，实际开始后累计',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=act(s,'reserve',{chainId:id,reservationMinutes:5,goalMinutes:1});s=act(s,'start_reserved',{},T+6*M);assert.equal(C.elapsed(s.session,T+6*M),0);s=act(s,'complete_focus',{},T+7*M);assert.equal(s.events.find(e=>e.type==='focus_success').elapsedMs,M);
});
test('任务群预约共用2分钟缓冲，超出后才允许创建逾期判例',()=>{
 const {s:base,g}=taskGroup(),reserved=act(base,'reserve_group',{nodeId:g,reservationMinutes:5});assert.equal(reserved.groupReservation.deadline,T+5*M);
 const started=act(reserved,'start_reserved_group',{},T+7*M);assert.equal(started.session.phase,'running');assert.equal(started.nodes.find(n=>n.id===g).aux.streak,1);assert.equal(started.nodes.find(n=>n.id===g).rules.length,0);
 assert.throws(()=>act(reserved,'start_reserved_group',{},T+7*M+1),/逾期/);assert.throws(()=>act(reserved,'judge_group_reservation',{allow:true,behavior:'忘点',condition:'验收'},T+6*M),/尚未逾期/);
});
test('任务群执行总窗口从实际开始起算，不额外增加2分钟',()=>{
 let {s,g}=taskGroup();s=act(s,'reserve_group',{nodeId:g,reservationMinutes:5});s=act(s,'start_reserved_group',{},T+7*M);assert.equal(s.groupRun.deadline,T+8*M);
 s=act(s,'complete_focus',{},T+8*M+1);assert.equal(s.groupRun.pendingStep,true);assert.equal(s.nodes.find(n=>n.id===g).streak,0);
});
test('升级进行中的旧式预约，沿用当前截止时间及原有缓冲', () => {
 const initial = C.initial(T), id = initial.chains[0].id;
 const legacy = act(initial,'reserve',{chainId:id,reservationMinutes:5});
 Object.assign(legacy.session,{secondarySignal:'打开教材',secondaryMinutes:2,reservationStage:'instant',instantAt:T+7*M,deadline:T+9*M});
 const loaded = C.validateState(legacy,true);
 assert.equal(loaded.session.deadline,T+9*M);
 assert.equal(loaded.session.secondarySignal,undefined);
 assert.equal(C.reservationDeadline(loaded.session),T+11*M);
 assert.throws(() => act(loaded,'start_reserved',{},T+11*M+1),/逾期/);
 const started = act(loaded,'start_reserved',{},T+11*M);
 assert.equal(started.chains[0].aux.streak,1);
});

test('熄灭保留节点和整条依赖分支，不进入国策库且无关国策不受影响',()=>{
 let s=free(C.initial(T));s=policy(s,'a');s=policy(s,'b',{parentId:'a'});s=policy(s,'c',{parentId:'b'});s=policy(s,'outside');for(const id of ['a','b','c','outside'])s=light(s,id);
 s=act(s,'policy_fail',{id:'a'},T+D);for(const id of ['a','b','c']){assert.equal(P.node(s,id).status,'inactive');assert.equal(P.node(s,id).failureCount,1);}assert.equal(P.node(s,'outside').status,'active');assert.equal(P.node(s,'b').parentId,'a');assert.equal(s.policyLibrary.length,0);
 const days=P.maintenance(P.node(s,'a'),T+20*D).current;assert.equal(days,2);assert.doesNotThrow(()=>C.validateState(s));
});
test('组按所有层级成员和共享容错自动点亮，无需先点亮组',()=>{
 let s=nestedPolicies();assert.equal(P.node(s,'g').status,'active');assert.equal(P.node(s,'inner').status,'active');assert.equal(P.groupHealth(s,P.node(s,'g')).total,3);assert.equal(P.groupHealth(s,P.node(s,'inner')).tolerance,1);
 s=act(s,'policy_fail',{id:'c'});assert.equal(P.node(s,'g').status,'active');assert.equal(P.groupHealth(s,P.node(s,'g')).failed,1);assert.equal(P.node(s,'d').status,'active');
 s=act(s,'policy_fail',{id:'d'});assert.equal(P.node(s,'g').status,'inactive');assert.equal(P.groupHealth(s,P.node(s,'g')).failed,2);assert.equal(s.policyLibrary.length,0);
});
test('已熄灭再归档不重复记失约，手动归档才从树移除，库中历史关系保留',()=>{
 let s=nestedPolicies();s=act(s,'policy_fail',{id:'c'},T+D);const before=P.node(s,'c').failureCount;s=act(s,'policy_archive',{id:'c'},T+2*D);assert.ok(!s.policies.some(n=>n.id==='c'));assert.equal(s.policyLibrary.length,1);const e=s.policyLibrary[0];assert.equal(e.node.failureCount,before);assert.equal(e.originalParentId,'d');assert.equal(e.originalGroupId,'inner');assert.equal(P.node(s,'g').groupFailures.length,1);assert.equal(P.groupHealth(s,P.node(s,'g')).failed,0);
});
test('新分组关系下冻结与恢复保留累计，最外层与嵌套组共享暂停时段',()=>{
 let s=nestedPolicies();s=act(s,'policy_settings',{patch:{freezeEnabled:true,freezeRule:'出差暂时停用'}});s=act(s,'policy_freeze',{id:'g',until:T+10*D},T+D);
 for(const id of ['g','inner','d','c','other']){assert.equal(P.node(s,id).status,'frozen');assert.equal(P.maintenance(P.node(s,id),T+5*D).current,2);}
 s=act(s,'policy_thaw',{id:'g',passedIds:['d','c','other']},T+5*D);
 for(const id of ['g','inner','d','c','other']){assert.equal(P.node(s,id).status,'active');assert.equal(P.node(s,id).currentDays,3);assert.equal(P.node(s,id).activatedAt,T);}
});
test('自动中断联动可释放强化保障，显式熄灭仍按用户操作回滚整支',()=>{
 let s=free(C.initial(T));s=policy(s,'a',{levelRules:['保障一','保障二']});s=policy(s,'b',{parentId:'a'});s=light(light(s,'a'),'b');s=act(s,'policy_reinforce',{id:'a',verified:true});s=act(s,'policy_reinforce',{id:'a',verified:true});
 const chainId=s.chains[0].id;s=act(s,'policy_link',{link:{nodeId:'a',targetId:chainId,trigger:'task_interrupted',effect:'mark_failed',mode:'auto'}});s=act(s,'start_direct',{chainId});s=act(s,'fail_focus',{},T+M);
 assert.equal(P.node(s,'a').reinforcement,0);assert.equal(P.node(s,'a').status,'active');assert.equal(P.node(s,'b').status,'active');s=act(s,'policy_fail',{id:'a'},T+2*M);assert.equal(P.node(s,'a').status,'inactive');assert.equal(P.node(s,'b').status,'inactive');assert.equal(s.policyLibrary.length,0);
});
for(const action of ['policy_archive','policy_delete'])test(action+'仅移除组保留内部父子关系并解除组相关连接',()=>{
 let s=free(C.initial(T));s=policy(s,'a');s=policy(s,'g',{kind:'group',parentId:'a'});s=policy(s,'d',{groupId:'g'});s=policy(s,'c',{groupId:'g',parentId:'d'});s=policy(s,'after',{parentId:'g'});
 s=act(s,action,{id:'g',groupOnly:true});assert.ok(!s.policies.some(n=>n.id==='g'));assert.equal(P.node(s,'c').parentId,'d');assert.equal(P.node(s,'d').parentId,null);assert.equal(P.node(s,'d').groupId,null);assert.equal(P.node(s,'after').parentId,null);assert.equal(P.node(s,'c').layoutClusterId,P.node(s,'d').layoutClusterId);assert.ok(!P.layout(s).frames.has('g'));assert.equal(s.policyLibrary.length,action==='policy_archive'?1:0);C.validateState(s);
});
test('多上级只画一个组且节点去重，任何上级失败可级联到同一组',()=>{
 let s=free(C.initial(T));s=policy(s,'a');s=policy(s,'b');s=policy(s,'g',{kind:'group',parentId:'a',additionalParentIds:['b']});s=policy(s,'m',{groupId:'g'});for(const id of ['a','b','m'])s=light(s,id);
 const a=P.descendants(s,'a'),b=P.descendants(s,'b');assert.deepEqual(new Set(a),new Set(['a','g','m']));assert.deepEqual(new Set(b),new Set(['b','g','m']));const positions=P.layout(s,'down',{a:120,b:320,g:44,m:180});assert.equal(positions.frames.size,1);assert.equal(positions.size,4);assert.ok(positions.frames.get('g').y>=positions.get('b').y+320);
 s=act(s,'policy_fail',{id:'a'});assert.equal(P.node(s,'m').failureCount,1);assert.equal(P.node(s,'m').status,'inactive');assert.equal(P.node(s,'b').status,'active');
});
test('多上级普通前置都要满足，循环或自连接被拒绝且原对象不变',()=>{
 let s=free(C.initial(T));s=policy(s,'a');s=policy(s,'b');s=policy(s,'g',{kind:'group',parentId:'a',additionalParentIds:['b']});s=policy(s,'m',{groupId:'g'});s=light(s,'a');assert.throws(()=>light(s,'m'),/前置国策/);s=light(s,'b');s=light(s,'m');
 const before=JSON.stringify(s);assert.throws(()=>act(s,'policy_edit',{id:'a',patch:{parentId:'g'}}));assert.throws(()=>act(s,'policy_edit',{id:'g',patch:{additionalParentIds:['g']}}));assert.equal(JSON.stringify(s),before);
});
test('国策库整支恢复的位置与内部关系分别可选，恢复单条不强制恢复上级',()=>{
 let s=policy(policy(C.initial(T),'a'),'b',{parentId:'a'});s=policy(s,'c',{parentId:'b'});s=policy(s,'new');s=act(s,'policy_archive',{id:'a'});const b=s.policyLibrary.find(e=>e.node.id==='b');
 const one=act(s,'policy_restore_library',{entryId:b.id,parentId:'new',branch:false});assert.equal(P.node(one,'b').parentId,'new');assert.ok(!one.policies.some(n=>n.id==='a'));assert.ok(one.policyLibrary.some(e=>e.node.id==='c'));
 const branch=act(s,'policy_restore_library',{entryId:b.id,parentId:'new',branch:true,keepHierarchy:true});assert.equal(P.node(branch,'b').parentId,'new');assert.equal(P.node(branch,'c').parentId,'b');
 const split=act(s,'policy_restore_library',{entryId:b.id,branch:true});assert.equal(P.node(split,'b').parentId,null);assert.equal(P.node(split,'c').parentId,null);
});
test('多上级和图片通过完整备份、合并与分支归档恢复保留',()=>{
 const bytes=fs.readFileSync(path.join(__dirname,'../verification/fixtures/policy-image.png')),media={id:'img-acceptance234',name:'验收图.png',mime:'image/png',size:bytes.length,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)},file={...media,digest:crypto.createHash('sha256').update(bytes).digest('hex'),data:'data:image/png;base64,'+bytes.toString('base64')};
 let s=policy(policy(C.initial(T),'a'),'b');s=act(s,'policy_create',{media:[media],node:{id:'g',kind:'group',title:'多上级组',parentId:'a',additionalParentIds:['b'],imageIds:[media.id]}});s=policy(s,'m',{groupId:'g'});
 const restored=C.importBackup(C.exportBackup(s,T,[file]));assert.deepEqual(P.node(restored,'g').additionalParentIds,['b']);assert.equal(restored.policyMediaFiles[0].data,file.data);
 const merged=I.merge(C.initial(T),restored),g=merged.policies.find(n=>n.title==='多上级组');assert.equal(merged.policies.find(n=>n.id===g.additionalParentIds[0]).title,'b');assert.notEqual(g.id,'g');
 s=act(s,'policy_archive',{id:'a'});s=act(s,'policy_archive',{id:'b'});const root=s.policyLibrary.find(e=>e.node.id==='b');assert.ok(P.libraryBranch(s,root.id).some(e=>e.node.id==='g'));const selected=s.policyLibrary.find(e=>e.node.id==='a');s=act(s,'policy_restore_library',{entryId:root.id,branch:true,keepHierarchy:true,keepGroups:true});assert.equal(P.node(s,'g').additionalParentIds[0],'b');assert.equal(P.node(s,'m').groupId,'g');assert.ok(s.policyLibrary.some(e=>e.id===selected.id));
});
test('国策普通父子关系必须同组，同组D→C不被改接到外部上级',()=>{
 let s=policy(C.initial(T),'a');s=policy(s,'g',{kind:'group',parentId:'a'});s=policy(s,'d',{groupId:'g'});s=policy(s,'c',{groupId:'g',parentId:'d'});s=policy(s,'f');assert.equal(P.node(s,'c').parentId,'d');assert.throws(()=>act(s,'policy_edit',{id:'c',patch:{parentId:'f'}}),/同一个组/);
});
test('图片随原始横竖比例调整，极端图片与背景高度有界，长规则估计高度随内容增长',()=>{
 const n=P.make({title:'卡片',imageIds:['img'],imageSize:112},T),portrait={width:300,height:500},landscape={width:1600,height:900};assert.ok(P.cardWidth(n,portrait)<P.cardWidth(n,landscape));
 for(const media of [portrait,landscape]){const f=P.imageFrame(n,media);assert.ok(Math.abs(f.width/f.height-media.width/media.height)<.02);assert.ok(f.height<=280);}
 const extreme=P.imageFrame(n,{width:1,height:10000});assert.ok(extreme.height<=280&&extreme.width>=1);assert.ok(P.cardMinHeight({...n,imageMode:'background'},portrait)<=320);
 const short=P.make({title:'规则',rule:'短规则'},T),long={...short,rule:'需要逐项完成并确保完整显示。'.repeat(70)+'\n最后一行'};assert.ok(G.estimatedHeight(long)>G.estimatedHeight(short));const s=policy(policy(C.initial(T),'p',{rule:long.rule}),'child',{parentId:'p'}),h=G.estimatedHeight(long),layout=P.layout(s,'down',{p:h});assert.ok(layout.get('child').y>=layout.get('p').y+h);
});
test('同一图片并发请求只读一次并共用URL，失败后可重试',async()=>{
 let reads=0,creates=0;const records=new Map([['same',{blob:{}}]]),db={close(){},transaction(){return {objectStore(){return {get(id){reads++;const req={};queueMicrotask(()=>{req.result=records.get(id);req.onsuccess();});return req;}};}};}};
 const sandbox={LianxuT:require('../src/i18n.js'),setTimeout,clearTimeout,queueMicrotask,URL:{createObjectURL(){return 'blob:acceptance-'+(++creates);},revokeObjectURL(){}},indexedDB:{open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}}};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/storage.js'),'utf-8'),sandbox);const S=sandbox.LianxuStorage;
 const results=await Promise.all([S.mediaURL('same'),S.mediaURL('same'),S.mediaURL('same')]);assert.equal(new Set(results).size,1);assert.equal(reads,1);assert.equal(creates,1);
 await assert.rejects(S.mediaURL('retry'),/缺失/);records.set('retry',{blob:{}});assert.equal(await S.mediaURL('retry'),'blob:acceptance-2');assert.equal(reads,3);
});
test('损坏国策主数组在迁移前给出明确错误，不修改传入对象',()=>{
 for(const key of ['policies','policyLibrary','policyEvents','policyRuns','policyLinks','policyPrompts','policyMedia','policyIcons','policyAssociations']){
  const bad=C.initial(T);bad[key]=false;const before=JSON.stringify(bad);assert.throws(()=>C.validateState(bad),/国策数据/);assert.equal(JSON.stringify(bad),before);
 }
});
