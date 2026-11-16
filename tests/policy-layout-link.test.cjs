const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const P = require('../src/policy-core.js');
const Y = require('../src/sync-core.js');
const T = 1794355200000;
const act = (state, type, fields = {}) => C.apply(state, {type, ...fields}, T);
const create = (state, id, fields = {}) => act(state, 'policy_create', {
  node: {id, title:id, rule:'完成规则', ...fields}
});
const attach = (state, id, layoutParentId) => act(state, 'policy_edit', {id, patch:{parentId:null, layoutParentId}});

test('仅连接把同层组框纵向排列并缩小横向范围', () => {
  let s = C.initial(T);
  s = create(s, 'first', {kind:'group'});
  s = create(s, 'inside-first', {groupId:'first'});
  s = create(s, 'second', {kind:'group'});
  s = create(s, 'inside-second', {groupId:'second'});
  const before = P.layout(s).frames;
  s = attach(s, 'second', 'first');
  const frames = P.layout(s).frames;
  const upper = frames.get('first'), lower = frames.get('second');
  assert.ok(lower.y > upper.y + upper.height);
  assert.ok(lower.x + lower.width < before.get('second').x + before.get('second').width);
  assert.deepEqual(P.parentIds(P.node(s, 'second')), []);
  assert.ok(!P.descendants(s, 'first').includes('second'));
});

test('仅连接允许独立点亮和失约，折叠或删除上方仍保留下方', () => {
  let s = create(create(C.initial(T), 'upper'), 'lower', {layoutParentId:'upper'});
  s = act(s, 'policy_settings', {patch:{mode:'free'}});
  s = act(s, 'policy_activate', {id:'lower', verified:true});
  s = act(s, 'policy_activate', {id:'upper', verified:true});
  s = act(s, 'policy_fail', {id:'upper'});
  assert.equal(P.node(s, 'lower').status, 'active');
  s = act(s, 'policy_edit', {id:'upper', patch:{collapsed:true}});
  assert.ok(P.visible(s).some(n => n.id === 'lower'));
  assert.ok(P.layout(s).get('lower').y > P.layout(s).get('upper').y);
  s = act(s, 'policy_delete', {id:'upper'});
  assert.equal(P.node(s, 'lower').layoutParentId, null);
  assert.equal(P.node(s, 'lower').status, 'active');
});

test('仅连接防止跨组、自连与真实依赖混合成环', () => {
  let s = create(C.initial(T), 'first');
  s = create(s, 'second', {parentId:'first'});
  s = create(s, 'frame', {kind:'group'});
  s = create(s, 'inside', {groupId:'frame'});
  for (const id of ['first', 'second', 'inside']) assert.throws(() => attach(s, 'first', id), /同组.*循环/);
  s = attach(s, 'second', 'first');
  assert.throws(() => attach(s, 'first', 'second'), /循环/);
  s = act(s, 'policy_reparent', {id:'second', parentId:'first'});
  assert.equal(P.node(s,'second').layoutParentId, null);
  assert.deepEqual(P.parentIds(P.node(s,'second')), ['first']);
});

test('仅连接随备份和同步恢复，冲突形成的排版环按稳定顺序解除', () => {
  const base = create(create(C.initial(T), 'first'), 'second');
  const saved = attach(base, 'second', 'first');
  const copy = C.importBackup(C.exportBackup(saved, T));
  assert.equal(P.node(copy,'second').layoutParentId, 'first');
  const a = Y.seed(base, '手机', T), b = Y.merge(Y.fresh('平板'), a);
  Y.capture(a, saved, base, T+1);
  const merged = Y.materialize(Y.merge(a,b), base, T+2);
  assert.equal(P.node(merged,'second').layoutParentId, 'first');
  Y.capture(b, attach(base, 'first', 'second'), base, T+2);
  const both = Y.materialize(Y.merge(a,b), base, T+3);
  assert.equal(P.node(both,'first').layoutParentId, 'second');
  assert.equal(P.node(both,'second').layoutParentId, null);
});
