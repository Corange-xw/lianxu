const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/policy-ui.js'),'utf8');
function harness(flush=async()=>{}){
 const counts={draw:0,pane:0,saveCamera:0},state={policies:[{id:'a'},{id:'b'}]};let now=1000;
 const classes=()=>{const values=new Set();return {toggle:(k,v)=>v?values.add(k):values.delete(k),contains:k=>values.has(k)};};
 const nodes=['a','b'].map(id=>({dataset:{id},classList:classes(),attrs:{},setAttribute(k,v){this.attrs[k]=v;}}));
 const status={},stage={classList:classes(),isConnected:true,setPointerCapture(){},hasPointerCapture:()=>true,getBoundingClientRect:()=>({left:0,top:0})};
 const host={isConnected:true,querySelectorAll:()=>nodes,querySelector:s=>s==='.p-stage'?stage:s==='#policy-selection-status'?status:null};
 const code=source.replace('return { page, mount, refresh, back, reset, leave, selectNode, flush: flushProperties };',`return { page, mount, refresh, back, reset, leave, selectNode, flush: flushProperties,probe:{install(h,callbacks){host=h;camera={x:0,y:0,scale:1};draw=callbacks.draw;drawPane=callbacks.pane;drawEdges=()=>{};drawQuick=()=>{};applyCamera=()=>{};drawMinimap=()=>{};updateToolbar=()=>{};flushProperties=callbacks.flush;saveCamera=callbacks.saveCamera;scheduleFrame=()=>{};},click:canvasClick,double:typeof canvasDoubleClick==='function'?canvasDoubleClick:null,pointerDown,pointerMove,pointerUp,get:()=>({selected,paneOpen,lastNodeTap,gesture,suppressClick})} };`);
 assert.notEqual(code,source,'Test hook must bind the actual production controller');
 const root={LianxuT:require('../src/i18n.js'),window:{innerWidth:393,addEventListener(){}},document:{addEventListener(){},hidden:false},LianxuPolicy:{},LianxuStorage:{},LianxuPolicyGeometry:{},LianxuPolicyIcons:{create:()=>({})},Date:class extends Date{static now(){return now;}},setTimeout,clearTimeout,cancelAnimationFrame(){}};
 vm.runInNewContext(code,root);const api=root.LianxuPolicyUI.create({getState:()=>state,toast(){}}),p=api.probe;
 p.install(host,{draw:()=>counts.draw++,pane:()=>counts.pane++,flush,saveCamera:()=>counts.saveCamera++});
 const event=(id='a',fields={})=>({target:{closest:s=>s==='.p-node'?nodes.find(n=>n.dataset.id===id):null},timeStamp:now,detail:1,shiftKey:false,clientX:100,clientY:100,button:0,pointerId:1,pointerType:'touch',preventDefault(){},...fields});
 return {api,p,counts,nodes,status,event,time:v=>now=v};
}
test('国策选择不重建节点DOM，避免第一次单击拆掉双击目标',()=>{
 const h=harness();h.api.selectNode('a');assert.equal(h.counts.draw,0);assert.equal(h.nodes[0].classList.contains('selected'),true);assert.equal(h.nodes[0].attrs['aria-pressed'],'true');
});
test('触屏双击允许480ms间隔，按输入时间判断而不是保存完成时间',async()=>{
 const h=harness();await h.p.click(h.event());assert.equal(h.p.get().paneOpen,false);h.time(1480);await h.p.click(h.event());assert.equal(h.p.get().paneOpen,true);
});
test('较早的异步保存稍后返回，不会关闭已经双击打开的编辑页',async()=>{
 const waits=[],h=harness(()=>new Promise(resolve=>waits.push(resolve)));
 const first=h.p.click(h.event());h.time(1080);const second=h.p.click(h.event());
 waits[1]();await second;assert.equal(h.p.get().paneOpen,true);waits[0]();await first;assert.equal(h.p.get().paneOpen,true);
});
test('手机7px轻微手抖仍算点击，明显拖动仍然平移画布',async()=>{
 const h=harness();h.p.pointerDown(h.event());h.p.pointerMove(h.event('a',{clientX:107,clientY:102}));assert.equal(h.p.get().gesture.moved,false);await h.p.pointerUp(h.event());
 h.p.pointerDown(h.event());h.p.pointerMove(h.event('a',{clientX:130,clientY:100}));assert.equal(h.p.get().gesture.moved,true);await h.p.pointerUp(h.event());assert.equal(h.counts.saveCamera,1);
});
test('画布拖动打断上一次点按，拖动后的单击不会误开编辑页',async()=>{
 const h=harness();await h.p.click(h.event());h.time(1100);h.p.pointerDown(h.event());h.p.pointerMove(h.event('a',{clientX:140}));await h.p.pointerUp(h.event());await h.p.click(h.event());h.time(1200);await h.p.click(h.event());assert.equal(h.p.get().paneOpen,false);
});
test('鼠标系统双击信号可打开编辑，且必须先保存当前修改',async()=>{
 let saves=0;const h=harness(async()=>{saves++;});assert.equal(typeof h.p.double,'function');await h.p.double(h.event('b',{detail:2}));assert.equal(h.p.get().selected,'b');assert.equal(h.p.get().paneOpen,true);assert.equal(saves,1);
 const bad=harness(async()=>{throw new Error('名称不能为空');});await bad.p.double(bad.event('b',{detail:2}));assert.equal(bad.p.get().selected,null);
});
test('点折叠按钮不会触发选中或编辑，切离页面会取消待完成的选择',async()=>{
 let finish;const h=harness(()=>new Promise(resolve=>finish=resolve));await h.p.click(h.event('a',{target:{closest:s=>s.includes('[data-p]')?{}:null}}));assert.equal(h.p.get().selected,null);
 const pending=h.p.click(h.event());h.api.leave();finish();await pending;assert.equal(h.p.get().selected,null);
});
