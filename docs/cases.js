const approval = { time: 0, label: 'Order approved' };
const interruption = { time: 30, label: 'Answer stopped' };

export const cases = {
  A: {
    events: [
      approval,
      ...[10, 16, 22].map(time => ({ time, label: 'Request delivered', requestId: 'REQ-A' })),
      interruption,
    ],
    lookupAvailable: true,
    orders: [{ reference: 'SHOP-1042', item: 'Desk lamp' }],
  },
  B: {
    events: [approval, interruption],
    lookupAvailable: false,
    orders: null,
  },
  C: {
    events: [approval, interruption],
    lookupAvailable: true,
    orders: [
      { reference: 'SHOP-2081', item: 'Desk lamp' },
      { reference: 'SHOP-2082', item: 'Desk lamp' },
    ],
  },
};

export function outcome({ lookupAvailable, orders }) {
  if (!lookupAvailable || !orders?.length) return 'unknown';
  return new Set(orders.map(order => order.reference)).size === 1 ? 'one' : 'multiple';
}
