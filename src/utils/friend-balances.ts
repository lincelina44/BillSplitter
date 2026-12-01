import { supabase } from "../../lib/supabase";

export type FriendAmount = {
  friend_id: string;
  friend_name: string;
  amount_cents: number;
};

export type FriendBalance = Omit<FriendAmount, "amount_cents"> & {
  balance_cents: number;
};

export function formatMoney(cents: number) {
  return `$${(Math.abs(cents) / 100).toFixed(2)}`;
}

export function parsePaymentCents(input: string) {
  const match = /^(\d*)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return 0;

  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= 2147483647 ? cents : 0;
}

export function newOperationId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export async function getFriendBalances(): Promise<FriendBalance[]> {
  const { data, error } = await supabase.rpc("get_friend_balances");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function recordFriendActivity(
  accountId: string,
  requestId: string,
  kind: "split" | "payment",
  entries: FriendAmount[],
) {
  const { error } = await supabase.rpc("record_friend_activity", {
    account_id: accountId,
    request_id: requestId,
    entry_kind: kind,
    entries,
  });

  if (error) throw new Error(error.message);
}
