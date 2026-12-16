const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/policy-ui.js'),'utf8');
function harness(){
 const frames=new Map(),timers=new Map(),counts={transforms:0,zoomLabels:0,maps:0,layouts:0,edges:0,domainSaves:0,preferenceSaves:0};let serial=0;
 const active=new Set(),stage={clientWidth:1000,clientHeight:600,classList:{toggle:(k,v)=>v?active.add(k):active.delete(k)},hasPointerCapture:()=>false,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0})};
 let transform='',label='100%';const world={style:{get transform(){return transform;},set transform(v){transform=v;counts.transforms++;}}},zoom={get textContent(){return label;},set textContent(v){label=v;counts.zoomLabels++;}};
 const host={isConnected:true,querySelector:q=>q==='.p-stage'?stage:q==='.p-world'?world:q==='#policy-zoom'?zoom:null};
 const code=source.replace('return { page, mount, refresh, back, reset, leave, selectNode, flush: flushProperties };',`return {probe:{install(h,c){host=h;camera={x:0,y:0,scale:1};drawMinimap=()=>c.maps++;syncFixedLayout=()=>c.layouts++;drawEdges=()=>c.edges++;},pointerDown,pointerMove,pointerUp,zoomAt,scheduleGeometry,get:()=>({camera,interacting,geometryPending})} };`);assert.notEqual(code,source);
 const root={LianxuT:require('../src/i18n.js'),window:{innerWidth:1200,addEventListener(){}},document:{addEventListener(){},hidden:false},LianxuPolicy:{},LianxuPolicyGeometry:{},LianxuStorage:{},LianxuPolicyIcons:{create:()=>({})},setTimeout:(fn,ms)=>{timers.set(++serial,{fn,ms});return serial;},clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>{frames.set(++serial,fn);return serial;},cancelAnimationFrame:id=>frames.delete(id)};
 vm.runInNewContext(code,root);const state={createdAt:1},api=root.LianxuPolicyUI.create({getState:()=>state,commit:async()=>counts.domainSaves++,saveCamera:async()=>counts.preferenceSaves++,toast(){}}),p=api.probe;p.install(host,counts);
 return {p,counts,frames,timers,active,transform:()=>transform,frame:at=>{for(const [id,fn]of [...frames]){frames.delete(id);fn(at);}},timer:async ms=>{for(const [id,t]of [...timers])if(t.ms===ms){timers.delete(id);await t.fn();}},event:x=>({button:0,pointerId:1,pointerType:'touch',clientX:x,clientY:100,target:{closest:()=>null}})};
}
test('连续平移每帧最多更新一次位置，不重复写缩放文字或保存整库',async()=>{
 const h=harness();h.p.pointerDown(h.event(100));for(let x=120;x<=200;x+=10)h.p.pointerMove(h.event(x));assert.equal(h.frames.size,1);assert.equal(h.active.has('is-interacting'),true);
 h.frame(32);assert.equal(h.counts.transforms,1);assert.equal(h.counts.zoomLabels,0);assert.match(h.transform(),/translate\(100px,0px\)/);
 for(let x=210;x<=250;x+=10)h.p.pointerMove(h.event(x));h.frame(48);assert.equal(h.counts.maps,1);await h.p.pointerUp(h.event(250));await h.timer(180);
 assert.equal(h.active.has('is-interacting'),false);assert.equal(h.counts.domainSaves,0);assert.equal(h.counts.preferenceSaves,1);assert.equal(h.counts.layouts,0);
});
test('高频缩放合并为一帧，停止后只保存一次位置',async()=>{
 const h=harness();for(let i=0;i<20;i++)h.p.zoomAt(1.01,500,300,true);assert.equal(h.frames.size,1);assert.equal(h.counts.transforms,0);h.frame(32);assert.equal(h.counts.transforms,1);assert.equal(h.counts.zoomLabels,1);
 await h.timer(120);await h.timer(180);assert.equal(h.counts.domainSaves,0);assert.equal(h.counts.preferenceSaves,1);assert.equal(h.p.get().interacting,false);
});
test('图片尺寸变化在拖动期间延后，松手再统一重排一次',async()=>{
 const h=harness();h.p.pointerDown(h.event(100));h.p.pointerMove(h.event(140));h.p.scheduleGeometry();h.p.scheduleGeometry();assert.equal(h.p.get().geometryPending,true);assert.equal(h.frames.size,1);h.frame(32);assert.equal(h.counts.layouts,0);
 await h.p.pointerUp(h.event(140));assert.equal(h.frames.size,1);h.frame(64);assert.equal(h.counts.layouts,1);assert.equal(h.counts.edges,1);assert.equal(h.p.get().geometryPending,false);
});
