const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),P=require('../src/policy-core.js');
const T=new Date(2026,9,24,12).getTime(),M=60000,D=86400000;
const act=(s,type,p={},at=T)=>C.apply(s,{type,...p},at);
function add(s,patch={}){s=act(s,'policy_create',{node:{title:'我的规则',rule:'按照自己定义的条件执行',...patch}});return {s,id:s.policies.at(-1).id};}
const active=(s,id,at=T)=>act(s,'policy_activate',{id,verified:true},at);
function group(s,name='任务群'){s=act(s,'create_node',{nodeType:'group',name});return {s,id:s.nodes.at(-1).id};}
test('国策初始为空，六档品质可编辑，任意颜色与自定规则往返保留',()=>{
 let s=C.initial(T);assert.equal(s.policies.length,0);assert.equal(s.policySettings.qualities.length,6);
 let a=add(s,{color:'#ad603f',fontSize:25,rule:'我自己定规则',notes:'我的备注',customFields:[{name:'场景',value:'回家'}]});s=a.s;
 const b=C.importBackup(C.exportBackup(s,T));assert.equal(b.policies[0].color,'#ad603f');assert.equal(b.policies[0].rule,'我自己定规则');assert.equal(b.policies[0].customFields[0].value,'回家');
});
test('草稿不限新增，严格点亮每天一条；改色与位置不占名额，跨日可继续',()=>{
 let a=add(C.initial(T)),s=a.s,b=add(s);s=b.s;s=active(s,a.id);
 s=act(s,'policy_edit',{id:a.id,patch:{color:'#123456'}});s=act(s,'policy_move',{positions:[{id:a.id,x:44,y:77}]});
 assert.throws(()=>active(s,b.id),/今天/);s=active(s,b.id,T+D);assert.equal(s.policies.filter(n=>n.status==='active').length,2);
});
test('正式点亮要求今日确认与精准规则；子节点等待父国策，失败不改变原状态',()=>{
 let a=add(C.initial(T),{rule:''}),s=a.s,b=add(s,{parentId:a.id});s=b.s;const raw=JSON.stringify(s);
 assert.throws(()=>active(s,a.id),/精准规则/);assert.throws(()=>act(s,'policy_activate',{id:b.id,verified:false}),/上级|前置/);assert.equal(JSON.stringify(s),raw);
 s=act(s,'policy_edit',{id:a.id,patch:{rule:'现在自己补充规则'}});assert.throws(()=>act(s,'policy_activate',{id:a.id}),/确认/);
});
test('父子关系拒绝循环，自由关联线不参与失败级联',()=>{
 let a=add(C.initial(T)),s=a.s,b=add(s,{parentId:a.id});s=b.s;let c=add(s);s=c.s;
 assert.throws(()=>act(s,'policy_reparent',{id:a.id,parentId:b.id}),/后代/);
 s=act(s,'policy_associate',{from:a.id,to:c.id});s=act(s,'policy_settings',{patch:{mode:'free'}});s=active(active(active(s,a.id),b.id),c.id);
 s=act(s,'policy_fail',{id:a.id,reason:'本次未满足'});assert.equal(P.node(s,b.id).status,'inactive');assert.equal(P.node(s,c.id).status,'active');assert.equal(s.policyLibrary.length,0);assert.equal(P.node(s,b.id).parentId,a.id);
});
test('普通国策组容错一次，第二次越界才回退组整体及后续分支',()=>{
 let g=add(C.initial(T),{kind:'group',tolerance:1}),s=act(g.s,'policy_settings',{patch:{mode:'free'}}),a=add(s,{parentId:g.id,relation:'member'});s=a.s;
 let b=add(s,{parentId:g.id,relation:'member'});s=b.s;let after=add(s,{parentId:g.id,relation:'branch'});s=after.s;
 s=active(active(active(s,a.id),b.id),after.id);s=act(s,'policy_fail',{id:a.id});assert.equal(P.node(s,after.id).status,'active');assert.equal(P.groupHealth(s,P.node(s,g.id)).valid,true);
 s=act(s,'policy_fail',{id:b.id});assert.equal(P.node(s,g.id).status,'inactive');assert.equal(P.node(s,after.id).status,'inactive');
});
test('强化按自定等级释放到基础，保护当前国策及后代',()=>{
 let a=add(C.initial(T),{levelRules:['更严格一级','更严格二级']}),s=act(a.s,'policy_settings',{patch:{mode:'free'}}),b=add(s,{parentId:a.id});s=active(active(b.s,a.id),b.id);
 s=act(s,'policy_reinforce',{id:a.id,verified:true});s=act(s,'policy_reinforce',{id:a.id,verified:true});const chainId=s.chains[0].id;s=act(s,'policy_link',{link:{nodeId:a.id,targetId:chainId,trigger:'task_interrupted',effect:'mark_failed',mode:'auto'}});s=act(s,'start_direct',{chainId});s=act(s,'fail_focus',{},T+M);
 assert.equal(P.node(s,a.id).reinforcement,0);assert.equal(P.node(s,a.id).status,'active');assert.equal(P.node(s,b.id).status,'active');assert.equal(s.policyLibrary.length,0);
});
test('冻结必须先启用和指定期限；复验未满足的父节点不能留下活跃后代',()=>{
 let a=add(C.initial(T)),s=act(a.s,'policy_settings',{patch:{mode:'free'}}),b=add(s,{parentId:a.id});s=active(active(b.s,a.id),b.id);
 assert.throws(()=>act(s,'policy_freeze',{id:a.id,until:T+D}),/启用/);s=act(s,'policy_settings',{patch:{freezeEnabled:true,freezeRule:'我定义的适用条件'}});
 s=act(s,'policy_freeze',{id:a.id,until:T+D});assert.equal(P.node(s,b.id).status,'frozen');assert.throws(()=>act(s,'policy_done',{id:b.id}),/冻结/);
 s=act(s,'policy_thaw',{id:a.id,passedIds:[b.id]},T+D);assert.equal(P.node(s,b.id).status,'inactive');
});
test('熄灭留树，手动归档后国策库保留规则/配色/累计天数，恢复仍为候选',()=>{
 let a=add(C.initial(T),{color:'#ab845c'}),s=active(a.s,a.id);s=act(s,'policy_done',{id:a.id},T+D);s=act(s,'policy_fail',{id:a.id},T+D);
 assert.equal(s.policyLibrary.length,0);assert.equal(P.node(s,a.id).status,'inactive');s=act(s,'policy_archive',{id:a.id},T+D);const entry=s.policyLibrary[0];assert.equal(entry.node.totalDays,2);s=act(s,'policy_restore_library',{entryId:entry.id},T+D);
 assert.equal(s.policies.at(-1).status,'draft');assert.equal(s.policies.at(-1).totalDays,2);assert.equal(s.policies.at(-1).color,'#ab845c');assert.equal(s.policyRuns.length,1);
});
test('编辑撤销不复活已失效节点、不回滚实践天数',()=>{
 let a=add(C.initial(T)),s=active(a.s,a.id),snapshot=P.editorSnapshot(s);s=act(s,'policy_edit',{id:a.id,patch:{title:'改过的名字'}});s=act(s,'policy_fail',{id:a.id});s=act(s,'policy_restore_editor',{snapshot});
 assert.equal(P.node(s,a.id).title,'我的规则');assert.equal(P.node(s,a.id).status,'inactive');assert.equal(P.node(s,a.id).totalDays,1);
});
test('一天多次确认达标不重复加天数，未触发不算失败',()=>{
 let a=add(C.initial(T)),s=active(a.s,a.id);s=act(s,'policy_done',{id:a.id});assert.equal(P.node(s,a.id).totalDays,1);
 s=act(s,'policy_not_triggered',{id:a.id},T+D);assert.equal(P.node(s,a.id).status,'active');assert.equal(P.node(s,a.id).totalDays,2);
 s=act(s,'policy_done',{id:a.id},T+2*D);assert.equal(P.node(s,a.id).totalDays,3);
});
test('自动联动与待确认联动分别执行，同一天同链接去重',()=>{
 let a=add(C.initial(T)),s=active(a.s,a.id),id=s.chains[0].id;s=act(s,'policy_link',{link:{nodeId:a.id,targetId:id,trigger:'task_completed',effect:'mark_done',mode:'auto'}});
 s=act(s,'start_direct',{chainId:id,goalMinutes:1},T+D);s=act(s,'complete_focus',{},T+D+M);assert.equal(P.node(s,a.id).totalDays,2);
 s=act(s,'start_direct',{chainId:id,goalMinutes:1},T+D+2*M);s=act(s,'complete_focus',{},T+D+3*M);assert.equal(P.node(s,a.id).totalDays,2);
 s=act(s,'policy_link',{link:{nodeId:a.id,targetId:id,trigger:'task_interrupted',effect:'mark_failed',mode:'confirm'}});
 s=act(s,'start_direct',{chainId:id},T+D+4*M);s=act(s,'fail_focus',{},T+D+5*M);assert.equal(s.policyPrompts.length,1);assert.equal(P.node(s,a.id).status,'active');
 s=act(s,'policy_prompt',{id:s.policyPrompts[0].id,accept:true},T+D+6*M);assert.equal(P.node(s,a.id).status,'inactive');
 const b=add(C.initial(T));let reverse=act(b.s,'policy_link',{link:{nodeId:b.id,targetId:b.s.chains[0].id,trigger:'policy_executed',effect:'prompt_start',mode:'confirm'}});reverse=active(reverse,b.id);assert.equal(reverse.policyPrompts.length,1);reverse=act(reverse,'policy_done',{id:b.id});assert.equal(reverse.policyPrompts.length,1);assert.equal(P.node(reverse,b.id).totalDays,1);
});
test('图片引用进入完整备份，漏图拒绝导出，损坏图片负载拒绝导入',()=>{
 let a=add(C.initial(T)),s=act(a.s,'policy_media',{id:a.id,media:{id:'img-test',name:'图片',mime:'image/png',size:1,width:1,height:1}});
 assert.throws(()=>C.exportBackup(s,T),/包含图片/);const f={id:'img-test',name:'图片',mime:'image/png',size:1,width:1,height:1,data:'data:image/png;base64,AA=='};
 const raw=C.exportBackup(s,T,[f]);assert.equal(C.importBackup(raw).policyMediaFiles.length,1);
 const bad=JSON.parse(raw);bad.data.policyMediaFiles[0].data='data:image/svg+xml;base64,AA==';bad.checksum=C.checksum(bad.data);assert.throws(()=>C.importBackup(JSON.stringify(bad)),/图片/);
});
test('辅助信号/条件独立配置，修改预约窗口只重开辅助链',()=>{
 let s=C.initial(T),id=s.chains[0].id;delete s.chains[0].role;s.chains[0].streak=s.chains[0].best=s.chains[0].total=6;s.chains[0].aux.streak=s.chains[0].aux.best=s.chains[0].aux.total=3;
 s=act(s,'edit_chain',{...s.chains[0],chainId:id,reservationMinutes:20,auxiliarySignal:'拍手',auxiliaryFollowMain:false,auxiliaryCondition:'坐到桌前',confirmNewCycle:true});
 assert.equal(s.chains[0].streak,6);assert.equal(s.chains[0].aux.streak,0);assert.equal(s.chains[0].cycle,1);assert.equal(s.chains[0].aux.cycle,2);
});
test('旧链改用单阶段预约，修改描述不会重开预约轮次', () => {
 let s = C.initial(T);
 const chain = s.chains[0], id = chain.id;
 Object.assign(chain,{secondarySignal:'三次拍手',secondaryMinutes:2});
 chain.aux.streak=chain.aux.total=chain.aux.best=3;
 s=act(s,'edit_chain',{...chain,chainId:id,description:'只改描述'});
 assert.equal(s.chains[0].aux.cycle,1);
 assert.equal(s.chains[0].secondarySignal,'');
 assert.equal(s.chains[0].secondaryMinutes,0);
 s=act(s,'reserve',{chainId:id});
 s=act(s,'start_reserved',{},T+M);
 assert.equal(s.chains[0].aux.streak,4);
 assert.throws(() => act(s,'start_reserved',{},T+M),/没有/);
});
test('无时长任务只按建链时最低投入，执行中不能把目标任务改成无时长',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=act(s,'edit_chain',{...s.chains[0],chainId:id,durationless:true,minimumMinutes:5,confirmNewCycle:true});s=act(s,'start_direct',{chainId:id,minimumMinutes:0});
 assert.throws(()=>act(s,'complete_focus',{},T+4*M),/至少/);s=act(s,'complete_focus',{},T+5*M);assert.equal(s.events[0].elapsedMs,5*M);
});
test('可选提前完成判例仍不能突破15分钟硬门槛',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=act(s,'edit_chain',{...s.chains[0],chainId:id,goalMinutes:120,requireEarlyRule:true,confirmNewCycle:true});s=act(s,'add_rule',{chainId:id,behavior:'已完成成果',condition:'确认本次成果已经交付',actionType:'early'});const rule=s.chains[0].rules.at(-1).id;
 s=act(s,'start_direct',{chainId:id});assert.throws(()=>act(s,'complete_focus',{ruleId:rule},T+104*M),/至少/);assert.throws(()=>act(s,'complete_focus',{},T+105*M),/判例/);s=act(s,'complete_focus',{ruleId:rule},T+105*M);assert.equal(s.chains[0].streak,1);
});
test('任务群预约履约后自动开始第一单元，群组周期独立于子链',()=>{
 let g=group(C.initial(T)),s=g.s,id=s.chains[0].id;s=act(s,'create_node',{nodeType:'unit',parentId:g.id,chainId:id,name:'单元',goalMinutes:1});s=act(s,'reserve_group',{nodeId:g.id});s=act(s,'start_reserved_group',{},T+M);
 assert.equal(s.session.phase,'running');assert.equal(s.nodes[0].aux.streak,1);assert.equal(s.chains[0].aux.streak,0);s=act(s,'complete_focus',{},T+2*M);assert.equal(s.nodes[0].streak,1);assert.equal(s.chains[0].streak,1);
});
test('群组超时后的已完成单元不重复做，允许延长后结算群组一次',()=>{
 let g=group(C.initial(T)),s=g.s,id=s.chains[0].id;s=act(s,'configure_group',{nodeId:g.id,windowMinutes:1});s=act(s,'create_node',{nodeType:'unit',parentId:g.id,chainId:id,name:'单元',goalMinutes:1});s=act(s,'begin_group',{nodeId:g.id});
 s=act(s,'start_direct',{chainId:id,groupRunId:s.groupRun.id});s=act(s,'complete_focus',{},T+2*M);assert.equal(s.groupRun.pendingStep,true);assert.equal(s.chains[0].streak,1);
 s=act(s,'extend_group',{minutes:10,behavior:'我允许的例外',condition:'本次适用的条件'},T+3*M);assert.equal(s.groupRun,null);assert.equal(s.nodes[0].streak,1);assert.equal(s.chains[0].streak,1);
});
test('既有单元复制入组不带原链纪录，移动入组保留原链纪录',()=>{
 let g=group(C.initial(T)),s=g.s,id=s.chains[0].id;s.chains[0].streak=s.chains[0].best=s.chains[0].total=5;
 s=act(s,'import_group_units',{nodeId:g.id,chainIds:[id],mode:'copy'});assert.equal(s.chains.at(-1).streak,0);assert.equal(s.chains[0].streak,5);
 s=act(s,'import_group_units',{nodeId:g.id,chainIds:[id],mode:'move'});assert.equal(s.chains[0].streak,5);assert.equal(s.chains[0].parentGroupId,g.id);
});
test('损坏国策数据、无效颜色和图片引用不能覆盖原对象',()=>{
 let a=add(C.initial(T)),s=a.s,raw=JSON.stringify(s);assert.throws(()=>act(s,'policy_edit',{id:a.id,patch:{color:'url(x)'}}),/颜色/);assert.equal(JSON.stringify(s),raw);
 const bad=JSON.parse(raw);bad.policies[0].imageIds=['lost'];assert.throws(()=>C.validateState(bad),/图片/);const bad2=JSON.parse(raw);bad2.policies=false;assert.throws(()=>C.validateState(bad2),/国策数据/);
});

test('补充信息读成一段文字，旧的标题加内容逐行并入，原数据在编辑前不变',()=>{
 const n=P.make({title:'x',notes:'自己写的',customFields:[{name:'场景',value:'回家'},{name:'',value:'没有标题'},{name:'只有标题',value:''}]});
 assert.equal(P.infoText(n),'自己写的\n场景：回家\n没有标题\n只有标题');assert.equal(n.customFields.length,3);
 assert.equal(P.infoText(P.make({title:'y'})),'');
});
