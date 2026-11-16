const test=require('node:test'),assert=require('node:assert/strict');const C=require('../src/core.js'),Y=require('../src/sync-core.js');
const T=Date.parse('2026-10-28T09:00:00+08:00');
function base(){let s=C.initial(T);s.chains[0].goalMinutes=5;Object.assign(s.chains[0],{streak:10,best:10,total:10});return {s,m:Y.seed(s,'手机',T),clock:T};}
function peer(a,name){const b={s:Y.copy(a.s),m:Y.copy(a.m),clock:T};b.m.deviceId=Y.id();b.m.deviceName=name;b.m.serial=0;return b;}
function act(a,action,ms=1000){const old=a.s;a.clock+=ms;a.s=C.apply(a.s,action,a.clock);Y.capture(a.m,a.s,old,a.clock);}
function complete(a){act(a,{type:'start_direct',chainId:a.s.chains[0].id,task:'每天相同的默认任务'});act(a,{type:'complete_focus'},5*C.MINUTE);}
function apply(a,m){a.m=m;a.s=Y.materialize(m,a.s,a.clock);}
test('sync: phone baseline joins without new IDs and keeps device preferences',()=>{const a=base(),s=C.initial(T+10);s.settings.palette='orange';const m=Y.fresh('平板');m.datasetId=a.m.datasetId;const merged=Y.merge(m,a.m),b=Y.materialize(merged,s);assert.deepEqual(b.chains.map(c=>c.id),a.s.chains.map(c=>c.id));assert.equal(b.chains[0].streak,10);assert.equal(b.settings.palette,'orange');});
test('sync: phone +2, tablet +3, computer +1 shared-chain tasks yields 16, not summed snapshots',()=>{const a=base(),b=peer(a,'平板'),c=peer(a,'电脑');for(let i=0;i<2;i++)complete(a);for(let i=0;i<3;i++)complete(b);complete(c);apply(a,Y.merge(Y.merge(a.m,b.m),c.m));assert.equal(a.s.chains[0].streak,16);assert.equal(a.s.chains[0].total,16);assert.equal(a.s.chains[0].best,16);assert.equal(a.s.events.filter(e=>e.type==='focus_success').length,6);});
test('sync: repeated imports and forwarding through third device do not count a task twice',()=>{const a=base(),b=peer(a,'平板'),c=peer(a,'电脑');complete(a);complete(b);const combined=Y.merge(a.m,b.m);apply(c,Y.merge(c.m,combined));apply(a,Y.merge(Y.merge(a.m,c.m),b.m));assert.equal(a.s.chains[0].total,12);assert.equal(a.s.events.length,2);assert.equal(Y.canonical(Y.merge(a.m,c.m).rows),Y.canonical(a.m.rows));});
test('sync: same title/time/duration still identifies independently executed tasks',()=>{const a=base(),b=peer(a,'平板');complete(a);complete(b);apply(a,Y.merge(a.m,b.m));assert.equal(a.s.events.filter(e=>e.type==='focus_success').length,2);});
test('sync: definition changes on different objects combine automatically',()=>{const a=base(),b=peer(a,'平板');act(a,{type:'pin_chain',chainId:a.s.chains[0].id,pinned:true});act(b,{type:'pin_chain',chainId:b.s.chains[1].id,pinned:true});const m=Y.merge(a.m,b.m);assert.equal(Y.conflicts(m).length,0);apply(a,m);assert.equal(a.s.chains.filter(c=>c.pinned).length,2);});
test('sync: same-object concurrent edits require selection and resolution converges',()=>{const a=base(),b=peer(a,'平板');act(a,{type:'pin_chain',chainId:a.s.chains[0].id,pinned:true});act(b,{type:'edit_chain',...b.s.chains[0],chainId:b.s.chains[0].id,name:'平板名称'});let m=Y.merge(a.m,b.m),conf=Y.conflicts(m);assert.equal(conf.length,1);assert.throws(()=>Y.materialize(m,a.s),/冲突/);const choice=conf[0].versions.find(v=>v.device==='平板');Y.resolve(m,conf[0].key,choice.id,T+9e6);apply(a,m);assert.equal(a.s.chains[0].name,'平板名称');assert.equal(Y.conflicts(Y.merge(b.m,m)).length,0);});
test('批量冲突选择先校验整批，保留其他设备的非冲突内容和任务记录', () => {
 const a=base(), b=peer(a,'电脑');
 for (let i=0; i<2; i++) {
  for (const [device,label] of [[a,'手机'],[b,'电脑']]) {
   const chain=device.s.chains[i];
   act(device,{type:'edit_chain',...chain,chainId:chain.id,name:label+'计划'+i});
  }
 }
 complete(a);complete(b);
 act(b,{type:'create_category',name:'电脑独立分类'});
 const m=Y.merge(a.m,b.m);
 const picks=Y.conflicts(m).map(conflict=>({key:conflict.key,versionId:conflict.versions.find(v=>v.id.startsWith(a.m.deviceId+':')).id}));
 assert.equal(picks.length,2);
 const before=Y.canonical(m);
 assert.throws(()=>Y.resolveMany(m,[picks[0],{...picks[1],versionId:'obsolete'}]),/已变化/);
 assert.equal(Y.canonical(m),before);
 Y.resolveMany(m,picks,T+10e6);
 const result=Y.materialize(m,a.s);
 assert.equal(Y.conflicts(m).length,0);
 assert.ok(result.chains.filter(c=>c.name.startsWith('手机计划')).length===2);
 assert.equal(result.chains[0].total,12);
 assert.equal(result.events.length,2);
 assert.ok(result.categories.some(c=>c.name==='电脑独立分类'));
});
test('sync: deletion tombstones dominate old packages without resurrection',()=>{const a=base(),old=Y.copy(a.m);act(a,{type:'create_category',name:'待删除分类'});const c=a.s.categories.at(-1);const before=a.s;a.s=Y.copy(a.s);a.s.categories=a.s.categories.filter(x=>x.id!==c.id);Y.capture(a.m,a.s,before,T+3000);let m=Y.merge(a.m,old);assert.equal(Y.materialize(m,a.s).categories.some(x=>x.id===c.id),false);});
test('sync: receive older state after local new task does not overwrite local progress',()=>{const a=base(),b=peer(a,'平板');complete(a);apply(a,Y.merge(a.m,b.m));assert.equal(a.s.chains[0].total,11);});
test('sync: failure after known successes resets streak while retaining totals',()=>{const a=base(),b=peer(a,'平板');complete(a);apply(b,Y.merge(b.m,a.m));act(b,{type:'start_direct',chainId:b.s.chains[0].id});act(b,{type:'fail_focus',reason:''});apply(a,Y.merge(a.m,b.m));assert.equal(a.s.chains[0].streak,0);assert.equal(a.s.chains[0].total,11);assert.equal(a.s.chains[0].cycle,2);});
test('sync: unfinished session and reservation are not in exported shared rows',()=>{const a=base();act(a,{type:'reserve',chainId:a.s.chains[0].id,task:'未完成预约'});const p=Y.packet(a.m);assert.equal(p.data.session,undefined);assert.equal(Object.keys(p.data.rows).some(k=>k.startsWith('events/')),false);});
test('sync: serial advances when own newer changes return via third device',()=>{const a=base(),old=Y.copy(a.m),b=peer(a,'平板');complete(a);apply(b,Y.merge(b.m,a.m));const m=Y.merge(old,b.m);assert.ok(m.serial>=a.m.serial);});
test('sync: package checksum detects corruption and foreign workspace is rejected',()=>{const a=base(),p=Y.packet(a.m);assert.equal(Y.parse(p).datasetId,a.m.datasetId);p.from='外部设备';assert.equal(Y.parse(p).datasetId,a.m.datasetId);p.data.updatedAt++;assert.throws(()=>Y.parse(p),/校验/);assert.throws(()=>Y.merge(a.m,base().m),/另一个资料库/);});
test('sync: malformed records and conflicting immutable IDs are rejected without source mutation',()=>{const a=base(),before=Y.canonical(a.m),bad=Y.copy(a.m),k=Object.keys(bad.rows)[0],v=Object.values(bad.rows[k].versions)[0];v.value.name='破坏相同编号';assert.throws(()=>Y.merge(a.m,bad),/不同内容/);assert.equal(Y.canonical(a.m),before);assert.throws(()=>Y.parse({}),/同步包/);});
test('暂停与预约例外可省略条件，主链其他判例仍需填写条件', () => {
 const a = base(), b = peer(a, '平板'), id = a.s.chains[0].id;
 act(a, {type:'add_rule', chainId:id, behavior:'眼睛休息', scope:'focus', pause:true});
 const paused = a.s.chains[0].rules.at(-1);
 act(a, {type:'edit_rule', chainId:id, ruleId:paused.id, behavior:'休息', condition:'', actionType:'pause'});
 act(a, {type:'add_rule', chainId:id, behavior:'预约例外', scope:'reservation'});
 assert.throws(() => C.apply(a.s, {type:'add_rule', chainId:id, behavior:'听音乐', scope:'focus', pause:false}, T), /适用条件/);
 apply(b, Y.merge(b.m, a.m));
 assert.equal(C.currentRules(b.s.chains[0]).find(rule => rule.id === paused.id).condition, '');
 assert.equal(C.currentRules(b.s.chains[0], 'reservation')[0].condition, '');
});
test('sync: task group and chain counters merge unique cycles from two devices',()=>{const a=base();act(a,{type:'create_node',nodeType:'group',name:'任务群',repeat:1});const group=a.s.nodes.at(-1).id;act(a,{type:'create_node',nodeType:'unit',name:'同一单元',parentId:group,chainId:a.s.chains[0].id,repeat:1,goalMinutes:5,kind:'study'});const b=peer(a,'平板');for(const p of [a,b]){act(p,{type:'begin_group',nodeId:group});act(p,{type:'start_direct',chainId:p.s.chains[0].id,groupRunId:p.s.groupRun.id});act(p,{type:'complete_focus'},5*C.MINUTE);}apply(a,Y.merge(a.m,b.m));assert.equal(a.s.nodes.find(n=>n.id===group).total,2);assert.equal(a.s.nodes.find(n=>n.id===group).streak,2);assert.equal(a.s.chains[0].total,12);});
test('sync: concurrent member failures union group ledgers without configuration conflict',()=>{const a=base();act(a,{type:'policy_settings',patch:{mode:'free'}});act(a,{type:'policy_create',node:{id:'group',kind:'group',title:'测试组',tolerance:2}});for(const id of ['member-a','member-b']){act(a,{type:'policy_create',node:{id,title:id,rule:'做到这件事',groupId:'group'}});act(a,{type:'policy_activate',id,verified:true});}const b=peer(a,'平板');act(a,{type:'policy_fail',id:'member-a'});act(b,{type:'policy_fail',id:'member-b'});const m=Y.merge(a.m,b.m);assert.equal(Y.conflicts(m).length,0);apply(a,m);const g=a.s.policies.find(n=>n.id==='group');assert.equal(g.groupFailures.length,2);assert.equal(g.status,'active');assert.equal(g.tolerance,2);});
test('sync: seed preserves existing rule usage, then independent pause usages accumulate',()=>{const a=base(),r=a.s.chains[0].rules[0];r.usageCount=20;a.m=Y.seed(a.s,'手机',T);const b=peer(a,'平板');for(const p of [a,b]){act(p,{type:'start_direct',chainId:p.s.chains[0].id});act(p,{type:'pause',ruleId:r.id});act(p,{type:'resume'});act(p,{type:'complete_focus'},5*C.MINUTE);}apply(a,Y.merge(a.m,b.m));assert.equal(a.s.chains[0].rules[0].usageCount,22);});
test('sync: metadata survives full backup, but contains no LAN pairing secret',()=>{const a=base();complete(a);a.s.syncMeta=a.m;const parsed=C.importBackup(C.exportBackup(a.s,T));assert.equal(parsed.syncMeta.datasetId,a.m.datasetId);assert.equal(parsed.syncMeta.secret,undefined);const b=peer(a,'平板');apply(b,Y.merge(b.m,parsed.syncMeta));assert.equal(b.s.chains[0].total,11);});
test('sync: no-op capture after materialization does not create new versions',()=>{const a=base();complete(a);apply(a,Y.merge(a.m,a.m));const before=Y.canonical(a.m.rows);Y.capture(a.m,a.s,a.s,T+9e6);assert.equal(Y.canonical(a.m.rows),before);});
test('sync: invalid prototype fields and causal cycles are rejected',()=>{const a=base(),bad=Y.copy(a.m);bad.rows=JSON.parse('{"__proto__":{"versions":{}}}');assert.throws(()=>Y.validate(bad),/无效属性/);const cyclic=Y.copy(a.m),row=Object.values(cyclic.rows)[0],v=Object.values(row.versions)[0];v.parents=[v.id];assert.throws(()=>Y.validate(cyclic),/循环/);});
