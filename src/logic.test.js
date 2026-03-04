import test from 'node:test';
import assert from 'node:assert/strict';
import { balancesFromExpenses, parseSplit, simplifyDebts, toUSD } from './logic.js';

test('currency conversion works', () => {
  assert.equal(toUSD(92, 'EUR', { EUR: 0.92, USD: 1 }), 100);
});

test('percentage split', () => {
  const shares = parseSplit('percentage', 'Alex:40,Bob:60', ['Alex', 'Bob'], 100);
  assert.equal(shares.Alex, 40);
  assert.equal(shares.Bob, 60);
});

test('simplify debts generates minimal flow', () => {
  const balances = balancesFromExpenses(
    [
      {
        payer: 'Alex',
        amountUSD: 90,
        shares: { Alex: 30, Bob: 30, Chloe: 30 },
      },
    ],
    ['Alex', 'Bob', 'Chloe'],
  );

  assert.deepEqual(balances, { Alex: 60, Bob: -30, Chloe: -30 });
  const settlements = simplifyDebts(balances);
  assert.equal(settlements.length, 2);
  assert.equal(settlements[0].to, 'Alex');
});
