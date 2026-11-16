const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/core.js'),Y=require('../src/sync-core.js');
const T=1793577600000,M=C.MINUTE,copy=x=>JSON.parse(JSON.stringify(x));
const act=(s,type,data={},at=T)=>C.apply(s,{type,...data},at);
function fixture(){
 let s=C.initial(T),root,sub;
 s=act(s,'create_node',{nodeType:'group',name:'三项复习'});root=s.nodes.at(-1).id;
 for(const [i,name] of ['任务A','任务B','任务C'].entries()){
  if(i===1){s=act(s,'create_node',{nodeType:'group',name:'后两项',parentId:root});sub=s.nodes.at(-1).id;}
  s=act(s,'create_node',{nodeType:'unit',name,parentId:i?sub:root,chainId:s.chains[i].id,kind:'study',goalMinutes:1});
 }
 return {s,root};
}
function complete(s,root,offset=0){
 s=act(s,'begin_group',{nodeId:root},T+offset*M);
 for(let i=0;i<3;i++){s=act(s,'start_direct',{chainId:s.groupRun.queue[s.groupRun.index].chainId,groupRunId:s.groupRun.id},T+(offset+i*2)*M);s=act(s,'complete_focus',{},T+(offset+i*2+1)*M);}
 return s;
}
test('组记录：最后一个子任务与完成事件同一时间，完成标记始终排最后',()=>{
 const f=fixture(),s=complete(f.s,f.root),b=C.recordBuckets(C.queryEvents(s,{journal:true}))[0];
 assert.equal(b.records.at(-1).type,'group_complete');assert.equal(b.records.at(-2).task,'任务C');assert.equal(b.records.at(-1).at,b.records.at(-2).at);
 const done=b.records.at(-1);const edited=act(s,'edit_record',{recordId:done.id,at:T-M});
 assert.equal(C.recordBuckets(edited.events)[0].records.at(-1).id,done.id);
});
test('整组收藏：包括全部子任务，取消整组收藏后保留单独收藏的子任务',()=>{
 const f=fixture();let s=complete(f.s,f.root),done=s.events.find(e=>e.type==='group_complete'),child=s.events.find(e=>e.task==='任务B');
 s=act(s,'edit_record',{recordId:child.id,favorite:true});s=act(s,'edit_record',{recordId:done.id,favorite:true});
 const favorites=C.queryEvents(s,{favorite:true});assert.equal(favorites.length,4);assert.equal(C.stats(s,{favorite:true}).elapsedMs,3*M);
 assert.equal(s.events.filter(e=>e.favorite).length,2);assert.deepEqual(C.importBackup(C.exportBackup(s)).events,s.events);
 s=act(s,'edit_record',{recordId:done.id,favorite:false});assert.deepEqual(C.queryEvents(s,{favorite:true}).map(e=>e.id),[child.id]);
});
test('旧版收藏：没有执行ID的完成标记也能找回同批子任务，其他批次不混入',()=>{
 const f=fixture();let s=complete(f.s,f.root),done=s.events.find(e=>e.type==='group_complete');delete done.groupRunId;done.favorite=true;
 s=complete(s,f.root,20);const favorites=C.queryEvents(s,{favorite:true}),b=C.recordBuckets(favorites);
 assert.equal(b.length,1);assert.equal(b[0].records.length,4);assert.equal(b[0].records.at(-1).id,done.id);assert.equal(C.stats(s,{favorite:true}).elapsedMs,3*M);
});
test('整组收藏：失败记录与笔记保留，筛选不计入失败时间',()=>{
 const f=fixture();let s=act(f.s,'begin_group',{nodeId:f.root});s=act(s,'start_direct',{chainId:s.chains[0].id,groupRunId:s.groupRun.id});s=act(s,'fail_focus',{},T+M);
 s=act(s,'end_group',{},T+2*M);s=complete(s,f.root,3);const done=s.events.find(e=>e.type==='group_complete'),failed=s.events.find(e=>e.type==='focus_failed');
 s=act(s,'edit_record',{recordId:failed.id,annotation:'这次中断的原因'});s=act(s,'edit_record',{recordId:done.id,favorite:true});
 assert.equal(C.queryEvents(s,{favorite:true}).length,5);assert.equal(C.stats(s,{favorite:true}).elapsedMs,3*M);
 assert.equal(C.queryEvents(s,{favorite:true,search:'中断的原因'})[0].id,failed.id);
});
test('整组收藏同步后仍展开整批，稳定ID不复制事件、不增加时长',()=>{
 const f=fixture(),base=complete(f.s,f.root),done=base.events.find(e=>e.type==='group_complete'),m=Y.seed(base,'手机',T);
 const saved=act(base,'edit_record',{recordId:done.id,favorite:true});Y.capture(m,saved,base,T+10*M);
 const merged=Y.merge(Y.fresh('平板'),m),restored=Y.materialize(Y.merge(merged,m),C.initial(T),T+11*M);
 assert.equal(C.queryEvents(restored,{favorite:true}).length,4);assert.equal(restored.events.length,4);assert.equal(C.stats(restored).elapsedMs,3*M);
});
test('关联原链导入：不生成同名副本、不隐藏原链，每完成一项给对应链加一次并留下同一节点记录',()=>{
 let s=C.initial(T);s=act(s,'create_node',{nodeType:'group',name:'关联原链'});const root=s.nodes.at(-1).id,ids=s.chains.map(c=>c.id);
 s=act(s,'import_group_units',{nodeId:root,chainIds:ids,mode:'link'});assert.equal(s.chains.length,3);assert.ok(s.chains.every(c=>!c.parentGroupId));
 s.nodes.filter(n=>n.nodeType==='unit').forEach(n=>n.goalMinutes=1);s=complete(s,root);
 for(const id of ids){const c=s.chains.find(c=>c.id===id);assert.equal(c.total,1);assert.equal(c.streak,1);assert.equal(c.best,1);const rows=C.queryEvents(s,{chainId:id,type:'success'});assert.equal(rows.length,1);assert.ok(rows[0].groupRunId);assert.equal(rows[0].sequence,1);}
 assert.equal(s.events.filter(e=>e.type==='focus_success').length,3);assert.equal(C.stats(s).elapsedMs,3*M);
});
test('子任务直接选择原链：同链三项各加一次，整组完成不额外给链条加次',()=>{
 const f=fixture();let s=copy(f.s);const id=s.chains[1].id;s.nodes.filter(n=>n.nodeType==='unit').forEach(n=>n.chainId=id);s=complete(s,f.root);
 assert.equal(s.chains[1].total,3);assert.equal(s.chains[1].streak,3);assert.equal(s.chains[0].total,0);
 assert.deepEqual(C.queryEvents(s,{chainId:id,type:'success'}).map(e=>e.sequence),[3,2,1]);assert.equal(s.nodes.find(n=>n.id===f.root).total,1);
});
test('明确复制仍独立累计，原有复制/移入兼容，不用名称合并不同链',()=>{
 let s=C.initial(T);s=act(s,'create_node',{nodeType:'group',name:'独立计划'});const root=s.nodes.at(-1).id,original=s.chains[0].id;
 s=act(s,'import_group_units',{nodeId:root,chainIds:[original],mode:'copy'});const n=s.nodes.at(-1);assert.notEqual(n.chainId,original);assert.equal(s.chains.length,4);
 s=act(s,'begin_group',{nodeId:root});s=act(s,'start_direct',{chainId:n.chainId,groupRunId:s.groupRun.id});s=act(s,'complete_focus',{},T+30*M);
 assert.equal(s.chains[0].total,0);assert.equal(s.chains.at(-1).total,1);
});
