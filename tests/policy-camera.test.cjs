const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),C=require('../src/core.js');
const source=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
function harness(){
 const state=C.initial(),writes=[];const valid=source.slice(source.indexOf('  function validCamera('),source.indexOf('\n',source.indexOf('  function validCamera(')));
 const start=source.indexOf('  function rememberPolicyCamera('),end=source.indexOf('\n  let syncUI=',start);assert.ok(start>0&&end>start);
 const root={state,storageProblem:'',CAMERA_KEY:'camera-test',S:{putRaw:async(key,raw)=>writes.push({key,raw})}};
 vm.runInNewContext(valid+'\nlet saveQueue=Promise.resolve();\n'+source.slice(start,end)+'\nthis.saveCamera=rememberPolicyCamera;this.validCamera=validCamera;this.blockQueue=p=>saveQueue=p;',root);
 return {root,state,writes};
}
test('平移只保存小型本地位置，不经过整库版本、同步捕获或任务记录',async()=>{
 const h=harness(),before=JSON.stringify(h.state),revision=h.state.revision,camera={x:-987,y:123,scale:.4};await h.root.saveCamera(camera,h.state.createdAt);
 assert.equal(h.writes.length,1);assert.ok(h.writes[0].raw.length<200);assert.equal(h.state.revision,revision);assert.equal(h.state.syncMeta,undefined);
 const old=JSON.parse(before);old.policySettings.camera=camera;assert.deepEqual(JSON.parse(JSON.stringify(h.state)),old);
 assert.deepEqual(C.importBackup(C.exportBackup(h.state)).policySettings.camera,camera);
});
test('位置保存按顺序处理，备份替换之后的旧位置不会污染新资料',async()=>{
 const h=harness();const oldSource=h.state.createdAt;await Promise.all([h.root.saveCamera({x:1,y:2,scale:1},oldSource),h.root.saveCamera({x:3,y:4,scale:2},oldSource)]);
 assert.equal(JSON.parse(h.writes.at(-1).raw).camera.x,3);
 const next=C.initial(oldSource+1000);h.root.state=next;await h.root.saveCamera({x:99,y:99,scale:1},oldSource);assert.deepEqual(next.policySettings.camera,{x:50,y:50,scale:1});assert.equal(h.writes.length,2);
});
test('损坏的位置偏好不会写入资料或阻止其他功能',async()=>{
 const h=harness(),before=JSON.stringify(h.state);for(const c of [{x:NaN,y:0,scale:1},{x:0,y:0,scale:0},{x:0,y:Infinity,scale:1}])await h.root.saveCamera(c,h.state.createdAt);
 assert.equal(h.writes.length,0);assert.equal(JSON.stringify(h.state),before);
});
test('实际资料保存尚未完成时，位置小写入会排队，避免覆盖新内容',async()=>{
 const h=harness();let finish;h.root.blockQueue(new Promise(resolve=>finish=resolve));const source=h.state.createdAt;
 const pending=h.root.saveCamera({x:45,y:66,scale:.5},source);assert.equal(h.writes.length,0);
 const latest=C.apply(h.state,{type:'pin_chain',chainId:h.state.chains[0].id,pinned:true});h.root.state=latest;finish();await pending;
 assert.equal(latest.chains[0].pinned,true);assert.equal(latest.revision,1);assert.equal(latest.policySettings.camera.x,45);assert.equal(h.writes.length,1);
});
