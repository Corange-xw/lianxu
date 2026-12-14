const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const P = require('../src/policy-core.js');
const T = 1794355200000;
const act = (state, type, fields = {}) => C.apply(state, {type, ...fields}, T);
const create = (state, id, fields = {}) => act(state, 'policy_create', {node: {id, title: id, rule: '完成规则', ...fields}});
const drop = (state, id, mode, targetId) => act(state, 'policy_drop', {id, mode, targetId});

function tree() {
  let s = C.initial(T);
  s = create(s, 'a');
  s = create(s, 'b');
  s = create(s, 'a1', {parentId: 'a'});
  s = create(s, 'a2', {parentId: 'a'});
  s = create(s, 'g', {kind: 'group'});
  s = create(s, 'g1', {groupId: 'g'});
  return act(s, 'policy_settings', {patch: {mode: 'free'}});
}

test('拖放：停在卡片上成为下级，下级随行', () => {
  let s = drop(tree(), 'a', 'child', 'b');
  assert.equal(P.node(s, 'a').parentId, 'b');
  assert.equal(P.node(s, 'a1').parentId, 'a');
  assert.ok(P.descendants(s, 'b').includes('a2'));
});

test('拖放：卡片两侧调整同级顺序，并沿用目标的上级', () => {
  let s = drop(tree(), 'a2', 'before', 'a1');
  assert.deepEqual(P.peers(s, P.node(s, 'a1')).map(n => n.id), ['a2', 'a1']);
  s = drop(s, 'b', 'after', 'a1');
  assert.equal(P.node(s, 'b').parentId, 'a');
  assert.deepEqual(P.peers(s, P.node(s, 'a1')).map(n => n.id), ['a2', 'a1', 'b']);
});

test('拖放：放进组时整支一起入组，移到最外层时整支一起出组', () => {
  let s = drop(tree(), 'a', 'into', 'g');
  ['a', 'a1', 'a2'].forEach(id => assert.equal(P.node(s, id).groupId, 'g'));
  assert.equal(P.node(s, 'a').parentId, null);
  s = drop(s, 'a', 'root');
  ['a', 'a1', 'a2'].forEach(id => assert.equal(P.node(s, id).groupId, null));
  assert.equal(P.node(s, 'a1').parentId, 'a');
});

test('拖放：落到卡片中间的组名牌等同于放进组；组外卡片作为组内卡片的下级时跟着入组', () => {
  let s = drop(tree(), 'b', 'child', 'g');
  assert.equal(P.node(s, 'b').groupId, 'g');
  s = drop(s, 'a', 'child', 'g1');
  assert.equal(P.node(s, 'a').groupId, 'g');
  assert.equal(P.node(s, 'a').parentId, 'g1');
  assert.equal(P.node(s, 'a2').groupId, 'g');
});

test('拖放：规则拦截自己、下级、未点亮前置与容错耗尽，且不留下半次修改', () => {
  const s = tree();
  assert.match(P.dropCheck(s, {id: 'a', mode: 'child', targetId: 'a1'}), /下级/);
  assert.match(P.dropCheck(s, {id: 'a', mode: 'child', targetId: 'a'}), /自己/);
  assert.match(P.dropCheck(s, {id: 'a1', mode: 'child', targetId: 'a'}), /已经在这里/);
  assert.match(P.dropCheck(s, {id: 'b', mode: 'root'}), /最外层/);
  assert.match(P.dropCheck(s, {id: 'a2', mode: 'after', targetId: 'a1'}), /没有变化/);
  let lit = act(s, 'policy_activate', {id: 'b', verified: true});
  assert.match(P.dropCheck(lit, {id: 'b', mode: 'child', targetId: 'a'}), /已点亮的国策只能放在已点亮的前置下/);
  const before = JSON.stringify(lit.policies);
  assert.throws(() => drop(lit, 'b', 'child', 'a'), /已点亮/);
  assert.equal(JSON.stringify(lit.policies), before);
  // A lit group at its tolerance may not receive an extinguished member.
  lit = act(lit, 'policy_activate', {id: 'g1', verified: true});
  lit = act(lit, 'policy_activate', {id: 'a', verified: true});
  lit = act(lit, 'policy_activate', {id: 'a1', verified: true});
  lit = act(lit, 'policy_fail', {id: 'a1'});
  assert.equal(P.node(lit, 'g').status, 'active');
  assert.match(P.dropCheck(lit, {id: 'a1', mode: 'into', targetId: 'g'}), /超出容错/);
  assert.equal(P.dropCheck(lit, {id: 'b', mode: 'into', targetId: 'g'}), '');
});

test('拖放：结果可用编辑撤销快照还原', () => {
  const s = tree(), snapshot = P.editorSnapshot(s);
  let moved = drop(s, 'a', 'into', 'g');
  moved = act(moved, 'policy_restore_editor', {snapshot});
  ['a', 'a1', 'a2'].forEach(id => assert.equal(P.node(moved, id).groupId, null));
  assert.equal(P.node(moved, 'a1').parentId, 'a');
});

test('拖放预览：让位后的位置与真正放下后的布局一致，违规时不给预览', () => {
  const s = tree();
  for (const [id, mode, targetId] of [['a2', 'before', 'a1'], ['b', 'child', 'a1'], ['a', 'into', 'g'], ['g1', 'root']]) {
    const preview = P.dropPreview(s, {id, mode, targetId});
    const actual = P.layout(drop(s, id, mode, targetId));
    assert.ok(preview, id + ' 应有预览');
    for (const [key, pos] of actual) assert.deepEqual(preview.get(key), pos, id + ' 预览中 ' + key + ' 的位置');
    assert.deepEqual([...preview.frames.values()], [...actual.frames.values()]);
  }
  assert.equal(P.dropPreview(s, {id: 'a', mode: 'child', targetId: 'a1'}), null);
});
