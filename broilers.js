// Live broiler batches share pens, daily logs, payments and the offline outbox.
const Broilers=(()=>{
 const fmt=n=>Number(n).toLocaleString('en-NG',{maximumFractionDigits:2});
 const money=n=>'₦'+fmt(n);
 const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
 const line=(k,v)=>`<div class="split"><span>${k}</span><b>${v}</b></div>`;
 const available=()=>pens.filter(p=>p.broiler);
 const name=x=>x.broiler_id?'Broilers · '+x.bird_count+' birds · per '+(x.sale_basis==='kg'?'kg':'bird'):t('t_'+x.type);
 const report=()=>sb.rpc('broiler_plans',{p_farm:farm.id});
 const linked=(rows,id)=>rows.some(x=>(x.row.broiler_id||x.row.flock_id)===id);
 function saleForm(node,batches=null,open=false){
   const list=available().filter(p=>!batches||batches.some(b=>b.id===p.id&&b.live>0));
   if(!list.length)return;
   const box=document.createElement('details');
   box.className='br-panel';box.open=open;
   box.innerHTML=`<summary>Sell live broilers</summary><form>
    <label>Batch<select name="batch">${list.map(p=>`<option value="${p.id}">${esc(p.pen_name)}</option>`).join('')}</select></label>
    <label>Sale date<input type="date" required name="day" value="${today()}" max="${today()}"></label>
    <label>Price basis<select name="basis"><option value="bird">Per bird</option><option value="kg">Per kg of live weight</option></select></label>
    <label>Birds sold<input name="birds" required type="number" min="1" step="1" inputmode="numeric"></label>
    <label>Total live weight (kg) <small></small><input name="weight" type="number" min="0.001" step="0.001" inputmode="decimal"></label>
    <label><span></span><input name="price" type="number" required min="0.01" step="0.01" inputmode="decimal"></label>
    <label>Buyer<input name="buyer" maxlength="180"></label>
    <label>Payment<select name="method"><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="other">Other</option></select></label>
    <label>Received (₦) · leave blank if paid in full<input name="paid" type="number" min="0" step="0.01" inputmode="decimal"></label>
    <strong aria-live="polite"></strong><p role="status"></p><button class="primary">Save sale</button></form>`;
   node.prepend(box);
   const f=box.querySelector('form'),v=f.elements,btn=f.querySelector('button'),msg=f.querySelector('p');
   function update(){
     const p=list.find(x=>x.id===v.batch.value),b=batches?.find(x=>x.id===p.id),kg=v.basis.value==='kg';
     v.day.min=p.date_placed;
     v.birds.max=b?.live??p.starting_birds;
     v.weight.required=kg;v.weight.max=50*(+v.birds.value||p.starting_birds);
     f.querySelector('small').textContent=kg?'required':'optional · needed for FCR';
     f.querySelector('span').textContent='Price per '+v.basis.value+' (₦)';
     const qty=kg?+v.weight.value:+v.birds.value;
     const total=Math.round(Math.round(qty*1000)*Math.round(v.price.value*100)/1000)/100;
     v.paid.max=total;
     f.querySelector('strong').textContent='Total '+money(total)+(b?' · '+b.live+' live at last sync':'');
     return {qty,total};
   }
   f.oninput=()=>{msg.textContent='';update()};update();
   f.onsubmit=async e=>{
     e.preventDefault();if(btn.disabled)return;
     const {qty,total}=update();
     if(!f.reportValidity())return;
     if(v.paid.value!==''&&+v.paid.value<total&&!v.buyer.value.trim()){msg.textContent=localLabel('Enter a buyer for credit sales.','Saka sunan mai saye.');return}
     btn.disabled=true;
     const row={id:crypto.randomUUID(),farm_id:farm.id,sale_date:v.day.value,type:'other',
       broiler_id:v.batch.value,sale_basis:v.basis.value,bird_count:+v.birds.value,
       live_kg:v.weight.value?+v.weight.value:null,quantity:qty,unit_price:+v.price.value,
       buyer:v.buyer.value.trim()||null,created_by:userEmail,payment_method:v.method.value,
       amount_received:v.paid.value===''?total:+v.paid.value,below_price:false};
     const {error,queued}=await saveOrQueue('sale',row,msg);
     if(!node.isConnected)return;
     btn.disabled=false;msg.className=error?'err':'ok';
     if(error){msg.textContent=error.message;return}
     f.reset();update();
     if(queued){msg.textContent=t('savedoffline')+' · Counts update after sync.';return}
     if(tab==='broilers')await view('Sale saved · '+money(total));
     else await Trade.view(true,{saved:row.id});
   };
   return box;
 }
 function unitCost(b,compact=false){
   const f=b.finance;
   if(role!=='owner'||!f)return '';
   const L=localLabel,n=Number(b.live)+Number(b.sold);
   const total=Number(f.expenses)+Number(f.feed_cost);
   const missing=f.unpriced||f.expenses==null||f.feed_cost==null||!Number.isFinite(total);
   const reason=missing?L('Check feed prices','Duba farashin abinci'):n<=0?L('No live or sold birds','Babu kaji masu rai ko da aka sayar'):total<=0?L('No recorded costs','Babu kuɗin da aka rubuta'):'';
   const label=L('Cost per broiler','Kuɗin kowane kajin nama');
   const value=reason||((f.estimated?'≈ ':'')+money(total/n));
   return '<div class="bird-cost">'+line(label,value)+(compact||reason?'':'<small>'+
     money(total)+' ÷ '+fmt(n)+' '+L('live and sold birds · Batch to date, excluding shared costs','masu rai da waɗanda aka sayar · Banda kuɗin gama gari')+'</small>')+'</div>';
 }
 function costSummary(report){
   if(!report||role!=='owner')return '';
   if(report.error)return '<p class="err">'+localLabel('Batch costs unavailable. Retry the report.','Ba a samu kuɗin rukunin kaji ba.')+'</p>';
   const rows=(report.data||[]).filter(b=>b.status==='active'&&b.finance);
   if(!rows.length)return '';
   return `<section class="batch-costs"><h2>${localLabel('Active broilers · Batch to date','Kajin nama · Daga farkon rukuni')}</h2>
     <p class="cost-note">${localLabel('All dates for each active batch, independent of the report dates. Excludes shared costs.','Duk ranakun kowane rukuni, banda kuɗin gama gari.')}</p>
     ${rows.map(b=>'<b>'+esc(b.name)+'</b>'+unitCost(b,true)).join('')}</section>`;
 }
 function finance(b){
   const f=b.finance;if(!f||role!=='owner')return '';
   const cost=Number(f.expenses)+Number(f.feed_cost),net=f.revenue-cost;
   return `<details><summary>Batch finances · ${money(f.revenue)} sales</summary>
    ${line('Sales received',money(f.paid))}${line('Outstanding',money(f.revenue-f.paid))}
    ${line('Feed cost',f.unpriced?'Incomplete':money(f.feed_cost))}${line('Assigned expenses',money(f.expenses))}
    ${f.unpriced?'<p class="err">Some feed has no price. Cost and margin are incomplete.</p>':
      line('Recorded cost',money(cost))+line('Sales less recorded cost',money(net))+
      (b.live?line('Still needed per remaining bird',money(Math.max(0,-net)/b.live)):
      '')}
    <p>${f.estimated&&!f.unpriced?'Some feed uses the current bag price. ':''}Includes consumed feed and expenses assigned to this batch. Excludes unassigned overhead and future costs.</p></details>`;
 }
 function card(b){
   const active=b.status==='active',w=b.weights||[],[day,g]=w[0]||[];
   const [prev,old]=w[1]||[b.placed,b.placement_g];
   const through=[b.last_log,b.last_sale,b.placed].filter(Boolean).sort().pop();
   const age=Math.round(7*b.start_age)+days(active&&b.live?today():through,b.placed);
   const gain=b.sold_kg+(b.live*(g||0)-b.initial*b.placement_g)/1000;
   const valid=b.live?Growth.analyze(b,today()).fcr!=null:b.placement_g&&!b.unweighed&&gain>0&&b.feed>0;

   const peak=Math.max(...w.map(x=>x[1]),1);
   return `<section class="br-card">
    <div class="br-head"><small>${active?'Active':'Closed'} · Placed ${b.placed} · ${age} days old${b.breed?' · '+esc(b.breed):''}</small>
    <h2>${esc(b.name)}</h2></div>
    <div class="br-stats">${[['Live',b.live],['Sold',b.sold],['Deaths',b.dead]].map(([k,n])=>`<div>${k}<b>${fmt(n)}</b></div>`).join('')}</div>
    ${unitCost(b)}
    ${line('Placed',fmt(b.initial))}${line('Mortality',fmt(100*b.dead/b.initial)+'%')}
    ${line('Feed consumed',fmt(b.feed)+' kg')}
    ${line('Average weight'+(day?' · '+day:''),g?fmt(g)+' g':'—')}
    ${old&&(!b.last_sale||prev>b.last_sale)&&days(day,prev)>0?line('Daily gain since '+prev,fmt((g-old)/days(day,prev))+' g'):''}
    ${line('Estimated FCR',valid?(b.feed/gain).toFixed(2):'—')}
    ${Growth.panel(b)}

    ${active&&b.live&&b.last_log!==today()?'<p>Daily record due today</p>':''}
    <details><summary>Growth &amp; feed conversion</summary>
    ${line('Starting weight',b.placement_g?fmt(b.placement_g)+' g':'—')}
    ${line('Recorded live weight sold',fmt(b.sold_kg)+' kg')}
    ${w.map(([d,n])=>`<div>${line(d,fmt(n)+' g')}<meter min="0" max="${peak}" value="${n}"></meter></div>`).join('')}
    <p>FCR divides recorded feed by live weight gained, including sold birds and excluding dead weight. Requires starting weight, weights for every sale and a sample on the latest activity date if birds remain. Missing feed logs affect accuracy.</p></details>
    <details><summary>Recent daily records</summary>
    ${(b.recent||[]).map(([date,feed,water,deaths,note])=>`<p><b>${date}</b> · ${fmt(feed)} kg feed · ${water==null?'—':fmt(water)} L water · ${deaths} deaths${note?' · '+esc(note):''}</p>`).join('')||'<p>No daily records yet.</p>'}</details>
    ${finance(b)}
    ${active?`<div class="br-actions">${b.live?`<button data-log="${b.id}">Daily record</button><button data-sell="${b.id}">Sell birds</button>`:''}
     ${role==='owner'?`<button data-expense="${b.id}">Add expense</button>${!b.live?`<button data-close-batch="${b.id}">Close batch</button>`:''}`:''}</div>`:''}</section>`;
 }

 function create(node){
   const box=document.createElement('details');box.className='br-panel';box.open=!available().length;
   box.innerHTML=`<summary>Start a broiler batch</summary><form>
    <label>Batch / pen name<input name="pen" maxlength="100" required placeholder="Pen B · December"></label>
    <label>Breed (optional)<input name="breed" maxlength="80"></label>
    <label>Birds placed<input type="number" inputmode="numeric" min="1" name="count" required></label>
    <label>Placement date<input type="date" name="day" required max="${today()}" value="${today()}"></label>
    <label>Age on arrival (days)<input type="number" name="age" min="0" max="6999" required value="0"></label>
    <label>Average arrival weight (g) · for FCR<input type="number" name="grams" min="1" max="50000" step="any"></label>
    <p>Check the opening figures before saving. Record chick purchases under Expenses and select this batch.</p>
    <p role="status"></p><button class="primary">Start batch</button></form>`;
   node.prepend(box);
   const form=box.querySelector('form'),m=form.querySelector('[role=status]');
   form.onsubmit=async e=>{
     e.preventDefault();
     const v=Object.fromEntries(new FormData(form)),btn=form.querySelector('button');
     if(btn.disabled)return;
     btn.disabled=true;
     try{
       if(!v.pen.trim()||pens.some(p=>p.pen_name.trim().toLowerCase()===v.pen.trim().toLowerCase()))throw Error('Enter a distinct batch name.');
       const {error}=await sb.from('flocks').insert({farm_id:farm.id,pen_name:v.pen.trim(),starting_birds:+v.count,
         stage:'rearing',broiler:true,date_placed:v.day,breed:v.breed.trim()||null,start_age_weeks:v.age/7,placement_g:+v.grams||null});
       if(error)throw error;
       if(node.isConnected)await refresh(node,'Batch started');
     }catch(err){m.textContent=err.message;m.className='err';btn.disabled=false}
   };
 }
 async function refresh(node,msg){
   try{await loadPens()}catch{node.textContent=msg+'. Reopen Farm Log to refresh your pens.';return}
   if(node.isConnected)await view(msg);
 }
 async function view(message=''){
   const node=$('#v'),offline=!navigator.onLine||offlineSession;
   node.textContent='Loading batches…';
   const result=offline?{}:await report();
   if(!node.isConnected)return;
   const rows=result.data||[];
   const active=rows.filter(b=>b.status==='active');
   const closed=rows.filter(b=>b.status==='closed');
   node.innerHTML=`<div class="br-wrap"><p role="status">${esc(message)}</p>
      <p>${offline?'Offline · Save records and sales here. Reconnect to see verified counts.':result.error?'Batch totals unavailable. Reopen to retry.':'Synced records only · Pending entries are excluded.'}</p>
      <div class="br-tools"></div>
      ${active.length?`<div class="br-grid">${active.map(card).join('')}</div>`:
        offline||result.error?'':`<p>${localLabel('No active broiler batches.','Babu rukunin kajin nama da ake kiwo yanzu.')}</p>`}
      ${closed.length?`<details class="br-panel br-history">
        <summary>${localLabel('Closed batches','Rukunin da aka rufe')} (${closed.length})</summary>
        <div class="br-grid"></div></details>`:''}
      ${offline||result.error?'<button data-log="">Daily record</button>':''}</div>`;
   const historyPanel=node.querySelector('.br-history');
   if(historyPanel)historyPanel.ontoggle=()=>{
     if(historyPanel.open&&!historyPanel.querySelector('.br-card')){
       historyPanel.querySelector('.br-grid').innerHTML=closed.map(card).join('');
     }
   };
   Growth.bind(node,view);
   const tools=node.querySelector('.br-tools');
   const box=saleForm(tools,result.data?active:null,offline);
   if(role==='owner'&&!offline)create(tools);
   node.querySelectorAll('[data-sell]').forEach(el=>el.onclick=()=>{
     if(!box||!available().some(p=>p.id===el.dataset.sell))return refresh(node,'Batches refreshed. Select Sell birds again.');
     box.open=true;const select=box.querySelector('select');select.value=el.dataset.sell;
     select.form.oninput();select.focus();box.scrollIntoView({block:'start'});
   });
   node.querySelectorAll('[data-log]').forEach(el=>el.onclick=()=>{
     try{if(el.dataset.log)localStorage.setItem('lastPen',el.dataset.log)}catch{}
     tab='log';renderApp();
   });
   node.querySelectorAll('[data-expense]').forEach(el=>el.onclick=()=>{expenseId=el.dataset.expense;tab='exp';renderApp()});
   node.querySelectorAll('[data-close-batch]').forEach(el=>el.onclick=async()=>{
     const id=el.dataset.closeBatch;
     if(!confirm('Close this batch permanently? Check all devices have synced and expenses are complete. Only payments can change after closing.'))return;
     el.disabled=true;
     try{
       if(linked(await pending(),id))throw Error('Sync pending records first.');
       if(!node.isConnected)return;
       const {error}=await sb.from('flocks').update({status:'closed'}).eq('id',id).eq('farm_id',farm.id).eq('status','active').select('id').single();
       if(error)throw error;
       if(node.isConnected)await refresh(node,localLabel('Batch moved to Closed batches.','An mayar da rukunin zuwa waɗanda aka rufe.'));
     }catch(e){el.disabled=false;alert(e.message)}
   });
 }
 let expenseId;
 function selectExpense(){
   if(expenseId&&available().some(p=>p.id===expenseId))$('#epn').value=expenseId;
   expenseId=null;
 }
 return {view,report,saleForm,name,available,selectExpense,unitCost,costSummary};
})();
