begin;

create table public.razorpay_webhook_events (
  event_id text primary key,
  event_type text not null,
  order_id uuid not null references public.orders(id),
  provider_payment_id text not null,
  provider_refund_id text,
  created_at timestamptz not null default now()
);
create index razorpay_webhook_events_order on public.razorpay_webhook_events (order_id, created_at);
alter table public.razorpay_webhook_events enable row level security;
revoke all on public.razorpay_webhook_events from public, anon, authenticated;
grant select on public.razorpay_webhook_events to service_role;

create table public.refunds (
  provider_refund_id text primary key,
  order_id uuid not null references public.orders(id),
  payment_id uuid not null references public.payments(id),
  amount_paise integer not null check (amount_paise > 0),
  status text not null check (status in ('pending', 'processed', 'failed')),
  created_at timestamptz not null default now()
);
create index refunds_payment on public.refunds (payment_id);
create index refunds_order on public.refunds (order_id);
alter table public.refunds enable row level security;
revoke all on public.refunds from public, anon, authenticated;
grant select on public.refunds to authenticated, service_role;
create policy admin_refunds on public.refunds
  for select to authenticated using ((select public.is_admin()));

create function public.apply_razorpay_webhook(
  p_event_id text, p_event_type text, p_provider_order text, p_payment text, p_amount integer,
  p_refund_id text, p_refund_status text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  matched_order uuid;
  matched_payment public.payments;
  refunded_amount bigint;
begin
  select id into matched_order from public.orders
  where provider_order_id = p_provider_order and payment_method = 'razorpay' for update;
  if not found then return false; end if;

  insert into public.razorpay_webhook_events (event_id, event_type, order_id, provider_payment_id, provider_refund_id)
  values (p_event_id, p_event_type, matched_order, p_payment, p_refund_id)
  on conflict (event_id) do nothing;
  if not found then return false; end if;

  if p_event_type in ('payment.captured', 'order.paid') then
    perform public.capture_commerce_payment(p_provider_order, p_payment, p_amount);
  elsif p_event_type in ('refund.created', 'refund.processed', 'refund.failed') then
    select * into strict matched_payment from public.payments
    where order_id = matched_order and provider_payment_id = p_payment for update;

    if p_amount > matched_payment.amount_paise then raise exception 'refund_amount_mismatch'; end if;
    insert into public.refunds as current_refund (provider_refund_id, order_id, payment_id, amount_paise, status)
    values (p_refund_id, matched_order, matched_payment.id, p_amount, p_refund_status)
    on conflict (provider_refund_id) do update set status = case
      when current_refund.status = 'processed' or excluded.status = 'pending' then current_refund.status
      else excluded.status end
    where current_refund.payment_id = excluded.payment_id and current_refund.amount_paise = excluded.amount_paise;
    if not found then raise exception 'refund_mismatch'; end if;

    select coalesce(sum(amount_paise), 0) into refunded_amount from public.refunds
    where payment_id = matched_payment.id and status = 'processed';
    if refunded_amount > matched_payment.amount_paise then raise exception 'refund_amount_mismatch'; end if;
    if refunded_amount > 0 then
      update public.payments set status = case
        when refunded_amount = matched_payment.amount_paise then 'refunded' else 'partially_refunded' end
      where id = matched_payment.id;
    end if;
    if refunded_amount = matched_payment.amount_paise and not exists (
      select 1 from public.payments where order_id = matched_order and status <> 'refunded'
    ) then
      update public.orders set status = 'cancelled'
      where id = matched_order and status in ('confirmed', 'packed');
    end if;
  elsif p_event_type <> 'payment.failed' then
    raise exception 'unsupported_webhook_event';
  end if;
  return true;
end;
$$;

revoke all on function public.apply_razorpay_webhook(text,text,text,text,integer,text,text) from public, anon, authenticated;
grant execute on function public.apply_razorpay_webhook(text,text,text,text,integer,text,text) to service_role;

commit;
