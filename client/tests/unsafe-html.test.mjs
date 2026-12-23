// Values saved by one user must not run as code in another user's browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { escapeHTML, escapeAttr } from '../shared/utils.js';
import { _pcJs, _permEsc } from '../shared/text.js';
import { drivePreviewUrl } from '../shared/ui.js';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const block = (start) => {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `not found: ${start}`);
  return source.slice(from, source.indexOf('\n}', from) + 2);
};
const decode = (html) => html.replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);

const nodes = {};
const opened = [];
const context = vm.createContext({
  $: (id) => (nodes[id] ??= { style: {}, value: '', addEventListener(type, fn) { this[type] = fn; } }),
  escapeHTML, escapeAttr, _pcJs, _permEsc, toast() {}, projects: [], db: {},
  drivePreviewUrl,
  window: { open: (url) => opened.push(url) },
});
if (source.includes('function _webLink(')) vm.runInContext(block('function _webLink('), context);
const BAD_LINK = 'javascript:alert(1)//drive.google.com/d/x';
const GOOD_LINK = 'https://example.com/a.pdf';

// Customer billing document link
vm.runInContext(block('function _renderCustBillDoc('), context);
nodes['c-bill-doc-url'] = { value: BAD_LINK };
nodes['c-billdoc-link'] = { style: {}, href: '' };
context._renderCustBillDoc();
assert.equal(nodes['c-billdoc-link'].href, '', 'unsafe billing link must not become clickable');
assert.equal(nodes['c-billdoc-link'].style.display, 'none');
nodes['c-bill-doc-url'].value = GOOD_LINK;
context._renderCustBillDoc();
assert.equal(nodes['c-billdoc-link'].href, GOOD_LINK);
assert.equal(nodes['c-billdoc-link'].style.display, '');
assert.equal(context._webLink(' HTTP://example.com/a?b=1#c '), 'http://example.com/a?b=1#c');
assert.equal(context._webLink(undefined), '');

// Design links: the button in the job form, the jump button and the meeting page
vm.runInContext(block('$("btn-view-design")?.addEventListener(') + ');', context);
vm.runInContext(source.match(/^window\._jumpDesign = .*$/m)[0], context);
vm.runInContext(block('window._mtgDesign = '), context);
const openDesign = (url) => {
  opened.length = 0;
  nodes['f-design-url'] = { value: url };
  nodes['design-open-new'] = { href: '' };
  nodes['design-preview-wrap'] = { style: {} };
  context.projects.splice(0, 1, { id: 'p', designDraftUrl: url });
  nodes['btn-view-design'].click();
  context.window._jumpDesign();
  context.window._mtgDesign('p');
  return [...opened, nodes['design-open-new'].href].filter(Boolean);
};
assert.deepEqual(openDesign(BAD_LINK), [], 'unsafe design link must not open');
assert.deepEqual(openDesign('javascript:alert(1)'), []);
assert.deepEqual(openDesign(GOOD_LINK), [GOOD_LINK, GOOD_LINK, GOOD_LINK]);

// Names inside inline handlers arrive unchanged and cannot end the string
const NAME = `D'Arcy');window.hacked=1;//"\\`;
const boxes = [];
Object.assign(context, {
  _mtgTeamsDraft: [{ name: 'A', members: [] }],
  _meetingTeamCandidates: () => [NAME],
  document: {
    getElementById: () => null,
    createElement: () => { const el = { style: {}, addEventListener() {}, remove() {}, querySelector: () => null }; boxes.push(el); return el; },
    body: { appendChild() {} },
  },
});
vm.runInContext(block('function _renderMeetingTeamsModal('), context);
context._renderMeetingTeamsModal();
const html = boxes.map((el) => el.innerHTML).join('');
const handler = decode(html.match(/onchange="(window\._mtgTeamToggleMember[^"]*)"/)[1]);
const calls = [];
const page = { _mtgTeamToggleMember: (...args) => calls.push(args) };
vm.runInNewContext(handler, { window: page });
assert.deepEqual(calls.map((args) => [...args]), [[0, NAME]]);
assert.equal(page.hacked, undefined);

// Login statistics print numbers only
Object.assign(context, {
  doc() {}, getDoc: async () => ({ exists: () => true, data: () => ({ users: { u: { name: 'A', loads: '<img src=x onerror=alert(1)>', reloads: 2 } } }) }),
});
vm.runInContext(block('async function _renderLoginStats('), context);
await context._renderLoginStats();
assert.match(nodes['login-stats-box'].innerHTML, /<table/);
assert.doesNotMatch(nodes['login-stats-box'].innerHTML, /<img/);

// The image viewer is called with saved links and names; escapeAttr alone does not protect a quoted JS string
assert.doesNotMatch(source, /_viewImg\('\$\{(escapeAttr|_permEsc)\(/);
console.log('PASS: unsafe links, names in handlers, login statistics, image viewer arguments');
assert.match(fs.readFileSync(new URL('../shared/ui.js', import.meta.url), 'utf8'), /👁 \$\{escapeAttr\(title/);
