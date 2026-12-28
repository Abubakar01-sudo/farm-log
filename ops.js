// Farm and feed workspaces. Amounts on supplier bills remain cash records.
const Ops=(()=>{
 const L=(en,ha)=>localLabel(en,ha),fmt=n=>Number(n).toLocaleString('en-NG',{maximumFractionDigits:2}),money=n=>Number.isFinite(n)?'₦'+fmt(n):'—';
 const after=(n,d=today())=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
 const sum=(a,key)=>a.reduce((v,x)=>v+Number(x[key]||0),0);
 const period=async(from,to)=>{
  const r=await costRows('operating_expenses','expense_date,amount,description,category,supplier,amount_paid,estimated','expense_date',from,to,q=>q.eq('farm_id',farm.id));
  if(r.data?.some(x=>x.amount==null))return {error:{message:L('Check missing feed prices.','Duba farashin abinci.')}};
  return r;
 };
 const line=(k,v)=>'<div class="ops-line"><span>'+esc(k)+'</span><b>'+esc(String(v))+'</b></div>';
 const pane=(k,h)=>'<div data-pane="'+k+'">'+h+'</div>';
 function tabs(v,keys,initial){
  const nav=document.createElement('div');nav.className='op-tabs';
  nav.innerHTML=keys.map(([k,en,ha])=>'<button type="button" data-page="'+k+'">'+L(en,ha)+'</button>').join('');
  v.prepend(nav);
  function show(k){
    for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.page===k));
    v.querySelectorAll('[data-pane]').forEach(el=>el.hidden=el.dataset.pane!==k);
  }
  for(const b of nav.children)b.onclick=()=>{show(b.dataset.page);v.scrollTop=0};
  show(initial);
 }
 function hero(key,top,main,sub){
  return '<section class="op-hero"><small>'+icon(key)+esc(top)+'</small><strong>'+esc(main)+'</strong><span>'+esc(sub)+'</span></section>';
 }
 const rank=x=>+x.stock_kg<=0?0:x.is_low||+x.stock_kg<+x.min_stock_kg?1:x.days_left!=null&&+x.days_left<=7?2:3;
 const urgent=(a,b)=>rank(a)-rank(b)||(a.days_left??Infinity)-(b.days_left??Infinity);
 function supply(items,purchases,values,meta,usage){
  const rates=new Map();for(const x of items){const a=usage.filter(r=>r.feed_item_id===x.feed_item_id&&r.tx_type==="consumption"),n=new Set(a.map(r=>r.tx_date)).size;if(n>=5&&sum(a,"qty_kg")<0)rates.set(x.feed_item_id,-sum(a,"qty_kg")/n)}
  purchases.sort((a,b)=>b.purchase_date.localeCompare(a.purchase_date));
  const active=purchases.filter(p=>!p.voided_at),lots=[],vendors=[];
  for(const x of items){
   const list=active.filter(p=>p.feed_item_id===x.feed_item_id);
   let left=Math.max(0,+x.stock_kg);
   const prices=new Map();
   for(const p of list){
    const qty=Math.min(left,+p.qty_kg);left-=qty;
    if(p.expiry_date&&p.expiry_date<=after(30)&&+x.stock_kg>0)lots.push(line(x.name+' · '+(p.batch_no||p.purchase_date),p.expiry_date+' · ≈ '+fmt(qty)+' kg'));
    const k=p.supplier||L('Unnamed supplier','Babu suna');
    if(!prices.has(k))prices.set(k,[]);
    prices.get(k).push(p);
   }
   if(list.length){
    const rows=Array.from(prices).sort((a,b)=>a[1][0].unit_cost_kg-b[1][0].unit_cost_kg);
    vendors.push('<section><h3>'+esc(x.name)+'</h3>'+rows.map(([k,[p,prev]])=>line(k+' · '+p.purchase_date,money(+p.unit_cost_kg)+'/kg'+(prev?' · '+L('was ','a baya ')+money(+prev.unit_cost_kg):''))).join('')+'</section>');
   }
  }
  const detail=x=>{
   const v=values.find(a=>a.feed_item_id===x.feed_item_id),m=meta.find(a=>a.id===x.feed_item_id);
   const rate=rates.get(x.feed_item_id)||(+x.days_left>0?+x.stock_kg/+x.days_left:0);
   const bags=+x.bag_kg>0?Math.ceil(Math.max(0,rate*7-x.stock_kg)/x.bag_kg):0;
   const price=+v?.avg_cost_kg||NaN;
   return '<div class="op-meta">'+(rate>0?line(L('Est. use / day','Kiyasin amfani a rana'),fmt(rate)+' kg')+line(L('Runs out around','Zai ƙare wajen'),after(Math.max(0,Math.floor(x.stock_kg/rate)))):'')+
   (bags&&rate>0?line(L('Top up to 7 days','Cika na kwana 7'),bags+' '+L('bags','buhuna')+' · ≈ '+money(price*bags*x.bag_kg)):'')+
   '<details><summary>'+L('Value & storage','Ƙima da ajiya')+'</summary>'+line(L('Stock value','Ƙimar haja'),v?.value!=null?money(+v.value):'—')+line(L('Average / kg','Matsakaici / kg'),money(price))+line(L('Per bag','Buhu'),money(price*x.bag_kg))+line(L('Supplier','Mai sayarwa'),m?.supplier||'—')+line(L('Store','Ma’aji'),m?.location||'—')+'</details></div>';
  };
  return {detail,lots,vendors,active,rates};
 }
 function inventory(v,{own,items,tot,vl,lg,pu,debts,fxr,tr,info,cards,forms,hist,rep,bought,used}){
  const warn=items.filter(x=>rank(x)<3).length;
  const stock=hero('feed',L('Available feed','Abincin da ya rage'),fmt(tot)+' kg',items.length+' '+L('feed types','nau’in abinci')+' · '+warn+' '+L('need attention','na bukatar dubawa'));
  const list='<div class="stock-grid">'+cards+'</div>';
  if(!own){v.innerHTML=stock+(cards?list:L('Ask your manager to add feed.','A nemi mai kula ya ƙara abinci.'));return}
  const missing=[vl,lg,pu,debts,fxr,tr].some(x=>x.error);
  const ms=today().slice(0,8)+'01';
  const daily=Array.from(info.rates.values()).reduce((a,b)=>a+b,0);
  const covers=items.filter(x=>info.rates.has(x.feed_item_id)).map(x=>Math.max(0,x.stock_kg/info.rates.get(x.feed_item_id)));
  const monthly=info.active.filter(x=>x.purchase_date>=ms&&x.purchase_date<=today());
  const metrics='<div class="op-stats">'+[[L('Stock value','Ƙimar haja'),vl.error||vl.data?.some(x=>x.value==null)?'—':money(sum(vl.data||[],'value'))],[L('Bought this month','An saya a watan nan'),pu.error?'—':fmt(sum(monthly,'qty_kg'))+' kg'],[L('Used this month','An yi amfani a watan nan'),lg.error?'—':fmt(used||0)+' kg'],[L('Est. use / day','Kiyasin rana'),daily>0&&covers.length===items.length?fmt(daily)+' kg':'—']].map(([k,n])=>'<div>'+k+'<b>'+n+'</b></div>').join('')+'</div>';
  const bills=(debts.data||[]).filter(x=>x.amount>x.amount_paid);
  const balances=bills.map(x=>'<div class="op-entry">'+line((x.supplier||x.description||x.expense_date)+' · '+x.expense_date,money(x.amount-x.amount_paid))+'<button class="link" data-settle="'+x.id+'">'+t('markpaid')+'</button></div>').join('');
  const history=(pu.data||[]).map(x=>'<div class="op-entry">'+line(x.feed_items?.name||'—',money(+x.total_cost))+'<small>'+esc([x.purchase_date,fmt(x.qty_kg)+' kg',x.supplier,x.batch_no].filter(Boolean).join(' · '))+'</small>'+(x.voided_at?L('Voided','An soke'):'<button class="link" data-void="'+x.id+'">'+L('Void','Soke')+'</button>')+'</div>').join('');
  const expiry=info.lots.length?'<section><b>'+L('Check expiry within 30 days','Duba ƙarewar wa’adi cikin kwana 30')+'</b><p>'+L('Approximate balances assume oldest purchases are used first. Check physical lots, including any shown as zero.','An ɗauka an fara da tsohuwar haja. A tabbatar da ragowar kowane rukuni.')+'</p>'+info.lots.join('')+'</section>':'';
  v.innerHTML=(missing?'<p class="err">'+L('Some data could not load. Reconnect before making changes.','Wasu bayanai ba su samu ba. Sake haɗawa.')+'</p>':'')+
   pane('stock',stock+metrics+(covers.length?'<p class="op-caption">'+L('Shortest estimated cover','Mafi ƙarancin lokaci')+' · '+fmt(Math.min(...covers))+' '+L('days. Based on feeds with 5+ recorded feeding days in the last 15 days.','kwana. An yi amfani da rikodin aƙalla kwana 5 cikin 15.')+'</p>':'')+expiry+(items.length?list:'<p>'+L('Start by adding a feed item.','Ƙara nau’in abinci.')+'</p>')+'<details class="op-tools"><summary>'+L('Manage feed items & stock','Sarrafa abinci da haja')+'</summary>'+forms+'</details>')+
   pane('buy','<section><h2>'+L('Record a purchase','Rubuta sayayya')+'</h2><p>'+L('Purchases add inventory. Feeding records create feed costs.','Sayayya tana ƙara haja. Kuɗin abinci yana fitowa ne daga rikodin ciyarwa.')+'</p><div id="op-purchase"></div></section>'+(balances?'<section><h2>'+L('Supplier balances','Bashin masu kaya')+'</h2>'+balances+'</section>':'')+'<section><h2>'+L('Purchases','Sayayya')+'</h2>'+history+'</section>')+
   pane('ledger',hist)+pane('analysis',rep+'<h2>'+L('Supplier prices · latest vs previous','Farashin masu kaya · yanzu da baya')+'</h2>'+info.vendors.join(''));
  if(lang==='ha')translate(v);
  const fp=v.querySelector('#fp'),tools=v.querySelector('.op-tools');
  if(fp){const holder=fp.closest('details');v.querySelector('#op-purchase').append(fp);holder.remove()}
  else{tools.open=true;v.querySelector('#fi').closest('details').open=true}
  tabs(v,[['stock','Overview','Taƙaitawa'],['buy','Purchases','Sayayya'],['ledger','History','Tarihi'],['analysis','Reports','Rahoto']],'stock');
  if(items.length){
    const manage=document.createElement('button');manage.className='link';manage.textContent=L('Manage stock','Sarrafa haja')+' ↓';
    manage.onclick=()=>{tools.open=true;tools.scrollIntoView({block:'start'})};
    v.querySelector('.op-hero').append(manage);
  }
  if(!fp)v.querySelector('#op-purchase').append(Object.assign(document.createElement('button'),{textContent:L('Add feed item','Ƙara abinci'),onclick:()=>v.querySelector('[data-page=stock]').click()}));
  v.querySelectorAll('[data-settle]').forEach(b=>b.onclick=async()=>{
   const bill=bills.find(x=>x.id===b.dataset.settle);
   if(!confirm(t('markpaid')+' · '+money(bill.amount-bill.amount_paid)+'?'))return;
   b.disabled=true;
   const r=await sb.from('expenses').update({amount_paid:bill.amount}).eq('farm_id',farm.id).eq('id',bill.id).eq('amount',bill.amount).select('id').single();
   if(r.error){alert(r.error.message);b.disabled=false}else if(v.isConnected)viewFeed();
  });
 }
 function translate(root){
  const labels={'Add feed item':'Ƙara nau’in abinci','+ Add feed item':'+ Ƙara nau’in abinci','Save':'Adana','Feed':'Abinci','Feed name':'Sunan abinci','Date':'Kwanan wata','Quantity':'Adadi','Unit':'Ma’auni','Weight per bag (kg)':'Nauyin buhu (kg)','Price per bag or kg (₦)':'Farashin buhu ko kg (₦)','Supplier':'Mai kaya','Amount paid now (₦, leave empty if fully paid)':'Kuɗin da aka biya (₦, bar shi babu komai idan an biya duka)','Batch number (optional)':'Lambar rukuni','Expiry date (optional)':'Ranar ƙarewa','Notes':'Bayanan kula','Opening stock (once per feed)':'Hajar farko','Adjust stock':'Gyara haja','Edit or hide a feed item':'Gyara ko ɓoye abinci','History':'Tarihi','Reports':'Rahoto','Type':'Nau’i','From':'Daga','To':'Zuwa','Staff':'Ma’aikaci','Show report':'Nuna rahoto','Group by':'Rarraba bisa','Storage location':'Wurin ajiya','Minimum stock (kg)':'Mafi ƙarancin haja (kg)','Poultry type':'Nau’in kaji','Supplier / manufacturer':'Mai kaya / masana’anta','Bags':'Buhuna','Kilograms':'Kilogram','Bag weight (kg)':'Nauyin buhu (kg)','Reason (required)':'Dalili','Quantity (kg)':'Adadi (kg)'};
  for(const el of root.querySelectorAll('label,summary,button,h2,#fp_u option,#fi_u option'))for(const n of el.childNodes)if(n.nodeType===3&&Object.hasOwn(labels,n.textContent.trim()))n.textContent=labels[n.textContent.trim()];
 }
 function calculator(v){
  const form=v.querySelector('#fp')||v.querySelector('form:has([name=qty])');if(!form)return;
  const field=k=>form.querySelector('#fp_'+k)||form.elements.namedItem(({u:'unit',b:'bag',q:'qty',p:'price',a:'paid'})[k]);
  const out=document.createElement('output');out.className='op-preview';out.setAttribute('aria-live','polite');form.querySelector('button.primary').before(out);
  const calc=()=>{
   const bags=field('u').value==='bag',weight=field('b'),q=+field('q').value,price=+field('p').value;
   weight.required=bags;weight.closest('label').hidden=!bags;
   const total=q*price,kg=q*(bags?+weight.value:1),paid=field('a').value===''?total:+field('a').value;
   field('a').setCustomValidity(paid>total?L('Payment exceeds total','An biya fiye da jimilla'):'');
   out.innerHTML=kg>0&&field('p').value!==''?line(L('Quantity','Adadi'),fmt(kg)+' kg · '+money(total/kg)+'/kg')+line(L('Total','Jimilla'),money(total))+line(L('Paid','An biya'),money(paid))+line(L('Outstanding','Sauran kuɗi'),money(total-paid)):'';
  };
  form.addEventListener('input',calc);form.addEventListener('change',calc);form.addEventListener('reset',()=>queueMicrotask(calc));calc();
 }
 function farmStart(v,jump){
  const settings=v.querySelector('#ff'),add=v.querySelector('#pf'),batch=v.querySelector('#br-link');
  const cardRows=Array.from(v.querySelectorAll(':scope>.row'));
  const fields=Array.from(settings.querySelectorAll('label'));
  const groups=[[L('Farm profile','Bayanan gona'),[0]],[L('Feed defaults','Farashin abinci'),[1,2]],[L('Labour','Aiki'),[3]],[L('Opening balances','Kuɗi da ƙwai na farko'),[4,5]]];
  settings.querySelector('h2').remove();
  groups.forEach(([label,idx],i)=>{
   const group=document.createElement('details');group.open=i===0;group.innerHTML='<summary>'+label+'</summary>';
   idx.forEach(n=>group.append(fields[n]));settings.querySelector('#fm').before(group);
  });
  const kinds=[pens.some(x=>!x.broiler&&x.stage!=='rearing')?L('Layers','Kajin ƙwai'):'',pens.some(x=>x.broiler)?L('Broilers','Kajin nama'):'',pens.some(x=>!x.broiler&&x.stage==='rearing')?L('Rearing','Kiwo'):''].filter(Boolean);
  v.innerHTML=pane('overview',hero('farm',kinds.join(' · ')||t('farm'),farm.name,L('Farm overview','Takaitaccen bayani'))+'<div id="farm-totals"></div><div class="ops-links"><button data-open="pens">'+L('Manage pens','Sarrafa gidaje')+'</button><button data-open="staff">'+t('team')+'</button><button data-open="profile">'+L('Edit farm','Gyara gona')+'</button></div><div id="farm-due"></div><button class="link" id="feed-short">'+t('nav_feed')+' →</button>')+
  pane('pens','<div class="ops-links" id="flock-links"><button id="open-pen">'+t('addpen')+'</button></div><div id="add-flock"></div><div class="op-grid" id="op-pens"></div><details class="op-tools"><summary>'+L('Closed pens & batches','Gidajen da aka rufe')+'</summary><div id="farm-archive">…</div></details>')+
  pane('staff','<div id="op-staff"></div>')+pane('profile','<div id="op-profile"></div><button class="link" id="op-place">'+L('Location & weather','Wuri da yanayi')+' →</button>');
  tabs(v,[['overview','Overview','Taƙaitawa'],['pens','Pens & batches','Gidaje'],['staff','Staff','Ma’aikata'],['profile','Settings','Saituna']],jump===true?'staff':jump==='pens'?'pens':'overview');
  $('#op-profile').append(settings);$('#flock-links').append(batch);$('#add-flock').append(add);add.hidden=!!pens.length;
  $('#open-pen').onclick=()=>{add.hidden=!add.hidden;if(!add.hidden)$('#pn').focus()};
  v.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>v.querySelector('[data-page='+b.dataset.open+']').click());
  $('#feed-short').onclick=()=>{tab='feed';renderApp()};
  $('#op-place').onclick=()=>{tab='settings';renderApp();$('#wx-settings')?.scrollIntoView()};
  pens.forEach((p,i)=>{
   const card=document.createElement('section');card.className='op-pen';
   const stage=p.broiler?L('Broilers','Kajin nama'):p.stage==='rearing'?t('stagerear'):t('stagelay');
   card.innerHTML='<small>'+esc(stage)+' · '+ageW(p)+' '+L('weeks','mako')+'</small><h2>'+esc(p.pen_name)+'</h2>'+line(L('Placed','An saka'),fmt(p.starting_birds))+'<div class="op-status"></div><button class="link" data-log>'+t('nav_log')+' →</button>';
   if(!p.broiler){
    const menu=document.createElement('details');menu.innerHTML='<summary>'+L('Manage pen','Sarrafa gida')+'</summary>';
    menu.append(...cardRows[i].querySelectorAll('button'));card.append(menu);
   }else{
    const b=document.createElement('button');b.className='link';b.textContent=L('Manage batches','Sarrafa rukuni');b.onclick=()=>batch.click();card.append(b);
   }
   card.querySelector('[data-log]').onclick=()=>logPen(p.id);$('#op-pens').append(card);
  });
  return loadFarm(v);
 }
 function logPen(id){
  tab='log';renderApp();const el=$('#pen');if(el){el.value=id;el.dispatchEvent(new Event('change'))}
 }
 async function loadFarm(v){
  const id=farm.id;
  const [ws,br,loc,assigned]=await Promise.all([sb.rpc('farm_workspace',{p_farm:id}),pens.some(p=>p.broiler)?Broilers.report():{data:[]},sb.rpc('farm_weather_location',{f:id}),sb.from('pen_responsibilities').select('*').eq('farm_id',id)]);
  if(!v.isConnected||!v.querySelector('#farm-totals')||farm?.id!==id)return;
  const data=ws.data,stats=data?.pens||[],batches=br.data||[],active=stats.filter(x=>x.status==='active');
  const missing=L('Some records unavailable. Reconnect and retry.','Ba a samu wasu bayanai ba.');
  const good=Array.isArray(data?.pens)&&active.length===pens.length;
  const placed=sum(pens,'starting_birds'),dead=sum(active,'deaths'),sold=sum(batches.filter(x=>x.status==='active'),'sold');
  const ok=good&&!br.error&&pens.filter(x=>x.broiler).every(x=>batches.some(b=>b.id===x.id));
  const totals=[[L('Live birds','Masu rai'),ok?fmt(placed-dead-sold):'—'],[L('Placed','An saka'),fmt(placed)],[L('Sold','An sayar'),ok?fmt(sold):'—'],[L('Deaths','Mutuwa'),good?fmt(dead):'—'],[L('Mortality','Mutuwa %'),good&&placed?fmt(100*dead/placed)+'%':'—'],[t('pens'),pens.length],[t('team'),data?.team?.length??'—']];
  v.querySelector('.op-hero span').textContent=[loc.data?.label,data?.created?L('Joined ','An shiga ')+data.created.slice(0,10):''].filter(Boolean).join(' · ')||t('farm');
  $('#farm-totals').innerHTML='<div class="op-stats">'+totals.map(([k,n])=>'<div>'+k+'<b>'+n+'</b></div>').join('')+'</div><small>'+L('Active pens and batches only','Gidajen da ke aiki kawai')+'</small>'+(!ok?'<p class="err">'+missing+'</p>':'');
  const due=active.filter(x=>x.last_day!==today()&&(!x.broiler||batches.find(b=>b.id===x.id)?.live));
  $('#farm-due').innerHTML=good?'<section><h2>'+L('Daily records due','Rikodin yau')+'</h2>'+(due.map(x=>'<button class="link" data-due="'+x.id+'">'+esc(x.pen_name)+' →</button>').join('')||L('All recorded','An rubuta duka'))+'</section>':'';
  v.querySelectorAll('[data-due]').forEach(b=>b.onclick=()=>logPen(b.dataset.due));
  $('#farm-archive').innerHTML=!good?missing:stats.filter(x=>x.status==='closed').map(x=>line(x.pen_name,fmt(x.starting_birds)+' · '+(x.last_day||'—'))).join('')||L('No closed pens','Babu gidan da aka rufe');
  v.querySelectorAll('.op-status').forEach((node,i)=>{
   const p=pens[i],x=active.find(a=>a.id===p.id),b=batches.find(a=>a.id===p.id);
   if(!x||p.broiler&&!b){node.textContent=missing;return}
   const live=b?+b.live:p.starting_birds-x.deaths,lay=!b&&p.stage!=='rearing',eggs=Number(x.eggs_good)+Number(x.eggs_cracked);
   let html=line(L('Live birds','Masu rai'),fmt(live))+line(L('Mortality','Mutuwa'),fmt(100*x.deaths/p.starting_birds)+'%')+line(L('Last record','Rikodi na ƙarshe'),x.last_day||'—');
   if(x.last_day)html+=line(L('Feed on that day','Abincin ranar'),fmt(x.feed_kg)+' kg');
   if(lay&&x.last_day)html+=line(L('Eggs · laying rate','Ƙwai · kaso'),fmt(eggs)+' · '+(live?fmt(100*eggs/live)+'%':'—'));
   if(b){
    const g=Growth.analyze(b,today());
    html+=line(L('Last weight','Nauyi'),b.weights?.length?fmt(b.weights[0][1])+' g':'—')+line('FCR',g.fcr!=null?fmt(g.fcr):'—')+Broilers.unitCost(b,true);
   }else if(!lay)html+=line(L('Last recorded weight','Nauyi'),x.avg_weight_g?fmt(x.avg_weight_g)+' g':'—')+'<small>'+L('Switch stage when laying begins.','Canza mataki idan an fara ƙwai.')+'</small>';
   const costs=x.missing?'—':(x.estimated?'≈ ':'');
   html+='<details><summary>'+L('Last 30 days','Kwanaki 30')+'</summary>'+line(t('feed'),fmt(x.kg)+' kg')+line(t('feedused'),x.missing?'—':costs+money(+x.food));
   if(lay&&x.eggs>0)html+=line(L('Pen costs / crate','Kuɗin gida / kwando'),x.missing?'—':costs+money(30*x.total/x.eggs))+'<small>'+L('Feed and expenses assigned to this pen only.','Abinci da kuɗin wannan gidan kawai.')+'</small>';
   node.innerHTML=html+'</details>';
  });
  return {assigned,data};
 }
 async function staff(box,users,loaded){
  const result=await loaded;if(!result||!box.isConnected)return;
  const {assigned,data}=result;
  box.querySelectorAll('[data-rmu]').forEach(button=>{
   const worker=users.find(x=>x.user_id===button.dataset.rmu);if(!worker)return;
   const row=button.closest('.row'),card=document.createElement('section'),st=data?.team?.find(x=>x.user_id===worker.user_id);
   row.before(card);card.append(row);
   const body=document.createElement('div');card.append(body);
   const draw=()=>{
    const ids=(assigned.data||[]).filter(x=>x.worker_id===worker.user_id).map(x=>x.flock_id);
    const tasks=(data?.tasks||[]).filter(x=>ids.includes(x.id));
    body.innerHTML='<small>'+L('Worker · daily records','Ma’aikaci · rikodi')+'</small>'+line(L('Recorded for today','Na yau'),st?.recorded??'—')+line(L('Last entry','Na ƙarshe'),st?.last_entry?new Date(st.last_entry).toLocaleDateString('en-GB',{timeZone:'Africa/Lagos'}):'—')+
    (assigned.error?L('Assignments unavailable','Ba a samu bayanai ba'):'<details><summary>'+L('Pen responsibilities','Gidajen kula')+' · '+ids.filter(id=>pens.some(p=>p.id===id)).length+'</summary><p>'+L('Assignments organise work. Staff permissions stay the same.','Wannan rabon aiki ne kawai.')+'</p>'+pens.map(p=>'<label class="op-check"><input type="checkbox" value="'+p.id+'" '+(ids.includes(p.id)?'checked':'')+'>'+esc(p.pen_name)+'</label>').join('')+'</details>')+
    tasks.map(x=>line(x.title,x.due)).join('');
    body.querySelectorAll('input').forEach(c=>c.onchange=async()=>{
      const payload={farm_id:farm.id,flock_id:c.value,worker_id:worker.user_id};
      const on=c.checked;body.querySelectorAll('input').forEach(el=>el.disabled=true);
      const table=sb.from('pen_responsibilities');
      const r=await(on?table.insert(payload):table.delete().match(payload));
      if(r.error)alert(r.error.message);
      else if(on)assigned.data.push(payload);
      else assigned.data=assigned.data.filter(x=>x.worker_id!==worker.user_id||x.flock_id!==c.value);
      draw();body.querySelector('details').open=true;
    });
   };draw();
  });
 }
 async function feedPerformance(out,f,to){
  const meter=document.createElement('section');out.prepend(meter);meter.textContent='…';
  const [rows,cost,flocks]=await Promise.all([
    costRows('flock_daily','flock_id,pen_name,feed_kg,live_birds,eggs_good,eggs_cracked','log_date',f,to,q=>q.eq('farm_id',farm.id)),
    costRows('operating_expenses','flock_id,amount,estimated','expense_date',f,to,q=>q.eq('farm_id',farm.id).eq('category','feed')),
    sb.from('flocks').select('id,broiler').eq('farm_id',farm.id)
  ]);
  if(!meter.isConnected)return;
  if(rows.error||cost.error||flocks.error){meter.textContent=L('Incomplete records. Reconnect and retry.','A sake dubawa.');return}
  const html=Array.from(new Set(rows.data.map(x=>x.flock_id))).map(id=>{
    const a=rows.data.filter(x=>x.flock_id===id),b=cost.data.filter(x=>x.flock_id===id);
    const eggs=sum(a,'eggs_good')+sum(a,'eggs_cracked'),days=sum(a,'live_birds'),kg=sum(a,'feed_kg');
    const missing=b.some(x=>x.amount==null)||kg>0&&!b.length,total=missing?NaN:sum(b,'amount');
    const broiler=flocks.data.find(x=>x.id===id)?.broiler;
    return '<h3>'+esc(a[0].pen_name)+'</h3>'+line(L('Feed consumed','An ci'),fmt(kg)+' kg')+line(t('feedused'),money(total))+
      (!broiler&&days>0?line(L('Feed / bird / recorded day','Abinci / kaza / rana'),money(total/days)):'')+
      (eggs>0?line(L('Feed / crate','Abinci / kwando'),money(total*30/eggs)):'')+
      (missing?'<small>'+L('Check missing feed prices.','Duba farashi.')+'</small>':b.some(x=>x.estimated)?'<small>'+L('Includes estimated prices.','Akwai kiyasin farashi.')+'</small>':'');
  }).join('');
  meter.innerHTML='<h2>'+L('Feeding costs by pen','Kuɗin abinci a kowane gida')+'</h2>'+(html||L('No feeding records','Babu rikodi'));
 }

 function trend(keys,used,bought){
  const recent=keys.slice(-12),peak=Math.max(1,...recent.flatMap(k=>[used[k]||0,bought[k]||0]));
  if(!recent.length)return '';
  const bar=(n,c)=>'<i style="height:'+Math.max(0,100*(n||0)/peak)+'%;background:'+c+'"></i>';
  return '<section><h2>'+L('Recent feed movements','Shiga da fita')+'</h2><p>'+L('Green · used / Gold · bought (kg)','Kore · an ci / Rawaya · an saya (kg)')+'</p><div class="op-trend">'+recent.map(k=>'<div title="'+esc(k)+'"><div>'+bar(used[k],'var(--green)')+bar(bought[k],'#d89e27')+'</div><small>'+esc(k.slice(5))+'</small></div>').join('')+'</div></section>';
 }
 return {trend,feedPerformance,period,urgent,supply,inventory,calculator,farmStart,staff};
})();
