import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const farm="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002",pen="00000000-0000-4000-8000-000000000003"
const run=q=>db.exec(q)
try{
await run(`create role authenticated;create role anon;
create table farms(id uuid primary key,bag_kg numeric,feed_price_per_bag numeric);
create table flocks(id uuid primary key,farm_id uuid,stage text,status text default 'active',pen_name text,starting_birds int,date_placed date,start_age_weeks numeric default 0,breed text);
create table sales(id serial primary key,farm_id uuid,sale_date date default current_date,type text,quantity numeric,unit_price numeric,amount_received numeric);
create table expenses(farm_id uuid,flock_id uuid,category text,expense_date date default current_date,amount numeric);
create table costs(flock_id uuid,type text,amount numeric);
create table daily_logs(id uuid default gen_random_uuid(),flock_id uuid,log_date date default current_date,feed_kg numeric,deaths int,avg_weight_g numeric,water_litres numeric,note text,feed_item_id uuid,eggs_good int default 0,eggs_used int default 0,eggs_cracked int default 0,unique(flock_id,log_date));
create table feed_items(id uuid,farm_id uuid);
create table feed_ledger(farm_id uuid,flock_id uuid,ref_type text,ref_id uuid,tx_type text,qty_kg numeric,unit_cost numeric);
create function my_farm_ids() returns setof uuid language sql as $$ select '${farm}'::uuid $$;
create function my_owner_farm_ids() returns setof uuid language sql as $$ select '${farm}'::uuid $$;
insert into farms values('${farm}',25,10000);`)
await run(fs.readFileSync(new URL('../supabase/migrations/202612220002_broiler_batches.sql',import.meta.url),'utf8'))
await run(fs.readFileSync(new URL('../supabase/migrations/202612220003_broiler_targets.sql',import.meta.url),'utf8'))
const get=async()=> (await db.query(`select broiler_plans('${farm}') b`)).rows[0].b[0]
await run(`insert into flocks(id,farm_id,stage,pen_name,starting_birds,date_placed,broiler,placement_g) values('${pen}','${farm}','rearing','Batch 1',100,current_date-7,true,40);
insert into daily_logs(flock_id,feed_kg,deaths,avg_weight_g) values('${pen}',15,2,250);
insert into expenses(farm_id,flock_id,amount,category) values('${farm}','${pen}',8000,'chicks');
insert into sales(farm_id,type,quantity,unit_price) values('${farm}','eggs',10,3000);`)
const sell=(n,b='bird',q=n,id=farm)=>run(`insert into sales(farm_id,type,quantity,unit_price,amount_received,broiler_id,bird_count,sale_basis,live_kg) values('${id}','other',${q},1000,0,'${pen}',${n},'${b}',${b=='kg'?q:'null'})`)
await assert.rejects(sell(2,'kg',0),/broiler_sale_units/)
await assert.rejects(run(`insert into expenses(farm_id,flock_id,amount,category) values('${other}','${pen}',2000,'chicks')`),/Invalid pen/)
await run(`insert into daily_logs(flock_id,feed_kg,deaths,avg_weight_g) values('${pen}',15,2,250) on conflict(flock_id,log_date) do update set feed_kg=excluded.feed_kg`)
await assert.rejects(run("update flocks set market_target_g=2500"),/broiler_goal_values/)
await assert.rejects(run("update flocks set market_target_g=2500,market_day=current_date-8"),/broiler_goal_values/)
await run("update flocks set market_target_g=2500,market_day=current_date+14,fcr_limit=1.9")
assert.equal((await get()).market_target_g,2500)
assert.equal((await get()).fcr_limit,1.9)
await sell(10);await sell(20,'kg',43.5)
let x=await get()
assert.equal(x.live,68);assert.equal(x.finance.revenue,53500);assert.equal(x.finance.feed_cost,6000);assert.equal(x.finance.expenses,8000)
await run(`insert into feed_ledger select '${farm}',flock_id,'daily_log',id,'consumption',-15,300 from daily_logs`)
assert.equal((await get()).finance.feed_cost,4500)
assert.equal((await get()).recent.length,1)
await assert.rejects(sell(69),/exceed/)
await assert.rejects(sell(1,'bird',1,other),/Invalid pen/)
await assert.rejects(sell(1,'bird',2),/broiler_sale_units/)
await assert.rejects(run('update daily_logs set deaths=71'),/exceed/)
await assert.rejects(run("update flocks set status='closed'"),/remaining/)
await run("delete from sales where sale_basis='kg'")
assert.equal((await get()).live,88)
await sell(88,'kg',120)
await run("update flocks set status='closed';update sales set amount_received=quantity*unit_price where broiler_id is not null")
assert.equal((await get()).live,0)
await assert.rejects(run('update flocks set fcr_limit=2'),/locked/)
await assert.rejects(run('update daily_logs set deaths=1'),/closed/)
await run('create or replace function my_owner_farm_ids() returns setof uuid language sql as $$ select null::uuid where false $$')
assert.equal((await get()).finance,null)
assert.deepEqual((await db.query(`select broiler_plans('${other}') b`)).rows[0].b,[])
console.log('PASS broiler database tests')
} catch(e){console.error(e.message,e.where);process.exitCode=1} finally{await db.close()}
