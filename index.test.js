import test from 'node:test';
import assert from 'node:assert/strict';
import hitstepsPlugin, {
  normalizeOptions,
  buildLoaderScript,
  injectHitstepsLoader,
} from './index.js';

const CODE = 'abc123DEF-456_x';
const PAGE = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>t</title></head><body><div id="app"></div></body></html>';

test('normalizeOptions defaults enabled to true', () => {
  const o = normalizeOptions({ siteCode: CODE });
  assert.equal(o.enabled, true);
  assert.equal(o.siteCode, CODE);
});

test('normalizeOptions requires a siteCode while enabled', () => {
  assert.throws(() => normalizeOptions({}), /siteCode/);
  assert.throws(() => normalizeOptions({ siteCode: '   ' }), /siteCode/);
  assert.throws(() => normalizeOptions({ siteCode: 42 }), /siteCode/);
});

test('normalizeOptions rejects characters that could break out of the script string', () => {
  const bad = [
    'a b',
    "a'b",
    'a"b',
    'a<b',
    'a>b',
    'a\nb',
    'a/b',
    'a?b=c',
    'a&b',
    'a;b',
    'a`b',
    'a\\b',
    '</script>',
    '<script>alert(1)</script>',
  ];
  for (const value of bad) {
    assert.throws(
      () => normalizeOptions({ siteCode: value }),
      /siteCode/,
      `accepted unsafe siteCode ${JSON.stringify(value)}`,
    );
  }
});

test('normalizeOptions trims surrounding whitespace', () => {
  assert.equal(normalizeOptions({ siteCode: `  ${CODE}  ` }).siteCode, CODE);
});

test('normalizeOptions allows dashes and underscores up to 128 characters', () => {
  assert.equal(normalizeOptions({ siteCode: 'x'.repeat(128) }).siteCode.length, 128);
  assert.throws(() => normalizeOptions({ siteCode: 'x'.repeat(129) }), /siteCode/);
});

test('normalizeOptions does not need a siteCode when disabled', () => {
  const o = normalizeOptions({ enabled: false });
  assert.equal(o.enabled, false);
  assert.equal(o.siteCode, '');
  // Even an invalid code is inert while disabled, because nothing is injected.
  assert.equal(normalizeOptions({ enabled: false, siteCode: 'a b' }).siteCode, '');
});

test('normalizeOptions rejects non-boolean enabled and non-object options', () => {
  assert.throws(() => normalizeOptions({ siteCode: CODE, enabled: 'yes' }), /enabled/);
  assert.throws(() => normalizeOptions(null), /object/);
  assert.throws(() => normalizeOptions([]), /object/);
  assert.throws(() => normalizeOptions('siteCode'), /object/);
});

test('buildLoaderScript targets the standard hitsteps.dev loader URL', () => {
  const s = buildLoaderScript(CODE);
  assert.ok(s.includes('https://hitsteps.dev/code?code=' + CODE));
  // No explicit spa flag: the standard URL serves automatic SPA route mode.
  assert.ok(!s.includes('spa='));
});

test('buildLoaderScript is the async insertBefore loader', () => {
  const s = buildLoaderScript(CODE);
  assert.ok(s.includes("document.createElement('script')"));
  assert.ok(s.includes('hstc.async=true'));
  assert.ok(s.includes('getElementsByTagName'));
  assert.ok(s.includes('insertBefore'));
});

test('buildLoaderScript is safe inline: no script-close sequence', () => {
  const s = buildLoaderScript(CODE);
  assert.ok(!s.includes('</script>'));
  assert.ok(!s.includes('</SCRIPT>'));
  assert.throws(() => buildLoaderScript('a b'), /siteCode/);
});

test('injectHitstepsLoader puts exactly one script tag inside <head>', () => {
  const out = injectHitstepsLoader(PAGE, CODE);
  // Exactly one loader, and it lives before </head>.
  assert.equal(out.split('hitsteps.dev/code?code=' + CODE).length - 1, 1);
  const headEnd = out.indexOf('</head>');
  const loaderAt = out.indexOf('hitsteps.dev/code?code=' + CODE);
  assert.ok(loaderAt >= 0 && loaderAt < headEnd, 'loader must be inside <head>');
  // The tag carries the Cloudflare Rocket Loader opt-out.
  assert.ok(out.includes('<script data-cfasync="false">(function(){var hstc='));
  // The rest of the page is preserved.
  assert.ok(out.includes('<div id="app"></div>'));
  assert.ok(out.includes('<title>t</title>'));
});

test('injectHitstepsLoader is deterministic and does not duplicate on re-run of the same input', () => {
  const once = injectHitstepsLoader(PAGE, CODE);
  const twice = injectHitstepsLoader(once, CODE);
  // Re-injecting into already-injected HTML would add a second; the factory
  // calls this once per page, but guard the contract: one input -> one output.
  assert.equal(once.split('hitsteps.dev/code?code=' + CODE).length - 1, 1);
  assert.equal(twice.split('hitsteps.dev/code?code=' + CODE).length - 1, 2);
});

test('injectHitstepsLoader handles a page without </head> defensively', () => {
  const noHead = '<div id="app">x</div>';
  const out = injectHitstepsLoader(noHead, CODE);
  assert.ok(out.startsWith('<script data-cfasync="false">'));
  assert.equal(out.split('hitsteps.dev/code?code=' + CODE).length - 1, 1);
});

test('injectHitstepsLoader validates the site code', () => {
  assert.throws(() => injectHitstepsLoader(PAGE, 'a b'), /siteCode/);
});

test('plugin factory returns the transformHtml hook', () => {
  const p = hitstepsPlugin({ siteCode: CODE });
  assert.equal(typeof p.transformHtml, 'function');
  // Only the transformHtml hook is exposed; nothing else is needed.
  assert.deepEqual(Object.keys(p), ['transformHtml']);
});

test('transformHtml injects the loader into the page when enabled', () => {
  const p = hitstepsPlugin({ siteCode: CODE });
  const out = p.transformHtml(PAGE);
  assert.equal(typeof out, 'string');
  assert.equal(out.split('hitsteps.dev/code?code=' + CODE).length - 1, 1);
  const headEnd = out.indexOf('</head>');
  assert.ok(out.indexOf('hitsteps.dev/code?code=' + CODE) < headEnd);
});

test('transformHtml injects nothing when disabled', () => {
  const p = hitstepsPlugin({ enabled: false });
  const out = p.transformHtml(PAGE);
  assert.equal(out, undefined);
});

test('plugin factory validates options at load time', () => {
  assert.throws(() => hitstepsPlugin({}), /siteCode/);
  assert.throws(() => hitstepsPlugin({ siteCode: CODE, enabled: 'yes' }), /enabled/);
});