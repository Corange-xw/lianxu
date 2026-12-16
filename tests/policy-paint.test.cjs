const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const C=require('../src/core.js'),P=require('../src/policy-core.js'),G=require('../src/policy-geometry.js');
function harness(){
 const state=C.initial();state.policies=[P.make({id:'group',kind:'group',title:'国策组'}),...Array.from({length:7},(_,i)=>P.make({id:'n'+i,title:'国策'+i,rule:'完整显示说明',groupId:'group',parentId:i?'n'+(i-1):null}))];
 const rows=state.policies.map((n,i)=>({dataset:{id:n.id},offsetHeight:i?150+i*15:35,style:{}})),world={style:{}},frames={innerHTML:''};
 const host={querySelectorAll:()=>rows,querySelector:q=>q==='.p-stage'?{}:q==='.p-world'?world:q==='.p-group-frames'?frames:null};
 const source=fs.readFileSync(path.join(__dirname,'../src/policy-ui.js'),'utf8'),instrumented=source.replace('return { page, mount, refresh, back, reset, leave, selectNode, flush: flushProperties };','return {probe:{install:h=>host=h,layout:syncFixedLayout,bounds}};');assert.notEqual(source,instrumented);
 const root={LianxuT:require('../src/i18n.js'),window:{innerWidth:393,addEventListener(){}},document:{addEventListener(){}},LianxuPolicy:P,LianxuPolicyGeometry:G,LianxuStorage:{},LianxuPolicyIcons:{create:()=>({})},setTimeout,clearTimeout};vm.runInNewContext(instrumented,root);
 const api=root.LianxuPolicyUI.create({getState:()=>state}),p=api.probe;p.install(host);return {p,world,rows,frames};
}
test('画布绘制区域覆盖国策和组框，不再依赖1px图层上的溢出内容',()=>{
 const h=harness();h.p.layout();const b=h.p.bounds();assert.ok(parseInt(h.world.style.width)>=b.x+b.w);assert.ok(parseInt(h.world.style.height)>=b.y+b.h);assert.ok(parseInt(h.world.style.height)>1000);assert.match(h.frames.innerHTML,/p-group-frame/);
});
test('长说明撑大卡片后，绘制区域随实际高度扩展并保持卡片位置有效',()=>{
 const h=harness();h.p.layout();const before=parseInt(h.world.style.height);h.rows[3].offsetHeight+=600;h.p.layout();assert.ok(parseInt(h.world.style.height)>=before+600);assert.ok(h.rows.every(r=>Number.isFinite(parseFloat(r.style.left))&&Number.isFinite(parseFloat(r.style.top))));
});
