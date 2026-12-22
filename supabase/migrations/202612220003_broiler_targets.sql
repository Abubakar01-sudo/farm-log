-- Optional manager-defined goals. Existing flock RLS restricts writes to owners.
alter table public.flocks
 add column market_target_g integer,
 add column market_day date,
 add column fcr_limit numeric,
 add constraint broiler_goal_values check (
   (market_target_g is null and market_day is null and fcr_limit is null)
   or (broiler and market_target_g is not null and market_target_g between 1 and 50000
       and market_day is not null and market_day>=date_placed and market_day<=date_placed+730
       and (fcr_limit is null or fcr_limit between 0.01 and 100)));
create function public.guard_broiler_goals() returns trigger language plpgsql set search_path='' as $$
begin
 if (old.market_target_g,old.market_day,old.fcr_limit) is distinct from
    (new.market_target_g,new.market_day,new.fcr_limit) and (old.status<>'active' or new.status<>'active')
 then raise exception 'Targets are locked on closed batches.'; end if;
 return new;
end $$;
revoke all on function public.guard_broiler_goals() from public,anon,authenticated;
create trigger broiler_goals_guard before update of market_target_g,market_day,fcr_limit
on public.flocks for each row execute function public.guard_broiler_goals();

-- Keep the old endpoint compatible with installed clients during the rollout.
create function public.broiler_plans(p_farm uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(b.item||jsonb_build_object(
   'first_log',(select min(l.log_date) from public.daily_logs l where l.flock_id=f.id),
   'market_target_g',f.market_target_g,'market_day',f.market_day,'fcr_limit',f.fcr_limit)
   order by b.seq),'[]'::jsonb)
 from jsonb_array_elements(public.broiler_batches(p_farm)) with ordinality b(item,seq)
 join public.flocks f on f.id=(b.item->>'id')::uuid
 where f.farm_id=p_farm and f.broiler
$$;
revoke all on function public.broiler_plans(uuid) from public,anon;
grant execute on function public.broiler_plans(uuid) to authenticated;
