const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const L=require('../src/legacy-core.js');
const T=1792746000000,M=60000;
const cmd=(s,type,values={},at=T)=>C.apply(s,{type,...values},at);
function setup(){const s=C.initial(T);return {s,id:s.chains[0].id};}
function run(s,id,goalMinutes,at=T,extra={}){return cmd(s,'start_direct',{chainId:id,goalMinutes,task:'本次任务',...extra},at);}
function addGroup(s,name,parentId=null){s=cmd(s,'create_node',{name,parentId,nodeType:'group'});return {s,id:s.nodes.at(-1).id};}
function addUnit(s,parentId,chainId,name,goalMinutes=30,repeat=1){s=cmd(s,'create_node',{parentId,chainId,name,nodeType:'unit',goalMinutes,repeat});return {s,id:s.nodes.at(-1).id};}

test('120分钟最早105分钟；只记录实际用时，不写目标时间',()=>{
 let {s,id}=setup();s=run(s,id,120);
 assert.throws(()=>cmd(s,'complete_focus',{},T+105*M-1),/至少完成105/);
 s=cmd(s,'complete_focus',{},T+108*M+1234);
 assert.equal(s.events[0].elapsedMs,108*M+1234);assert.equal(s.events[0].goalMinutes,120);assert.equal(s.chains[0].streak,1);
});
test('180分钟最早165分钟；达到目标不会自动成功，也没有240分钟上限',()=>{
 let {s,id}=setup();s=run(s,id,180);
 assert.equal(C.canComplete(s.session,T+165*M-1),false);assert.equal(C.canComplete(s.session,T+165*M),true);
 assert.equal(s.chains[0].streak,0);assert.equal(C.elapsed(s.session,T+360*M),360*M);
 s=cmd(s,'complete_focus',{},T+360*M);assert.equal(s.events[0].elapsedMs,360*M);
});
test('5分钟和15分钟短任务需做满，30分钟可最多提前15分钟',()=>{
 for(const goal of [5,15,30]){let {s,id}=setup();s=run(s,id,goal);const required=goal<=15?goal:goal-15;assert.equal(C.requiredMs(s.session),required*M);assert.throws(()=>cmd(s,'complete_focus',{},T+required*M-1));s=cmd(s,'complete_focus',{},T+required*M);assert.equal(s.chains[0].streak,1);}
});
test('暂停时间从门槛和累计中扣除，刷新恢复正确',()=>{
 let {s,id}=setup();s=run(s,id,120);s=cmd(s,'pause',{ruleId:s.chains[0].rules[0].id},T+50*M);
 assert.equal(C.elapsed(s.session,T+80*M),50*M);s=C.validateState(JSON.parse(JSON.stringify(s)),true);assert.equal(s.session.phase,'paused');
 s=cmd(s,'resume',{},T+80*M);assert.throws(()=>cmd(s,'complete_focus',{},T+134*M));
 s=cmd(s,'complete_focus',{},T+135*M);assert.equal(s.events[0].elapsedMs,105*M);
});
test('开始后不能更改目标或通过改链设置绕过门槛',()=>{
 let {s,id}=setup();s=run(s,id,180);const c=s.chains[0];
 assert.throws(()=>cmd(s,'edit_chain',{...c,chainId:id,goalMinutes:1,confirmNewCycle:true}),/执行中/);
 assert.equal(s.session.goalMinutes,180);assert.throws(()=>cmd(s,'complete_focus',{goalMinutes:1},T+M),/165/);
 assert.throws(()=>cmd(s,'start_direct',{chainId:id,goalMinutes:1}),/当前任务/);
});
test('未达门槛仍可判定失败；尝试用时仅留详情，预约和其他链不清零',()=>{
 let {s,id}=setup();s=cmd(s,'reserve',{chainId:id,goalMinutes:120});s=cmd(s,'start_reserved',{},T+M);
 s=cmd(s,'fail_focus',{reason:'主动浏览了无关内容'},T+11*M);
 assert.equal(s.chains[0].streak,0);assert.equal(s.chains[0].cycle,2);assert.equal(s.chains[0].aux.streak,1);assert.equal(s.chains[1].cycle,1);
 assert.equal(s.events[0].elapsedMs,10*M);assert.equal(C.stats(s).elapsedMs,0);
});
test('预约缓冲内可直接开始，超过2分钟后才逾期，失约只影响预约链',()=>{
 let {s,id}=setup();s=run(s,id,5);s=cmd(s,'complete_focus',{},T+5*M);
 s=cmd(s,'reserve',{chainId:id},T+10*M);assert.equal(cmd(s,'start_reserved',{},T+25*M+1).session.phase,'running');assert.equal(cmd(s,'start_reserved',{},T+27*M).session.phase,'running');assert.throws(()=>cmd(s,'start_reserved',{},T+27*M+1),/逾期/);
 s=cmd(s,'judge_reservation',{allow:false,reason:'未触发'},T+28*M);assert.equal(s.chains[0].streak,1);assert.equal(s.session,null);
});
test('有效判例在新轮次可用，暂停仍须选择允许暂停的判例',()=>{
 let {s,id}=setup();s=run(s,id,30);const old=s.chains[0].rules[0].id;
 assert.throws(()=>cmd(s,'pause',{ruleId:'missing'}),/判例/);s=cmd(s,'fail_focus',{reason:'重新开始'},T+M);s=run(s,id,30,T+2*M);
 s=cmd(s,'pause',{ruleId:old},T+3*M);assert.equal(s.session.phase,'paused');s=cmd(s,'resume',{},T+3*M);
 s=cmd(s,'allow_interruption',{behavior:'必要电话',condition:'仅限工作必要事项',pause:true},T+3*M);assert.equal(s.session.phase,'paused');
});
test('记录按历史链条类型、具体链和兵种组合筛选，继任不改旧记录',()=>{
 let {s,id}=setup();s=run(s,id,5,T,{kind:'research'});s=cmd(s,'complete_focus',{},T+5*M);s=cmd(s,'promote',{chainId:id},T+6*M);
 s=run(s,id,5,T+7*M,{kind:'study'});s=cmd(s,'complete_focus',{},T+12*M);
 assert.equal(C.queryEvents(s,{type:'focus',tier:'ordinary'}).length,1);assert.equal(C.queryEvents(s,{type:'focus',tier:'elite'}).length,1);
 assert.equal(C.queryEvents(s,{type:'focus',chainId:id,kind:'research'}).length,1);
 assert.equal(C.queryEvents(s,{type:'focus',tier:'ordinary',kind:'study'}).length,0);
});
test('任务群可嵌套子组和单元，重复及顺序正确',()=>{
 let {s,id}=setup();let g=addGroup(s,'复习群');s=g.s;const root=g.id;g=addGroup(s,'第一章',root);s=g.s;const child=g.id;
 let u=addUnit(s,child,id,'先看教材',30,2);s=u.s;u=addUnit(s,root,s.chains[1].id,'再做实验',120);s=u.s;
 const q=C.flatten(s,root);assert.deepEqual(q.map(x=>x.task),['先看教材','先看教材','再做实验']);assert.deepEqual(q[0].path,['复习群','第一章','先看教材']);assert.equal(q[2].goalMinutes,120);
});
test('层级移动不能成环；移动和同级排序改变执行顺序',()=>{
 let {s,id}=setup();let g=addGroup(s,'根');s=g.s;const root=g.id;g=addGroup(s,'子组',root);s=g.s;const child=g.id;
 let u=addUnit(s,child,id,'A');s=u.s;const a=u.id;u=addUnit(s,root,id,'B');s=u.s;const b=u.id;
 assert.throws(()=>cmd(s,'move_node',{nodeId:root,parentId:child}),/自己/);
 assert.throws(()=>cmd(s,'move_node',{nodeId:a,parentId:null}),/单元必须/);
 s=cmd(s,'move_node',{nodeId:a,parentId:root});assert.deepEqual(C.flatten(s,root).map(x=>x.task),['B','A']);
 s=cmd(s,'reorder_node',{nodeId:a,direction:-1});assert.deepEqual(C.flatten(s,root).map(x=>x.task),['A','B']);assert.ok(s.nodes.some(n=>n.id===b));
});
test('归档父组可恢复，并不恢复此前独立归档的子单元',()=>{
 let {s,id}=setup();let g=addGroup(s,'群');s=g.s;const root=g.id;let u=addUnit(s,root,id,'A');s=u.s;const a=u.id;u=addUnit(s,root,id,'B');s=u.s;const b=u.id;
 s=cmd(s,'archive_node',{nodeId:a});s=cmd(s,'archive_node',{nodeId:root});s=cmd(s,'restore_node',{nodeId:root});
 assert.equal(s.nodes.find(n=>n.id===a).archived,true);assert.equal(s.nodes.find(n=>n.id===b).archived,false);assert.deepEqual(C.flatten(s,root).map(x=>x.task),['B']);
});
test('执行任务群时锁定层级；单元目标不可通过启动参数改小',()=>{
 let {s,id}=setup();let g=addGroup(s,'群');s=g.s;const root=g.id;let u=addUnit(s,root,id,'120分钟单元',120);s=u.s;
 s=cmd(s,'begin_group',{nodeId:root});assert.throws(()=>cmd(s,'move_node',{nodeId:u.id,parentId:null}),/结束任务群/);
 s=run(s,id,1,T,{groupRunId:s.groupRun.id});assert.equal(s.session.goalMinutes,120);assert.throws(()=>cmd(s,'complete_focus',{},T+M),/105/);
});
test('任务群失败留在当前单元，可重试；全部完成后结束排程',()=>{
 let {s,id}=setup();let g=addGroup(s,'群');s=g.s;const root=g.id;let u=addUnit(s,root,id,'短单元',1,2);s=u.s;s=cmd(s,'begin_group',{nodeId:root});const runId=s.groupRun.id;
 s=run(s,id,1,T,{groupRunId:runId});s=cmd(s,'fail_focus',{reason:'重试'},T+1000);assert.equal(s.groupRun.index,0);
 s=run(s,id,1,T+M,{groupRunId:runId});s=cmd(s,'complete_focus',{},T+2*M);assert.equal(s.groupRun.index,1);
 s=run(s,id,1,T+3*M,{groupRunId:runId});s=cmd(s,'complete_focus',{},T+4*M);assert.equal(s.groupRun,null);assert.equal(s.events[0].type,'group_complete');
});
test('2.0备份往返保留层级、判例及实际时长，不恢复执行中的会话',()=>{
 let {s,id}=setup();let g=addGroup(s,'群');s=g.s;let u=addUnit(s,g.id,id,'单元',180);s=u.s;
 s=run(s,id,180);s=cmd(s,'complete_focus',{},T+167*M);s=cmd(s,'reserve',{chainId:id},T+180*M);
 const restored=C.importBackup(C.exportBackup(s));assert.equal(restored.schema,2);assert.equal(restored.nodes.length,2);assert.equal(restored.session,null);assert.equal(restored.events.find(e=>e.type==='focus_success').elapsedMs,167*M);
 const bad=C.exportBackup(s).replace('167','168');assert.throws(()=>C.importBackup(bad),/校验/);
});
test('1.0备份可迁移为2.0，保留历史、链计数，并把旧任务组转换为层级',()=>{
 let old=L.initial(T);const id=old.chains[0].id;old=L.apply(old,{type:'start_direct',chainId:id,task:'旧任务'},T);old=L.apply(old,{type:'complete_focus'},T+30*M);
 old=L.apply(old,{type:'create_group',name:'旧组',steps:[{chainId:id,repeat:2}]},T+31*M);
 const s=C.importBackup(L.exportBackup(old));assert.equal(s.schema,2);assert.equal(s.chains[0].streak,1);assert.equal(s.chains[0].goalMinutes,30);assert.equal(s.nodes.length,2);assert.equal(C.flatten(s,s.nodes[0].id).length,2);assert.equal(s.events.find(e=>e.type==='focus_success').elapsedMs,30*M);
});
test('拒绝损坏备份、重复编号、循环层级和非法时间；失败操作不修改原对象',()=>{
 let {s,id}=setup();const before=JSON.stringify(s);assert.throws(()=>run(s,id,0,T,{goalMinutes:-1}));assert.equal(JSON.stringify(s),before);
 const copy=()=>JSON.parse(before);let bad=copy();bad.chains.push(bad.chains[0]);assert.throws(()=>C.validateState(bad),/重复/);
 let g=addGroup(s,'A');s=g.s;const a=g.id;g=addGroup(s,'B',a);s=g.s;s.nodes.find(n=>n.id===a).parentId=g.id;assert.throws(()=>C.validateState(s),/循环/);
 assert.throws(()=>C.importBackup('{broken'),/有效/);assert.throws(()=>C.importBackup('{"format":"lianxu-backup","version":2}'),/链序/);
});

test('失败原因可留空，仍结算实际投入且重开主链',()=>{
 let {s,id}=setup();s=run(s,id,120);s=cmd(s,'fail_focus',{},T+4*M);
 assert.equal(s.events[0].reason,'');assert.equal(s.events[0].elapsedMs,4*M);assert.equal(s.chains[0].cycle,2);
});
test('本次预约时间可自定义，不改默认窗口或链条轮次',()=>{
 let {s,id}=setup();s=cmd(s,'reserve',{chainId:id,reservationMinutes:37});
 assert.equal(s.session.deadline,T+37*M);assert.equal(s.chains[0].reservationMinutes,15);assert.equal(s.chains[0].cycle,1);
 assert.equal(C.validateState(s,true).session.reservationMinutes,37);
 const invalid=setup();assert.throws(()=>cmd(invalid.s,'reserve',{chainId:invalid.id,reservationMinutes:0}),/预约/);
});
test('精锐优先和手动置顶均持久化，置顶不更改计数或轮次',()=>{
 let {s,id}=setup();s=cmd(s,'pin_chain',{chainId:id,pinned:true});
 assert.equal(C.sortedChains(s)[0].tier,'elite');assert.equal(C.sortedChains(s)[1].id,id);
 s=cmd(s,'settings',{eliteFirst:false});assert.equal(C.sortedChains(s)[0].id,id);
 assert.equal(s.chains[0].cycle,1);assert.equal(s.chains[0].streak,0);
 assert.equal(C.importBackup(C.exportBackup(s)).chains[0].pinned,true);
});
test('自定义分类可用于链、任务与排程；历史分类名称在改名后保持',()=>{
 let {s,id}=setup();s=cmd(s,'create_category',{name:'英语'});const categoryId=s.categories.at(-1).id;
 const chainData={...s.chains[0],chainId:id,kind:categoryId};s=cmd(s,'edit_chain',chainData);
 let g=addGroup(s,'晚间');s=g.s;let u=addUnit(s,g.id,id,'英语阅读',5);s=u.s;
 assert.equal(C.flatten(s,g.id)[0].kind,categoryId);s=run(s,id,5,T,{kind:categoryId});s=cmd(s,'complete_focus',{},T+5*M);
 s=cmd(s,'edit_category',{categoryId,name:'英文阅读'});assert.equal(s.events.find(e=>e.type==='focus_success').kindName,'英语');
 s=cmd(s,'archive_category',{categoryId,archived:true});assert.equal(C.categoryName(s,categoryId),'英文阅读');
 const restored=C.importBackup(C.exportBackup(s));assert.equal(restored.chains[0].kind,categoryId);assert.equal(restored.categories.at(-1).archived,true);
});
test('建立链或单元时可同时新建分类，非法输入不会留下孤立分类',()=>{
 let {s,id}=setup();const before=JSON.stringify(s);
 assert.throws(()=>cmd(s,'create_chain',{name:'',kind:'__new__',newKindName:'光学'}));assert.equal(JSON.stringify(s),before);
 s=cmd(s,'create_chain',{name:'专业课',kind:'__new__',newKindName:'光学',color:'plum'});assert.equal(C.categoryName(s,s.chains.at(-1).kind),'光学');
 assert.equal(s.chains.at(-1).color,'plum');assert.throws(()=>cmd(s,'create_category',{name:'光学'}),/已存在/);
 let g=addGroup(s,'复习');s=g.s;s=cmd(s,'create_node',{nodeType:'unit',parentId:g.id,chainId:id,name:'总结',kind:'__new__',newKindName:'总结笔记',goalMinutes:15});
 assert.equal(C.categoryName(s,s.nodes.at(-1).kind),'总结笔记');
});
test('既有2.0数据缺少分类与置顶字段时自动兼容，原对象不被改写',()=>{
 const s=C.initial(T);delete s.categories;delete s.settings.eliteFirst;s.chains.forEach(c=>delete c.pinned);const before=JSON.stringify(s);
 const restored=C.validateState(s,true);assert.equal(restored.categories.length,6);assert.equal(restored.settings.eliteFirst,true);assert.equal(restored.chains[0].pinned,false);assert.equal(JSON.stringify(s),before);
});

test('首页统计按本地结算日区分，只有成功任务计入时长',()=>{
 const now=T+24*60*M,day=new Date(now);day.setHours(0,0,0,0);const boundary=day.getTime();
 let {s,id}=setup();s=run(s,id,5,boundary-6*M);s=cmd(s,'complete_focus',{},boundary-M);
 s=run(s,id,5,boundary+M);s=cmd(s,'complete_focus',{},boundary+6*M);
 s=run(s,id,120,boundary+7*M);s=cmd(s,'fail_focus',{},boundary+9*M);
 const result=C.homeStats(s,boundary+10*M);assert.equal(result.todayUnits,1);assert.equal(result.todayMs,5*M);assert.equal(result.totalMs,10*M);assert.equal(result.longest,0);
});

test('用时严格超过100分钟切小时、超过10000小时切千小时',()=>{
 assert.deepEqual(C.timeDisplay(100*M),{value:'100',unit:'分钟'});
 assert.deepEqual(C.timeDisplay(100*M+1),{value:'1.67',unit:'小时'});
 assert.deepEqual(C.timeDisplay(105*M),{value:'1.75',unit:'小时'});
 assert.deepEqual(C.timeDisplay(10000*60*M),{value:'10000',unit:'小时'});
 assert.deepEqual(C.timeDisplay(10000*60*M+1),{value:'10',unit:'千小时'});
 assert.equal(C.formatDuration(99*M+59000),'99分59秒');assert.equal(C.formatDuration(105*M),'1.75小时');
 assert.equal(C.formatDuration(12000*60*M),'12千小时');assert.equal(C.formatDuration(0),'0秒');
});
test('三套主题配色可持久化和迁移，旧备份默认绿色',()=>{
 let {s}=setup();for(const palette of ['green','blue','orange']){s=cmd(s,'settings',{palette});assert.equal(C.importBackup(C.exportBackup(s)).settings.palette,palette);}
 s=cmd(s,'settings',{theme:'dark'});assert.equal(s.settings.palette,'orange');assert.equal(s.settings.theme,'dark');
 const old=JSON.parse(JSON.stringify(s));delete old.settings.palette;assert.equal(C.validateState(old,true).settings.palette,'green');
 assert.throws(()=>cmd(s,'settings',{palette:'unknown'}),/配色/);
});
test('预览切换保存到备份，旧数据兼容列表模式；非法模式不改写数据',()=>{
 let {s}=setup();const before=JSON.stringify(s);assert.equal(s.settings.chainView,'list');
 assert.throws(()=>cmd(s,'settings',{chainView:'unknown'}),/预览/);assert.equal(JSON.stringify(s),before);
 s=cmd(s,'settings',{chainView:'grid'});s=cmd(s,'settings',{palette:'orange'});
 const restored=C.importBackup(C.exportBackup(s));assert.equal(restored.settings.chainView,'grid');assert.equal(restored.settings.palette,'orange');
 const old=JSON.parse(JSON.stringify(restored));delete old.settings.chainView;const snapshot=JSON.stringify(old);
 assert.equal(C.validateState(old,true).settings.chainView,'list');assert.equal(JSON.stringify(old),snapshot);
 const broken=JSON.parse(JSON.stringify(s));broken.settings.chainView='bad';assert.throws(()=>C.validateState(broken,true),/预览/);
 assert.deepEqual(cmd(s,'settings',{chainView:'list'}).chains,s.chains);
});
