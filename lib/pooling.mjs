export function calculatePooling(rows, minimum) {
  const parse = value => {
    if (typeof value === 'string' && value.trim() === '') return null;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 && amount <= 100000000 ? Math.round(amount * 10) : null;
  };
  const goal = parse(minimum);
  const amounts = rows.map(row => parse(row.kilos));
  const total = amounts.reduce((sum, amount) => sum + (amount || 0), 0);
  const valid = goal > 0 && amounts.every((amount, index) => amount !== null || rows[index].kilos === '');
  return {
    total: total / 10,
    goal: valid ? goal / 10 : null,
    remaining: valid ? Math.max(goal - total, 0) / 10 : null,
    ready: valid && total >= goal,
    valid,
  };
}
