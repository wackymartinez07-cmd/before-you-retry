import test from 'node:test';
import assert from 'node:assert/strict';
import { cases, outcome } from '../docs/cases.js';
import { toolsFor, resultLabel } from '../docs/assistant.js';

test('three deliveries of one request do not mean three orders', () => {
  assert.deepEqual(cases.A.events.filter(e => e.requestId).map(e => [e.time, e.requestId]),
    [[10, 'REQ-A'], [16, 'REQ-A'], [22, 'REQ-A']]);
  assert.deepEqual(cases.A.orders, [{ reference: 'SHOP-1042', item: 'Desk lamp' }]);
  assert.equal(outcome(cases.A), 'one');
});

test('no saved evidence cannot establish failure or success', () => {
  assert.equal(cases.B.orders, null);
  assert.equal(cases.B.lookupAvailable, false);
  assert.equal(cases.B.events.some(e => e.requestId), false);
  assert.equal(outcome(cases.B), 'unknown');
  assert.equal(outcome({ ...cases.A, orders: [] }), 'unknown');
  assert.equal(outcome({ ...cases.A, orders: null }), 'unknown');
  assert.equal(outcome({ ...cases.A, lookupAvailable: false }), 'unknown');
});

test('only distinct stored references count, regardless of the timeline', () => {
  assert.equal(outcome(cases.C), 'multiple');
  assert.equal(outcome({ ...cases.A, orders: cases.C.orders }), 'multiple');
  const [lamp] = cases.C.orders;
  assert.equal(outcome({ ...cases.C, orders: [lamp, { ...lamp }] }), 'one');
});

const name = 'read_shop_record';

test('the only tool reads the selected evidence and cannot switch cases', async () => {
  const a = toolsFor({ ...cases.A, unrelated: 'not shop evidence' });
  const b = toolsFor(cases.B);
  const c = toolsFor(cases.C);
  assert.deepEqual(await a.listTools(), [{
    name,
    description: 'Read the selected fictional shop’s event timeline, lookup availability and saved orders. No payment data or actions.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }]);
  for (const [tool, record] of [[a, cases.A], [b, cases.B], [c, cases.C], [a, cases.A]]) {
    assert.equal(await tool.callTool(name, {}), JSON.stringify(record));
  }
});

test('invalid calls reject without reflecting input', async () => {
  const tool = toolsFor(cases.A);
  const safeError = /^Error: Only a shop record lookup with no arguments is allowed[.]$/;
  await assert.rejects(tool.callTool('other_tool', {}), safeError);
  for (const args of [null, undefined, [], ['B'], { case: 'B' }, { extra: 'not for output' }, '', 'B', 1, true]) {
    await assert.rejects(tool.callTool(name, args), safeError);
  }
});

test('only an exact result for this case earns a tool receipt', async () => {
  const receipt = (record, tool, result) => resultLabel(record, { tools: [{ call: { name: tool }, result }] });
  const raw = await toolsFor(cases.A).callTool(name, {});
  assert.equal(resultLabel(cases.A, { tools: [], answer: 'SHOP-1042' }), null);
  assert.equal(receipt(cases.B, name, raw), null);
  assert.equal(receipt(cases.A, 'another_tool', raw), null);
  assert.equal(receipt(cases.A, name, null), null);
  assert.equal(receipt(cases.A, name, raw + ' '), null);
  assert.equal(receipt(cases.A, name, raw), 'Shop record read: SHOP-1042');
  for (const [record, label] of [[cases.B, 'Lookup unavailable'], [cases.C, 'SHOP-2081, SHOP-2082']]) {
    assert.equal(receipt(record, name, await toolsFor(record).callTool(name, {})), `Shop record read: ${label}`);
  }
});
