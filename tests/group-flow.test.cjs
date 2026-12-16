const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function setup(){
 const listeners={},timers=new Map();let timerId=0,ghost,refreshes=[],saves=[],messages=[];
 const classes=()=>{const values=new Set();return {add:(...ns)=>ns.forEach(n=>values.add(n)),remove:(...ns)=>ns.forEach(n=>values.delete(n)),contains:n=>values.has(n)};};
 const group={children:[]},rows=['a','b','c'].map((id,i)=>({dataset:{flowItem:id},parentElement:group,isConnected:true,classList:classes(),matches:()=>true,querySelector:()=>({textContent:id}),getBoundingClientRect:()=>({top:100+i*80,height:60})}));group.children=rows;
 const handles=rows.map(item=>{let captured=false;return {disabled:false,dataset:{flowGrip:item.dataset.flowItem},closest:()=>item,focus:()=>{},setPointerCapture:()=>captured=true,hasPointerCapture:()=>captured,releasePointerCapture:()=>captured=false};});
 const dialog={classList:classes(),scrollTop:0,addEventListener:(name,fn)=>{(listeners[name]||=[]).push(fn);},querySelectorAll:()=>rows,getBoundingClientRect:()=>({top:0,bottom:800}),appendChild:el=>{ghost=el;}};
 const context={LianxuT:require('../src/i18n.js'),module:{exports:{}},document:{createElement:()=>({className:'',style:{},setAttribute:()=>{},remove(){ghost=null;}})},Date,setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/group-flow.js'),'utf8'),context);
 context.module.exports.create(dialog,{save:async a=>saves.push(a),refresh:id=>refreshes.push(id),toast:m=>messages.push(m)});
 const send=async(name,index=0,fields={})=>{const e={target:{closest:()=>handles[index]},button:0,isPrimary:true,pointerId:7,pointerType:'touch',clientX:50,clientY:130+index*80,preventDefault(){},stopPropagation(){},stopImmediatePropagation(){},...fields};for(const fn of listeners[name]||[])await fn(e);};
 const hold=()=>{for(const [id,fn] of [...timers]){timers.delete(id);fn();}};
 return {send,hold,saves,rows,dialog,refreshes,messages,ghost:()=>ghost};
}
test('手机长按拖动：整张名片只显示插入线，松开后按目标位置提交一次',async()=>{
 const u=setup();await u.send('pointerdown',2);assert.equal(u.ghost(),undefined);u.hold();assert.ok(u.ghost());
 await u.send('pointermove',2,{clientY:105});assert.equal(u.rows[0].classList.contains('drop-before'),true);
 await u.send('pointerup',2);assert.equal(u.saves.length,1);assert.equal(u.saves[0].nodeId,'c');assert.equal(u.saves[0].beforeId,'a');assert.deepEqual(u.refreshes,['c']);assert.equal(u.ghost(),null);
});
test('手机误滑与取消：未达到长按、快速位移、取消指针均不保存顺序',async()=>{
 for(const mode of ['tap','swipe','cancel']){const u=setup();await u.send('pointerdown',1);if(mode==='swipe')await u.send('pointermove',1,{clientY:280});else if(mode==='cancel'){u.hold();await u.send('pointermove',1,{clientY:105});await u.send('pointercancel',1);}await u.send('pointerup',1);assert.equal(u.saves.length,0);}
});
test('排序键盘与执行锁：上下键可调整，禁用的拖动柄不提交',async()=>{
 const u=setup();await u.send('keydown',1,{key:'ArrowUp'});assert.equal(u.saves[0].direction,-1);assert.deepEqual(u.refreshes,['b']);
 const v=setup();await v.send('pointerdown',1,{target:{closest:()=>({disabled:true})}});v.hold();await v.send('pointerup',1);assert.equal(v.saves.length,0);
});
