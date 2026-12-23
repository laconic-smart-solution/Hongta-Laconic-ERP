// Names typed by users reach the button handlers unchanged and cannot run as code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { escapeHTML, escapeAttr } from '../shared/utils.js';
import { _pcJs, _permEsc } from '../shared/text.js';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');

// Source of every on...="..." attribute, including the ${...} parts.
const handlers = [];
for (const match of source.matchAll(/\bon[a-z]+="/g)) {
  const start = match.index + match[0].length;
  let depth = 0;
  let end = start;
  for (; end < source.length && source[end] !== '\n'; end++) {
    if (source[end] === '{' && (depth || source[end - 1] === '$')) depth++;
    else if (source[end] === '}' && depth) depth--;
    else if (source[end] === '"' && !depth) break;
  }
  handlers.push(source.slice(start, end));
}

const decode = (html) => html.replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);
const encArg = vm.runInNewContext(`(${source.match(/^function encArg\(.*$/m)[0]})`);

// Builds each handler that calls window[name] the way the page does, clicks it and returns the arguments it received.
function click(name, scope) {
  const found = handlers.filter((handler) => handler.includes(`window.${name}(`));
  assert.ok(found.length, `no handler calls ${name}`);
  return found.map((handler) => {
    const html = vm.runInNewContext('`' + handler + '`', { escapeHTML, escapeAttr, _pcJs, _permEsc, encArg, ...scope });
    const calls = [];
    const window = { [name]: (...args) => calls.push(args) };
    vm.runInNewContext(decode(html), { window, event: { stopPropagation() {} } });
    assert.equal(window.hacked, undefined, `${name} ran text as code`);
    assert.equal(calls.length, 1, `${name} must be called once`);
    return calls[0];
  });
}

const names = ["SWENSEN'S", `x');window.hacked=1;//"\\<b>`, 'ร้านป้าย 广告 & Co', '', '100% ป้าย'];
for (const name of names) {
  for (const button of ['_printOsPaySelected', '_printOsPayVendor', '_printOsSettleSelected', '_printOsSettleVendor']) {
    for (const args of click(button, { vk: name })) assert.equal(args[0], name, button);
  }
  for (const args of click('_osSetVf', { vk: name, _osMode: 'pay' })) assert.deepEqual([...args], ['pay', name]);
  for (const args of click('_osToggle', { _ok: `pay:${name}` })) assert.equal(args[1], `pay:${name}`);
  for (const args of click('_pbClaimEarly', { u: { pid: '1', idx: 0, sid: 's', waitFor: name } })) assert.equal(args[3], name);
  for (const args of click('_instShareToggle', { dn: name })) assert.equal(args[0], name);
  const ek = vm.runInNewContext(source.match(/const ek = (encodeURIComponent|encArg)\(r\.k\)/)[0].slice(11), { encArg, encodeURIComponent, r: { k: name } });
  assert.equal(decodeURIComponent(click('_blRemove', { ek })[0][0]), name);
  assert.equal(decodeURIComponent(click('_blToggle', { ek })[0][0]), name);
}

// Copy button on the printed production sheet
const prints = fs.readFileSync(new URL('../shared/prints.js', import.meta.url), 'utf8');
const encodeText = prints.match(/const _fwdEnc = (.*?);/)[1];
for (const fwdText of names) {
  const encoded = vm.runInNewContext(encodeText, { fwdText, encodeURIComponent });
  assert.equal(vm.runInNewContext(`decodeURIComponent('${encoded}')`), fwdText);
}

// HTML escaping does not protect a quoted JavaScript string: the browser decodes it before running the handler.
// Use ${_pcJs(value)} without quotes. Calls to _viewImg('...') are handled in a separate fix.
const unsafe = handlers.filter((handler) => !handler.includes("_viewImg('") && /'\$\{(escapeAttr|escapeHTML|_permEsc|encodeURIComponent)\(/.test(handler));
assert.deepEqual(unsafe, []);
console.log(`PASS: handler arguments (${handlers.length} handlers read)`);
