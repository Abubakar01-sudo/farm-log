-- Trial dates are inclusive in Lagos. Never reduce an existing extension.
alter table public.farms add column custom_monthly numeric(14,2) check(custom_monthly>0 and custom_monthly<'Infinity'::numeric),
 alter column trial_until set default (((now() at time zone 'Africa/Lagos')::date)+29);
update public.farms set trial_until=(now() at time zone 'Africa/Lagos')::date+29
 where trial_until is null or trial_until<(now() at time zone 'Africa/Lagos')::date+29;

-- Owners retain normal farm edits. Billing fields only change via trusted functions.
create function public.guard_farm_terms() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('anon','authenticated') and
 (new.trial_until,new.custom_monthly,new.min_fee,new.rate_per_bird,new.is_test)
 is distinct from (old.trial_until,old.custom_monthly,old.min_fee,old.rate_per_bird,old.is_test)
 then raise exception 'Billing fields are managed by the administrator'; end if;
 return new;
end $$;
create trigger protect_farm_terms before update on public.farms for each row execute function public.guard_farm_terms();
revoke all on function public.guard_farm_terms() from public,anon,authenticated;

create table public.subscription_orders (
 id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms(id) on delete cascade,
 package text not null, birds bigint not null, monthly numeric not null check(monthly>0),
 months integer not null check(months in(1,3,6,12)), total numeric not null check(total>0),
 starts date, ends date, cancelled boolean not null default false,
 check((starts is null and ends is null) or (starts is not null and ends is not null and ends>=starts))
);
alter table public.subscription_orders enable row level security;
revoke all on public.subscription_orders from public,anon,authenticated;
create unique index subscription_unfinished on public.subscription_orders(farm_id) where not cancelled and ends is null;
create index subscription_dates on public.subscription_orders(farm_id,ends);
alter table public.payments add column subscription_id uuid references public.subscription_orders(id) on delete cascade;
create index payment_subscription on public.payments(subscription_id);
create unique index subscription_pending on public.payments(subscription_id) where status='pending';

create function public.subscription_info(p_farm uuid default null)
returns table(fid uuid,bird_count bigint,package text,monthly numeric,trial_end date,months integer,total numeric,
 paid numeric,pending boolean,starts date,ends date,received numeric,offers jsonb)
language sql stable security definer set search_path='' as $$
 with allowed as (
 select f.id,f.trial_until,f.custom_monthly,
 coalesce((select sum(l.starting_birds) from public.flocks l where l.farm_id=f.id and l.status='active'),0)::bigint n
 from public.farms f where (p_farm is null or f.id=p_farm) and
 (exists(select 1 from public.platform_admins a where a.user_id=auth.uid())
 or exists(select 1 from public.app_users u where u.user_id=auth.uid() and u.farm_id=f.id and u.role='owner'))
 ), quotes as (
 select f.id,f.n,f.trial_until,o.months,o.total,o.starts,o.ends,o.id oid,
 coalesce(o.package,t.label,'Custom') label,coalesce(o.monthly,t.price,f.custom_monthly) price
 from allowed f left join lateral (
 select * from (values(250,'Starter',1500),(500,'Basic',3000),(1000,'Standard',5000),(2000,'Growth',8000),
 (5000,'Professional',15000),(10000,'Commercial',25000),(20000,'Enterprise',40000)) tiers(cap,label,price)
 where cap>=f.n order by cap limit 1) t on true
 left join public.subscription_orders o on o.farm_id=f.id and not o.cancelled
 and (o.ends is null or o.ends>=(now() at time zone 'Africa/Lagos')::date)
 )
 select q.id,q.n,q.label,q.price,q.trial_until,q.months,q.total,
 coalesce((select sum(p.amount) from public.payments p where p.subscription_id=q.oid and p.status='confirmed'),0),
 exists(select 1 from public.payments p where p.subscription_id=q.oid and p.status='pending'),
 q.starts,q.ends,
 coalesce((select sum(p.amount) from public.payments p where p.farm_id=q.id and p.status='confirmed' and p.period=to_char(now() at time zone 'Africa/Lagos','YYYY-MM')),0),
 (select jsonb_agg(jsonb_build_object('months',m,'discount',d,'amount',round(q.price*m*(100-d)/100,2)) order by m)
 from (values(1,0),(3,5),(6,10),(12,15)) durations(m,d))
 from quotes q
$$;

create function public.set_custom_subscription(p_farm uuid,p_price numeric) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.platform_admins where user_id=auth.uid()) then raise exception 'Not allowed'; end if;
 if p_price is null or p_price<=0 or p_price<>round(p_price,2) then raise exception 'Invalid monthly amount'; end if;
 update public.farms set custom_monthly=p_price where id=p_farm and
 (select sum(starting_birds) from public.flocks where farm_id=p_farm and status='active')>20000;
 if not found then raise exception 'Custom pricing is for over 20,000 birds'; end if;
end $$;

-- Receipt confirmation starts one continuous term. Partial receipts remain credited.
create function public.apply_subscription_receipt() returns trigger language plpgsql security definer set search_path='' as $$
declare o public.subscription_orders%rowtype; credit numeric; first_day date;
begin
 if new.subscription_id is null then return new; end if;
 select greatest((now() at time zone 'Africa/Lagos')::date,trial_until+1) into first_day from public.farms where id=new.farm_id for update;
 select * into strict o from public.subscription_orders where id=new.subscription_id and farm_id=new.farm_id for update;
 if o.cancelled or o.ends is not null then raise exception 'Term already closed'; end if;
 select coalesce(sum(amount),0) into credit from public.payments where subscription_id=o.id and status='confirmed';
 if credit>o.total then raise exception 'Payment exceeds remaining amount'; end if;
 if credit=o.total then
   update public.subscription_orders set starts=first_day,ends=(first_day+make_interval(months=>o.months))::date-1 where id=o.id;
 elsif new.status='rejected' and credit=0 then
   update public.subscription_orders set cancelled=true where id=o.id;
 end if;
 return new;
end $$;
revoke all on function public.apply_subscription_receipt() from public,anon,authenticated;
create trigger subscription_receipt after insert or update of status on public.payments for each row execute function public.apply_subscription_receipt();

create function public.submit_subscription(p_farm uuid,p_months integer,p_quote numeric,p_amount numeric,p_reference text,p_method text,p_record boolean,p_request uuid)
returns void language plpgsql security definer set search_path='' as $$
declare q record; due numeric; oid uuid; day_local date:=(now() at time zone 'Africa/Lagos')::date;
begin
 if p_record is null or p_request is null or p_farm is null or
 (p_record and not exists(select 1 from public.platform_admins where user_id=auth.uid())) or
 (not p_record and not exists(select 1 from public.app_users where user_id=auth.uid() and farm_id=p_farm and role='owner'))
 then raise exception 'Not allowed'; end if;
 perform 1 from public.farms where id=p_farm for update;
 select * into strict q from public.subscription_info(p_farm);
 if q.pending or q.ends is not null then raise exception 'Payment pending or term already paid. Refresh billing.'; end if;
 select (x->>'amount')::numeric into due from jsonb_array_elements(q.offers) x where (x->>'months')::int=p_months;
 if due is null or due is distinct from p_quote or (q.months is not null and q.months<>p_months)
 then raise exception 'Refresh the subscription quote'; end if;
 if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) or p_amount>due-q.paid
 or p_method is null or p_method not in ('cash','transfer') or (not p_record and p_method<>'transfer')
 then raise exception 'Check the payment amount and method'; end if;
 select id into oid from public.subscription_orders where farm_id=p_farm and not cancelled and ends is null;
 if oid is null then
  insert into public.subscription_orders(farm_id,package,birds,monthly,months,total)
  values(p_farm,q.package,q.bird_count,q.monthly,p_months,due) returning id into oid;
 end if;
 insert into public.payments(id,subscription_id,farm_id,amount,period,paid_on,method,status,reference)
 values(p_request,oid,p_farm,p_amount,to_char(day_local,'YYYY-MM'),day_local,p_method,
 case when p_record then 'confirmed' else 'pending' end,
 concat(q.package,' / ',p_months,'m / ₦',due,case when nullif(trim(p_reference),'') is not null then ' · '||left(trim(p_reference),160) else '' end));
end $$;
revoke all on function public.subscription_info(uuid),public.set_custom_subscription(uuid,numeric),public.submit_subscription(uuid,integer,numeric,numeric,text,text,boolean,uuid) from public,anon;
grant execute on function public.subscription_info(uuid),public.set_custom_subscription(uuid,numeric),public.submit_subscription(uuid,integer,numeric,numeric,text,text,boolean,uuid) to authenticated;
-- Old clients must refresh before recording receipts without a term.
revoke execute on function public.report_payment(numeric,text),public.admin_record_payment(uuid,numeric,text) from public,anon,authenticated;

-- Prevent an administrator from accidentally consuming a prepaid term with a trial extension.
create function public.check_trial_overlap() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.trial_until is distinct from old.trial_until and exists(
   select 1 from public.subscription_orders o where o.farm_id=old.id and o.ends>=(now() at time zone 'Africa/Lagos')::date
    and new.trial_until>=o.starts
 ) then raise exception 'Trial would overlap paid coverage'; end if;
 return new;
end $$;
revoke all on function public.check_trial_overlap() from public,anon,authenticated;
create trigger check_trial_overlap before update of trial_until on public.farms for each row execute function public.check_trial_overlap();
