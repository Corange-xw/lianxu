const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const P = require('../src/policy-core.js');
const start = 1794268800000, MIN = 60000;
const apply = (state, type, data = {}, now = start) => C.apply(state, {type, ...data}, now);

test('独立建预约链：不进专注链列表，预约计数记在预约链上，主链计数记在专注链上', () => {
  let s = C.initial(start);
  const focus = s.chains[0];
  s = apply(s, 'create_chain', {role: 'reservation', name: '打响指', auxiliarySignal: '打响指', reservationMinutes: 10});
  const res = s.chains.find(c => c.role === 'reservation');
  assert.equal(res.tier, 'ordinary');
  assert.deepEqual(res.rules, []);
  assert.ok(!C.sortedChains(s).includes(res));
  assert.deepEqual(C.reservationChains(s).map(c => c.id), [res.id]);
  s = apply(s, 'reserve', {chainId: focus.id, reservationChainId: res.id});
  assert.equal(s.session.reservationChainId, res.id);
  assert.equal(s.session.deadline, start + 10 * MIN);
  assert.equal(s.session.auxiliarySignal, '打响指');
  s = apply(s, 'start_reserved', {}, start + MIN);
  assert.equal(s.chains.find(c => c.id === res.id).aux.streak, 1);
  assert.equal(s.chains.find(c => c.id === focus.id).aux.streak, 0);
  s = apply(s, 'complete_focus', {}, start + 40 * MIN);
  assert.equal(s.events[0].type, 'focus_success');
  assert.equal(s.events[0].reservationChainId, res.id);
  assert.equal(s.chains.find(c => c.id === focus.id).streak, 1);
  assert.equal(s.chains.find(c => c.id === res.id).streak, 0);
});

test('预约链失约只清零这条预约链，判例记在预约链上', () => {
  let s = C.initial(start);
  const focus = s.chains[0];
  s = apply(s, 'create_chain', {role: 'reservation', name: '拍手', auxiliarySignal: '拍一下手'});
  const res = s.chains.find(c => c.role === 'reservation');
  s = apply(s, 'reserve', {chainId: focus.id, reservationChainId: res.id});
  s = apply(s, 'start_reserved', {}, start + MIN);
  s = apply(s, 'complete_focus', {}, start + 30 * MIN);
  s = apply(s, 'reserve', {chainId: focus.id, reservationChainId: res.id}, start + 31 * MIN);
  const late = start + 31 * MIN + 18 * MIN;
  const excused = apply(s, 'judge_reservation', {allow: true, behavior: '临时会议', condition: ''}, late);
  assert.equal(excused.chains.find(c => c.id === res.id).rules.length, 1);
  assert.equal(excused.chains.find(c => c.id === focus.id).rules.filter(r => r.scope === 'reservation').length, 0);
  const failed = apply(s, 'judge_reservation', {allow: false, reason: '忘了'}, late);
  assert.equal(failed.chains.find(c => c.id === res.id).aux.streak, 0);
  assert.equal(failed.chains.find(c => c.id === res.id).aux.cycle, 2);
  assert.equal(failed.chains.find(c => c.id === focus.id).streak, 1);
});

test('旧链的预约记录作为一条预约链出现，旧的预约方式照常可用', () => {
  let s = C.initial(start);
  const old = s.chains[0];
  delete old.role;
  assert.deepEqual(C.reservationChains(s), []);
  s = apply(s, 'reserve', {chainId: old.id});
  assert.equal(s.session.reservationChainId, old.id);
  s = apply(s, 'start_reserved', {}, start + MIN);
  assert.equal(s.chains[0].aux.streak, 1);
  assert.deepEqual(C.reservationChains(s).map(c => c.id), [old.id]);
  assert.equal(C.reservationName(s.chains[0]), old.name + ' · 预约');
});

test('预约链不能拿来专注，也不能设为精锐；修改信号开启预约链新轮', () => {
  let s = apply(C.initial(start), 'create_chain', {role: 'reservation', name: 'A', auxiliarySignal: 'A', reservationMinutes: 15});
  const res = s.chains.find(c => c.role === 'reservation');
  assert.throws(() => apply(s, 'start_direct', {chainId: res.id}), /专注链/);
  assert.throws(() => apply(s, 'promote', {chainId: res.id}), /精锐/);
  assert.throws(() => apply(s, 'edit_chain', {chainId: res.id, name: 'A', auxiliarySignal: 'B', reservationMinutes: 15}), /请确认/);
  s = apply(s, 'edit_chain', {chainId: res.id, name: 'B', auxiliarySignal: 'B', reservationMinutes: 15, confirmNewCycle: true});
  const edited = s.chains.find(c => c.id === res.id);
  assert.equal(edited.role, 'reservation');
  assert.equal(edited.auxiliarySignal, 'B');
  assert.equal(edited.aux.cycle, 2);
});

test('链条等级：专注链按累计小时，预约链按按时次数', () => {
  let s = C.initial(start);
  const focus = s.chains[0];
  assert.equal(C.chainLevel(s, focus).name, '新芽');
  s.events.unshift({id: 'e1', type: 'focus_success', chainId: focus.id, at: start, elapsedMs: 12 * 60 * MIN});
  const level = C.chainLevel(s, focus);
  assert.equal(level.name, '成长');
  assert.equal(level.nextName, '坚韧');
  assert.ok(Math.abs(level.progress - 0.1) < 1e-9);
  const res = {role: 'reservation', aux: {streak: 3, best: 3, total: 31, cycle: 1}};
  assert.equal(C.chainLevel(s, res).name, '坚韧');
  assert.equal(C.chainLevel(s, res).unit, '次');
});

test('修为：点亮 +1，每条每天再 +0.01；熄灭扣回，按天累积的历练保留，复盘再领回失去的点', () => {
  const DAY = 86400000;
  let s = C.initial(start);
  const make = (title, parentId = null) => { s = apply(s, 'policy_create', {node: {title, rule: '规则', parentId}}); return s.policies.at(-1).id; };
  const root = make('早起'), child = make('不碰手机', root);
  s = apply(s, 'policy_activate', {id: root, verified: true});
  s = apply(s, 'policy_activate', {id: child, verified: true}, start + DAY);
  let c = P.cultivation(s, start + DAY);
  assert.equal(c.days, 3);
  assert.equal(c.value, 2.03);
  assert.equal(c.trial, 0.03);
  assert.equal(c.daily, 2);
  assert.equal(c.label, '练气初期');
  assert.equal(P.cultivation(s, start + 11 * DAY).value, 2.23);
  s = apply(s, 'policy_fail', {id: root, reason: '熬夜'}, start + 2 * DAY);
  c = P.cultivation(s, start + 9 * DAY);
  assert.equal(c.value, 0);
  assert.equal(c.label, '凡人');
  assert.equal(c.trial, 0.05);
  assert.equal(c.pending.length, 1);
  assert.equal(c.pending[0].lost, 2);
  const eventId = c.pending[0].id;
  s = apply(s, 'policy_review', {eventId, text: '晚上刷手机到两点'});
  c = P.cultivation(s, start + 9 * DAY);
  assert.equal(c.trial, 2.05);
  assert.equal(c.trialName, '温室花朵');
  assert.equal(c.pending.length, 0);
  // 删除复盘收回历练，文字保留，可以恢复
  s = apply(s, 'policy_review_hide', {eventId, hidden: true});
  c = P.cultivation(s, start + 9 * DAY);
  assert.equal(c.trial, 0.05);
  assert.equal(c.losses.length, 0);
  assert.equal(c.hidden, 1);
  s = apply(s, 'policy_review_hide', {all: true, hidden: false});
  assert.equal(P.cultivation(s, start + 9 * DAY).losses[0].review, '晚上刷手机到两点');
  assert.throws(() => apply(s, 'policy_review', {eventId: 'nope', text: 'x'}), /不能写复盘/);
  assert.throws(() => apply(s, 'policy_review_hide', {eventId: 'nope'}), /已不存在/);
});

test('永久删除的国策不再要求复盘，也不出现在国策变更里；归档的仍然保留', () => {
  let s = C.initial(start);
  const lit = title => { s = apply(s, 'policy_create', {node: {title, rule: '规则'}}, start); const id = s.policies.at(-1).id; s = apply(s, 'policy_activate', {id, verified: true}, start); s = apply(s, 'policy_fail', {id, reason: '测试'}, start + 1000); return id; };
  s = apply(s, 'policy_settings', {patch: {mode: 'free'}});
  const gone = lit('test'), kept = lit('早睡'), binned = lit('读书'), purged = lit('test1');
  assert.equal(P.cultivation(s, start).pending.length, 4);
  s = apply(s, 'policy_delete', {id: gone}, start + 2000);
  s = apply(s, 'policy_archive', {id: binned, reason: '先不做'}, start + 2000);
  s = apply(s, 'policy_archive', {id: purged, reason: '测试用'}, start + 2000);
  s = apply(s, 'policy_delete_library', {entryId: s.policyLibrary.find(e => e.node.title === 'test1').id}, start + 3000);
  assert.deepEqual(P.cultivation(s, start).pending.map(l => l.title).sort(), ['早睡', '读书']);
  const changes = P.policyChanges(s);
  assert.ok(changes.length && changes.every(c => !c.title.startsWith('test')));
  assert.ok(changes.some(c => c.type === 'created' && c.title === '早睡'));
  assert.ok(changes.some(c => c.type === 'archived' && c.title === '读书'));
  s = apply(s, 'policy_edit', {id: kept, patch: {rule: '新规则'}}, start + 86400000);
  s = apply(s, 'policy_edit', {id: kept, patch: {rule: '更新的规则'}}, start + 86400000 + 5000);
  assert.equal(P.policyChanges(s).filter(c => c.type === 'edited').length, 1);
});

test('境界与段位：每 10 点修为一个大境界', () => {
  const s = {policies: Array.from({length: 23}, (_, i) => ({kind: 'policy', status: 'active', reinforcement: 0, id: 'p' + i})), policyEvents: [], policyLibrary: []};
  const c = P.cultivation(s);
  assert.equal(c.realmName, '金丹');
  assert.equal(c.dan, '三段');
  assert.equal(c.current, 3);
  assert.equal(c.stage, '初期');
  s.policies.length = 20;
  assert.equal(P.cultivation(s).label, '筑基巅峰');
});

test('2.11 新建的专注链修改预约字段不会动到预约计数', () => {
  let s = C.initial(start);
  const c = s.chains[0];
  Object.assign(c.aux, {streak: 3, best: 3, total: 3});
  s = apply(s, 'edit_chain', {...c, chainId: c.id, reservationMinutes: 20, auxiliarySignal: '拍手'});
  assert.equal(s.chains[0].aux.streak, 3);
  assert.equal(s.chains[0].aux.cycle, 1);
});

test('从国策库拖到一条国策上：恢复为它的下级候选，库里随之移除', () => {
  let s = C.initial(start);
  const make = (title, parentId = null) => { s = apply(s, 'policy_create', {node: {title, rule: '规则', parentId}}); return s.policies.at(-1).id; };
  const host = make('早起'), old = make('读书');
  s = apply(s, 'policy_archive', {id: old, reason: '先不做'});
  const entry = s.policyLibrary.find(e => !e.deletedAt);
  assert.ok(entry);
  s = apply(s, 'policy_restore_library', {entryId: entry.id, branch: false, parentId: host, groupId: null, keepHierarchy: false, keepGroups: false, keepReferences: false});
  const back = s.policies.find(n => n.title === '读书');
  assert.equal(back.parentId, host);
  assert.equal(back.status, 'draft');
  assert.equal(s.policyLibrary.filter(e => !e.deletedAt).length, 0);
});
