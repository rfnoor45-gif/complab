/* GateX logic checks (node): truth tables, expressions, the «why» sentence matches the output */
global.window = undefined; const g = globalThis; require('./gatex.js'); const X = g.GateX;
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('FAIL ' + n + (x ? ' [' + x + ']' : '')); };
const T = { AND: [0, 0, 0, 1], OR: [0, 1, 1, 1], NAND: [1, 1, 1, 0], NOR: [1, 0, 0, 0], XOR: [0, 1, 1, 0], XNOR: [1, 0, 0, 1] };
for (const k in T) ok(k + ' 2-input table', X.truthTable(k, 2).map((r) => r.y).join() === T[k].join(), X.truthTable(k, 2).map((r) => r.y).join());
ok('NOT table', X.truthTable('NOT', 1).map((r) => r.y).join() === '1,0');
ok('AND 3-input: only 111 → 1', X.truthTable('AND', 3).map((r) => r.y).join() === '0,0,0,0,0,0,0,1');
ok('OR 3-input: only 000 → 0', X.truthTable('OR', 3).map((r) => r.y).join() === '0,1,1,1,1,1,1,1');
ok('NAND 3-input', X.truthTable('NAND', 3).map((r) => r.y).join() === '1,1,1,1,1,1,1,0');
ok('NOR 3-input', X.truthTable('NOR', 3).map((r) => r.y).join() === '1,0,0,0,0,0,0,0');
ok('rows in binary order', X.truthTable('AND', 2).map((r) => r.x.join('')).join() === '00,01,10,11');
for (const k of ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR']) for (const r of X.truthTable(k, 2)) { const w = X.why(k, r.x); ok(`why(${k},${r.x}) ends with Y = ${r.y}`, w.endsWith(`Y = ${r.y}.`), w); }
for (const r of X.truthTable('NOT', 1)) ok('why NOT', X.why('NOT', r.x).endsWith(`Y = ${r.y}.`));
ok('expressions', X.expr('AND', 3) === 'Y = A · B · C' && X.expr('NOR', 2) === "Y = (A + B)'" && X.expr('XOR', 2) === 'Y = A ⊕ B' && X.expr('NOT', 1) === "Y = A'");
console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass} checks)`); process.exit(fail ? 1 : 0);
