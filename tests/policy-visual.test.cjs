const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/core.js'),P=require('../src/policy-core.js'),G=require('../src/policy-geometry.js');
const T=Date.parse('2026-10-24T12:00:00+08:00'),dims=n=>({width:n.width||240,height:n.height||150});
const oldColors=[{id:'rare',name:'稀有',color:'#26994c'},{id:'super',name:'超稀有',color:'#2876df'},{id:'epic',name:'史诗',color:'#9954ce'},{id:'mythic',name:'神话',color:'#d64759'},{id:'legendary',name:'传奇',color:'#c58b08'}];
test('六档含稀有与超凡珠光；自定义颜色和原稀有节点迁移保留',()=>{
 assert.deepEqual(C.initial(T).policySettings.qualities.map(q=>q.name),['稀有','超稀有','史诗','神话','传奇','超凡']);assert.equal(P.QUALITIES[5].finish,'prismatic');
 let s=C.apply(C.initial(T),{type:'policy_create',node:{title:'旧国策',qualityId:'rare',followQuality:true}},T);s.policySettings.qualities=oldColors;delete s.policySettings.visualVersion;delete s.policies[0].imageMode;s.policies[0].lineStyle='curve';const before=JSON.stringify(s),m=C.validateState(s);
 assert.equal(JSON.stringify(s),before);assert.equal(m.policies[0].lineStyle,'tree');assert.equal(m.policies[0].imageMode,'icon');assert.ok(m.policySettings.qualities.some(q=>q.id==='rare'));assert.ok(m.policySettings.qualities.some(q=>q.id==='ultra'));
 s=JSON.parse(before);s.policySettings.qualities[2].color='#123456';const custom=C.validateState(s);assert.equal(custom.policySettings.qualities[2].color,'#123456');assert.ok(custom.policySettings.qualities.some(q=>q.id==='ultra'));
});
test('竖向上下级从底部接顶部，只有横线竖线且不出现曲线钩',()=>{
 const a={x:100,y:100,width:240,height:180},b={x:100,y:390,width:240,height:150},p=G.anchors(a,b,dims),path=G.edgePath(a,b,dims);
 assert.deepEqual(p,{x1:220,y1:282,x2:220,y2:388,vertical:true});assert.match(path,/^M220 282V/);assert.doesNotMatch(path,/[CQSA]/);assert.ok(G.edgePath(b,a,dims).endsWith('V282'));
 assert.equal(G.anchors(a,{x:-800,y:390},dims).vertical,true);assert.equal(G.anchors(a,{x:-800,y:390},dims,'right').vertical,false);
});
test('水平、斜向和负坐标连线使用合适的边界；重叠时不画穿过卡片的线',()=>{
 const a={x:0,y:0},b={x:400,y:20};assert.equal(G.anchors(a,b,dims).x1,242);assert.equal(G.anchors(a,b,dims).x2,398);assert.doesNotMatch(G.edgePath(a,b,dims),/[CQ]/);
 const c={x:-320,y:400};assert.ok(G.anchors(a,c,dims).vertical);assert.match(G.edgePath(a,c,dims),/H-200/);assert.equal(G.edgePath(a,{x:30,y:40},dims),'');assert.match(G.edgePath(a,b,dims,'straight'),/L/);
 assert.equal(G.edgePath(a,{x:570,y:0},dims,'reference'),'M120 -2V-28H690V-2');
});
test('图标、横幅、背景和透明度进入备份，非法图片样式不覆盖原状态',()=>{
 let s=C.initial(T);s=C.apply(s,{type:'policy_create',media:[{id:'img-a',name:'图标.png',mime:'image/png',width:1,height:1,size:1}],node:{title:'图标国策',imageIds:['img-a'],imageMode:'icon',imageSize:80}},T);const n=s.policies[0];
 const file={id:'img-a',mime:'image/png',width:1,height:1,size:1,data:'data:image/png;base64,AA=='};assert.equal(C.importBackup(C.exportBackup(s,T,[file])).policies[0].imageSize,80);
 s=C.apply(s,{type:'policy_edit',id:n.id,patch:{imageMode:'background',imageOpacity:25,imageFit:'cover'}},T);assert.equal(s.policies[0].imageMode,'background');const before=JSON.stringify(s);assert.throws(()=>C.apply(s,{type:'policy_edit',id:n.id,patch:{imageOpacity:66}},T),/浓度/);assert.equal(JSON.stringify(s),before);
});
test('参考线删除可撤销，删除不熄灭国策且不改变上下级',()=>{
 let s=C.initial(T);for(const id of ['a','b'])s=C.apply(s,{type:'policy_create',node:{id,title:id,rule:'自定规则',parentId:id==='b'?'a':null}},T);s=C.apply(s,{type:'policy_associate',from:'a',to:'b'},T);const snapshot=P.editorSnapshot(s),edge=s.policyAssociations[0].id;
 s=C.apply(s,{type:'policy_remove_association',id:edge},T);assert.equal(s.policyAssociations.length,0);assert.equal(s.policies[1].parentId,'a');assert.equal(s.policies.length,2);s=C.apply(s,{type:'policy_restore_editor',snapshot},T);assert.equal(s.policyAssociations[0].id,edge);
});
test('整个组的容错只属于最外层组，子组不是独立容错预算',()=>{
 let s=C.initial(T);for(const n of [{id:'outer',kind:'group',title:'组'},{id:'inner',kind:'group',title:'子组',groupId:'outer',tolerance:100},{id:'unit',title:'国策',rule:'自己写的规则',groupId:'inner'}])s=C.apply(s,{type:'policy_create',node:n},T);
 assert.equal(P.isTopGroup(s,s.policies[0]),true);assert.equal(P.isTopGroup(s,s.policies[1]),false);assert.equal(P.isTopGroup(s,s.policies[2]),false);assert.equal(P.groupHealth(s,s.policies[1]).tolerance,0);
});
