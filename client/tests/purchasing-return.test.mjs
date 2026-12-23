import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const context = vm.createContext({
  isProductionStaff: () => true,
  _instAssigns: p => p.installAssignments || [],
  _instAsgAmt: a => a.amount || 0,
  ok: p => p.status !== 'cancelled' && !p.closeStatus,
});
for (const name of ['_crewOf', '_crewIsInhouse', '_crewPending', '_crewToPurch', '_purchRoutedByProd', '_purchReturnPending', '_retAway', '_needSendToPurch']) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf('\n}', start);
  const lineEnd = source.indexOf('\n', start);
  const code = source.slice(start, source.slice(start, lineEnd).includes('}') ? lineEnd : end + 2);
  vm.runInContext(code, context);
}
const base = {
  stepNeeded: true, productionReceived: true, installCrew: 'outside',
  installCrewAt: '2026-11-01T00:00:00Z', sentToPurchArrange: true,
  sentToPurchArrangeProd: true, sentToPurchArrangeAt: '2026-11-01T00:00:00Z',
  returns: [{ to: 'ฝ่ายผลิต/หน้างาน', at: '2026-11-09T00:00:00Z' }],
};
assert.equal(context._crewToPurch({ ...base, returns: [] }), true, 'normal orders retain routing');
assert.equal(context._retAway({ ...base, returnedTo: 'ฝ่ายผลิต/หน้างาน' }), true);
assert.equal(context._crewToPurch({ ...base, returnedTo: '' }), false, 'accepting return must not route to purchasing');
console.log('✅ purchasing-return.test.mjs PASS (3 assertions)');
