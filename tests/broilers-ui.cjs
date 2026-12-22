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
 scope='demo:demo';role='owner';userEmail='test@example.invalid';
 pens=[{id:'aa',pen_name:'Pen A',stage:'laying',starting_birds:400},{id:'bb',pen_name:'Batch B',stage:'rearing',starting_birds:100,broiler:true,date_placed:'2025-01-01'}];
 window.data={app_users:{farm_id:'demo',role:'owner'},flocks:pens,sales:[],broiler_batches:[{id:'bb',name:'Batch B',placed:'2025-01-01',status:'active',live:90,dead:2,sold:8,initial:100,placement_g:40,start_age:0,sold_kg:15,feed:270,weights:[[today(),2000]],last_log:today(),finance:{revenue:50000,paid:40000,expenses:12000,feed_cost:13000}}]};
 sb.auth.getUser=async()=>({data:{user:{id:'demo'}}});
 sb.from=sb.rpc=key=>{let rows=data[key]||[],obj=new Proxy({},{get:(_,k)=>k=='then'?res=>res({data:rows,error:null}):(...args)=>{if(k==='insert')rows.push(args[0]);if(k==='lt')rows=[];return obj}});return obj};
});
async function show(t){await p.evaluate(t=>{tab=t;renderApp()},t);await p.waitForTimeout(140);const v=await p.innerText('#v');assert(!v.includes('Could not load this screen'),t);return v}
for(const width of [360,768,1366]){
 await p.setViewportSize({width,height:860});const v=await show('broilers');assert(v.includes('1.41'),v);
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
await show('money');await show('home');await show('dash');
await p.context().setOffline(true);await show('broilers');await sell(false);
assert.equal(await p.evaluate(async()=>(await pending())[0].row.quantity),20);
await p.context().setOffline(false);await p.evaluate(()=>syncQueue());await p.waitForTimeout(400);
assert.equal(await p.evaluate(async()=>(await pending()).length),0);
assert.equal(await p.evaluate(()=>data.sales.length),2);
await show('broilers');await p.locator('.br-panel').first().locator('summary').click();
await fill('pen','Batch C');await fill('count',70);await fill('grams',41);await p.click('form:has([name=pen]) button');
await p.waitForTimeout(160);assert.equal(await p.evaluate(()=>data.flocks.at(-1).placement_g),41);
await p.evaluate(()=>role='worker');const txt=await show('broilers');assert(!txt.includes('Batch finances')&&!txt.includes('Start a broiler'));
assert.deepEqual(errors,[]);console.log('PASS UI, mixed flock, responsive layout, kg sale, offline sale, replay, batch creation and worker permissions')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
