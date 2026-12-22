-- Broilers remain in the non-laying stage. Existing flocks keep their identity.
alter table public.flocks
 add column broiler boolean not null default false,
 add column placement_g numeric,
 add column batch_version bigint not null default 0,
 add constraint broiler_placement check (not broiler or
   (stage='rearing' and date_placed is not null and start_age_weeks<1000 and
    (placement_g is null or placement_g between 1 and 50000)));
-- Retain the existing revenue channel for compatibility with old clients.
alter table public.sales
 add column broiler_id uuid references public.flocks(id) on delete cascade,
 add column bird_count integer,
 add column live_kg numeric,
 add column sale_basis text,
 add constraint broiler_sale_units check (
  (broiler_id is null and bird_count is null and live_kg is null and sale_basis is null)
  or (broiler_id is not null and type='other' and bird_count is not null and bird_count>0
    and sale_basis is not null and unit_price>0 and unit_price<1000000000
    and (live_kg is null or (live_kg>0 and live_kg<=bird_count*50::numeric))
    and ((sale_basis='bird' and quantity=bird_count) or
         (sale_basis='kg' and live_kg is not null and quantity=live_kg))
    and amount_received is not null and amount_received between 0 and round(quantity*unit_price,2)
    and unit_price=round(unit_price,2) and quantity=round(quantity,3)));
create policy broiler_sale_scope on public.sales as restrictive for select to authenticated using (broiler_id is null or farm_id in (select public.my_farm_ids()));
create index sales_broiler_idx on public.sales(broiler_id,sale_date) where broiler_id is not null;
create index broiler_farms_idx on public.flocks(farm_id,status) where broiler;

create function public.guard_broiler_batch() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.broiler and (new.status<>'active' or new.date_placed>(now() at time zone 'Africa/Lagos')::date or btrim(new.pen_name)='') then
   raise exception 'Enter a batch name and a valid placement date.'; end if;
  return new;
 end if;
 if old.broiler is distinct from new.broiler or (old.broiler and
  (new.id,new.farm_id,new.starting_birds,new.date_placed,new.start_age_weeks,new.placement_g)
  is distinct from (old.id,old.farm_id,old.starting_birds,old.date_placed,old.start_age_weeks,old.placement_g))
 then raise exception 'Batch placement cannot be changed.'; end if;
 if old.broiler and old.status is distinct from new.status then
  if old.status<>'active' or new.status<>'closed' then raise exception 'Invalid batch transition.'; end if;
  if old.starting_birds<>coalesce((select sum(deaths) from public.daily_logs where flock_id=old.id),0)
    +coalesce((select sum(bird_count) from public.sales where broiler_id=old.id),0) then
    raise exception 'Sell or account for all remaining birds before closing.'; end if;
 end if;
 return new;
end $$;
create trigger broiler_batch_guard before insert or update on public.flocks for each row execute function public.guard_broiler_batch();

-- AFTER avoids counting the insert side of a daily upsert. Serialise sales, deaths
-- and closure on the same flock row, including concurrent offline replays.
create function public.guard_broiler_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare
 a jsonb:=case when tg_op='INSERT' then null else to_jsonb(old) end;
 b jsonb:=case when tg_op='DELETE' then null else to_jsonb(new) end;
 r jsonb:=coalesce(b,a); k text:=case when tg_table_name='sales' then 'broiler_id' else 'flock_id' end;
 fid uuid:=(r->>k)::uuid; f public.flocks%rowtype; d date;
begin
 if tg_op='UPDATE' and a->>k is distinct from b->>k and
 (tg_table_name='sales' or exists(select 1 from public.flocks where broiler and id in ((a->>k)::uuid,fid))) then
  raise exception 'Batch cannot be reassigned.'; end if;
 if fid is null then return null; end if;
 select * into f from public.flocks where id=fid;
 if not found and tg_op='DELETE' then return null; end if;
 if (r->>'farm_id' is not null and (r->>'farm_id')::uuid<>f.farm_id) or
  (tg_table_name='sales' and not f.broiler) then raise exception 'Invalid pen for this farm.'; end if;
 if not f.broiler then return null; end if;
 if tg_op='UPDATE' and tg_table_name in ('sales','expenses') and
   (a-'amount_received'-'amount_paid')=(b-'amount_received'-'amount_paid') then return null; end if;
 update public.flocks set batch_version=batch_version+1 where id=fid returning * into f;
 if f.status<>'active' then raise exception 'Batch is closed.';end if;
 d:=coalesce(r->>'sale_date',r->>'log_date',r->>'expense_date',r->>'cost_date')::date;
 if tg_op<>'DELETE' and (d<f.date_placed or d>(now() at time zone 'Africa/Lagos')::date) then
  raise exception 'Date must be between placement and today.';end if;
 if tg_table_name='daily_logs' and tg_op<>'DELETE' then
  if new.eggs_good+new.eggs_cracked+new.eggs_used<>0 or new.avg_weight_g not between 1 and 50000
     or new.feed_kg>=1000000000 or new.water_litres<0 or new.water_litres>=1000000000 then
   raise exception 'Check the broiler daily record.'; end if;
  if new.feed_item_id is not null and not exists(select 1 from public.feed_items where id=new.feed_item_id and farm_id=f.farm_id)
  then raise exception 'Invalid feed item.'; end if;
 end if;
 if f.starting_birds<coalesce((select sum(deaths) from public.daily_logs where flock_id=fid),0)
    +coalesce((select sum(bird_count) from public.sales where broiler_id=fid),0) then
  raise exception 'Sales and deaths exceed the birds in this batch.'; end if;
 return null;
end $$;
create trigger broiler_sale_guard after insert or update or delete on public.sales for each row execute function public.guard_broiler_entry();
create trigger broiler_log_guard after insert or update or delete on public.daily_logs for each row execute function public.guard_broiler_entry();
create trigger broiler_expense_guard after insert or update or delete on public.expenses for each row execute function public.guard_broiler_entry();
create trigger broiler_cost_guard after insert or update or delete on public.costs for each row execute function public.guard_broiler_entry();
revoke all on function public.guard_broiler_entry(),public.guard_broiler_batch() from public,anon,authenticated;

-- A worker can see bird movements, but not batch revenues or costs.
create function public.broiler_batches(p_farm uuid) returns jsonb
language sql stable security definer set search_path='' as $$
with batches as (
 select f.*,fm.feed_price_per_bag/nullif(fm.bag_kg,0) fallback,
   f.farm_id in (select public.my_owner_farm_ids()) as manager
 from public.flocks f join public.farms fm on fm.id=f.farm_id
 where f.broiler and f.farm_id=p_farm and p_farm in (select public.my_farm_ids())
), stats as (
 select f.*,d.*,s.*,c.*,f.starting_birds-d.dead-s.sold alive
 from batches f
 cross join lateral (
  select coalesce(sum(l.deaths),0) dead,coalesce(sum(l.feed_kg),0) feed,
    max(l.log_date) last_log, count(*) logged,
    (select jsonb_agg(jsonb_build_array(z.log_date,z.feed_kg,z.water_litres,z.deaths,z.note) order by z.log_date desc)
     from (select log_date,feed_kg,water_litres,deaths,note from public.daily_logs where flock_id=f.id order by log_date desc limit 7) z) recent,
    coalesce(sum(coalesce(v.posted,0)+(l.feed_kg-coalesce(v.tracked,0))*coalesce(f.fallback,0)),0) feed_cost,
    coalesce(bool_or(l.feed_kg<>coalesce(v.tracked,0)),false) estimated,
    coalesce(bool_or(v.missing or (l.feed_kg<>coalesce(v.tracked,0) and coalesce(f.fallback,0)<=0)),false) unpriced,
    jsonb_agg(jsonb_build_array(l.log_date,l.avg_weight_g) order by l.log_date desc)
      filter(where l.avg_weight_g>0) weights
  from public.daily_logs l left join lateral (
   select sum(-qty_kg*unit_cost) posted,sum(-qty_kg) tracked,bool_or(unit_cost is null or unit_cost<=0) missing
   from public.feed_ledger where farm_id=p_farm and flock_id=f.id and ref_type='daily_log' and ref_id=l.id and tx_type='consumption'
  ) v on true where l.flock_id=f.id
 ) d
 cross join lateral (
  select coalesce(sum(bird_count),0) sold,coalesce(sum(live_kg),0) sold_kg,
  count(*) filter(where live_kg is null) unweighed,
  coalesce(sum(round(quantity*unit_price,2)),0) revenue,coalesce(sum(amount_received),0) paid,
  max(sale_date) last_sale
  from public.sales where broiler_id=f.id and farm_id=p_farm
 ) s
 cross join lateral (
  select coalesce(sum(amount),0) expenses from (
   select amount from public.expenses where farm_id=p_farm and flock_id=f.id and category<>'feed'
   union all select amount from public.costs where flock_id=f.id and type<>'feed'
  ) costs
 ) c
)
select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',pen_name,'status',status,'placed',date_placed,
 'initial',starting_birds,'placement_g',placement_g,'breed',breed,'start_age',start_age_weeks,
 'dead',dead,'live',alive,'sold',sold,'sold_kg',sold_kg,'unweighed',unweighed,'feed',feed,'weights',weights,
 'recent',recent,'last_log',last_log,'last_sale',last_sale,'logged',logged,
 'finance',case when manager then jsonb_build_object('revenue',revenue,'paid',paid,'feed_cost',feed_cost,
 'expenses',expenses,'estimated',estimated,'unpriced',unpriced) end)
 order by status,date_placed desc,id),'[]'::jsonb) from stats
$$;
revoke all on function public.broiler_batches(uuid) from public,anon;
grant execute on function public.broiler_batches(uuid) to authenticated;
