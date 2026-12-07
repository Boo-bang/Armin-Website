import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addOrderItem,
  updateOrderQty,
  removeOrderItem,
  computeOrderSummary,
  formatWeightKg,
  validateOrderForm,
} from './orderLogic';

const arminElbow = {
  itemIndex: 0,
  prod: 0,
  cut: 0,
  cutName: 'Elbow',
  name: 'Armin 400g Macaroni',
  cat: 'Armin Brand · 400g Pack',
  unitWeightKg: 0.4,
  weightLabel: '400g',
};

const pahlawanSpaghetti = {
  itemIndex: 3,
  prod: 3,
  cut: 3,
  cutName: 'Spaghetti',
  name: 'Pahlawan 5kg Macaroni',
  cat: 'Pahlawan Brand · 5kg Bulk',
  unitWeightKg: 5,
  weightLabel: '5kg',
};

test('adding identical product + cut increments quantity instead of duplicating rows', () => {
  let items = addOrderItem([], arminElbow);
  items = addOrderItem(items, arminElbow);
  assert.equal(items.length, 1);
  assert.equal(items[0].qty, 2);

  // Different cut creates a distinct line
  items = addOrderItem(items, { ...arminElbow, cut: 1, cutName: 'Penne' });
  assert.equal(items.length, 2);
});

test('updateOrderQty increments, decrements, and removes when qty reaches 0', () => {
  let items = addOrderItem([], arminElbow);
  items = updateOrderQty(items, '0:0', 2);
  assert.equal(items[0].qty, 3);

  items = updateOrderQty(items, '0:0', -1);
  assert.equal(items[0].qty, 2);

  items = updateOrderQty(items, '0:0', -2);
  assert.equal(items.length, 0);
});

test('removeOrderItem deletes target line and computeOrderSummary totals accurately', () => {
  let items = addOrderItem([], arminElbow);
  items = addOrderItem(items, arminElbow);
  items = addOrderItem(items, pahlawanSpaghetti);

  const summary = computeOrderSummary(items);
  assert.deepEqual(summary, {
    distinctLines: 2,
    totalPacks: 3,
    totalWeightKg: 5.8,
  });

  const remaining = removeOrderItem(items, '0:0');
  assert.equal(remaining.length, 1);
  assert.equal(computeOrderSummary(remaining).totalWeightKg, 5);
});

test('formatWeightKg displays grams under 1kg and clean kg values at/above 1kg', () => {
  assert.equal(formatWeightKg(0.4), '400g');
  assert.equal(formatWeightKg(0.8), '800g');
  assert.equal(formatWeightKg(2), '2 kg');
  assert.equal(formatWeightKg(5.8), '5.8 kg');
});

test('validateOrderForm enforces non-empty items and required contact details', () => {
  const validItems = addOrderItem([], arminElbow);

  assert.equal(
    validateOrderForm({ customerName: 'Karim', phone: '+93 700 123 456', address: 'Mazar-i-Sharif' }, []).valid,
    false
  );
  assert.equal(
    validateOrderForm({ customerName: '   ', phone: '+93 700 123 456', address: 'Mazar-i-Sharif' }, validItems).valid,
    false
  );
  assert.equal(
    validateOrderForm({ customerName: 'Karim', phone: '123', address: 'Mazar-i-Sharif' }, validItems).valid,
    false
  );
  assert.equal(
    validateOrderForm({ customerName: 'Karim', phone: '+93 700 123 456', address: '' }, validItems).valid,
    false
  );
  assert.equal(
    validateOrderForm({ customerName: 'Karim Traders', phone: '+93 700 123 456', address: 'Mazar-i-Sharif' }, validItems).valid,
    true
  );
});
