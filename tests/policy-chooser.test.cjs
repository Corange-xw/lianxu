const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),C=require('../src/core.js'),P=require('../src/policy-core.js'),G=require('../src/policy-geometry.js');

// The real policy controller is exercised with a small DOM boundary. No browser
// globals or application state are injected into the user's running preview.
async function chooserScenario(source){
 const element=()=>({style:{},dataset:{},classList:{toggle(){},remove(){}},setAttribute(name,value){this[name]=String(value);},getAttribute(name){return this[name]??null;},addEventListener(){},querySelectorAll(){return[];},querySelector(){return element();},innerHTML:'',textContent:'',isConnected:true,clientWidth:390,clientHeight:600});
 const body=element(),stage=element(),nodes=new Map(),listeners=new Map();let gallery=null,renders=0;
 Object.defineProperty(body,'innerHTML',{set(){if(gallery)gallery.input.isConnected=false;gallery=null;},get(){return'';}});
 const host=element();host.addEventListener=(type,fn)=>listeners.set(type,fn);
 host.querySelector=selector=>{if(selector==='#policy-content')return body;if(selector==='.p-icons-page')return gallery;if(selector==='.p-inspector'||selector==='#policy-properties'||selector==='#policy-settings-form')return null;if(selector==='.p-stage')return gallery?null:stage;if(!nodes.has(selector))nodes.set(selector,element());return nodes.get(selector);};
 const env={LianxuT:require('../src/i18n.js'),LianxuPolicy:P,LianxuStorage:{},LianxuPolicyGeometry:G,LianxuPolicyIcons:{create:()=>({render(){renders++;if(gallery)gallery.input.isConnected=false;gallery={input:{isConnected:true,accepted:0,change(){if(this.isConnected)this.accepted++;}},progress:'等待选择'};}})},document:{getElementById:()=>host,addEventListener(){},documentElement:{dataset:{theme:'light'}},hidden:false},innerWidth:390,addEventListener(){},AbortController,setTimeout,clearTimeout,console};env.window=env;
 vm.createContext(env);vm.runInContext(source,env);const state=C.initial();const ui=env.LianxuPolicyUI.create({getState:()=>state,toast:m=>{throw new Error(m);}});ui.mount();
 const button={dataset:{p:'view',view:'icons'}};await listeners.get('click')({target:{closest:()=>button},stopPropagation(){}});
 const input=gallery.input;ui.refresh(true); // onResume -> focus, before native chooser delivers change
 input.change();const afterPicker={sameInput:gallery.input===input,accepted:input.accepted,renders};
 gallery.progress='正在导入 400 / 1274';ui.refresh(true);ui.refresh(true); // visibility + focus while decoding
 const duringImport={sameInput:gallery.input===input,progress:gallery.progress,renders};
 ui.refresh();const explicitRefresh=renders;
 return {afterPicker,duringImport,explicitRefresh};
}
test('安卓文件选择器返回及导入中唤醒保留图库控件，显式刷新仍能重建图库',async t=>{
 const source=fs.readFileSync(require.resolve('../src/policy-ui.js'),'utf8'),result=await chooserScenario(source);
 assert.deepEqual(result.afterPicker,{sameInput:true,accepted:1,renders:1});assert.deepEqual(result.duringImport,{sameInput:true,progress:'正在导入 400 / 1274',renders:1});assert.equal(result.explicitRefresh,2);
 const old=source.replace("if (keepForm && view === 'icons' && host.querySelector('.p-icons-page')) return;",'');
 const reproduced=await chooserScenario(old);assert.equal(reproduced.afterPicker.sameInput,false);assert.equal(reproduced.afterPicker.accepted,0);
 t.diagnostic(JSON.stringify({coverage:'real policy controller with DOM boundary; Android hardware not emulated',old:reproduced,fixed:result}));
});
