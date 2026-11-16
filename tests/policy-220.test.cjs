const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),P=require('../src/policy-core.js'),I=require('../src/importer.js');
const T=new Date(2026,9,24,12).getTime(),DAY=86400000;
const apply=(s,type,patch={},at=T)=>C.apply(s,{type,...patch},at);
function add(s,id,parentId=null,kind='policy',more={}){return apply(s,'policy_create',{node:{id,title:id,rule:'自己的明确规则',parentId,kind,...more}});}
const active=(s,id,at=T)=>apply(s,'policy_activate',{id,verified:true},at);
test('不点击每日记录也自动累计，关闭七天再打开可补齐；同一天不重复加',()=>{
 let s=active(add(C.initial(T),'a'),'a');assert.equal(P.maintenance(P.node(s,'a'),T).current,1);
 const raw=JSON.stringify(s);assert.equal(P.maintenance(P.node(s,'a'),T+7*DAY).current,8);assert.equal(JSON.stringify(s),raw);
 s=apply(s,'policy_refresh',{},T+7*DAY);assert.equal(P.node(s,'a').totalDays,8);s=apply(s,'policy_done',{id:'a'},T+7*DAY+1000);assert.equal(P.node(s,'a').totalDays,8);
});
test('冻结暂停累计，恢复同日不重复计；熄灭后天数固定，恢复候选保留旧累计',()=>{
 let s=active(add(C.initial(T),'a'),'a');s=apply(s,'policy_settings',{patch:{freezeEnabled:true,freezeRule:'出差'}});
 s=apply(s,'policy_freeze',{id:'a',until:T+10*DAY},T+DAY);assert.equal(P.maintenance(P.node(s,'a'),T+5*DAY).current,2);
 s=apply(s,'policy_thaw',{id:'a',passedIds:['a']},T+5*DAY);assert.equal(P.node(s,'a').currentDays,3);
 s=apply(s,'policy_fail',{id:'a'},T+6*DAY);assert.equal(s.policyLibrary.length,0);assert.equal(P.node(s,'a').status,'inactive');assert.equal(P.maintenance(P.node(s,'a'),T+20*DAY).total,4);s=apply(s,'policy_archive',{id:'a'},T+6*DAY);const record=s.policyLibrary[0];assert.equal(P.maintenance(record.node,T+20*DAY).total,4);
 s=apply(s,'policy_restore_library',{entryId:record.id},T+7*DAY);const restored=s.policies.at(-1);assert.equal(restored.totalDays,4);assert.equal(restored.currentDays,0);
});
test('组容错计算全部层级，子组共享最外层预算，不把草稿和便签当熄灭',()=>{
 let s=add(C.initial(T),'root',null,'group',{tolerance:2});s=add(s,'inner',null,'group',{groupId:'root'});s=add(s,'a',null,'policy',{groupId:'inner'});s=add(s,'b',null,'policy',{groupId:'inner'});s=add(s,'c',null,'policy',{groupId:'root'});s=add(s,'draft',null,'policy',{groupId:'root'});s=add(s,'note',null,'note',{groupId:'inner'});
 assert.equal(P.node(s,'root').status,'draft');s=apply(s,'policy_settings',{patch:{mode:'free'}});for(const id of ['a','b','c'])s=active(s,id);
 assert.equal(P.node(s,'root').status,'active');assert.equal(P.node(s,'inner').status,'active');assert.equal(P.groupHealth(s,P.node(s,'root')).total,3);
 s=apply(s,'policy_fail',{id:'a'});s=apply(s,'policy_fail',{id:'b'});assert.equal(P.groupHealth(s,P.node(s,'root')).failed,2);assert.equal(P.node(s,'root').status,'active');
 s=apply(s,'policy_fail',{id:'c'});assert.equal(P.node(s,'root').status,'inactive');assert.equal(P.groupHealth(s,P.node(s,'root')).failed,3);
 s=apply(s,'policy_edit',{id:'root',patch:{tolerance:3}});assert.equal(P.node(s,'root').status,'active');assert.equal(P.node(s,'a').status,'inactive');
});
test('国策组与成员冻结后继续维持，暂停天数不计入，也不重新从第一天开始',()=>{
 let s=add(C.initial(T),'g',null,'group');s=active(add(s,'a',null,'policy',{groupId:'g'}),'a');s=apply(s,'policy_settings',{patch:{freezeEnabled:true,freezeRule:'出差'}});
 s=apply(s,'policy_freeze',{id:'g',until:T+10*DAY},T+DAY);assert.equal(P.node(s,'g').currentDays,2);
 s=apply(s,'policy_thaw',{id:'g',passedIds:['a']},T+5*DAY);assert.equal(P.node(s,'g').currentDays,3);assert.equal(P.node(s,'a').currentDays,3);assert.equal(P.node(s,'g').activatedAt,T);
});
test('同级左右交换整支的位置，父子关系和计数不变，可撤销并写入备份',()=>{
 let s=add(C.initial(T),'root',null,'group');for(const id of ['a','b','c'])s=add(s,id,'root');s=add(s,'child','a');const before=P.editorSnapshot(s);
 s=apply(s,'policy_reorder',{id:'a',direction:1});assert.deepEqual(P.children(s,'root').map(n=>n.id),['b','a','c']);assert.equal(P.node(s,'child').parentId,'a');
 const layout=P.layout(s);assert.ok(layout.get('b').x<layout.get('a').x);assert.ok(layout.get('a').x<layout.get('c').x);
 const restored=C.importBackup(C.exportBackup(s,T));assert.deepEqual(P.children(restored,'root').map(n=>n.id),['b','a','c']);
 s=apply(s,'policy_restore_editor',{snapshot:before});assert.deepEqual(P.children(s,'root').map(n=>n.id),['a','b','c']);assert.throws(()=>apply(s,'policy_reorder',{id:'a',direction:-1}),/最边上/);
});
test('归档可恢复；删除永久移除，不创建可恢复副本，也不改其他国策',()=>{
 let s=add(add(C.initial(T),'a'),'b','a');s=apply(s,'policy_delete_drafts',{id:'a'});assert.equal(s.policies.length,0);assert.equal(s.policyLibrary.length,0);
 s=active(add(s,'active'),'active');s=apply(s,'policy_archive',{id:'active'});const e=s.policyLibrary[0],events=JSON.stringify(s.policyEvents),policies=JSON.stringify(s.policies);
 const recovered=apply(s,'policy_restore_library',{entryId:e.id});assert.equal(recovered.policies.at(-1).status,'draft');
 s=apply(s,'policy_delete_library',{entryId:e.id});assert.equal(s.policyLibrary.length,0);assert.equal(JSON.stringify(s.policyEvents),events);assert.equal(JSON.stringify(s.policies),policies);assert.throws(()=>apply(s,'policy_restore_library',{entryId:e.id}),/不存在/);
});
test('删除已点亮整支同时清理关联和联动，不留下悬空引用，其他节点保留',()=>{
 let s=add(add(C.initial(T),'a'),'b','a');s=add(s,'other');s=apply(s,'policy_settings',{patch:{mode:'free'}});s=active(active(s,'a'),'b');
 s=apply(s,'policy_associate',{from:'a',to:'other'});s=apply(s,'policy_link',{link:{nodeId:'a',targetId:s.chains[0].id,trigger:'task_completed',effect:'mark_done',mode:'confirm'}});
 const original=JSON.stringify(s),result=apply(s,'policy_delete',{id:'a'});assert.equal(JSON.stringify(s),original);assert.deepEqual(result.policies.map(n=>n.id),['other']);assert.equal(result.policyAssociations.length,0);assert.equal(result.policyLinks.length,0);assert.equal(result.policyLibrary.length,0);assert.equal(result.policyRuns.length,1);C.validateState(result);
});
test('图标库元数据和图片随备份/合并迁移；删除图库项目不破坏已用图标',()=>{
 let s=C.initial(T);const media={id:'img-a',name:'a.png',mime:'image/png',size:1,width:1,height:1};s=apply(s,'policy_icon_import',{media:[media],icons:[{name:'遗物',game:'杀戮尖塔',category:'遗物',mediaId:'img-a'}]});
 s=apply(s,'policy_icon_import',{media:[media],icons:[{name:'遗物',game:'杀戮尖塔',category:'遗物',mediaId:'img-a'}]});assert.equal(s.policyIcons.length,1);const iconId=s.policyIcons[0].id;s=add(s,'a',null,'policy',{imageIds:['img-a']});
 const file={...media,data:'data:image/png;base64,AA=='};const restored=C.importBackup(C.exportBackup(s,T,[file]));assert.equal(restored.policyIcons.length,1);const merged=I.merge(s,restored);assert.equal(merged.policyIcons.length,2);assert.notEqual(merged.policyIcons[0].id,merged.policyIcons[1].id);assert.equal(merged.policyIcons[1].mediaId,'img-a');
 s=apply(s,'policy_icon_delete',{id:iconId});assert.equal(s.policyIcons.length,0);assert.deepEqual(P.node(s,'a').imageIds,['img-a']);assert.ok(P.mediaIds(s).includes('img-a'));C.validateState(s);
});
