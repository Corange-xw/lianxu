const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/core.js'),Y=require('../src/sync-core.js');
const T=1793491200000,M=C.MINUTE,copy=x=>JSON.parse(JSON.stringify(x));
const act=(s,type,fields={},at=T)=>C.apply(s,{type,...fields},at);
function add(s,nodeType,name,parentId=null){s=act(s,'create_node',{nodeType,name,parentId,chainId:s.chains[0].id,kind:'study',goalMinutes:5});return [s,s.nodes.at(-1).id];}
function fixture(){let s=C.initial(T),root,a,b,x,y,z;[s,root]=add(s,'group','周日复习');[s,a]=add(s,'group','上午',root);[s,x]=add(s,'unit','教材',a);[s,b]=add(s,'group','下午',root);[s,y]=add(s,'unit','实验',b);[s,z]=add(s,'unit','复盘',root);return {s,root,a,b,x,y,z};}
function completed(){let s=C.initial(T);s=act(s,'start_direct',{chainId:s.chains[0].id,goalMinutes:5,task:'读教材'});return act(s,'complete_focus',{},T+5*M+1234);}
function seeded(s){return {s:copy(s),m:Y.seed(s,'手机',T)};}
function peer(a){const m=Y.merge(Y.fresh('平板'),a.m);return {m,s:Y.materialize(m,a.s,T)};}
function change(p,type,fields){const old=p.s;p.s=act(old,type,fields,T+10*M);Y.capture(p.m,p.s,old,T+10*M);}

test('任务群：建完后续子组仍能向前面的组和根组添加任务',()=>{
 let {s,root,a,b}=fixture(),id;[s,id]=add(s,'unit','补充教材',a);[s]=add(s,'unit','开场准备',root);
 assert.equal(s.nodes.find(n=>n.id===id).parentId,a);assert.equal(C.children(s,b).length,1);
 assert.deepEqual(C.flatten(s,root).map(q=>q.task),['教材','补充教材','实验','复盘','开场准备']);
});
test('任务群：图形排序可把整支子组放到首位，保留内部关系和任务编号',()=>{
 let {s,root,a,b,x,y,z}=fixture();s=act(s,'place_node',{nodeId:b,beforeId:a});s=act(s,'place_node',{nodeId:z,beforeId:b});
 assert.deepEqual(C.flatten(s,root).map(q=>q.nodeId),[z,y,x]);assert.equal(s.nodes.find(n=>n.id===y).parentId,b);
 s=act(s,'place_node',{nodeId:z,beforeId:null});assert.deepEqual(C.children(s,root).map(n=>n.id),[b,a,z]);
});
test('任务群：同组任务可任意排序，拒绝越组拖动和执行中改序',()=>{
 let {s,root,a,x,y}=fixture(),q;[s,q]=add(s,'unit','新任务',a);s=act(s,'place_node',{nodeId:q,beforeId:x});
 assert.deepEqual(C.children(s,a).map(n=>n.id),[q,x]);const before=JSON.stringify(s);
 assert.throws(()=>act(s,'place_node',{nodeId:q,beforeId:y}),/同一个组/);assert.equal(JSON.stringify(s),before);
 s=act(s,'begin_group',{nodeId:root});assert.throws(()=>act(s,'place_node',{nodeId:q,beforeId:x}),/结束任务群/);
});
test('任务群：编辑时可选正确所属组，非法移动不留下半次编辑',()=>{
 let {s,a,b,x}=fixture(),n=s.nodes.find(n=>n.id===x);s=act(s,'edit_node',{...n,nodeId:x,parentId:b,name:'重新安排'});
 assert.equal(C.children(s,a).length,0);assert.equal(C.children(s,b).at(-1).name,'重新安排');
 const before=JSON.stringify(s),g=s.nodes.find(n=>n.id===b);assert.throws(()=>act(s,'edit_node',{...g,nodeId:b,parentId:b,name:'不应保存'}),/自己/);assert.equal(JSON.stringify(s),before);
 assert.deepEqual(C.importBackup(C.exportBackup(s)).nodes,s.nodes);
});
test('记录：编辑沿用ID，统计更新，已有兑现轮次与次数保留',()=>{
 let s=completed(),e=s.events.find(e=>e.type==='focus_success'),c=copy(s.chains[0]),total=s.events.length;
 s=act(s,'edit_record',{recordId:e.id,task:'补全推导',kind:'research',elapsedMs:8.5*M,at:T+9*M,note:'订正',annotation:'第一行\n第二行',favorite:true});
 const edited=s.events.find(x=>x.id===e.id);assert.equal(edited.id,e.id);assert.equal(edited.kindName,'资料查阅');assert.equal(edited.annotation,'第一行\n第二行');assert.equal(s.events.length,total);
 assert.equal(C.stats(s).elapsedMs,8.5*M);assert.deepEqual(s.chains[0],c);assert.equal(C.queryEvents(s,{favorite:true,search:'第二行'}).length,1);
 const restored=C.importBackup(C.exportBackup(s));assert.deepEqual(restored.events,s.events);
});
test('记录：笔记和收藏可清空，非法用时/文本不修改原数据',()=>{
 let s=completed(),id=s.events[0].id;s=act(s,'edit_record',{recordId:id,annotation:'重要收获',favorite:true});s=act(s,'edit_record',{recordId:id,annotation:'',favorite:false});
 assert.equal(C.queryEvents(s,{favorite:true}).length,0);const before=JSON.stringify(s);
 for(const patch of [{elapsedMs:-1},{at:NaN},{favorite:'true'},{annotation:'x'.repeat(12001)},{task:'x'.repeat(161)}])assert.throws(()=>act(s,'edit_record',{recordId:id,...patch}));
 assert.equal(JSON.stringify(s),before);const bad=copy(s);bad.events[0].favorite='yes';assert.throws(()=>C.validateState(bad),/收藏/);
});
test('记录：删除只去掉该条、笔记和收藏；同步后的旧包不会让它复活',()=>{
 let s=completed(),id=s.events[0].id;s=act(s,'edit_record',{recordId:id,annotation:'删除时一起移除',favorite:true});const a=seeded(s),b=peer(a),old=copy(a.m),counts=copy(s.chains[0]);
 change(a,'delete_record',{recordId:id});let m=Y.merge(b.m,a.m),merged=Y.materialize(m,b.s,T);assert.equal(merged.events.some(e=>e.id===id),false);assert.deepEqual(merged.chains[0],counts);
 merged=Y.materialize(Y.merge(m,old),merged,T);assert.equal(merged.events.some(e=>e.id===id),false);assert.equal(C.stats(merged).elapsedMs,0);
});
test('同步：笔记/收藏传播仍是同一条任务，多次同步不重复',()=>{
 const a=seeded(completed()),b=peer(a),id=a.s.events[0].id;change(a,'edit_record',{recordId:id,annotation:'重点：先画框图',favorite:true});
 let m=Y.merge(b.m,a.m),s=Y.materialize(m,b.s,T);m=Y.merge(m,a.m);s=Y.materialize(m,s,T);
 assert.equal(s.events.filter(e=>e.id===id).length,1);assert.equal(s.events.find(e=>e.id===id).annotation,'重点：先画框图');assert.equal(s.events.find(e=>e.id===id).favorite,true);assert.equal(s.chains[0].total,1);
});
test('同步：同一记录并发笔记和删除需选择版本，选择删除后不复活',()=>{
 const a=seeded(completed()),b=peer(a),id=a.s.events[0].id;change(a,'edit_record',{recordId:id,annotation:'手机笔记'});change(b,'delete_record',{recordId:id});
 let m=Y.merge(a.m,b.m),conflict=Y.conflicts(m).find(c=>c.key==='events/'+id);assert.ok(conflict);assert.throws(()=>Y.materialize(m,a.s,T),/冲突/);
 Y.resolve(m,conflict.key,conflict.versions.find(v=>v.value===null).id,T+11*M);assert.equal(Y.materialize(m,a.s,T).events.some(e=>e.id===id),false);
});
test('同步：调整任务组顺序及子任务编辑可往返保留',()=>{
 const f=fixture(),a=seeded(f.s),b=peer(a);change(a,'place_node',{nodeId:f.b,beforeId:f.a});
 const s=Y.materialize(Y.merge(b.m,a.m),b.s,T);assert.deepEqual(C.children(s,f.root).map(n=>n.id),[f.b,f.a,f.z]);assert.deepEqual(C.flatten(s,f.root).map(q=>q.task),['实验','教材','复盘']);
});
