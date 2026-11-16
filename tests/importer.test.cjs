const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../src/core.js'), P = require('../src/policy-core.js'), I = require('../src/importer.js');
const T = Date.parse('2026-10-24T08:00:00+08:00');
function fixture() { return { version: '3.0', chains: [
 { id: 'g', type: 'group', name: '上午学习', currentStreak: 2, totalCompletions: 5, auxiliaryStreak: 1, totalFailures: 1, auxiliaryDuration: 10, timeLimitHours: 5, groupRepeatCount: 2, createdAt: new Date(T).toISOString() },
 { id: 'u', parentId: 'g', type: 'assault', name: '专业课', trigger: '打开教材', auxiliarySignal: '关手机', auxiliaryCompletionTrigger: '坐到书桌前', auxiliaryDuration: 15, duration: 120, currentStreak: 3, totalCompletions: 8, totalFailures: 1, auxiliaryStreak: 2, exceptions: ['可以喝水'], auxiliaryExceptions: ['等电梯'], createdAt: new Date(T).toISOString() }
 ], completionHistory: [{ chainId: 'u', completedAt: new Date(T).toISOString(), duration: 120, actualDuration: 106, wasSuccessful: true, description: '阅读第一节', notes: '完成推导' }], rsipGroups: [{ id: 'pg', title: '学习约束', faultTolerance: 1, createdAt: new Date(T).toISOString() }], rsipNodes: [{ id: 'pn', groupId: 'pg', title: '先想后查', rule: '读题后先写思路，再查资料', cumulativeExecutionDays: 12, reinforcementLevel: 1, isPassive: true, createdAt: new Date(T).toISOString() }], rsipExecutionRecords: [{ id: 'pe', nodeId: 'pn', executedAt: new Date(T).toISOString(), status: 'executed' }], rsipTaskLinks: [{ id: 'l', rsipNodeId: 'pn', chainId: 'u', triggerEvent: 'task_completed', effect: 'mark_rsip_executed', automation: 'confirm', isActive: true }], petState: { name: 'excluded' } }; }
test('Momentum3.0转换保留辅助链、层级、实际时长和国策，排除宠物且明确报告', t => {
 t.mock.method(Date,'now',()=>T); // This fixture verifies imported counters on its stated day.
 const source = fixture(), original = JSON.stringify(source), r = I.convert(source, {}, T), s = r.state;
 assert.equal(JSON.stringify(source), original); assert.equal(s.chains.length, 1); const c = s.chains[0], g = s.nodes.find(n => n.nodeType === 'group');
 assert.equal(c.auxiliarySignal, '关手机'); assert.equal(c.auxiliaryCondition, '坐到书桌前'); assert.equal(c.auxiliaryFollowMain, false); assert.equal(c.streak, 3); assert.equal(c.cycle, 2); assert.equal(g.streak, 2); assert.equal(C.flatten(s, g.id).length, 2); assert.equal(s.events[0].elapsedMs, 106 * C.MINUTE);
 assert.equal(s.policies.length, 2); const p = s.policies.find(p => p.kind === 'policy'); assert.equal(p.status, 'active'); assert.equal(p.totalDays, 12); assert.equal(p.reinforcement, 1); assert.equal(s.policyLinks[0].nodeId, p.id); assert.equal(s.policyEvents[0].day, '2026-10-24'); assert.ok(r.report.some(r => r.includes('宠物'))); assert.equal(s.petState, undefined);
 assert.notEqual(c.id, 'u'); assert.notEqual(p.id, 'pn'); assert.deepEqual(C.importBackup(C.exportBackup(s)).policies, s.policies);
 const globalSource=fixture();globalSource.chains.push({...globalSource.chains[1],id:'u2',name:'预习'});globalSource.exceptionRules={rules:[{id:'global',scope:'global',name:'补水',description:'必要饮水',type:'pause_only',usageCount:3,isActive:true}],usageRecords:[{ruleId:'global',chainId:'u'},{ruleId:'global',chainId:'u'},{ruleId:'global',chainId:'u2'}]};const migrated=I.convert(globalSource).state;assert.deepEqual(migrated.chains.map(c=>c.rules.find(r=>r.behavior==='补水').usageCount),[2,1]);
});
test('转换选项分别控制统计、时间、历史和候选状态', () => {
 const s = I.convert(fixture(), { statistics: false, timestamps: false, history: false, policiesAsDraft: true }, T + 1).state;
 assert.equal(s.chains[0].streak, 0); assert.equal(s.chains[0].cycle, 1); assert.equal(s.events.length, 0); assert.equal(s.policyEvents.length, 0); assert.equal(s.policies.find(n => n.kind === 'policy').status, 'draft'); assert.equal(s.chains[0].createdAt, T + 1);
});
test('合并同一个备份两次生成新编号，分类复用且任务/国策/联动引用仍正确', () => {
 const a = I.convert(fixture()).state, b = I.merge(a, a); assert.equal(a.chains.length, 1); assert.equal(b.chains.length, 2); assert.equal(new Set(b.chains.map(c => c.id)).size, 2); assert.equal(b.categories.length, a.categories.length); assert.equal(b.policies.length, 4);
 b.policyLinks.forEach(l => { assert.ok(b.policies.some(n => n.id === l.nodeId)); assert.ok(b.chains.some(c => c.id === l.targetId)); }); C.validateState(b);
});
test('转换拒绝重复编号、循环层级和非法实际时长，源数据保持不变', () => {
 let f = fixture(); f.chains.push({ ...f.chains[1] }); assert.throws(() => I.convert(f), /重复/);
 f = fixture(); f.rsipNodes[0].parentId = 'pn'; assert.throws(() => I.convert(f), /循环/);
 f = fixture(); f.completionHistory[0].actualDuration = -1; assert.throws(() => I.convert(f), /时长/);
});
test('普通关联线可撤销，撤销不改变正式点亮状态；归档后可从库恢复', () => {
 let s = C.initial(T); s = C.apply(s, { type: 'policy_create', node: { title: 'A', rule: '我的规则' } }, T); const a = s.policies[0].id;
 s = C.apply(s, { type: 'policy_create', node: { title: 'B' } }, T); const b = s.policies[1].id, snapshot = P.editorSnapshot(s);
 s = C.apply(s, { type: 'policy_associate', from: a, to: b }, T); s = C.apply(s, { type: 'policy_restore_editor', snapshot }, T); assert.equal(s.policyAssociations.length, 0);
 s = C.apply(s, { type: 'policy_archive', id: b }, T);assert.ok(!s.policies.some(n=>n.id===b)); assert.equal(s.policies.length, 1); assert.equal(s.policyLibrary.length, 1); s = C.apply(s, { type: 'policy_restore_library', entryId: s.policyLibrary[0].id }, T); assert.equal(s.policies[1].title, 'B');
});
test('固定竖向整理考虑大节点宽高，同层节点与下级之间不重叠', () => {
 let s = C.initial(T); for (const node of [{ id: 'a', width: 600 }, { id: 'b', parentId: 'a', width: 600 }, { id: 'c', parentId: 'a', width: 600 }]) s = C.apply(s, { type: 'policy_create', node }, T);
 const large = P.layout(s, 'down', { a: 400, b: 500, c: 500 }); assert.ok(large.get('b').y >= large.get('a').y + 400);assert.ok(large.get('c').y >= large.get('a').y + 400);assert.ok(Math.abs(large.get('c').x-large.get('b').x)>=600);
 const down = P.layout(s, 'down', { a: 400 }); assert.ok(down.get('b').y >= down.get('a').y + 400); assert.ok(down.get('c').x >= down.get('b').x + 600);
});
