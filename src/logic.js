export function toUSD(amount, currency, fxRates) {
  const rate = fxRates[currency] ?? 1;
  return Number((amount / rate).toFixed(2));
}

export function parseSplit(splitMode, splitValues, members, amount) {
  if (splitMode === 'equal') {
    const each = amount / members.length;
    return Object.fromEntries(members.map((m) => [m, each]));
  }

  const entries = splitValues
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((pair) => pair.split(':'));
  const map = Object.fromEntries(entries.map(([k, v]) => [k.trim(), Number(v)]));

  if (splitMode === 'exact') {
    return map;
  }

  if (splitMode === 'percentage') {
    return Object.fromEntries(
      Object.entries(map).map(([k, v]) => [k, (amount * v) / 100]),
    );
  }

  if (splitMode === 'shares') {
    const totalShares = Object.values(map).reduce((a, b) => a + b, 0);
    return Object.fromEntries(
      Object.entries(map).map(([k, v]) => [k, (amount * v) / totalShares]),
    );
  }

  throw new Error(`Unsupported split mode: ${splitMode}`);
}

export function balancesFromExpenses(expenses, members) {
  const balances = Object.fromEntries(members.map((m) => [m, 0]));
  for (const e of expenses) {
    balances[e.payer] += e.amountUSD;
    for (const [member, owed] of Object.entries(e.shares)) {
      balances[member] -= owed;
    }
  }
  return Object.fromEntries(
    Object.entries(balances).map(([k, v]) => [k, Number(v.toFixed(2))]),
  );
}

export function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];

  for (const [member, bal] of Object.entries(balances)) {
    if (bal > 0.009) creditors.push({ member, bal });
    if (bal < -0.009) debtors.push({ member, bal: -bal });
  }

  creditors.sort((a, b) => b.bal - a.bal);
  debtors.sort((a, b) => b.bal - a.bal);

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = Math.min(d.bal, c.bal);

    settlements.push({ from: d.member, to: c.member, amount: Number(pay.toFixed(2)) });
    d.bal -= pay;
    c.bal -= pay;

    if (d.bal < 0.01) i += 1;
    if (c.bal < 0.01) j += 1;
  }

  return settlements;
}

export function categoryTotals(expenses) {
  return expenses.reduce((acc, e) => {
    acc[e.category] = Number(((acc[e.category] ?? 0) + e.amountUSD).toFixed(2));
    return acc;
  }, {});
}
