const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),P=require('../src/policy-core.js'),G=require('../src/policy-geometry.js');
const T=Date.parse('2026-10-25T08:00:00+08:00');
const card={id:'img-card',name:'卡牌.webp',mime:'image/webp',width:512,height:384,size:50},relic={id:'img-relic',name:'遗物.png',mime:'image/png',width:160,height:160,size:40};
test('同模式默认图片宽度统一，按原图比例改变高度，窄卡片与极端竖图不溢出',()=>{
 assert.equal(P.imageDefaults(card).imageSize,112);assert.equal(P.imageDefaults(relic).imageSize,112);
 const n=P.make({title:'图片',imageIds:[card.id],imageSize:112},T);assert.deepEqual(P.imageFrame(n,card),{width:112,height:84});
 assert.deepEqual(P.imageFrame({...n,imageSize:52},relic),{width:52,height:52});
 const narrow=P.imageFrame({...n,width:150,imageSize:160},card);assert.deepEqual(narrow,{width:124,height:93});
 const portrait=P.imageFrame(n,{width:300,height:500});assert.equal(portrait.width,112);assert.ok(Math.abs(portrait.width/portrait.height-300/500)<.01);assert.ok(portrait.height>P.imageFrame(n,card).height);
 assert.ok(P.imageFrame(n,{width:1,height:10000}).width>=1);
 assert.deepEqual(P.imageFrame({...n,imageMode:'background'},card),{width:0,height:0});
 assert.equal(G.estimatedHeight({...n,imageMode:'background'},card)<G.estimatedHeight(n,card),true);
});
test('旧默认图片设置只升级一次，归档和旧样式一并适配，自选大小与浓度保留',()=>{
 let s=C.initial(T);s=C.apply(s,{type:'policy_create',node:{id:'art',title:'卡牌',imageIds:[card.id]},media:[card]},T);
 s=C.apply(s,{type:'policy_create',node:{id:'custom',title:'自选',imageIds:[relic.id],imageSize:80,imageHeight:200,imageOpacity:25},media:[relic]},T);
 const a=s.policies[0];a.imageSize=64;a.imageHeight=120;a.imageOpacity=20;a.versions=[{at:T,data:{...P.editable(a)}}];
 s.policyLibrary=[{id:'archived',archivedAt:T,node:{...P.clone(a),id:'archived-node',originId:'archived-node'}}];delete s.policySettings.imageLayoutVersion;
 const original=JSON.stringify(s),restored=C.validateState(s);assert.equal(JSON.stringify(s),original);
 assert.deepEqual([restored.policies[0].imageSize,restored.policies[0].imageHeight,restored.policies[0].imageOpacity],[112,88,36]);
 assert.equal(restored.policies[0].versions[0].data.imageSize,112);assert.equal(restored.policyLibrary[0].node.imageSize,112);
 assert.deepEqual([restored.policies[1].imageSize,restored.policies[1].imageHeight,restored.policies[1].imageOpacity],[80,200,25]);
 restored.policies[0].imageSize=64;assert.equal(C.validateState(restored).policies[0].imageSize,64);
});
test('首次加入图片按素材选默认大小，用户明确指定的尺寸不会被覆盖',()=>{
 let s=C.apply(C.initial(T),{type:'policy_create',node:{id:'a',title:'卡牌',imageIds:[card.id]},media:[card]},T);assert.equal(s.policies[0].imageSize,112);
 s=C.apply(s,{type:'policy_create',node:{id:'b',title:'遗物',imageIds:[relic.id]},media:[relic]},T);assert.equal(s.policies[1].imageSize,112);
 s=C.apply(s,{type:'policy_create',node:{id:'c',title:'自选',imageIds:[card.id],imageSize:90}},T);assert.equal(s.policies[2].imageSize,90);
 s=C.apply(s,{type:'policy_create',node:{id:'upload',title:'上传'}},T);s=C.apply(s,{type:'policy_media',id:'upload',media:card},T);assert.equal(P.node(s,'upload').imageSize,112);
});
