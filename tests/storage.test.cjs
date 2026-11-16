const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto'), fs = require('node:fs'), S = require('../src/storage.js'), C = require('../src/core.js'), P = require('../src/policy-core.js');
test('无WebCrypto时图片SHA256与原生算法一致，覆盖填充边界及真实图片', async () => {
 for (const bytes of [Buffer.from(''), Buffer.from('abc'), Buffer.alloc(55, 7), Buffer.alloc(56, 8), Buffer.alloc(64, 9), crypto.randomBytes(1025), fs.readFileSync('verification/fixtures/policy-image.png')]) assert.equal(S.sha256(bytes),crypto.createHash('sha256').update(bytes).digest('hex'));
});
test('备份拒绝会破坏选择器或HTML属性的对象编号', () => {
 const s=C.initial();s.chains[0].id='bad"onclick';assert.throws(()=>C.validateState(s),/编号/);
 let a=C.initial();a=C.apply(a,{type:'policy_create',node:{title:'自己的节点'}});a.policies[0].id='bad"]';assert.throws(()=>C.validateState(a),/编号/);
});
test('嵌套国策组耗尽容错后回退父组以及依赖父组的分支', () => {
 let s=C.initial(),now=Date.now();const add=(id,kind,parentId,relation='member')=>{s=C.apply(s,{type:'policy_create',node:{id,title:id,rule:'自己的规则',kind,parentId,relation}},now);};
 add('outer','group',null);add('inner','group','outer');add('member','policy','inner');add('next','policy','outer','branch');s=C.apply(s,{type:'policy_settings',patch:{mode:'free'}},now);s=C.apply(s,{type:'policy_activate',id:'member',verified:true},now);s=C.apply(s,{type:'policy_activate',id:'next',verified:true},now);s=C.apply(s,{type:'policy_fail',id:'member'},now);
 assert.equal(P.node(s,'outer').status,'inactive');assert.equal(P.node(s,'next').status,'inactive');
});
test('清空任务记录不删除国策；归零计数保留有效和停用状态', () => {
 let s=C.initial(),id=s.chains[0].id;s=C.apply(s,{type:'start_direct',chainId:id});s=C.apply(s,{type:'fail_focus'});s=C.apply(s,{type:'add_rule',chainId:id,behavior:'当前规则',condition:'自己定义的条件',pause:true});s=C.apply(s,{type:'archive_rule',chainId:id,ruleId:s.chains[0].rules[0].id});s=C.apply(s,{type:'policy_create',node:{title:'保留的国策'}});s=C.apply(s,{type:'reset_task_history',resetCounts:true});
 assert.equal(s.events.length,0);assert.equal(s.policies[0].title,'保留的国策');assert.equal(s.chains[0].cycle,1);assert.equal(C.currentRules(s.chains[0]).length,1);assert.equal(C.currentRules(s.chains[0])[0].behavior,'当前规则');C.importBackup(C.exportBackup(s));
});
