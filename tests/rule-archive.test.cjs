const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');

const T = Date.parse('2026-10-28T09:00:00+08:00');
const act = (state, type, fields = {}, at = T) => C.apply(state, {type, ...fields}, at);

function duplicateFromOldRound() {
  const state = C.initial(T);
  const chain = state.chains[0];
  const old = chain.rules[0];
  old.usageCount = 7;
  chain.cycle = 6;
  const current = {...old,id:'same-rule-from-round-six',cycle:6,usageCount:2,createdAt:T+1};
  chain.rules.push(current);
  return {state,chain,old,current};
}

test('旧轮次重复启用的同一判例只生效一次，停用和恢复沿用原编号及次数', () => {
  const {state,chain,old,current} = duplicateFromOldRound();
  assert.deepEqual(C.currentRules(chain).map(rule=>rule.id),[current.id]);
  assert.equal(C.archivedRules(chain).length,0);
  const stopped = act(state,'archive_rule',{chainId:chain.id,ruleId:current.id});
  assert.equal(C.currentRules(stopped.chains[0]).length,0);
  assert.deepEqual(C.archivedRules(stopped.chains[0]).map(rule=>rule.id),[current.id]);
  const reopened = act(stopped,'archive_rule',{chainId:chain.id,ruleId:current.id,archived:false});
  assert.deepEqual(C.currentRules(reopened.chains[0]).map(rule=>rule.id),[current.id]);
  assert.equal(C.archivedRules(reopened.chains[0]).length,0);
  assert.equal(reopened.chains[0].rules.find(rule=>rule.id===old.id).usageCount,7);
  assert.equal(reopened.chains[0].rules.find(rule=>rule.id===current.id).usageCount,2);
});

test('修改已生效判例的行为后，旧副本不会重新成为有效判例', () => {
  const {state,chain,old,current} = duplicateFromOldRound();
  const edited = act(state,'edit_rule',{chainId:chain.id,ruleId:current.id,behavior:'接水',condition:'',actionType:'pause'});
  assert.deepEqual(C.currentRules(edited.chains[0]).map(rule=>rule.behavior),['接水']);
  assert.equal(edited.chains[0].rules.find(rule=>rule.id===old.id).usageCount,7);
  assert.equal(C.archivedRules(edited.chains[0])[0].id,old.id);
});

test('辅助链新轮仍可直接使用旧判例，保留编号并继续累计引用次数', () => {
  let state = C.initial(T);
  const chainId = state.chains[0].id;
  state = act(state,'add_rule',{chainId,scope:'reservation',behavior:'设备更新',condition:'重启时'});
  const previous = C.currentRules(state.chains[0],'reservation')[0];
  state = act(state,'reserve',{chainId,reservationMinutes:1});
  state = act(state,'judge_reservation',{allow:false},T+4*C.MINUTE);
  assert.equal(state.chains[0].aux.cycle,2);
  state = act(state,'reserve',{chainId,reservationMinutes:1},T+5*C.MINUTE);
  state = act(state,'judge_reservation',{allow:true,ruleId:previous.id},T+9*C.MINUTE);
  assert.equal(state.session.phase,'running');
  assert.deepEqual(C.currentRules(state.chains[0],'reservation').map(rule=>[rule.id,rule.usageCount]),[[previous.id,1]]);
});

test('逾期原因可省略，预约判例条件可留空并经由备份恢复', () => {
  let state = C.initial(T);
  const chainId = state.chains[0].id;
  state = act(state, 'reserve', {chainId, reservationMinutes: 1});
  state = act(state, 'judge_reservation', {allow: false}, T + 4 * C.MINUTE);
  assert.equal(state.events[0].reason, '');
  assert.equal(state.chains[0].aux.cycle, 2);
  state = act(state, 'reserve', {chainId, reservationMinutes: 1}, T + 5 * C.MINUTE);
  state = act(state, 'judge_reservation', {allow: true, behavior: '临时来电'}, T + 9 * C.MINUTE);
  assert.equal(state.session.phase, 'running');
  const restored = C.importBackup(C.exportBackup(state, T + 10 * C.MINUTE));
  const rule = C.currentRules(restored.chains[0], 'reservation')[0];
  assert.equal(rule.condition, '');
  const edited = act(restored, 'edit_rule', {chainId, ruleId: rule.id, behavior: '接紧急电话', condition: ''});
  assert.equal(C.currentRules(edited.chains[0], 'reservation')[0].condition, '');
});

test('不允许暂停判例让任务继续计时，改作用需编辑原判例', () => {
  let state = C.initial(T);
  const chainId = state.chains[0].id;
  const input = {chainId,scope:'focus',behavior:'听音乐',condition:'环境嘈杂'};
  state = act(state,'add_rule',{...input,pause:true});
  const oldRule = state.chains[0].rules.at(-1);
  assert.throws(()=>act(state,'add_rule',{...input,pause:false}),/编辑它的作用/);
  state = act(state,'edit_rule',{...input,ruleId:oldRule.id,actionType:'allow'});
  state = act(state,'start_direct',{chainId});
  state = act(state,'allow_interruption',{...input,pause:false},T+1000);
  const rule = state.chains[0].rules.at(-1);
  assert.equal(rule.actionType,'allow');
  assert.equal(rule.id,oldRule.id);
  assert.equal(state.session.phase,'running');
  assert.equal(C.elapsed(state.session,T+2000),2000);
  assert.throws(()=>act(state,'pause',{ruleId:rule.id},T+2000),/判例/);
});
