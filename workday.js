// Daily entry and financial reports share the existing navigation and offline outbox.
const Workday=(()=>{
 const L=(en,ha)=>localLabel(en,ha);
 const num=n=>Number(n||0).toLocaleString('en-NG',{maximumFractionDigits:2});
 const shift=(s,n)=>new Date(Date.parse(s)+86400000*n).toISOString().slice(0,10);
 const sum=(a,k)=>a.reduce((n,r)=>n+Number(r[k]||0),0);
 function pages(v,groups,first){
  const nav=document.createElement('div');nav.className='op-tabs wd-nav noprint';
  const show=k=>{
   for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.unit===k));
   for(const el of v.querySelectorAll('[data-sheet]'))el.hidden=el.dataset.sheet!==k;
  };
  for(const [k,en,ha] of groups){
   const b=document.createElement('button');b.type='button';b.dataset.unit=k;b.textContent=L(en,ha);b.onclick=()=>show(k);nav.append(b);
  }
  v.prepend(nav);show(first);return show;
 }
 function daily(refresh,warn){
  const v=$('#v'),form=$('#f'),get=k=>form.querySelector('#'+k),pen=get('pen'),dt=get('dt'),msg=get('msg'),save=form.querySelector('.primary');
  const offline=()=>offlineSession||!navigator.onLine;
  const drafts=new Map(),items=feedChoices.map(x=>({...x})),day=today();
  let key='',edit=null,existing=null,seq=0,records=[],queued=[],birds=null,prevWeight=null,loading=false,locked=false,unknown=false;
  const flock=()=>pens.find(p=>p.id===pen.value);
  const selected=()=>items.find(x=>x.feed_item_id===get('fdi')?.value)||(!get('fdi')?items[0]:null);
  form.dataset.sheet='entry';
  form.insertAdjacentHTML('beforebegin','<div id="wd-progress" data-sheet="entry"></div>');
  form.insertAdjacentHTML('afterend','<div data-sheet="progress" id="wd-list"></div><div data-sheet="history" id="wd-history"></div><div data-sheet="performance" id="wd-performance"></div>');
  const show=pages(v,[['entry','Record','Rubuta'],['progress','Progress','Ci gaba'],['history','History','Tarihi'],['performance','Performance','Sakamako']],'entry');
  const progress=$('#wd-progress'),list=$('#wd-list'),history=$('#wd-history'),perf=$('#wd-performance');
  dt.closest('label').after(Object.assign(document.createElement('div'),{id:'wd-status'}));
  get('eg').closest('label').insertAdjacentHTML('beforebegin','<label>'+L('Full crates · optional','Cikakkun kwanduna')+'<input id="wd-cr" type="number" inputmode="numeric" min="0" placeholder="0"></label>');
  get('eg').closest('label').firstChild.textContent=L('Eggs collected · loose or total','Ƙwai da aka tattara');
  get('fd').step='any';
  get('fd').closest('label').insertAdjacentHTML('beforebegin','<label>'+L('Feed unit','Ma’aunin abinci')+'<select id="wd-unit"><option value="kg">kg</option><option value="bag">'+L('Bags','Buhuna')+'</option></select></label>');
  get('fd').closest('label').insertAdjacentHTML('afterend','<div class="wd-info" id="wd-stock"></div>');
  msg.insertAdjacentHTML('beforebegin','<div class="wd-info" id="wd-preview" aria-live="polite"></div>');
  save.insertAdjacentHTML('afterend','<button type="submit" id="wd-next">'+L('Save & next pen','Adana ka ci gaba')+' →</button>');
  const next=get('wd-next'),status=get('wd-status');
  const entryFields=[...form.children].slice([...form.children].indexOf(status)+1).filter(el=>el!==msg);
  const crateInput=get('wd-cr');
  crateInput.addEventListener('input',()=>{get('eg').closest('label').firstChild.textContent=+crateInput.value?L('Extra loose eggs','Sauran ƙwai'):L('Eggs collected · loose or total','Ƙwai da aka tattara')});
  const ids=['eg','ek','eu','wd-cr','aw','mn','fd','wl','dd','wd-unit','fdi'].filter(k=>get(k));
  const eggs=()=>30*Number(get('wd-cr').value)+Number(get('eg').value);
  const weight=()=>Number(selected()?.bag_kg||farm.bag_kg);
  const kg=()=>Number(get('fd').value)*(get('wd-unit').value==='bag'?weight():1);
  function feedback(s,bad=false){msg.textContent=s;msg.className=bad?'err':'ok'}
  function preview(){
   const p=flock(),rear=p.stage==='rearing',n=birds??Number(p.starting_birds),dead=Number(get('dd').value);
   const bag=get('wd-unit').value==='bag',item=selected();
   get('wd-unit').options[1].disabled=!(weight()>0);
   get('fd').closest('label').firstChild.textContent=bag?L('Bags used','Buhunan da aka yi amfani da su'):t('feed');
   get('eg').required=!rear&&!Number(get('wd-cr').value);
   if(get('fdi'))get('fdi').required=Number(get('fd').value)>0;
   const stock=[item?.name,bag&&num(weight())+' kg / '+L('bag','buhu'),Number.isFinite(kg())&&num(kg())+' kg '+L('used','an ci')];
   if(item?.stock_kg!=null)stock.push(num(item.stock_kg)+' kg '+(offline()?L('last synced','na baya'):L('in stock','a ajiya')));
   if(item?.stock_kg!=null&&kg()>Number(item.stock_kg)+(edit?.feed_item_id===item.feed_item_id?Number(edit.feed_kg):0))stock.push(L('Check available stock','Duba haja'));
   get('wd-stock').textContent=stock.filter(Boolean).join(' · ');
   const stats=[n>=0?(birds==null?L('Placed','An sanya'):L('Live before entry','Masu rai'))+' '+num(n):''];
   if(!rear&&n>0)stats.push(L('Laying rate','Yawan ƙwai')+' '+num(100*eggs()/n)+'%',num(eggs()-Number(get('ek').value))+' '+L('unbroken','masu kyau'));
   if(rear&&prevWeight&&get('aw').value)stats.push(L('Weight change','Sauyin nauyi')+' '+num(+get('aw').value-prevWeight.avg_weight_g)+' g '+L('since','tun')+' '+prevWeight.log_date);
   if(dead>0&&n>0)stats.push(L('Deaths','Mutuwa')+' '+num(dead*100/n)+'%');
   const high=dead>0&&dead>=n*.01;
   if(high)stats.push(L('Check mortality before saving','Duba mutuwa kafin adanawa'));
   get('wd-preview').className='wd-info'+(high?' wd-risk':'');get('wd-preview').textContent=stats.join(' · ');
   refresh();warn();
  }
  function buttons(){
   if(locked)form.dataset.saving="1";else delete form.dataset.saving;
   if(drafts.size)form.dataset.drafts="1";else delete form.dataset.drafts;
   for(const el of entryFields)el.classList.toggle('wd-held',!!(existing&&!edit));
   save.disabled=next.disabled=locked||loading||!!(existing&&!edit);
   next.hidden=!!edit||pens.length<2;
   save.textContent=edit?L('Update record','Sabunta rikodi'):t('save');
  }
  function reset(){
   for(const id of ids){const el=get(id);if(el.tagName==='SELECT')el.selectedIndex=0;else el.value=el.defaultValue}
   get('eg').closest('label').firstChild.textContent=L('Eggs collected · loose or total','Ƙwai da aka tattara');
   get('lay').querySelector('details').open=false;edit=null;existing=null;status.replaceChildren();feedback('');
  }
  function begin(r){
   if(!r||r.pending)return;if(offline()){feedback(L('Reconnect to edit a saved record.','Haɗa intanet.'),true);return}
   if(dailyRecordEdited(form)&&!confirm(L('Replace this draft with the saved record?','A maye gurbin wannan da rikodin da aka adana?')))return;
   reset();existing=edit=r;
   const vals={eg:+r.eggs_good+ +r.eggs_cracked,ek:r.eggs_cracked,eu:r.eggs_used,dd:r.deaths,aw:r.avg_weight_g,mn:r.note,fd:r.feed_kg,wl:r.water_litres,fdi:r.feed_item_id};
   for(const [k,x] of Object.entries(vals))if(get(k))get(k).value=x??'';
   get('lay').querySelector('details').open=!!(+r.eggs_cracked||+r.eggs_used);
   status.textContent=L('Editing saved record · ','Ana gyarawa · ')+dt.value;
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=L('Cancel edit','Soke');cancel.onclick=()=>{reset();drafts.delete(key);load()};status.append(cancel);
   buttons();preview();
  }
  function jump(id,d){
   if(locked)return;
   pen.value=id;dt.value=d;pen.dispatchEvent(new Event('change'));dt.dispatchEvent(new Event('change'));show('entry');v.scrollTop=0;
  }
  function draw(){
   const eligible=pens.filter(p=>!p.date_placed||p.date_placed<=dt.value);
   const match=p=>records.find(r=>r.flock_id===p.id&&r.log_date===dt.value);
   const count=eligible.filter(p=>match(p)&&!match(p).pending).length;
   const caption=unknown?L('Sync required','Ana buƙatar intanet'):count+' / '+eligible.length+' '+L('pens recorded','an rubuta');
   progress.innerHTML='<button type="button" class="wd-progress"><span>'+esc(caption)+' ↗</span><progress max="'+(eligible.length||1)+'" value="'+count+'"></progress></button>';
   progress.firstChild.onclick=()=>show('progress');
   list.innerHTML='<section><h2>'+dt.value+' · '+esc(caption)+'</h2></section>';
   for(const p of eligible){
    const b=document.createElement('button'),r=match(p);b.className='wd-row';b.textContent=p.pen_name+' · '+(r?.pending?L('Queued','Ana jira'):r?L('Recorded ✓','An adana ✓'):unknown?'—':L('Pending →','Ba a yi ba →'));
    b.onclick=()=>jump(p.id,dt.value);list.firstChild.append(b);
   }
   existing=match(flock());status.replaceChildren();
   if(existing){
    status.textContent=existing.pending?L('Pending sync. Review in Pending records.','Ana jiran haɗawa.'):L('Already recorded','An riga an adana')+' · '+num(existing.feed_kg)+' kg · '+num(existing.deaths)+' '+L('deaths','mutuwa');
    if(!existing.pending){
     status.textContent+=(flock().stage==='rearing'?(existing.avg_weight_g?' · '+num(existing.avg_weight_g)+' g':''):' · '+num(existing.eggs_good)+' '+L('good eggs','ƙwai masu kyau')+' · '+num(existing.eggs_cracked)+' '+L('broken','fasassu'));
     if(!Staff.managed()){const b=document.createElement('button');b.type='button';b.textContent=L('Review & edit','Duba ka gyara');b.onclick=()=>begin(existing);status.append(b);}
    }
   }
   const name=esc(flock().pen_name),a=records.filter(r=>r.flock_id===pen.value).sort((x,y)=>y.log_date.localeCompare(x.log_date));
   history.innerHTML='<section><h2>'+name+'</h2><p>'+L('30 days ending ','Kwanaki 30 zuwa ')+dt.value+'</p></section>';
   for(const r of a){
    const b=document.createElement('button');b.className='wd-row';b.textContent=r.log_date+' · '+(flock().stage==='rearing'?(r.avg_weight_g?num(r.avg_weight_g)+' g · ':''):num(+r.eggs_good+ +r.eggs_cracked)+' '+L('eggs','ƙwai')+' · ')+num(r.feed_kg)+' kg · '+num(r.deaths)+' '+L('deaths','mutuwa')+(r.pending?' · '+L('Queued','Ana jira'):' →');
    b.onclick=()=>jump(pen.value,r.log_date);history.firstChild.append(b);
   }
   const saved=a.filter(r=>!r.pending);
   perf.innerHTML='<section><h2>'+name+' · '+L('30 days','Kwanaki 30')+'</h2><p>'+saved.length+' '+L('recorded days','ranakun da aka rubuta')+'</p>'+[L('Feed','Abinci')+' · '+num(sum(saved,'feed_kg'))+' kg',L('Deaths','Mutuwa')+' · '+num(sum(saved,'deaths')),flock().stage==='rearing'?L('Latest weight','Nauyi')+' · '+(saved.find(x=>x.avg_weight_g)?.avg_weight_g||'—')+' g':L('Unbroken eggs','Ƙwai masu kyau')+' · '+num(sum(saved,'eggs_good'))].map(x=>'<p class="wd-info">'+x+'</p>').join('')+'</section>';
   if(unknown||!a.length){const s=unknown?L('Reconnect for saved records','Haɗa intanet don ganin rikodi'):L('No records for this period','Babu rikodi');history.firstChild.append(s);perf.textContent=s}
  }
  async function load(){
   const version=++seq,p=flock(),date=dt.value,id=p.id;
   if(!date||!dt.validity.valid){loading=true;progress.textContent=L('Check the date and pen placement.','Duba rana.');list.replaceChildren();history.replaceChildren();perf.replaceChildren();buttons();return}
   loading=true;buttons();unknown=offline();birds=prevWeight=null;preview();
   const [logs,previous,outbox]=await Promise.all([
    unknown?null:costRows('daily_logs','flock_id,log_date,feed_item_id,eggs_good,eggs_cracked,eggs_used,feed_kg,water_litres,deaths,note,avg_weight_g,entry_revision','log_date',shift(date,-29),date,q=>q.in('flock_id',pens.map(x=>x.id))),
    unknown?null:sb.from(Staff.counts()).select('live_birds').eq('flock_id',id).lt('log_date',date).order('log_date',{ascending:false}).limit(1),
    scope?pending(scope).catch(()=>[]):[]]);
   if(!form.isConnected||version!==seq)return;
   unknown=!logs?.data;queued=outbox.filter(x=>x.kind==='log'&&x.row.log_date<=date&&x.row.log_date>=shift(date,-29)).map(x=>({...x.row,pending:true}));
   records=[...(logs?.data||[]),...queued];
   birds=previous?.data?.[0]?.live_birds??null;
   prevWeight=records.filter(x=>x.flock_id===id&&x.log_date<date&&x.avg_weight_g).sort((a,b)=>b.log_date.localeCompare(a.log_date))[0];
   draw();loading=false;buttons();preview();
  }
  function change(){
   const k=pen.value+'@'+dt.value;
   if(k===key)return;
   if(edit&&!confirm(L('Discard changes to this saved record?','A soke gyara?'))){
    const [id,d]=key.split('@');pen.value=id;dt.value=d;pen.dispatchEvent(new Event('change'));return
   }
   if(key&&dailyRecordEdited(form)&&!edit)drafts.set(key,Object.fromEntries(ids.map(i=>[i,get(i).value])));
   else drafts.delete(key);
   key=k;reset();const draft=drafts.get(k);
   if(draft){for(const i of ids)get(i).value=draft[i];get('lay').querySelector('details').open=!!(+get('ek').value||+get('eu').value);crateInput.dispatchEvent(new Event('input'));feedback(L('Draft restored','An dawo da daftari'))}
   load();
  }
  form.addEventListener('input',e=>{if(e.target!==dt&&e.target!==pen)preview()});
  form.addEventListener('change',e=>{if(e.target!==pen&&e.target!==dt)preview()});
  pen.addEventListener('change',change);dt.addEventListener('change',change);
  for(const k of ['dm','dp'])get(k).addEventListener('click',preview);
  change();
  form.onsubmit=async e=>{
   e.preventDefault();if(locked||loading||existing&&!edit||key!==pen.value+'@'+dt.value)return;
   const p=flock(),rear=p.stage==='rearing',broken=+get('ek').value,dead=+get('dd').value,qty=kg();
   if(!rear&&broken>eggs())return feedback(t('brokenbig'),true);
   if(dead>(birds??p.starting_birds))return feedback(L('Deaths exceed the recorded bird count.','Adadin mutuwa ya yi yawa.'),true);
   if(!Number.isFinite(qty)||qty<0||get('wd-unit').value==='bag'&&!(weight()>0))return feedback(L('Check bag weight','Duba nauyin buhu'),true);
   if(warn()&&!confirm(warn()+' '+L('Save anyway?','A adana?')))return;
   if(dead>0&&dead>=(birds??p.starting_birds)*.01&&!confirm(L('Check the death count. Save ','Duba mutuwa. A adana ')+dead+'?'))return;
   if(edit&&(offline()||!confirm(L('Update saved record for ','Sabunta rikodin ')+p.pen_name+' · '+dt.value+'?')))return feedback(offline()?L('Reconnect to update a saved record.','Haɗa intanet.'):'',offline());
   const row={flock_id:p.id,log_date:dt.value,eggs_good:rear?0:eggs()-broken,eggs_cracked:rear?0:broken,eggs_used:rear?0:+get('eu').value,
    feed_kg:+qty.toFixed(3),deaths:dead,water_litres:get('wl').value===''?null:+get('wl').value,avg_weight_g:rear&&get('aw').value?+get('aw').value:null,
    note:rear?get('mn').value.trim()||null:edit?.note??null,entered_by:userEmail};
   if(edit&&rear){for(const k of ['eggs_good','eggs_cracked','eggs_used'])row[k]=edit[k]}
   if(edit&&!rear)row.avg_weight_g=edit.avg_weight_g;
   if(items.length)row.feed_item_id=selected()?.feed_item_id||null;
   locked=true;buttons();const fields=[...form.elements].filter(x=>!x.disabled);fields.forEach(x=>x.disabled=true);
   try{
    const r=edit?await sb.from('daily_logs').update(row).eq('id',edit.id).eq('entry_revision',edit.entry_revision).select('id').maybeSingle():await saveOrQueue('log',row);
    if(!form.isConnected)return;
    if(r.error||edit&&!r.data){
     if(r.error?.code==='23505'||!r.error){edit=null;await load();feedback(L('Record changed. Review the saved version before editing.','An canza rikodi. Sake dubawa.'),true)}
     else feedback(r.error.message,true);
     return;
    }
    const result=(r.queued?t('savedoffline'):t('saved'))+' · '+p.pen_name+' · '+dt.value;
    drafts.delete(key);reset();
    if(!r.queued&&!offline()){
     const fresh=await sb.rpc('feed_stock');
     if(form.isConnected&&fresh.data&&(!Staff.managed()||Staff.can("feed"))){feedChoices=fresh.data;for(const x of items)Object.assign(x,fresh.data.find(a=>a.feed_item_id===x.feed_item_id)||{})}
    }
    if(!form.isConnected)return;
    await load();if(!form.isConnected)return;
    const todo=pens.find(x=>x.id!==p.id&&(!x.date_placed||x.date_placed<=dt.value)&&!records.some(y=>y.log_date===dt.value&&y.flock_id===x.id));
    if(e.submitter===next&&todo){fields.forEach(x=>x.disabled=false);locked=false;jump(todo.id,dt.value)}
    feedback(result);progress.insertAdjacentHTML('beforeend','<p class="ok" role="status">'+esc(result)+'</p>');v.scrollTop=0;
   }catch(err){if(form.isConnected)feedback(err.message,true)}
   finally{if(locked)fields.forEach(x=>x.disabled=false);locked=false;buttons();preview()}
  };
 }
 function finance(v,x){
  const {from,to,sl,ex,co,food,bal,lab,unit,avgp,soldCr,opex,feed,rev,profit,open,recv,paid,money,batches,prev,lg}=x;
  const cash=bal.days,closing=open+recv-paid;
  const groups=[['summary','Overview','Taƙaitawa'],['profit','Profit & loss','Riba'],['cash','Cash flow','Kuɗi'],['units','Stock & costs','Haja da farashi'],['debt','Balances','Bashi'],['export','Reports','Rahoto']];
  const [pl,cf,stock,units,debt]=v.querySelectorAll(':scope > section:not(.batch-costs)');
  const panel=v.querySelector('.finance-panel'),batch=v.querySelector('.batch-costs');
  panel.dataset.sheet='summary';pl.dataset.sheet='profit';cf.dataset.sheet='cash';stock.dataset.sheet='units';units.dataset.sheet='units';debt.dataset.sheet='debt';
  if(batch)batch.dataset.sheet='summary';
  const meat=FarmMode.meat();
  if(meat){
   groups[3]=['units','Batch costs','Kuɗin rukuni'];
   const sales=sl.filter(r=>r.broiler_id),birds=sum(sales,'bird_count');
   const revenue=sales.reduce((n,r)=>n+r.quantity*r.unit_price,0);
   panel.querySelector('.k3').outerHTML=metric('k3','broilers',L('Birds sold','An sayar'),num(birds),L('Selected dates','Lokaci'));
   panel.querySelector('.k4').outerHTML=metric('k4','sales',L('Average per bird sold','Farashin kaza'),birds?money(revenue/birds):'—',L('Live bird sales','Cinikin kaji'));
   stock.remove();
   units.innerHTML='<h2>'+L('Live bird sales','Cinikin kaji')+'</h2><p>'+from+' – '+to+'</p><div class="ops-line"><span>'+num(birds)+' '+L('birds','kaji')+'</span><b>'+money(revenue)+'</b></div>';
   if(batch)batch.dataset.sheet='units';
  }else EggCheck.mount(stock,to,x.closeCr*30);
  const line=(label,n)=>'<div class="ops-line"><span>'+esc(label)+'</span><b>'+money(n)+'</b></div>';
  const totals=[[(FarmMode.meat()?localLabel('Operating sales','Cinikin aiki'):t('revenue')),rev],[L('Closing cash','Ragowar kuɗi'),closing],[L('Customers owe','Bashin kwastomomi'),+bal.customers],[L('Supplier bills due','Bashin masu kaya'),+bal.suppliers]];
  panel.querySelector('.g').insertAdjacentHTML('afterend','<div class="wd-grid">'+totals.map(([s,n])=>'<div><small>'+s+'</small><b>'+money(n)+'</b></div>').join('')+'</div>');
  const insights=[];
  if(prev?.cpc>0&&unit.cpc>0&&!!prev.mixed===!!unit.mixed){
   const diff=(unit.cpc/prev.cpc-1)*100;
   insights.push(L('Cost per saleable crate','Kuɗin kwando')+' '+(diff>0?'↑ ':diff<0?'↓ ':'')+num(Math.abs(diff))+'% '+L('vs previous equal period','idan aka kwatanta da baya')+' ('+money(prev.cpc)+').');
  }
  if(unit.cpc>0&&soldCr)insights.push((avgp<unit.cpc?L('Below cost by ','Ƙasa da kuɗi da '):L('Margin per crate ','Ribar kwando '))+money(Math.abs(avgp-unit.cpc))+'.');
  if(opex>0)insights.push(L('Feed accounts for ','Abinci ya kai ')+num(100*feed/opex)+'% '+L('of operating costs.','na kuɗin aiki.'));
  if(!Number.isFinite(feed))insights.push(L('Profit unavailable until missing feed prices are resolved.','A duba farashin abinci.'));
  if(food.some(r=>r.estimated))insights.push(L('Some feed costs use your farm’s fallback price.','An yi amfani da kiyasin farashin abinci.'));
  if(insights.length)panel.querySelector('.wd-grid').insertAdjacentHTML('afterend','<p class="wd-info">'+esc(insights.join(' '))+'</p>');
  if(bal.estimated)cf.insertAdjacentHTML('beforeend','<p class="cost-note">'+L('Older payment dates are estimated from invoice dates. Later settlements use the date recorded.','An kiyasta tsoffin ranakun biyan kuɗi.')+'</p>');
  debt.innerHTML='<h2>'+L('Outstanding at ','Bashin da ya rage ')+to+'</h2>'+line(totals[2][0],+bal.customers)+line(totals[3][0],+bal.suppliers)+'<p>'+L('Includes unpaid amounts carried forward.','Ya haɗa da bashin da ya gabata.')+'</p>'+ (bal.estimated?'<small>'+L('Older payments use invoice dates.','Tsoffin kuɗi sun bi ranar ciniki.')+'</small>':'');
  if(unit.cpc>0)units.insertAdjacentHTML('beforeend',line(L('Break-even per saleable crate','Farashin kwando ba tare da riba ba'),unit.cpc));
  const birds=(batches?.data||[]).filter(b=>b.finance&&b.sold>0);
  if(birds.length)units.insertAdjacentHTML('afterend','<section data-sheet="units"><h2>'+L('Sold broilers · batch to date','Kajin da aka sayar')+'</h2><p>'+L('Average sale less direct cost per live or sold bird. Active batch margins are provisional.','An cire kuɗin kai tsaye kawai.')+'</p>'+birds.map(b=>{
   const f=b.finance,cost=f.unpriced||f.feed_cost==null||f.expenses==null?NaN:(+f.feed_cost+ +f.expenses)/(+b.live+ +b.sold);
   if(!Number.isFinite(cost)||cost<=0)return '<h3>'+esc(b.name)+'</h3><p class="cost-note">'+L('Break-even and margin unavailable. Check batch expenses and feed prices.','Ba a samu kuɗin kaza da riba ba. Duba kuɗin rukuni da farashin abinci.')+'</p>';
   return '<h3>'+esc(b.name)+'</h3>'+line(L('Break-even per bird','Kuɗin kaza'),cost)+line(L('Margin per bird sold','Ribar kowace kaza'),f.revenue/b.sold-cost)+(f.estimated?'<small>≈ '+L('Estimated feed cost','Kiyasin abinci')+'</small>':'');
  }).join('')+'</section>');
  const months=from.slice(0,7)!==to.slice(0,7),series=new Map(),key=d=>d.slice(0,months?7:10);
  for(let d=from;d<=to;d=shift(d,1)){
   const k=key(d);if(!series.has(k))series.set(k,[0,0,0,0]);
   series.get(k)[1]+=lab/30;
  }
  const add=(d,i,n)=>{if(d&&series.has(key(d)))series.get(key(d))[i]+=Number(n)};
  const split=[[0,0],[0,0],[0,0]];
  for(const r of sl)if(r.type!=='hens'){
   const amt=r.unit_price*r.quantity;add(r.sale_date,0,amt);split[r.broiler_id?1:r.type==='eggs'?0:2][0]+=amt;
  }
  const byPen=new Map(lg.map(r=>[r.flock_id,r.flocks?.broiler]));
  for(const r of [...food,...ex.filter(a=>a.category!=='feed'&&(!lab||a.category!=='labour')),...co.filter(a=>!['feed','labour'].includes(a.type))]){
   add(r.expense_date||r.cost_date,1,r.amount);
   const br=r.flocks?.broiler??byPen.get(r.flock_id);
   split[br==null?2:br?1:0][1]+=Number(r.amount);
  }
  split[2][1]+=lab/30*(1+(Date.parse(to)-Date.parse(from))/86400000);
  for(const r of cash){add(r.d,2,r.received);add(r.d,3,r.paidout)}
  const chart=document.createElement('section');panel.querySelector('.wd-info,.wd-grid').after(chart);
  chart.innerHTML='<label>'+L('Compare','Kwatanta')+'<select>'+[L('Revenue & costs','Kuɗin shiga da kashewa'),L('Operating profit','Riba'),L('Cash received & paid','Kuɗin da aka karɓa da biya'),L('Layers & broilers','Ƙwai da kajin nama')].map(s=>'<option>'+s+'</option>').join('')+'</select></label><div></div>';
  const selector=chart.querySelector('select');if(meat)selector.options[3].remove();
  if(!Number.isFinite(feed)){selector.selectedIndex=2;for(const i of [0,1,3])if(selector.options[i])selector.options[i].disabled=true}
  function plot(){
   const m=selector.selectedIndex;
   const rows=m===3?split.map((r,i)=>[[L('Eggs / layers','Ƙwai'),L('Broilers','Kajin nama'),L('Other / shared','Sauran')][i],...r]):
    [...series].map(([d,[a,b,c,e]])=>[months?d:d.slice(5),...(m===1?[a-b]:m===2?[c,e]:[a,b])]);
   const peak=Math.max(1,...rows.flatMap(r=>r.slice(1).map(Math.abs)));
   chart.lastChild.innerHTML='<small>'+ (m===2?L('In · Out','Shiga · Fita'):m===1?L('Profit or loss','Riba ko asara'):L('Revenue · Costs','Shiga · Kashewa'))+'</small><div class="wd-bars">'+rows.map(([k,...nums])=>'<div><small>'+k+'</small>'+nums.map((n,i)=>'<div><i class="'+(n<0?'loss':i?'gold':'')+'" style="width:'+100*Math.abs(n)/peak+'%"></i><b>'+money(n)+'</b></div>').join('')+'</div>').join('')+'</div>'+(m===3?'<p>'+L('Egg sales and non-broiler pen costs, live broiler sales and assigned costs, then other sales and shared costs.','An ware kuɗin gama gari.')+'</p>':'');
  }
  selector.onchange=plot;plot();
  const dates=document.createElement('div');dates.className='wd-dates';v.prepend(dates);
  dates.append(v.querySelector('#mf').closest('label'),v.querySelector('#mt').closest('label'));
  if(months&&Number.isFinite(feed)){selector.selectedIndex=1;plot()}
  const xb=v.querySelector('#xb');xb.dataset.sheet='export';
  pages(v,groups,v.dataset.currentSheet||'summary');
  v.querySelector('.wd-nav').addEventListener('click',e=>{if(e.target.dataset.unit)v.dataset.currentSheet=e.target.dataset.unit});
  v.querySelector('#mm').insertAdjacentHTML('afterend','<button id="wd-six">'+L('6 months','Watanni 6')+'</button>');
  v.querySelector('#wd-six').onclick=()=>{const d=new Date(today().slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()-5);viewMoney(d.toISOString().slice(0,10),today())};
  exportBlock('#xb').then(()=>{if(xb.isConnected&&$('#xf')){$('#xf').value=from;$('#xt2').value=to}});
 }
 return {daily,finance};
})();
