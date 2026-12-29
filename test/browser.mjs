import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { cases } from '../docs/cases.js';

const base = new URL(process.env.BASE_URL ?? 'http://127.0.0.1:4173/');
const browser = await chromium.launch();
const desktop = { width: 1280, height: 800 };
const mobile = { width: 390, height: 844 };
const sdk = 'https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1.30/dist/aiconnect-elements.js';
const ask = page => page.getByRole('button', { name: 'Ask AI Connect about this case' });
const reveal = page => page.getByRole('button', { name: 'Check shop record' }).click();
const choose = (page, id) => page.getByRole('radio', { name: `Case ${id}` }).check();
const firstReply = 'Please don’t place the order again yet. The chat stopped before we got confirmation. Let’s check what the shop recorded.';
const expected = {
  A: ['One order found', ['SHOP-1042'], /Please don’t order again.*can’t confirm payment.*give the shop that reference/],
  B: ['Outcome unknown', [], /don’t place the order again yet.*can’t tell whether it received.*order history.*contact the shop.*Leave out your card details/],
  C: ['Possible duplicate', ['SHOP-2081', 'SHOP-2082'], /may be a duplicate.*don’t order again.*review both references.*can’t tell.*charged twice/],
};

async function pageFor(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  return page;
}

async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow');
}

async function focused(locator) {
  assert.ok(await locator.evaluate(el => {
    const outline = getComputedStyle(el.closest('label') ?? el);
    return document.activeElement === el && outline.outlineStyle !== 'none' && parseFloat(outline.outlineWidth) > 0;
  }), 'visible keyboard focus');
}

async function review(viewport) {
  const page = await pageFor({ viewport });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', r => { if (r.status() >= 400) failures.push(r.url()); });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin) return route.continue();
    failures.push(url.origin);
    return route.abort();
  });
  await page.goto(base.href);
  const group = page.getByRole('group', { name: 'Choose a case' });
  const status = page.getByRole('status');
  const check = page.getByRole('button', { name: 'Check shop record' });
  for (const [id, key] of [['A', 'Tab'], ['B', 'ArrowRight'], ['C', 'ArrowRight'], ['A', 'ArrowRight']]) {
    const radio = group.getByRole('radio', { name: `Case ${id}` });
    if (viewport === desktop) {
      await page.keyboard.press(key);
      await focused(radio);
    } else {
      await radio.check();
    }
    assert.ok(await radio.isChecked());
    assert.equal(await status.innerText(), 'Approved · Answer stopped · Outcome unknown');
    assert.ok(await page.getByText(firstReply, { exact: true }).isVisible());
    assert.ok(await ask(page).isHidden());
    assert.equal(await page.locator('details[open]').count(), 0);
    assert.ok(await page.getByText('For the shop owner').isHidden());
    assert.equal(await page.locator('aiconnect-chat').count(), 0);
    assert.doesNotMatch(await page.locator('body').innerText(), /SHOP-|REQ-|Payment status|Possible duplicate|One order found|Lookup unavailable|Support follow-up/i);
    await fits(page);
    if (viewport === desktop) {
      await page.keyboard.press('Tab');
      await focused(check);
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
    } else {
      await check.click();
      await check.click();
    }
    const [label, refs, advice] = expected[id];
    assert.ok(await ask(page).isVisible());
    assert.ok(await page.getByText(/Free model providers may use questions and tool results for training/).isVisible());
    assert.equal(await status.innerText(), label);
    assert.deepEqual(await page.locator('#orders code').allInnerTexts(), refs);
    assert.ok(await page.getByText('Payment status unknown', { exact: true }).isVisible());
    const reply = await page.locator('#follow-up p').innerText();
    assert.match(reply, advice);
    assert.deepEqual(reply.match(/SHOP-\d+/g) ?? [], refs);
    assert.doesNotMatch(reply, /payment succeeded|order failed|we’ll refund|three charges/i);
    assert.equal(await page.locator('#timeline li').count(), id === 'A' ? 5 : 2);
    assert.deepEqual(await page.locator('#timeline code').allInnerTexts(), id === 'A' ? Array(3).fill('REQ-A') : []);
    assert.equal(await page.getByText('Lookup unavailable', { exact: true }).isVisible(), id === 'B');
    const record = await page.locator('.record').boundingBox();
    const conversation = await page.locator('.conversation').boundingBox();
    assert.ok(viewport === desktop ? record.x >= conversation.x + conversation.width : record.y >= conversation.y + conversation.height);
    await fits(page);
    for (const title of ['I approved an order but didn’t get a confirmation', 'For the shop owner']) {
      const summary = page.getByText(title, { exact: true });
      if (viewport === desktop) {
        await page.keyboard.press('Tab');
        await focused(summary);
        await page.keyboard.press('Space');
      } else {
        await summary.click();
      }
    }
    const help = await page.getByRole('region', { name: 'More help' }).innerText();
    assert.match(help, /Orders page.*confirmation email.*review both/);
    assert.match(help, /official support channel.*approximate time.*Never send card details/);
    assert.match(help, /share one ID.*Check payment separately.*leave card details and customer information out/);
    await fits(page);
    if (viewport === desktop) {
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Tab');
    }
  }
  assert.deepEqual(failures, []);
  await page.context().close();
  console.log(`${viewport.width}×${viewport.height}: A → B → C → A, no external requests`);
}

async function blockedLoad() {
  const page = await pageFor({ viewport: desktop });
  let requests = 0;
  await page.route(sdk, route => {
    requests++;
    return route.abort();
  });
  await page.goto(base.href);
  await reveal(page);
  assert.equal(requests, 0);
  await ask(page).click();
  const keyed = await page.locator('meta[name="tensorpass-site-key"]').count() > 0;
  if (!keyed) {
    assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname), 'public site key missing');
    await page.getByText(/this site has no site key/).waitFor();
    assert.equal(requests, 0);
    console.log('Missing-key fallback verified. Keyed SDK checks NOT RUN.');
  } else {
    const retry = page.getByRole('button', { name: 'Try loading AI Connect again' });
    await retry.waitFor();
    assert.equal(requests, 1);
    await retry.click();
    await retry.waitFor();
    assert.equal(requests, 2);
    console.log('Blocked SDK: manual retry only');
  }
  assert.equal(await page.getByRole('status').innerText(), 'One order found');
  assert.match(await page.locator('#follow-up').innerText(), /don’t order again/);
  await choose(page, 'B');
  await reveal(page);
  assert.equal(await page.locator('#chat').innerText(), '');
  assert.match(await page.locator('#follow-up').innerText(), /order history/);
  await page.context().close();
  return keyed;
}

async function realChat(viewport) {
  const page = await pageFor({ viewport });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') failures.push(msg.text()); });
  page.on('requestfailed', request => failures.push(new URL(request.url()).pathname));
  page.on('response', response => { if (response.status() >= 400) failures.push(response.status()); });
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== base.origin && url.href !== sdk && url.href !== 'https://plan.tensorpass.app/_plan/explore/seen') {
      failures.push(`Unexpected request: ${url.origin}${url.pathname}`);
    }
  });
  let scripts = 0;
  const release = Promise.withResolvers();
  await page.route(sdk, async route => {
    scripts++;
    await release.promise;
    await route.continue();
  });
  await page.goto(base.href);
  await reveal(page);
  assert.equal(scripts, 0);
  const pending = page.waitForRequest(sdk);
  await ask(page).click();
  await page.getByText('Loading AI Connect…').waitFor();
  await pending;
  await choose(page, 'B');
  await reveal(page);
  release.resolve();
  await page.waitForFunction(() => !!customElements.get('aiconnect-chat'));
  const chat = page.locator('aiconnect-chat');
  assert.equal(await chat.count(), 0, 'late script must not attach the old case');
  const previous = [];
  for (const id of ['B', 'C', 'A', 'B']) {
    await choose(page, id);
    await reveal(page);
    assert.equal(await chat.count(), 0);
    await ask(page).click();
    await chat.getByRole('textbox').waitFor();
    await chat.getByText('Check the shop record. Should I place this order again?', { exact: true }).waitFor();
    assert.ok(await chat.getByRole('button', { name: 'Send', exact: true }).isDisabled());
    assert.equal(await chat.getByRole('textbox').inputValue(), '');
    assert.equal(await chat.count(), 1);
    assert.equal(await chat.getAttribute('heading'), `AI Connect · Case ${id}`);
    assert.ok((await chat.getAttribute('system')).startsWith(`You’re helping with fictional case ${id}.`));
    assert.doesNotMatch(await chat.getAttribute('system'), /SHOP-/);
    assert.equal(await chat.getAttribute('approval'), 'ask');
    assert.ok(await chat.evaluate(el => el.matches(':defined') && el.getAttribute('site-key')?.startsWith('tpk_') &&
      el.getAttribute('site-key') === document.querySelector('meta[name=\"tensorpass-site-key\"]').content));
    for (const old of previous) assert.ok(await old.evaluate(el => !el.isConnected));
    previous.push(await chat.elementHandle());
    const result = await chat.evaluate(el => el.tools.callTool('read_shop_record', {}));
    assert.deepEqual(JSON.parse(result), cases[id]);
    assert.equal(await page.getByText(/Shop record read:/).count(), 0);
    assert.equal(await page.getByRole('status').first().innerText(), expected[id][0]);
    await fits(page);
  }
  assert.equal(scripts, 1);
  assert.deepEqual(failures, []);
  await page.context().close();
  console.log(`${viewport.width}×${viewport.height}: SDK 0.1.30, delayed switch, fresh chats and isolated tools; no prompt sent`);
}

try {
  console.log(`Chromium ${browser.version()} on ${process.platform}`);
  await review(desktop);
  await review(mobile);
  const page = await pageFor({ javaScriptEnabled: false });
  await page.goto(base.href);
  assert.ok(await page.getByText(firstReply, { exact: true }).isVisible());
  assert.ok(await page.getByText(/Check your order history or contact the shop/).isVisible());
  await page.context().close();
  console.log('Safety advice readable without JavaScript');
  if (await blockedLoad()) {
    await realChat(desktop);
    await realChat(mobile);
  }
} finally {
  await browser.close();
}
