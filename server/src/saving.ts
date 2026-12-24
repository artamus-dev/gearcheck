/** Money put aside for a wish. */
export interface Saving {
  id: number;
  wishId: number;
  date: string;
  centavos: number;
}

const monthOf = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));

/**
 * What to put aside each month so that the money is there before the target month starts.
 * The current month counts, and what is saved in it does not lower the monthly amount: it counts
 * towards `toGo`. Otherwise the amount would drop after each saving and jump back a month later.
 */
export function savingPlan(
  wish: {
    priceCentavos: number;
    startCentavos: number;
    targetDate: string | null;
    savings: Pick<Saving, 'date' | 'centavos'>[];
  },
  today: string,
) {
  const total = (savings: { centavos: number }[]) => savings.reduce((n, s) => n + s.centavos, 0);
  const thisMonth = total(wish.savings.filter((s) => monthOf(s.date) === monthOf(today)));
  const saved = wish.startCentavos + total(wish.savings);
  const left = Math.max(0, wish.priceCentavos - saved);
  const late = left > 0 && wish.targetDate !== null && wish.targetDate < today;
  if (!left || late || wish.targetDate === null)
    return { saved, left, late, months: null, perMonth: null, toGo: null };
  const months = Math.max(1, monthOf(wish.targetDate) - monthOf(today));
  const needed = wish.priceCentavos - (saved - thisMonth);
  // Whole pesos, rounded up so that the last month never comes out short.
  const perMonth = Math.min(needed, Math.ceil(needed / months / 100) * 100);
  return { saved, left, late, months, perMonth, toGo: Math.max(0, perMonth - thisMonth) };
}
