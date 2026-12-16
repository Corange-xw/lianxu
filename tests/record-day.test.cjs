const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const apply = (state, type, data = {}, now) => C.apply(state, {type, ...data}, now);
const key = t => new Date(t).getDate();

test('跨零点的任务归到开始计时的那天，今日统计同样按开始日计算', () => {
  let s = C.initial(at(14, 9));
  const id = s.chains[0].id;
  s = apply(s, 'start_direct', {chainId: id}, at(14, 23, 30));
  s = apply(s, 'complete_focus', {}, at(15, 0, 10));
  const e = s.events.find(e => e.type === 'focus_success');
  assert.equal(key(e.at), 15);
  assert.equal(key(C.recordDayAt(e, s.events)), 14);
  assert.equal(C.homeStats(s, at(14, 23, 59)).todayUnits, 1);
  assert.equal(C.homeStats(s, at(15, 8)).todayUnits, 0);
  assert.equal(C.homeStats(s, at(15, 8)).todayMs, 0);
  assert.equal(C.homeStats(s, at(15, 8)).totalMs, 40 * 60000);
  // 手动改记录时间时，开始时间一起平移，归属日期随之改变
  s = apply(s, 'edit_record', {recordId: e.id, at: at(13, 0, 10)}, at(15, 9));
  assert.equal(key(C.recordDayAt(s.events.find(x => x.id === e.id))), 12);
});

test('跨零点失败的任务按开始日；没有开始时间的旧记录仍按记录时间', () => {
  let s = C.initial(at(14, 9));
  s = apply(s, 'start_direct', {chainId: s.chains[0].id}, at(14, 23, 50));
  s = apply(s, 'fail_focus', {reason: ''}, at(15, 0, 5));
  assert.equal(key(C.recordDayAt(s.events.find(e => e.type === 'focus_failed'))), 14);
  assert.equal(C.recordDayAt({type: 'focus_success', at: at(15, 1)}), at(15, 1));
  assert.equal(C.recordDayAt({type: 'reservation_failed', at: at(15, 1), startedAt: at(14, 1)}), at(15, 1));
});

test('任务群完成标记跟随最后一个任务的开始日，旧标记从子任务推出', () => {
  let s = C.initial(at(14, 9));
  s = apply(s, 'create_node', {nodeType: 'group', name: '晚间'}, at(14, 9));
  const group = s.nodes[0].id;
  s = apply(s, 'create_node', {nodeType: 'unit', name: '复习', parentId: group, chainId: s.chains[0].id}, at(14, 9));
  s = apply(s, 'begin_group', {nodeId: group}, at(14, 23, 20));
  s = apply(s, 'start_direct', {chainId: s.chains[0].id, groupRunId: s.groupRun.id}, at(14, 23, 30));
  s = apply(s, 'complete_focus', {}, at(15, 0, 20));
  const done = s.events.find(e => e.type === 'group_complete');
  assert.equal(key(C.recordDayAt(done, s.events)), 14);
  const old = {...done}; delete old.startedAt;
  assert.equal(key(C.recordDayAt(old, s.events)), 14);
});
