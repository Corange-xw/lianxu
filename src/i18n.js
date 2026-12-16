// Interface language. Chinese is the source text; English comes from i18n-en.js.
// T('文案') translates a plain string. T`<b>${n}</b> 次` translates only the
// text between tags and quotes, so whatever the user typed stays untouched.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./i18n-en.js'));
  else root.LianxuT = factory(root, root.LianxuEnglish);
})(typeof globalThis === 'object' ? globalThis : this, function (root, english) {
  'use strict';
  const KEY = 'corange.lianxu.language';
  const WIDE = /[　-〿㐀-鿿＀-￯]/, OPEN = '\u0001', SHUT = '\u0002';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function choice() { try { const v = root.localStorage.getItem(KEY); return v === 'zh' || v === 'en' ? v : 'auto'; } catch (_) { return 'auto'; } }
  function detect() {
    const saved = choice(); if (saved !== 'auto') return saved;
    // Node (tests, tools) has no document and keeps the source language.
    if (!root.document || !root.navigator) return 'zh';
    return /^zh/i.test(root.navigator.language || 'zh') ? 'zh' : 'en';
  }
  let lang = detect();
  const missing = new Set(), compiled = new WeakMap();
  const bare = value => String(value).replace(/<[^>]*>/g, '').trim();
  // Template -> list of strings and slots, with each text run translated.
  function compile(text) {
    const out = text.split(/([<>"])/).map(run => {
      if (!WIDE.test(run)) return run;
      const slots = [], core = run.trim();
      const key = core.replace(/\u0001(\d+)\u0002/g, (_, i) => '{' + (slots.push(i) - 1) + '}').replace(/\s+/g, ' ');
      const hit = english[key];
      if (hit == null) { missing.add(key); return run; }
      const at = run.indexOf(core);
      return run.slice(0, at) + hit.replace(/\{(\d+)(?:([#@])([^}]*))?\}/g, (_, i, kind, rest) => OPEN + slots[i] + (kind ? kind + rest : '') + SHUT) + run.slice(at + core.length);
    }).join('');
    return out.split(/\u0001([^\u0002]*)\u0002/).map((part, i) => {
      if (i % 2 === 0) return part;
      const m = /^(\d+)(?:([#@])(.*))?$/.exec(part);
      return { i: Number(m[1]), kind: m[2], rest: m[3] };
    });
  }
  function fill(parts, values) {
    let s = '';
    for (const p of parts) {
      if (typeof p === 'string') { s += p; continue; }
      const value = values[p.i];
      if (p.kind === '#') s += p.rest.split('|')[bare(value) === '1' ? 0 : 1];
      else if (p.rest === 'low') s += String(value).toLowerCase();
      else if (p.kind === '@') s += MONTHS[parseInt(bare(value), 10) - 1] || value;
      else s += value;
    }
    return s;
  }
  function T(strings, ...values) {
    if (typeof strings === 'string') return lang === 'zh' || !WIDE.test(strings) ? strings : fill(compile(strings), []);
    if (lang === 'zh') { let s = strings[0]; for (let i = 0; i < values.length; i++) s += values[i] + strings[i + 1]; return s; }
    let parts = compiled.get(strings);
    if (!parts) { parts = compile(strings.reduce((s, x, i) => s + OPEN + (i - 1) + SHUT + x)); compiled.set(strings, parts); }
    return fill(parts, values);
  }
  // Same Chinese word, different English one: the call site says which.
  T.as = (chinese, other) => lang === 'zh' ? chinese : other;
  // Built-in names kept in saved data (categories, qualities) stay Chinese in
  // the data on every device, so syncing two languages causes no conflicts.
  T.data = value => lang === 'zh' || typeof value !== 'string' ? value : english[value.trim()] || value;
  // Messages from the Android / Windows host or from another device.
  T.native = value => {
    const text = T.data(value);
    if (lang === 'zh' || typeof text !== 'string' || !WIDE.test(text)) return text;
    for (const key of Object.keys(english)) {
      const [head, tail, more] = key.split('{0}');
      if (tail == null || more != null || /\{[1-9]/.test(key) || head.length < 4 || !text.startsWith(head) || !text.endsWith(tail)) continue;
      return english[key].replace('{0}', T.data(text.slice(head.length, text.length - tail.length)));
    }
    return text;
  };
  T.setLanguage = value => { try { if (value === 'auto') root.localStorage.removeItem(KEY); else root.localStorage.setItem(KEY, value); } catch (_) {} };
  T.use = value => { const before = lang; lang = value; T.lang = lang; T.locale = lang === 'en' ? 'en-GB' : 'zh-CN'; T.gap = lang === 'en' ? ' ' : ''; return before; };
  T.choice = choice; T.missing = missing; T.compile = compile; T.use(lang);
  if (root.document && lang === 'en') {
    const d = root.document; d.documentElement.lang = 'en'; d.title = 'lianxu';
    const skip = d.querySelector('.skip'), boot = d.querySelector('.boot');
    if (skip) skip.textContent = 'Skip to main content'; if (boot) boot.textContent = 'Opening lianxu…';
  }
  return T;
});
