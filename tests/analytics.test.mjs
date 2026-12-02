// Google Analytics starts only for a visitor who has shown a sign of life (whenHuman in templates/app.html), so
// scripts that load a page and leave are not reported. Analytics is off on localhost, so the test gives the page an
// id of its own and never lets the request to Google leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, skip, wait } from './helpers.mjs';

const state = p => p.evaluate(() => ({ on: window.GA_ON, tag: !!document.querySelector('script[src*="googletagmanager"]'), views: (window.dataLayer || []).filter(a => a[0] === 'event' && a[1] === 'page_view').length }));
async function visitor(human) {
  const p = await open('/person/david-fravor');
  await p.setRequestInterception(true);
  p.on('request', r => (/googletagmanager|google-analytics/.test(r.url()) ? r.abort() : r.continue()));
  // the test browser is automated, so it is never "seen": reload as a visitor whose browser is not
  if (human) await p.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await p.reload({ waitUntil: 'networkidle2' });
  await p.waitForFunction(() => window.BUILD && window.trackView, { timeout: 20000 });
  await p.evaluate(() => { window.GA_ID = 'G-TEST'; window.startAnalytics(); }); // as where no consent is needed
  return p;
}

test('analytics waits for a sign of life, then reports the page once', { skip }, async () => {
  const p = await visitor(true);
  assert.deepEqual(await state(p), { on: false, tag: false, views: 0 }, 'nothing before the visitor does anything');
  await p.mouse.click(700, 500);
  await wait(300);
  assert.deepEqual(await state(p), { on: true, tag: true, views: 1 }, 'started on the first click, with the page view');
  await p.mouse.click(700, 520);
  await wait(300);
  assert.equal((await state(p)).views, 1, 'the same page is not reported twice');
  await p.close();
});

test('an automated browser never starts analytics', { skip }, async () => {
  const p = await visitor(false);
  await p.mouse.click(700, 500);
  await p.mouse.wheel({ deltaY: 400 });
  await wait(500);
  assert.deepEqual(await state(p), { on: false, tag: false, views: 0 });
  await p.close();
});

test('after a refusal analytics stays off', { skip }, async () => {
  const p = await visitor(true);
  await p.evaluate(() => { window.GA_WANTED = false; }); // what the banner's "Reject" does
  await p.mouse.click(700, 500);
  await wait(300);
  assert.deepEqual(await state(p), { on: false, tag: false, views: 0 });
  await p.close();
});
