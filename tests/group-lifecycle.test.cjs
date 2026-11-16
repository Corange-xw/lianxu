const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/core.js'),P=require('../src/policy-core.js'),Y=require('../src/sync-core.js');
const T=1793577600000,M=C.MINUTE,copy=x=>JSON.parse(JSON.stringify(x));
const act=(s,type,data={},at=T)=>C.apply(s,{type,...data},at);
function policies(){
 let s=act(C.initial(T),'policy_settings',{patch:{mode:'free'}});
 const add=(id,kind='policy',extra={})=>s=act(s,'policy_create',{node:{id,kind,title:id,rule:'明确做到这件事',...extra}});
 add('g','group');add('inner','group',{groupId:'g'});add('a','policy',{groupId:'inner'});add('b','policy',{groupId:'g'});
 for(const id of ['a','b'])s=act(s,'policy_activate',{id,verified:true});return s;
}
function taskGroup(oneTime=true){
 let s=C.initial(T);s=act(s,'create_node',{nodeType:'group',name:'复习安排',oneTime});const root=s.nodes.at(-1).id;
 s=act(s,'create_node',{nodeType:'group',name:'章节习题',parentId:root});const sub=s.nodes.at(-1).id;
 for(const name of ['A','B'])s=act(s,'create_node',{nodeType:'unit',name,parentId:sub,chainId:s.chains[0].id,kind:'study',goalMinutes:1});return {s,root,sub};
}
function finish(s,at=T){s=act(s,'start_direct',{chainId:s.groupRun.queue[s.groupRun.index].chainId,groupRunId:s.groupRun.id},at);return act(s,'complete_focus',{},at+M);}
test('当前组健康：熄灭成员归档后释放容错，旧失约记录保留，组重新点亮',()=>{
 let s=policies();s=act(s,'policy_fail',{id:'a'},T+M);assert.equal(P.node(s,'g').status,'inactive');assert.equal(P.groupHealth(s,P.node(s,'g')).failed,1);
 s=act(s,'policy_archive',{id:'a'},T+2*M);assert.equal(P.groupHealth(s,P.node(s,'g')).failed,0);assert.equal(P.node(s,'g').status,'active');assert.equal(P.node(s,'g').groupFailures.length,1);assert.equal(s.policyLibrary[0].node.id,'a');
});
test('当前组健康：永久删除失败成员或换到另一组，原组不背负历史熄灭',()=>{
 let s=policies();s=act(s,'policy_fail',{id:'a'});s=act(s,'policy_delete',{id:'a'});assert.equal(P.node(s,'g').status,'active');assert.equal(P.groupHealth(s,P.node(s,'g')).failed,0);
 s=policies();s=act(s,'policy_create',{node:{id:'other',kind:'group',title:'另一组'}});s=act(s,'policy_fail',{id:'a'});s=act(s,'policy_edit',{id:'a',patch:{groupId:'other',parentId:null}});
 assert.equal(P.node(s,'g').status,'active');assert.equal(P.node(s,'other').status,'inactive');assert.equal(P.groupHealth(s,P.node(s,'g')).failed,0);
});
test('当前组健康：旧备份含失败台账但当前成员都亮，载入后自动纠正组状态',()=>{
 const s=policies(),g=P.node(s,'g');g.groupFailures=[{originId:'no-longer-in-group',nodeId:'old',at:T,batchId:'old-batch'}];g.status='inactive';
 const restored=C.validateState(copy(s),false);assert.equal(P.node(restored,'g').status,'active');assert.equal(P.groupHealth(restored,P.node(restored,'g')).total,2);assert.equal(P.node(restored,'g').groupFailures.length,1);
});
test('当前组健康：保留最外层容错、候选草稿和冻结规则，重新点亮成员即可恢复',()=>{
 let s=policies();s=act(s,'policy_edit',{id:'g',patch:{tolerance:1}});s=act(s,'policy_create',{node:{id:'draft',title:'候选',groupId:'inner'}});s=act(s,'policy_fail',{id:'a'});assert.equal(P.node(s,'g').status,'active');assert.equal(P.node(s,'inner').status,'active');
 s=act(s,'policy_fail',{id:'b'});assert.equal(P.node(s,'g').status,'inactive');s=act(s,'policy_activate',{id:'a',verified:true});assert.equal(P.node(s,'g').status,'active');assert.equal(P.groupHealth(s,P.node(s,'g')).failed,1);
 s=act(s,'policy_settings',{patch:{freezeEnabled:true,freezeRule:'出差'}});s=act(s,'policy_freeze',{id:'a',until:T+86400000});assert.equal(P.node(s,'g').status,'active');
});
test('组自动恢复不会擅自重新点亮已经回滚的外部后续国策',()=>{
 let s=policies();s=act(s,'policy_create',{node:{id:'next',title:'后续',rule:'每天完成一个任务',parentId:'g'}});s=act(s,'policy_activate',{id:'next',verified:true});s=act(s,'policy_fail',{id:'a'});assert.equal(P.node(s,'next').status,'inactive');s=act(s,'policy_archive',{id:'a'});assert.equal(P.node(s,'g').status,'active');assert.equal(P.node(s,'next').status,'inactive');
});
test('一次性任务群：中途取消和续接不归档，全部完成才归档整支并保留成功节点',()=>{
 let {s,root,sub}=taskGroup();s=act(s,'begin_group',{nodeId:root});const run=s.groupRun.id;s=finish(s);assert.equal(s.nodes.find(n=>n.id===root).archived,false);s=act(s,'end_group');s=act(s,'begin_group',{nodeId:root},T+2*M);assert.equal(s.groupRun.id,run);s=finish(s,T+2*M);
 assert.equal(s.groupRun,null);assert.equal(s.groupProgress.length,0);assert.ok(C.descendants(s,root).every(id=>s.nodes.find(n=>n.id===id).archived));assert.equal(s.nodes.find(n=>n.id===sub).archivedBy,root);assert.equal(s.chains[0].archived,false);assert.equal(s.chains[0].total,2);
 assert.equal(s.events.filter(e=>e.type==='focus_success').length,2);assert.equal(s.events.find(e=>e.type==='group_complete').autoArchived,true);assert.equal(C.recordBuckets(C.queryEvents(s,{journal:true})).length,1);assert.throws(()=>act(s,'begin_group',{nodeId:root}),/可用/);
});
test('一次性任务群：失败、整组失败不自动归档，只有成功完成才归档',()=>{
 let {s,root}=taskGroup();s=act(s,'begin_group',{nodeId:root});s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id});s=act(s,'fail_focus',{},T+M);assert.equal(s.nodes[0].archived,false);s=act(s,'fail_group',{},T+2*M);assert.equal(s.nodes[0].archived,false);assert.equal(s.events.filter(e=>e.type==='group_complete').length,0);
});
test('一次性任务群：批内重复全部完成后归档；手动恢复保留结构，可再次执行',()=>{
 let {s,root}=taskGroup();s=act(s,'edit_node',{...s.nodes.find(n=>n.id===root),nodeId:root,repeat:2});s=act(s,'begin_group',{nodeId:root});assert.equal(s.groupRun.queue.length,4);
 for(let i=0;i<4;i++)s=finish(s,T+i*2*M);assert.equal(s.nodes[0].archived,true);assert.deepEqual(C.flatten(s,root,{includeArchived:true}).map(q=>q.task),['A','B','A','B']);assert.throws(()=>C.flatten(s,root),/可用/);
 s=act(s,'restore_node',{nodeId:root});assert.ok(s.nodes.every(n=>!n.archived));assert.equal(s.nodes[0].oneTime,true);s=act(s,'begin_group',{nodeId:root},T+10*M);assert.equal(s.groupRun.index,0);
});
test('可重复任务群和旧任务群保持原行为，预览模式可记忆，非法设置不污染数据',()=>{
 let {s,root}=taskGroup(false);s=act(s,'begin_group',{nodeId:root});s=finish(s);s=finish(s,T+2*M);assert.equal(s.nodes[0].archived,false);s=act(s,'begin_group',{nodeId:root},T+4*M);assert.equal(s.groupRun.index,0);
 delete s.nodes[0].oneTime;delete s.settings.groupCardView;s=C.validateState(s,true);assert.equal(s.nodes[0].oneTime,false);assert.equal(s.settings.groupCardView,'list');s=act(s,'settings',{groupCardView:'grid'});const b=C.importBackup(C.exportBackup(s));assert.equal(b.settings.groupCardView,'grid');assert.equal(b.nodes[0].oneTime,false);
 const raw=JSON.stringify(s);assert.throws(()=>act(s,'settings',{groupCardView:'weird'}),/预览/);const bad=copy(s);bad.nodes[0].oneTime='once';assert.throws(()=>C.validateState(bad),/类型/);assert.equal(JSON.stringify(s),raw);
});
test('一次性任务群超时：先处理整组判定，成功步骤齐全也不会提前归档',()=>{
 let {s,root}=taskGroup();s=act(s,'configure_group',{nodeId:root,windowMinutes:2});s=act(s,'begin_group',{nodeId:root});s=finish(s);s=finish(s,T+1.5*M);assert.equal(s.groupRun.pendingStep,true);assert.equal(s.nodes[0].archived,false);s=act(s,'extend_group',{minutes:5,behavior:'继续执行',condition:'已完成整批'},T+5*M);assert.equal(s.groupRun,null);assert.equal(s.nodes[0].archived,true);
});
test('一次性归档与当前组状态可同步，重放同步包不重复任务次数',()=>{
 let {s,root}=taskGroup(),base=copy(s),m=Y.seed(s,'手机',T);s=act(s,'begin_group',{nodeId:root});s=finish(s);s=finish(s,T+2*M);Y.capture(m,s,base,T+3*M);
 const merged=Y.merge(Y.fresh('平板'),m),r=Y.materialize(Y.merge(merged,m),base,T+4*M);assert.equal(r.nodes[0].oneTime,true);assert.equal(r.nodes[0].archived,true);assert.equal(r.chains[0].total,2);assert.equal(r.events.filter(e=>e.type==='focus_success').length,2);
 let p=policies();p=act(p,'policy_fail',{id:'a'});p=act(p,'policy_archive',{id:'a'});const pm=Y.seed(p,'手机',T),pr=Y.materialize(Y.merge(Y.fresh('平板'),pm),C.initial(T),T+M);assert.equal(P.node(pr,'g').status,'active');assert.equal(P.node(pr,'g').groupFailures.length,1);
});
