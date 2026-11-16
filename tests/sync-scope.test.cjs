const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),P=require('../src/policy-core.js'),Y=require('../src/sync-core.js');
const T=1793516400000,copy=Y.copy;
function library(n=200){const s=C.initial(T);s.policyMedia=Array.from({length:n},(_,i)=>({id:'image-'+i,name:i+'.png',mime:'image/png',width:1,height:1,size:1}));s.policyIcons=s.policyMedia.map((f,i)=>({id:'icon-'+i,name:'图标'+i,game:'游戏',category:'分类',mediaId:f.id,createdAt:T}));const p=P.make({id:'p',title:'国策',imageIds:['image-0']},T);p.versions=[{at:T,data:{imageIds:['image-1']}}];s.policies=[p];return C.validateState(s,true);}
test('日常同步只带国策当前/历史用图及对应图标标签，不带其他198张图库',()=>{
 const s=library(),m=Y.seed(s,'手机',T),core=Y.scoped(m);Y.validate(core);assert.deepEqual(Y.policyMediaIds(s),['image-0','image-1']);assert.equal(Object.keys(core.rows).filter(k=>k.startsWith('policyMedia/')).length,2);assert.equal(Object.keys(core.rows).filter(k=>k.startsWith('policyIcons/')).length,2);assert.ok(core.rows['policies/p']);assert.equal(core.rows['policyMedia/image-199'],undefined);assert.equal(Y.scoped(m,'all'),m);assert.ok(m.rows['policyMedia/image-199']);
});
test('未使用图库的修改不改变普通同步摘要，完整图库手动同步仍保留变化',()=>{
 const s=library(),m=Y.seed(s,'手机',T),core=Y.canonical(Y.scoped(m).rows),next=copy(s);next.policyIcons[199].name='只在手动图库同步时发送';Y.capture(m,next,s,T+1);assert.equal(Y.canonical(Y.scoped(m).rows),core);assert.notEqual(Y.canonical(Y.scoped(m,'all').rows),core);
});
test('部分同步不会删除本机其余图库；图库删除只在手动完整同步时传递',()=>{
 const s=library(),m=Y.seed(s,'手机',T),peer=Y.merge(Y.fresh('平板'),m),local=Y.materialize(peer,s,T),next=copy(s);next.policyIcons=next.policyIcons.filter(i=>i.id!=='icon-199');Y.capture(m,next,s,T+1);
 let joined=Y.merge(peer,Y.scoped(m)),result=Y.materialize(joined,local,T);assert.equal(result.policyIcons.length,200);joined=Y.merge(joined,Y.scoped(m,'all'));result=Y.materialize(joined,result,T);assert.equal(result.policyIcons.length,199);result=Y.materialize(Y.merge(joined,Y.scoped(m)),result,T);assert.equal(result.policyIcons.length,199);
});
test('首次只加入国策资料时，独立的本机图标库仍然保留且有元数据',()=>{
 const source=library(3),m=Y.seed(source,'手机',T),local=library(4);local.policyIcons=[{id:'my-local-icon',name:'本机图库',game:'本机游戏',category:'自用',mediaId:'image-3',createdAt:T}];local.policyMedia=local.policyMedia.slice(3);local.policies=[];
 const joined=Y.keepLocalGallery(Y.merge(Y.fresh('平板'),Y.scoped(m)),local,T),result=Y.materialize(joined,local,T);assert.ok(result.policyIcons.some(i=>i.id==='my-local-icon'));assert.ok(joined.rows['policyIcons/my-local-icon']);assert.equal(result.policies.length,1);assert.equal(result.chains[0].id,source.chains[0].id);
});
test('普通同步包和完整图库包均可校验解析，部分数据没有损坏因果版本',()=>{
 const s=library(4),m=Y.seed(s,'手机',T),next=copy(s);next.policies[0].title='修改国策';Y.capture(m,next,s,T+1);
 for(const scope of ['core','all']){const parsed=Y.parse(Y.packet(Y.scoped(m,scope)));assert.equal(Y.conflicts(parsed).length,0);assert.equal(Y.materialize(parsed,s,T).policies[0].title,'修改国策');}
});
test('失败任务不进累计和分组时长；自由时长成功任务仍正常累计',()=>{
 let s=C.initial(T),id=s.chains[0].id;s=C.apply(s,{type:'start_direct',chainId:id},T);s=C.apply(s,{type:'fail_focus'},T+5*C.MINUTE);assert.equal(C.stats(s).elapsedMs,0);s=C.apply(s,{type:'edit_record',recordId:s.events[0].id,elapsedMs:99999999},T);assert.equal(C.stats(s).elapsedMs,0);
 s=C.apply(s,{type:'edit_chain',...s.chains[0],chainId:id,durationless:true,minimumMinutes:0,confirmNewCycle:true},T);s=C.apply(s,{type:'start_direct',chainId:id},T);s=C.apply(s,{type:'complete_focus'},T+10000);assert.equal(C.stats(s).elapsedMs,10000);assert.equal(C.homeStats(s,T+20000).totalMs,10000);
});
