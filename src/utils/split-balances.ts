export type SplitPerson = { id: string; name: string };
export type SplitItem = { price: number; quantity?: number; friendIds: string[] };

export function calculateShares(
  people: SplitPerson[],
  items: SplitItem[],
  extras: number,
) {
  const shares = new Map(people.map((person) => [person.id, 0]));
  for (const item of items) {
    const ids = [...new Set(item.friendIds)].filter((id) => shares.has(id));
    if (!ids.length) continue;
    const cents = Math.round(item.price * (item.quantity ?? 1) * 100);
    for (const id of ids) {
      shares.set(id, (shares.get(id) ?? 0) + cents / ids.length);
    }
  }

  const subtotal = [...shares.values()].reduce((sum, amount) => sum + amount, 0);
  const extraCents = Math.round(extras * 100);
  const rawShares = people.map((person) => {
    const subtotalShare = shares.get(person.id) ?? 0;
    const exact = subtotalShare + (subtotal ? subtotalShare * extraCents / subtotal : 0);
    return { ...person, exact, cents: Math.floor(exact) };
  });

  // Allocate leftover cents to the largest fractional shares.
  const roundedTotal = rawShares.reduce((sum, share) => sum + share.cents, 0);
  const remainder = Math.round(subtotal) + (subtotal ? extraCents : 0) - roundedTotal;
  const byRemainder = [...rawShares].sort((a, b) => (b.exact - b.cents) - (a.exact - a.cents));
  for (const share of byRemainder.slice(0, Math.max(0, remainder))) share.cents += 1;

  return rawShares.map(({ id, name, cents }) => ({ id, name, cents }));
}
