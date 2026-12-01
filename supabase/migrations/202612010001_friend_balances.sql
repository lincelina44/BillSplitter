begin;

-- Positive amounts are owed to the account owner. Negative amounts are owed by them.
create table public.friend_ledger (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id text not null check (btrim(friend_id) <> ''),
  friend_name text not null check (btrim(friend_name) <> ''),
  operation_id text not null,
  kind text not null check (kind in ('split', 'payment')),
  amount_cents integer not null check (amount_cents <> 0),
  created_at timestamptz not null default now(),
  primary key (user_id, operation_id, friend_id)
);
create index friend_ledger_by_friend on public.friend_ledger (user_id, friend_id);

alter table public.friend_ledger enable row level security;
revoke all on public.friend_ledger from public, anon, authenticated;
grant select on public.friend_ledger to authenticated;
create policy "Read own friend ledger" on public.friend_ledger
  for select to authenticated using ((select auth.uid()) = user_id);

-- Import the previous saved_splits JSON format when that table exists.
do $$
begin
  if to_regclass('public.saved_splits') is not null then
    execute $import$
      insert into public.friend_ledger
        (user_id, friend_id, friend_name, operation_id, kind, amount_cents, created_at)
      select s.user_id, d.value->>'friendId', max(d.value->>'friendName'),
        'legacy:' || s.id, 'split', sum((d.value->>'amountCents')::integer),
        coalesce(s.created_at, now())
      from public.saved_splits s
      cross join lateral jsonb_array_elements(s.debts::jsonb) d
      group by s.user_id, s.id, d.value->>'friendId', s.created_at
      having sum((d.value->>'amountCents')::integer) <> 0
    $import$;
  end if;
end $$;

create function public.get_friend_balances()
returns table (friend_id text, friend_name text, balance_cents bigint)
language sql stable security invoker set search_path = ''
as $$
  select l.friend_id,
    (array_agg(l.friend_name order by l.created_at desc, l.operation_id desc))[1],
    sum(l.amount_cents)
  from public.friend_ledger l
  where l.user_id = (select auth.uid())
  group by l.friend_id
  order by 2, 1;
$$;

create function public.record_friend_activity(
  account_id uuid, request_id text, entry_kind text, entries jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  payment record;
  balance bigint;
begin
  if owner_id is null or owner_id is distinct from account_id then
    raise exception 'Sign in to the account that started this request.';
  end if;
  if request_id is null or length(request_id) not between 1 and 100
    or request_id like 'legacy:%'
    or entry_kind is null or entry_kind not in ('split', 'payment')
    or jsonb_typeof(entries) is distinct from 'array' then
    raise exception 'Invalid balance activity.';
  end if;
  if jsonb_array_length(entries) = 0 then
    raise exception 'Enter at least one amount.';
  end if;

  -- Serialize writes for this account so two payments cannot overdraw a balance.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  if exists (select 1 from public.friend_ledger
             where user_id = owner_id and operation_id = request_id) then
    return;
  end if;

  if entry_kind = 'payment' then
    if jsonb_array_length(entries) <> 1 then
      raise exception 'Record one payment at a time.';
    end if;
    select * into payment from jsonb_to_recordset(entries)
      as e(friend_id text, friend_name text, amount_cents integer);
    select sum(l.amount_cents) into balance from public.friend_ledger l
      where l.user_id = owner_id and l.friend_id = payment.friend_id;
    if balance is null or balance = 0 or payment.amount_cents is null
      or payment.amount_cents = 0 or sign(balance) = sign(payment.amount_cents)
      or abs(payment.amount_cents::bigint) > abs(balance) then
      raise exception 'Payment must reduce the current balance and cannot exceed it.';
    end if;
  end if;

  insert into public.friend_ledger
    (user_id, friend_id, friend_name, operation_id, kind, amount_cents)
  select owner_id, e.friend_id, e.friend_name, request_id, entry_kind, e.amount_cents
  from jsonb_to_recordset(entries) as e(friend_id text, friend_name text, amount_cents integer);
end;
$$;

revoke all on function public.get_friend_balances() from public, anon;
revoke all on function public.record_friend_activity(uuid, text, text, jsonb) from public, anon;
grant execute on function public.get_friend_balances() to authenticated;
grant execute on function public.record_friend_activity(uuid, text, text, jsonb) to authenticated;
notify pgrst, 'reload schema';

commit;
