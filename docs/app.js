import { cases, outcome } from './cases.js';
import { mountChat } from './assistant.js';

const choices = document.querySelector('#choices');
const check = document.querySelector('#check');
const cover = document.querySelector('#cover');
const evidence = document.querySelector('#evidence');
const timeline = document.querySelector('#timeline');
const orders = document.querySelector('#orders');
const status = document.querySelector('#status');
const initialStatus = status.textContent;
const followUp = document.querySelector('#follow-up');
const reply = followUp.querySelector('p');
const guidance = document.querySelector('#guidance');
const assistant = document.querySelector('#assistant');
const ask = document.querySelector('#ask');
const chat = document.querySelector('#chat');
const selectedCase = () => choices.querySelector(':checked').value;

const responses = {
  one: {
    label: 'One order found',
    message: ([order]) => `The shop saved one order, ${order.reference}. Please don’t order again. I can’t confirm payment from this record. If you need to check it, give the shop that reference.`,
  },
  unknown: {
    label: 'Outcome unknown',
    message: () => 'Please don’t place the order again yet. I couldn’t reach the shop’s records, so I can’t tell whether it received your order. Check your order history first. If you’re still unsure, contact the shop with the time you tried to order. Leave out your card details.',
  },
  multiple: {
    label: 'Possible duplicate',
    message: orders => `The shop has two orders for the same lamp: ${orders.map(order => order.reference).join(' and ')}. This may be a duplicate. Please don’t order again. Ask the shop to review both references. I can’t tell from these records whether you were charged twice.`,
  },
};

function text(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function reset() {
  document.querySelector('#case-id').textContent = `Case ${selectedCase()}`;
  chat.replaceChildren();
  guidance.hidden = assistant.hidden = true;
  for (const item of guidance.querySelectorAll('details')) item.open = false;
  ask.hidden = false;
  cover.hidden = false;
  evidence.hidden = followUp.hidden = true;
  timeline.replaceChildren();
  orders.replaceChildren();
  reply.textContent = '';
  delete status.dataset.outcome;
  status.textContent = initialStatus;
}

check.addEventListener('click', () => {
  if (!evidence.hidden) return;
  const record = cases[selectedCase()];
  const result = outcome(record);
  for (const { time, label, requestId } of record.events) {
    const row = document.createElement('li');
    row.append(text('span', `+${time} ms`), text('span', label));
    if (requestId) row.append(text('code', requestId));
    timeline.append(row);
  }
  if (record.lookupAvailable) {
    for (const { item, reference } of record.orders) {
      const row = text('li', item);
      row.append(text('code', reference));
      orders.append(row);
    }
  } else {
    orders.append(text('li', 'Lookup unavailable'));
  }
  reply.textContent = responses[result].message(record.orders);
  status.dataset.outcome = result;
  status.textContent = responses[result].label;
  cover.hidden = true;
  evidence.hidden = followUp.hidden = guidance.hidden = assistant.hidden = false;
});

ask.addEventListener('click', () => {
  const id = selectedCase();
  const target = document.createElement('div');
  chat.replaceChildren(target);
  ask.hidden = true;
  mountChat(target, id, cases[id]);
});

choices.addEventListener('change', reset);
choices.disabled = check.disabled = false;
reset();
