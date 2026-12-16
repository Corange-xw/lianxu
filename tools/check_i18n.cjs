// Checks that every Chinese text in src/ is wrapped for translation and has an
// English entry. Run: node --expose-internals tools/check_i18n.cjs
const fs = require('node:fs'), path = require('node:path');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const src = path.join(__dirname, '../src'), english = require(path.join(src, 'i18n-en.js'));
const WIDE = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
// Chinese that stays Chinese on purpose: names kept in saved data (shown with
// T.data) and checks on old data or error texts.
const DATA = ['KINDS', 'QUALITIES', 'old'], RAW = ['未分类', '传奇', '中文', '语言 / Language', 'Language / 语言'];
const problems = [], used = new Set();
function use(text, where) {
  for (const run of text.split(/[<>"]/)) {
    if (!WIDE.test(run)) continue;
    let i = 0; const key = run.trim().replace(/\u0001/g, () => '{' + i++ + '}').replace(/\s+/g, ' ');
    used.add(key); if (english[key] == null) problems.push(where + ' no English text: ' + key);
  }
}
for (const file of fs.readdirSync(src).filter(f => f.endsWith('.js') && !f.startsWith('i18n') && f !== 'legacy-core.js')) {
  const code = fs.readFileSync(path.join(src, file), 'utf8'), ast = acorn.parse(code, { ecmaVersion: 'latest', locations: true, allowAwaitOutsideFunction: true });
  (function walk(node, parents) {
    const where = file + ':' + node.loc?.start.line, parent = parents[parents.length - 1];
    if (node.type === 'VariableDeclarator' && DATA.includes(node.id.name)) return;
    if (node.type === 'TaggedTemplateExpression' && node.tag.name === 'T') { use(node.quasi.quasis.map(q => q.value.cooked).join('\u0001'), where); node.quasi.expressions.forEach(e => walk(e, parents.concat(node))); return; }
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.object.name === 'T' && node.callee.property.name === 'as') return;
    if (node.type === 'CallExpression' && node.callee.name === 'T' && node.arguments[0].type === 'Literal') { use(node.arguments[0].value, where); return; }
    const text = node.type === 'Literal' && typeof node.value === 'string' ? node.value : node.type === 'TemplateElement' ? node.value.cooked : '';
    if (WIDE.test(text) && !RAW.includes(text)) problems.push(where + ' not wrapped: ' + text.slice(0, 60));
    for (const key in node) { if (key === 'loc') continue; const value = node[key]; (Array.isArray(value) ? value : [value]).forEach(child => { if (child && typeof child.type === 'string') walk(child, parents.concat(node)); }); }
  })(ast, []);
}
problems.forEach(p => console.log(p));
console.log(used.size + ' texts checked, ' + problems.length + ' problems');
process.exitCode = problems.length ? 1 : 0;
