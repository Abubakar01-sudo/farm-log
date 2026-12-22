// Run from the app root with Playwright and Chromium. No requests leave this fixture.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||await require('@sparticuz/chromium').executablePath(),args:['--no-sandbox']});
try{
const p=await browser.newPage({serviceWorkers:'block',timezoneId:'Africa/Lagos'});
p.setDefaultTimeout(3000);
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
await p.route('**/*',r=>{
 const u=new URL(r.request().url()),file=u.pathname.slice(1)||'index.html';
 if(u.hostname!='demo.test'||!fs.existsSync(file))return r.abort();
 if(file=='index.html')return r.fulfill({body:fs.readFileSync(file,'utf8').replace('\ninit();','\n'),contentType:'text/html'});
 return r.fulfill({path:file});
});
await p.goto('https://demo.test/');
await p.evaluate(()=>{
 farm={id:'demo',name:'Test',feed_price_per_bag:12500,bag_kg:25,opening_cash:0,opening_eggs:0};
 scope='demo:demo';aiOn=true;role='owner';userEmail='test@example.invalid';
 pens=[{id:'aa',pen_name:'Pen A',stage:'laying',starting_birds:400},{id:'bb',pen_name:'Batch B',stage:'rearing',starting_birds:100,broiler:true,date_placed:'2025-01-01'}];
 window.data={app_users:{farm_id:'demo',role:'owner'},flocks:pens,sales:[],broiler_plans:[{id:'bb',name:'Batch B',placed:'2025-01-01',status:'active',live:90,dead:2,sold:8,initial:100,placement_g:40,start_age:0,sold_kg:15,feed:270,first_log:today(),logged:29,placed:new Date(Date.parse(today())-28*864e5).toISOString().slice(0,10),market_day:new Date(Date.parse(today())+7*864e5).toISOString().slice(0,10),market_target_g:2600,fcr_limit:1.3,weights:[[today(),2000],[new Date(Date.parse(today())-7*864e5).toISOString().slice(0,10),1510]],last_log:today(),finance:{revenue:50000,paid:40000,expenses:12000,feed_cost:13000}}]};
 sb.auth.getUser=async()=>({data:{user:{id:'demo'}}});
 sb.from=sb.rpc=key=>{let rows=data[key]||[],obj=new Proxy({},{get:(_,k)=>k=='then'?res=>res({data:rows,error:null}):(...args)=>{if(k==='insert')rows.push(args[0]);if(k==='update')window.patch=args[0];if(k==='lt')rows=[];return obj}});return obj};
});
async function show(t){await p.evaluate(t=>{tab=t;renderApp()},t);await p.waitForTimeout(140);const v=await p.innerText('#v');assert(!v.includes('Could not load this screen'),t);return v}
for(const width of [360,768,1366]){
 await p.setViewportSize({width,height:860});const v=await show('broilers');assert(v.includes('1.41'),v);
 assert(v.includes('FCR exceeds')&&v.includes('2.49 kg'),v);
 await p.click('.growth summary');await p.fill('[name=target]','2.75');await p.click('[data-goal] button');
 await p.waitForSelector('text=Targets saved');assert.equal(await p.evaluate(()=>window.patch.market_target_g),2750);
 await p.click('[data-sell]');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#v').scrollWidth<=document.querySelector('#v').clientWidth),'overflow '+width);
}
const fill=(n,v)=>p.fill('[name="'+n+'"]',String(v));
async function sell(kg){
 await fill('birds',20);await fill('price',1500);
 if(kg){await p.selectOption('[name=basis]','kg');assert(await p.evaluate(()=>!document.querySelector('[name=weight]').checkValidity()));await fill('weight',43.5)}
 await p.click('.br-panel:has([name=birds]) button');await p.waitForTimeout(150);
}
await sell(true);
assert.equal(await p.evaluate(()=>data.sales[0].amount_received),65250);
assert.equal(await p.evaluate(()=>data.sales[0].bird_count),20);
await p.click('[data-log]');await p.waitForSelector('#aw');assert.equal(await p.inputValue('#pen'),'bb');
await p.selectOption('#pen','aa');assert(await p.isVisible('#eg'));
await show('broilers');await p.click('[data-expense]');await p.waitForSelector('#epn');assert.equal(await p.inputValue('#epn'),'bb');
assert((await show('sales')).includes('per kg'));
await show('farm');assert.equal(await p.locator('[data-lay=bb]').count(),0);
await show('money');assert((await show('home')).includes('FCR exceeds'));await show('dash');
await show('ai');await p.click('[data-ai-q*="broilers"]');
await p.waitForSelector('#ai-list .ai-a:has-text("2.49 kg")');assert((await p.innerText('#ai-list')).includes('Estimated selling date'));
await p.context().setOffline(true);await show('broilers');await sell(false);
assert.equal(await p.evaluate(async()=>(await pending())[0].row.quantity),20);
await p.context().setOffline(false);await p.evaluate(()=>syncQueue());await p.waitForTimeout(400);
assert.equal(await p.evaluate(async()=>(await pending()).length),0);
assert.equal(await p.evaluate(()=>data.sales.length),2);
assert((await p.innerText('#v')).includes('Sale synced.'));
await p.evaluate(()=>{const b=data.broiler_plans[0];b.last_sale=today();b.finance.unpriced=true;b.finance.estimated=true});
await show('broilers');await p.click('.br-card summary:has-text("Batch finances")');
const after=await p.innerText('#v');
assert(!after.includes('Some feed uses')&&!after.includes('FCR exceeds')&&after.includes('after the sale'));
await show('broilers');await p.locator('.br-panel').first().locator('summary').click();
await fill('pen','Batch C');await fill('count',70);await fill('grams',41);await p.click('form:has([name=pen]) button');
await p.waitForTimeout(160);assert.equal(await p.evaluate(()=>data.flocks.at(-1).placement_g),41);
await p.evaluate(()=>role='worker');const txt=await show('broilers');assert(!txt.includes('Batch finances')&&!txt.includes('Start a broiler')&&!(await p.locator('[data-goal]').count()));
assert.deepEqual(errors,[]);console.log('PASS UI, mixed flock, responsive layout, kg sale, offline sale, replay, batch creation and worker permissions')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
