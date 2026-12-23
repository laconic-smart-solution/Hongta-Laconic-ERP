import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const start = source.indexOf('function _parseQtItems(');
const end = source.indexOf('\n// 🏭 QT', start);
const context = vm.createContext({});
vm.runInContext(source.slice(start, end), context);
const parse = context._parseQtItems;
// Synthetic PDF.js text items: no customer records or real PDF data.
const text = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y] });
const header = () => [text('รหัสสินค้า/รายละเอียด', 30, 700), text('จำนวนเงิน', 440, 700), ...[200, 300, 400, 500].map(x => text('๓', x, 700))];
const row = (no, name, y = 650) => [text(String(no), 10, y), text(name, 30, y), text('1.00ชุด', 210, y)];

for (const name of ['สติกเกอร์กราฟฟิค 3M', 'สติกเกอร์กราฟิก 3M', 'งานกราฟฟิกตามแบบ', 'สติกเกอร์ 3M']) {
  const result = parse([...header(), ...row(1, name)]);
  assert.equal(result.length, 1, name);
  assert.equal(result[0].desc, name, 'must preserve full product name');
  assert.equal(result[0].qty, 1);
  assert.equal(result[0].unit, 'ชุด');
}
const continued = parse([...header(), ...row(1, 'ป้ายกล่องไฟ'), text('ติดด้วยสติกเกอร์กราฟฟิคตามแบบ', 30, 630), ...row(2, 'สติกเกอร์ฝ้า', 610)]);
assert.equal(continued.length, 2);
assert.match(continued[0].desc, /กราฟฟิคตามแบบ/);
for (const label of ['กราฟฟิค', 'กราฟฟิก', 'กราฟิก', 'กราฟ ฟิค', '........กราฟฟิค........', 'ผู้สั่งงาน ฝ่ายผลิต กราฟฟิค']) {
  const result = parse([...header(), ...row(1, 'สติกเกอร์กราฟฟิค 3M'), text(label, 30, 600), ...row(2, 'ไม่ใช่สินค้า', 580)]);
  assert.equal(result.length, 1, `stop at signature: ${label}`);
  assert.equal(result[0].desc, 'สติกเกอร์กราฟฟิค 3M');
}
assert.equal(parse([...header(), ...row(1, 'กราฟฟิค')]).length, 1, 'numbered product is not a signature');
assert.equal(parse([...header(), ...row(1, 'สติกเกอร์'), text('รวมเงิน', 30, 600), ...row(2, 'ไม่ใช่สินค้า', 580)]).length, 1);
assert.equal(parse([...header(), ...row(1, 'สติกเกอร์'), text('ที่อยู่ 151', 30, 600)]).length, 1);
assert.equal(parse([]).length, 0, 'scanned PDF still requires manual input');
let all = [];
for (const page of [[1, 2, 3], [4], [5], [6, 7]]) {
  const items = [...header(), ...page.flatMap((n, i) => row(n, n === 1 ? 'สติกเกอร์กราฟฟิค 3M' : `รายการ ${n}`, 650 - i * 30))];
  all = all.concat(parse(items, all.length + 1));
}
assert.equal(all.length, 7, 'numbering continues across four pages');
const previous = { desc: 'ป้ายไฟ', qty: 1, unit: 'ชุด', size: '60×80cm' };
const next = parse([...header(), text('ติดด้วยสติกเกอร์กราฟฟิคตามแบบ', 30, 680), ...row(4, 'ป้ายถัดไป')], 4, previous);
assert.equal(previous.desc, 'ป้ายไฟ ติดด้วยสติกเกอร์กราฟฟิคตามแบบ');
assert.equal(previous.size, '60×80cm', 'continuation preserves existing size');
assert.equal(previous.qty, 1);
assert.equal(next.length, 1, 'continuation must not create an extra item');
const continuationOnly = { desc: 'รายการเดิม' };
assert.equal(parse([...header(), text('รายละเอียดต่ออีกหน้า', 30, 680)], 4, continuationOnly).length, 0);
assert.equal(continuationOnly.desc, 'รายการเดิม รายละเอียดต่ออีกหน้า');
const footerOnly = { desc: 'รายการเดิม' };
parse([...header(), text('ที่อยู่ 151', 30, 680), text('ข้อความท้ายเอกสาร', 30, 660)], 4, footerOnly);
assert.equal(footerOnly.desc, 'รายการเดิม', 'do not append footer on a continuation page');
console.log('PASS: graphic product names, descriptions, signature/footer stops and four-page numbering');
