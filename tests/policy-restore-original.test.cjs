const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),P=require('../src/policy-core.js');
const T=new Date(2026,11,10,12).getTime();
const act=(s,type,p={},at=T)=>C.apply(s,{type,...p},at);
function add(s,patch={}){s=act(s,'policy_create',{node:{title:'规则',rule:'按自己定义的条件执行',...patch}});return {s,id:s.policies.at(-1).id};}
function tree(){let s=act(C.initial(T),'policy_settings',{patch:{mode:'free'}});const r=add(s,{title:'R'});s=r.s;const a=add(s,{title:'A',parentId:r.id});s=a.s;const b=add(s,{title:'B',parentId:a.id});s=b.s;const c=add(s,{title:'C',parentId:b.id});s=c.s;
 [r,a,b,c].forEach(x=>{s=act(s,'policy_activate',{id:x.id,verified:true});});return {s,r:r.id,a:a.id,b:b.id,c:c.id};}
test('归档父国策会把整支子孙一起移入国策库',()=>{
 let {s,a,b,c,r}=tree();s=act(s,'policy_archive',{id:a});
 assert.deepEqual(s.policies.map(n=>n.id),[r]);assert.deepEqual(s.policyLibrary.map(e=>e.node.id).sort(),[a,b,c].sort());
});
test('恢复到原位置：整支回到原上级下，内部父子关系保留',()=>{
 let {s,a,b,c,r}=tree();s=act(s,'policy_archive',{id:a});const entry=s.policyLibrary.find(e=>e.node.id===a);
 s=act(s,'policy_restore_library',{entryId:entry.id,branch:true,original:true});
 assert.equal(P.node(s,a).parentId,r);assert.equal(P.node(s,b).parentId,a);assert.equal(P.node(s,c).parentId,b);assert.equal(s.policyLibrary.length,0);
 assert.equal(P.node(s,a).status,'draft');
});
test('恢复到原位置：原上级已不在树上时退回根节点',()=>{
 let {s,a,r}=tree();s=act(s,'policy_archive',{id:a});s=act(s,'policy_archive',{id:r});const entry=s.policyLibrary.find(e=>e.node.id===a);
 const plan=P.originalPlacement(s,P.libraryBranch(s,entry.id),new Map(P.libraryBranch(s,entry.id).map(e=>[e.node.id,e.node.id])));assert.equal(plan.get(entry.id).lostParent,true);
 s=act(s,'policy_restore_library',{entryId:entry.id,branch:true,original:true});assert.equal(P.node(s,a).parentId,null);
});
test('恢复到原位置：回到原国策组内',()=>{
 let s=act(C.initial(T),'policy_settings',{patch:{mode:'free'}});const g=add(s,{title:'G',kind:'group',tolerance:1});s=g.s;const a=add(s,{title:'A',groupId:g.id});s=a.s;const b=add(s,{title:'B',groupId:g.id,parentId:a.id});s=b.s;
 s=act(s,'policy_archive',{id:a.id});const entry=s.policyLibrary.find(e=>e.node.id===a.id);s=act(s,'policy_restore_library',{entryId:entry.id,branch:true,original:true});
 assert.equal(P.node(s,a.id).groupId,g.id);assert.equal(P.node(s,b.id).groupId,g.id);assert.equal(P.node(s,b.id).parentId,a.id);
});
