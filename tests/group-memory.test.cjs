const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),Y=require('../src/sync-core.js');
const T=1793516400000,M=C.MINUTE,copy=x=>JSON.parse(JSON.stringify(x));
const act=(s,type,data={},at=T)=>C.apply(s,{type,...data},at);
function fixture(repeat=1){let s=C.initial(T);const add=(nodeType,name,parentId=null,extra={})=>{s=act(s,'create_node',{nodeType,name,parentId,chainId:s.chains[0].id,goalMinutes:1,kind:'study',...extra});return s.nodes.at(-1).id;};const root=add('group','复习计划'),a=add('unit','第一任务',root,{repeat}),sub=add('group','学习类',root),b=add('unit','第二任务',sub),c=add('unit','第三任务',sub);return {s,root,a,b,c,sub};}
function finish(s,at=T){s=act(s,'start_direct',{chainId:s.groupRun.queue[s.groupRun.index].chainId,groupRunId:s.groupRun.id},at);return act(s,'complete_focus',{},at+M);}
test('任务群：完成第一步、取消选择、重新启动后续接第二步，并沿用同一轮ID',()=>{
 let {s,root}=fixture();s=act(s,'begin_group',{nodeId:root});const run=s.groupRun.id;s=finish(s);assert.equal(s.groupRun.index,1);s=act(s,'end_group',{},T+2*M);s=C.validateState(copy(s),true);s=act(s,'begin_group',{nodeId:root},T+3*M);assert.equal(s.groupRun.index,1);assert.equal(s.groupRun.id,run);assert.equal(s.groupRun.queue[1].task,'第二任务');
 s=finish(s,T+3*M);s=finish(s,T+5*M);assert.equal(s.groupRun,null);assert.equal(s.groupProgress.length,0);assert.equal(s.nodes.find(n=>n.id===root).total,1);s=act(s,'begin_group',{nodeId:root},T+7*M);assert.equal(s.groupRun.index,0);assert.notEqual(s.groupRun.id,run);
});
test('任务群：完整备份保留已完成步骤，进行中的计时不跨设备恢复',()=>{
 let {s,root}=fixture();s=act(s,'begin_group',{nodeId:root});s=finish(s);s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id},T+2*M);
 const restored=C.importBackup(C.exportBackup(s));assert.equal(restored.session,null);assert.equal(restored.groupRun,null);const resumed=act(restored,'begin_group',{nodeId:root},T+4*M);assert.equal(resumed.groupRun.index,1);assert.equal(resumed.events.filter(e=>e.type==='focus_success').length,1);
});
test('旧版迁移：没有游标时可从旧的任务记录恢复，已完成整轮不会误恢复',()=>{
 let {s,root}=fixture();s=act(s,'begin_group',{nodeId:root});s=finish(s);const oldId=s.groupRun.id;s=act(s,'end_group',{},T+2*M);delete s.groupProgress;s.events.forEach(e=>{delete e.stepKey;delete e.groupId;});s=C.validateState(s,true);s=act(s,'begin_group',{nodeId:root},T+3*M);assert.equal(s.groupRun.index,1);assert.equal(s.groupRun.id,oldId);
 s=finish(s,T+4*M);s=finish(s,T+6*M);s.groupProgress=[];s.events.forEach(e=>{if(e.type==='group_complete')delete e.groupRunId;});s=act(s,'begin_group',{nodeId:root},T+8*M);assert.equal(s.groupRun.index,0);assert.notEqual(s.groupRun.id,oldId);
});
test('起点选择：可选择任意任务或子组，不伪造完成，执行中的任务先结算',()=>{
 let {s,root,sub}=fixture();s=act(s,'begin_group',{nodeId:root});s=act(s,'seek_group',{nodeId:sub});assert.equal(s.groupRun.index,1);assert.equal(s.groupRun.completedKeys.length,0);assert.equal(s.events.length,0);
 s=act(s,'seek_group',{index:2});s=finish(s,T+M);assert.equal(s.groupRun.index,0);assert.equal(s.nodes.find(n=>n.id===root).total,0);assert.equal(s.events.filter(e=>e.type==='focus_success').length,1);
 s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id},T+3*M);assert.throws(()=>act(s,'seek_group',{index:1},T+3*M),/先结算/);
});
test('中途重排和重复任务：按节点及重复次数匹配进度，不重复做已经完成的步骤',()=>{
 let {s,root,a}=fixture(2);s=act(s,'begin_group',{nodeId:root});assert.notEqual(s.groupRun.queue[0].key,s.groupRun.queue[1].key);s=finish(s);s=act(s,'end_group');s=act(s,'place_node',{nodeId:a,beforeId:null});s=act(s,'begin_group',{nodeId:root});assert.equal(s.groupRun.queue[s.groupRun.index].nodeId,a);assert.match(s.groupRun.queue[s.groupRun.index].key,/:2$/);assert.equal(s.groupRun.completedKeys.length,1);
});
test('失败和整组超时：失败不推进，取消重选不重置完成窗口',()=>{
 let {s,root}=fixture();s=act(s,'configure_group',{nodeId:root,windowMinutes:2});s=act(s,'begin_group',{nodeId:root});const deadline=s.groupRun.deadline;s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id});s=act(s,'fail_focus',{},T+30000);assert.equal(s.groupRun.index,0);s=act(s,'end_group',{},T+M);s=act(s,'begin_group',{nodeId:root},T+4*M);assert.equal(s.groupRun.deadline,deadline);assert.throws(()=>act(s,'seek_group',{index:1},T+4*M),/超时/);assert.equal(C.stats(s).elapsedMs,0);
});
test('任务群超时后已完成的步骤，重新选择并延长后正确推进',()=>{
 let {s,root}=fixture();s=act(s,'configure_group',{nodeId:root,windowMinutes:1});s=act(s,'begin_group',{nodeId:root});s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id});s=act(s,'complete_focus',{},T+2*M);assert.equal(s.groupRun.pendingStep,true);s=act(s,'end_group',{},T+3*M);s=act(s,'begin_group',{nodeId:root},T+4*M);assert.equal(s.groupRun.pendingStep,true);s=act(s,'extend_group',{minutes:5,behavior:'允许延后',condition:'继续执行'},T+4*M);assert.equal(s.groupRun.index,1);assert.equal(s.groupRun.pendingStep,undefined);
});
test('记录收纳：同一轮跨多次选择折叠在一起，完成与失败明细仍可分别编辑',()=>{
 let {s,root}=fixture();s=act(s,'begin_group',{nodeId:root});s=finish(s);s=act(s,'end_group',{},T+2*M);s=act(s,'begin_group',{nodeId:root},T+3*M);s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id},T+3*M);s=act(s,'fail_focus',{},T+3.5*M);s=finish(s,T+4*M);s=finish(s,T+6*M);
 const buckets=C.recordBuckets(C.queryEvents(s,{journal:true}));assert.equal(buckets.length,1);assert.equal(buckets[0].records.filter(e=>e.type==='focus_success').length,3);assert.equal(buckets[0].records.filter(e=>e.type==='focus_failed').length,1);assert.equal(buckets[0].records.reduce((n,e)=>n+C.creditedMs(e),0),3*M);assert.equal(C.stats(s).elapsedMs,3*M);
});
test('新记录只写完成/失败/新轮，预约和判例仍正常工作但不制造过程日志',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=act(s,'reserve',{chainId:id,goalMinutes:1});s=act(s,'start_reserved',{},T+M);s=act(s,'pause',{ruleId:s.chains[0].rules[0].id},T+1.1*M);assert.equal(s.events.length,0);assert.equal(s.chains[0].aux.total,1);s=act(s,'resume',{},T+1.2*M);s=act(s,'complete_focus',{},T+2.2*M);assert.equal(s.events.length,1);
 const c=s.chains[0];s=act(s,'edit_chain',{...c,chainId:id,goalMinutes:5,confirmNewCycle:true},T+3*M);assert.equal(s.events[0].type,'contract_changed');
 const old={id:'old-noise',type:'rule_added',at:T,chainId:id,chainName:c.name};s.events.push(old);assert.equal(C.queryEvents(s,{journal:true}).includes(old),false);
});
test('同步与失败时长：历史失败记录保留详情，但多端合并、首页与统计均不计失败时长',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=act(s,'start_direct',{chainId:id,goalMinutes:1});s=act(s,'complete_focus',{},T+M);s=act(s,'start_direct',{chainId:id,goalMinutes:1},T+2*M);s=act(s,'fail_focus',{},T+2.5*M);const m=Y.seed(s,'手机',T+3*M),r=Y.materialize(Y.merge(Y.fresh('平板'),m),C.initial(T),T+3*M);
 assert.equal(r.events.find(e=>e.type==='focus_failed').elapsedMs,.5*M);assert.equal(C.stats(r).elapsedMs,M);assert.equal(C.homeStats(r,T+4*M).todayMs,M);assert.equal(r.events.length,2);
});
test('同一轮的新完成记录同步回来后，本机旧游标也会续接到下一项',()=>{
 let {s,root}=fixture();s=act(s,'begin_group',{nodeId:root});s=finish(s);s=act(s,'end_group',{},T+2*M);const original=copy(s),m=Y.seed(s,'手机',T+2*M);
 let remote=act(s,'begin_group',{nodeId:root},T+3*M);remote=finish(remote,T+3*M);remote=act(remote,'end_group',{},T+5*M);Y.capture(m,remote,s,T+5*M);
 const joined=Y.materialize(Y.merge(Y.fresh('平板'),m),original,T+6*M),resumed=act(joined,'begin_group',{nodeId:root},T+6*M);assert.equal(resumed.groupRun.index,2);assert.equal(resumed.groupRun.completedKeys.length,2);
});
