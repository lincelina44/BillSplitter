begin;

-- Receipt history stays in saved_splits. Store payment events separately.
create table public.person_balance_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id text not null,
  debtor_id text not null check (btrim(debtor_id) <> ''),
  creditor_id text not null check (btrim(creditor_id) <> ''),
  kind text not null check (kind in ('split', 'payment')),
  amount_cents integer not null check (amount_cents > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, operation_id, debtor_id, creditor_id),
  check (debtor_id <> creditor_id)
);

alter table public.person_balance_activity enable row level security;
revoke all on public.person_balance_activity from public, anon, authenticated;
grant select on public.person_balance_activity to authenticated;
create policy "Read own person balance activity" on public.person_balance_activity
  for select to authenticated using ((select auth.uid()) = user_id);

-- Import activity entered directly on the previous draft branch.
-- Its legacy: rows already exist in saved_splits.
do $$
begin
  if to_regclass('public.friend_ledger') is not null then
    execute $import$
      insert into public.person_balance_activity
        (user_id, operation_id, debtor_id, creditor_id, kind, amount_cents, created_at)
      select user_id, 'draft:' || operation_id,
        case when (amount_cents > 0) = (kind = 'split') then friend_id else '1' end,
        case when (amount_cents > 0) = (kind = 'split') then '1' else friend_id end,
        kind, abs(amount_cents::bigint), created_at
      from public.friend_ledger
      where operation_id not like 'legacy:%' and friend_id <> '1'
    $import$;
  end if;
end $$;

create function public.get_person_balances()
returns table (debtor_id text, creditor_id text, balance_cents bigint)
language sql stable security invoker set search_path = ''
as $$
  with split_debts as (
    select coalesce(nullif(d.value->>'debtorId', ''), d.value->>'friendId') as debtor,
      coalesce(nullif(d.value->>'creditorId', ''), '1') as creditor,
      (d.value->>'amountCents')::integer as delta
    from public.saved_splits s
    cross join lateral jsonb_array_elements(s.debts::jsonb) d
    where s.user_id = (select auth.uid())
      and nullif(d.value->>'paidAt', '') is null
  ), movements as (
    select debtor, creditor, delta
    from split_debts where delta > 0 and debtor <> creditor
    union all
    select a.debtor_id, a.creditor_id,
      case a.kind when 'payment' then -a.amount_cents else a.amount_cents end
    from public.person_balance_activity a
    where a.user_id = (select auth.uid())
  ), pair_totals as (
    select least(debtor, creditor) as first_id, greatest(debtor, creditor) as second_id,
      sum(case when debtor < creditor then delta else -delta end) as cents
    from movements
    group by 1, 2
  )
  select case when cents > 0 then first_id else second_id end,
    case when cents > 0 then second_id else first_id end,
    abs(cents)
  from pair_totals
  where cents <> 0
  order by 2, 1;
$$;

create function public.record_person_payment(
  account_id uuid, request_id text, from_person text, to_person text, cents integer
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  current_balance bigint;
begin
  if owner_id is null or owner_id is distinct from account_id then
    raise exception 'Sign in to the account that started this request.';
  end if;
  if request_id is null or length(request_id) not between 1 and 100
    or request_id like 'draft:%' or cents is null or cents <= 0
    or from_person is null or to_person is null or from_person = to_person then
    raise exception 'Invalid payment.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  if exists (
    select 1 from public.person_balance_activity a
    where a.user_id = owner_id and a.operation_id = request_id
  ) then
    if exists (
      select 1 from public.person_balance_activity a
      where a.user_id = owner_id and a.operation_id = request_id and a.kind = 'payment'
        and a.debtor_id = from_person and a.creditor_id = to_person
        and a.amount_cents = cents
    ) then
      return;
    end if;
    raise exception 'This payment request was already used.';
  end if;

  select b.balance_cents into current_balance
  from public.get_person_balances() b
  where b.debtor_id = from_person and b.creditor_id = to_person;

  if current_balance is null or cents > current_balance then
    raise exception 'Payment cannot exceed the current balance.';
  end if;

  insert into public.person_balance_activity
    (user_id, operation_id, debtor_id, creditor_id, kind, amount_cents)
  values (owner_id, request_id, from_person, to_person, 'payment', cents);
end;
$$;

revoke all on function public.get_person_balances() from public, anon;
revoke all on function public.record_person_payment(uuid, text, text, text, integer) from public, anon;
grant execute on function public.get_person_balances() to authenticated;
grant execute on function public.record_person_payment(uuid, text, text, text, integer) to authenticated;
notify pgrst, 'reload schema';

commit;
