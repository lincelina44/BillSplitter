alter table public.saved_splits
  add column if not exists restaurant text,
  add column if not exists receipt_total_cents bigint check (receipt_total_cents >= 0);
