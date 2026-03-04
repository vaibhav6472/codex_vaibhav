import {
  balancesFromExpenses,
  categoryTotals,
  parseSplit,
  simplifyDebts,
  toUSD,
} from './logic.js';

const state = {
  groupName: 'Apartment',
  members: ['Alex', 'Bob', 'Chloe'],
  expenses: [],
  recurring: [],
  budgets: { Food: 400, Rent: 1200, Travel: 500, Utilities: 300, Entertainment: 250, Other: 200 },
  fxRates: { USD: 1, EUR: 0.92, INR: 83.2, GBP: 0.79 },
};

const el = (id) => document.getElementById(id);
const today = new Date().toISOString().slice(0, 10);
el('expense-date').value = today;

function save() {
  localStorage.setItem('splitwisePremiumClone', JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem('splitwisePremiumClone');
  if (!raw) return;
  Object.assign(state, JSON.parse(raw));
}

function renderMembers() {
  el('members').innerHTML = state.members.map((m) => `<li>${m}</li>`).join('');
  const options = state.members.map((m) => `<option>${m}</option>`).join('');
  el('expense-payer').innerHTML = options;
}

function renderCurrencies() {
  el('expense-currency').innerHTML = Object.keys(state.fxRates)
    .map((c) => `<option>${c}</option>`)
    .join('');

  el('fx-inputs').innerHTML = Object.entries(state.fxRates)
    .map(
      ([code, rate]) =>
        `<label>${code}<input data-fx="${code}" type="number" step="0.0001" value="${rate}" /></label>`,
    )
    .join('');

  document.querySelectorAll('[data-fx]').forEach((node) => {
    node.addEventListener('change', (e) => {
      const code = e.target.dataset.fx;
      state.fxRates[code] = Number(e.target.value);
      save();
      render();
    });
  });
}

function renderBudgets() {
  el('budget-inputs').innerHTML = Object.entries(state.budgets)
    .map(
      ([cat, amt]) =>
        `<label>${cat} budget (USD)<input data-budget="${cat}" type="number" step="0.01" value="${amt}" /></label>`,
    )
    .join('');

  document.querySelectorAll('[data-budget]').forEach((node) => {
    node.addEventListener('change', (e) => {
      const cat = e.target.dataset.budget;
      state.budgets[cat] = Number(e.target.value);
      save();
      render();
    });
  });
}

function filteredExpenses() {
  const term = el('search').value.toLowerCase().trim();
  if (!term) return state.expenses;
  return state.expenses.filter((x) =>
    [x.description, x.category, x.payer, ...Object.keys(x.shares)].join(' ').toLowerCase().includes(term),
  );
}

function renderExpenses() {
  el('expenses').innerHTML = filteredExpenses()
    .map(
      (e) => `<tr>
        <td>${e.date}</td>
        <td>${e.description}</td>
        <td>${e.payer}</td>
        <td>${e.amountUSD.toFixed(2)}</td>
        <td>${e.category}</td>
        <td>${e.splitMode}</td>
      </tr>`,
    )
    .join('');
}

function renderBalances() {
  const balances = balancesFromExpenses(state.expenses, state.members);
  const settlements = simplifyDebts(balances);
  el('balances').innerHTML = Object.entries(balances)
    .map(([m, b]) => `<p><strong>${m}</strong>: ${b.toFixed(2)} USD</p>`)
    .join('');

  el('settlements').innerHTML = settlements
    .map((s) => `<li>${s.from} pays ${s.to} <strong>${s.amount.toFixed(2)} USD</strong></li>`)
    .join('');
}

function renderInsights() {
  const totals = categoryTotals(state.expenses);
  el('insights').innerHTML = Object.entries(totals)
    .map(([cat, spent]) => {
      const budget = state.budgets[cat] ?? 0;
      const over = spent > budget;
      return `<p>${cat}: ${spent.toFixed(2)} / ${budget.toFixed(2)} USD ${
        over ? '<span class="badge-warn">Over budget</span>' : ''
      }</p>`;
    })
    .join('');
}

function render() {
  renderMembers();
  renderCurrencies();
  renderBudgets();
  renderExpenses();
  renderBalances();
  renderInsights();
}

function addExpense(fromRecurring = null) {
  const description = fromRecurring?.description ?? el('expense-description').value.trim();
  const amount = Number(fromRecurring?.amount ?? el('expense-amount').value);
  const payer = fromRecurring?.payer ?? el('expense-payer').value;
  const currency = fromRecurring?.currency ?? el('expense-currency').value;
  const category = fromRecurring?.category ?? el('expense-category').value;
  const splitMode = fromRecurring?.splitMode ?? el('split-mode').value;
  const splitValues = fromRecurring?.splitValues ?? el('split-values').value;
  const date = fromRecurring?.date ?? el('expense-date').value;

  if (!description || !amount || !payer || !date) return;

  const amountUSD = toUSD(amount, currency, state.fxRates);
  const shares = parseSplit(splitMode, splitValues, state.members, amountUSD);

  state.expenses.push({ description, amount, amountUSD, payer, currency, category, splitMode, shares, date });

  const rule = el('repeat-rule').value;
  if (!fromRecurring && rule !== 'none') {
    state.recurring.push({ description, amount, payer, currency, category, splitMode, splitValues, rule });
  }

  save();
  render();
}

function runRecurring() {
  const now = new Date();
  for (const r of state.recurring) {
    const clone = { ...r, date: now.toISOString().slice(0, 10) };
    addExpense(clone);
  }
}

function exportCsv() {
  const rows = [
    ['date', 'description', 'payer', 'amount', 'currency', 'amountUSD', 'category', 'splitMode'],
    ...state.expenses.map((e) => [
      e.date,
      e.description,
      e.payer,
      e.amount,
      e.currency,
      e.amountUSD,
      e.category,
      e.splitMode,
    ]),
  ];
  const csv = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${state.groupName.replace(/\s+/g, '_')}_expenses.csv`;
  a.click();
}

el('create-group').addEventListener('click', () => {
  state.groupName = el('group-name').value.trim() || 'Untitled';
  state.members = [];
  state.expenses = [];
  state.recurring = [];
  save();
  render();
});

el('add-member').addEventListener('click', () => {
  const name = el('member-name').value.trim();
  if (!name || state.members.includes(name)) return;
  state.members.push(name);
  save();
  render();
});

el('add-expense').addEventListener('click', () => addExpense());
el('search').addEventListener('input', renderExpenses);
el('run-recurring').addEventListener('click', runRecurring);
el('export-csv').addEventListener('click', exportCsv);

load();
render();
