CREATE OR REPLACE FUNCTION public.ai_pen_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare f uuid := ai_my_farm(); t0 date := ai_today(); r jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('pen', fl.pen_name, 'stage', case when fl.broiler then 'broiler' else fl.stage end, 'birds_placed', fl.starting_birds,
      'live_birds', case when fl.broiler then fl.starting_birds
          - (select coalesce(sum(l.deaths),0) from public.daily_logs l where l.flock_id=fl.id)
          - (select coalesce(sum(s.bird_count),0) from public.sales s where s.broiler_id=fl.id and s.farm_id=f)
        else coalesce((select d.live_birds from flock_daily d where d.flock_id = fl.id order by d.log_date desc limit 1), fl.starting_birds) end,
      'last_entry_date', (select max(d.log_date) from flock_daily d where d.flock_id = fl.id),
      'broiler_birds_sold', case when fl.broiler then (select coalesce(sum(s.bird_count),0) from public.sales s where s.broiler_id=fl.id and s.farm_id=f) end,
      'broiler_target_g',fl.market_target_g,'planned_sale_date',fl.market_day,
      'latest_average_weight_g',case when fl.broiler then (select l.avg_weight_g from public.daily_logs l where l.flock_id=fl.id and l.avg_weight_g>0 order by log_date desc limit 1) end,
      'last_weighed',case when fl.broiler then (select max(log_date) from public.daily_logs l where l.flock_id=fl.id and l.avg_weight_g>0) end,
      'average_hen_day_pct_last_7_days', case when not fl.broiler then (select round(avg(d.hen_day_pct), 1) from flock_daily d where d.flock_id = fl.id and d.log_date > t0 - 7 and d.hen_day_pct is not null) end,
      'deaths_last_7_days', (select coalesce(sum(d.deaths), 0) from flock_daily d where d.flock_id = fl.id and d.log_date > t0 - 7)) order by fl.pen_name), '[]'::jsonb)
    into r from flocks fl where fl.farm_id = f and fl.status = 'active';
  return jsonb_build_object('today', t0, 'pens', r,
    'total_live_birds', (select coalesce(sum((p ->> 'live_birds')::numeric), 0) from jsonb_array_elements(r) p));
end $function$
;
