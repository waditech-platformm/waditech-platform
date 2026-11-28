-- =====================================================================
-- WadiTech Academy — 0012 Payment tickets (manual payments)
--
-- Card gateways are not an option, so a paid enrollment becomes a payment TICKET:
--   1. the family enrolls: an order (the ticket) is created with the server-side price (unchanged, 0005);
--   2. they pay by CliQ, bank transfer, cash at the academy or an e-wallet, and submit the method and the
--      transfer reference on the ticket (submit_payment_ticket);
--   3. staff check the money arrived and confirm (admin_confirm_payment_ticket), which activates the
--      enrollment exactly like a verified card payment; or reject with a reason, so the family can resubmit.
-- The family never marks anything paid: only an administrator can.
-- =====================================================================

-- orders: a "manual" provider and the ticket fields -------------------------------------------
alter table public.orders drop constraint orders_provider_check;
alter table public.orders add constraint orders_provider_check check (provider in ('sandbox','hyperpay','manual'));

alter table public.orders
  add column payment_method text check (payment_method in ('cliq','bank_transfer','cash','wallet')),
  add column payer_reference text check (char_length(payer_reference) <= 80),
  add column payer_note text check (char_length(payer_note) <= 500),
  add column submitted_at timestamptz,
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column reviewed_at timestamptz,
  add column review_note text check (char_length(review_note) <= 500);

create index orders_ticket_queue_idx on public.orders(submitted_at) where status = 'pending' and submitted_at is not null;

-- where to pay: one row, edited by admins in /admin/payments ---------------------------------
create table public.payment_settings (
  id boolean primary key default true check (id),
  cliq_enabled boolean not null default true,
  cliq_alias text check (char_length(cliq_alias) <= 60),
  cliq_name text check (char_length(cliq_name) <= 120),
  bank_enabled boolean not null default true,
  bank_name text check (char_length(bank_name) <= 120),
  account_name text check (char_length(account_name) <= 120),
  iban text check (iban is null or iban ~ '^[A-Z]{2}[0-9A-Z]{10,32}$'),
  cash_enabled boolean not null default true,
  cash_note_en text check (char_length(cash_note_en) <= 300),
  cash_note_ar text check (char_length(cash_note_ar) <= 300),
  wallet_enabled boolean not null default true,
  wallet_details_en text check (char_length(wallet_details_en) <= 300),
  wallet_details_ar text check (char_length(wallet_details_ar) <= 300),
  instructions_en text check (char_length(instructions_en) <= 600),
  instructions_ar text check (char_length(instructions_ar) <= 600),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.payment_settings default values;
create trigger payment_settings_updated_at before update on public.payment_settings for each row execute function public.set_updated_at();
create trigger payment_settings_audit after update on public.payment_settings for each row execute function public.audit_row();

alter table public.payment_settings enable row level security;
-- payment instructions are shown to signed-in families on their ticket
create policy payment_settings_read on public.payment_settings for select to authenticated using (true);
create policy payment_settings_admin on public.payment_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- family: submit how they paid ---------------------------------------------------------------
create or replace function public.submit_payment_ticket(p_order uuid, p_method text, p_reference text, p_note text default null)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders; s public.payment_settings; v_ref text := nullif(trim(p_reference), ''); v_note text := nullif(trim(p_note), '');
begin
  select * into o from public.orders where id = p_order and user_id = auth.uid() for update;
  if o.id is null then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  if o.status <> 'pending' then raise exception 'this ticket is already closed' using errcode = '22023'; end if;
  select * into s from public.payment_settings;
  if p_method not in ('cliq','bank_transfer','cash','wallet')
     or (p_method = 'cliq' and not s.cliq_enabled) or (p_method = 'bank_transfer' and not s.bank_enabled)
     or (p_method = 'cash' and not s.cash_enabled) or (p_method = 'wallet' and not s.wallet_enabled) then
    raise exception 'payment method not available' using errcode = '22023';
  end if;
  if p_method <> 'cash' and (v_ref is null or char_length(v_ref) < 3) then
    raise exception 'enter the transfer reference' using errcode = '22023';
  end if;
  update public.orders set provider = 'manual', is_sandbox = false, payment_method = p_method,
         payer_reference = left(v_ref, 80), payer_note = left(v_note, 500),
         submitted_at = now(), review_note = null, reviewed_by = null, reviewed_at = null
   where id = o.id returning * into o;
  -- tell the staff there is a ticket to check (email follows once an email provider is configured)
  insert into public.notifications (user_id, kind, title_en, title_ar, body_en, body_ar, link, email_status)
  select distinct r.user_id, 'payment_ticket',
         'Payment to confirm: ' || o.order_number, 'دفعة بانتظار التأكيد: ' || o.order_number,
         'A family submitted a payment. Check it arrived, then confirm or reject the ticket.',
         'أرسلت عائلة دفعة. تحقق من وصولها، ثم أكّد التذكرة أو ارفضها.',
         '/admin/payments', 'queued'
    from public.user_roles r where r.role in ('admin','super_admin');
  perform public.write_audit('ticket_submitted', 'orders', o.id::text, jsonb_build_object('method', p_method));
  return o;
end $$;
revoke execute on function public.submit_payment_ticket(uuid,text,text,text) from public, anon;
grant execute on function public.submit_payment_ticket(uuid,text,text,text) to authenticated;

-- admin: the money arrived -> paid, enrollment activated ---------------------------------------
create or replace function public.admin_confirm_payment_ticket(p_order uuid, p_note text default null)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if o.id is null then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  if o.status = 'paid' then return o; end if; -- idempotent
  if o.status <> 'pending' then raise exception 'this ticket is already closed' using errcode = '22023'; end if;
  insert into public.payment_transactions(order_id, provider, type, provider_reference, amount, currency, status, result_code, result_description, is_sandbox)
  values (o.id, 'manual', 'payment', o.order_number || ':' || coalesce(o.payer_reference, 'cash'), o.total, o.currency, 'succeeded',
          coalesce(o.payment_method, 'cash'), left(coalesce(nullif(trim(p_note), ''), 'Confirmed by staff'), 300), false)
  on conflict (provider, provider_reference, type) do nothing;
  update public.orders set status = 'paid', paid_at = now(), provider = 'manual', is_sandbox = false,
         payment_method = coalesce(payment_method, 'cash'), reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = left(nullif(trim(p_note), ''), 500)
   where id = o.id returning * into o;
  update public.enrollments set status = case when (select requires_approval from public.courses where id = o.course_id)
         then 'pending_approval'::public.enrollment_status else 'active'::public.enrollment_status end
   where id = o.enrollment_id and status = 'pending_payment';
  if o.discount_code is not null then update public.discount_codes set used_count = used_count + 1 where code = o.discount_code; end if;
  insert into public.notifications (user_id, kind, title_en, title_ar, body_en, body_ar, link, email_status)
  values (o.user_id, 'payment_confirmed', 'Payment confirmed: ' || o.order_number, 'تم تأكيد الدفعة: ' || o.order_number,
          'Your payment was received and the enrollment is confirmed.', 'وصلتنا دفعتك وتم تأكيد التسجيل.',
          '/dashboard/payments', 'queued');
  perform public.write_audit('ticket_confirmed', 'orders', o.id::text, jsonb_build_object('total', o.total, 'method', o.payment_method));
  return o;
end $$;
revoke execute on function public.admin_confirm_payment_ticket(uuid,text) from public, anon;
grant execute on function public.admin_confirm_payment_ticket(uuid,text) to authenticated;

-- admin: payment not found -> back to the family with a reason, they can resubmit ---------------
create or replace function public.admin_reject_payment_ticket(p_order uuid, p_note text)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_note text := nullif(trim(p_note), '');
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if v_note is null then raise exception 'give the family a reason' using errcode = '22023'; end if;
  select * into o from public.orders where id = p_order for update;
  if o.id is null then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  if o.status <> 'pending' or o.submitted_at is null then raise exception 'nothing to reject' using errcode = '22023'; end if;
  update public.orders set submitted_at = null, reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(v_note, 500)
   where id = o.id returning * into o;
  insert into public.notifications (user_id, kind, title_en, title_ar, body_en, body_ar, link, email_status)
  values (o.user_id, 'payment_rejected', 'Payment not confirmed: ' || o.order_number, 'لم يتم تأكيد الدفعة: ' || o.order_number,
          left(v_note, 300), left(v_note, 300), '/checkout/' || o.id, 'queued');
  perform public.write_audit('ticket_rejected', 'orders', o.id::text, jsonb_build_object('note', left(v_note, 200)));
  return o;
end $$;
revoke execute on function public.admin_reject_payment_ticket(uuid,text) from public, anon;
grant execute on function public.admin_reject_payment_ticket(uuid,text) to authenticated;
