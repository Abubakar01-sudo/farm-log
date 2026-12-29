// Sales and supplier bills use cash_changes. Operating costs use feeding dates.
const Trade=(()=>{
 const L=(en,ha)=>localLabel(en,ha);
 const round=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
 const fmt=n=>n.toLocaleString('en-NG',{maximumFractionDigits:3});
 const money=n=>Number.isFinite(n)?'₦'+round(n).toLocaleString('en-NG',{maximumFractionDigits:2}):'—';
 const all=(a,k)=>round(a.reduce((n,x)=>n+x[k],0));
 const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
 const line=(key,val)=>'<div class="ops-line"><span>'+esc(key)+'</span><b>'+esc(val)+'</b></div>';
 const option=(k,s)=>'<option value="'+esc(k)+'">'+esc(s)+'</option>';
 function entry(x,sale,usage=false){
  const total=usage&&x.amount==null?NaN:round(sale?x.quantity*x.unit_price:x.amount);
  const paid=usage?0:round(sale?x.amount_received??total:x.amount_paid||0);
  const party=(sale?x.buyer:x.supplier)?.trim()||'';
  const group=sale?(x.broiler_id?'broiler':x.type):x.category;
  const label=usage?t('feedused'):sale?Broilers.name(x):group==='feed'?L('Feed purchase','Sayen abinci'):t('cat_'+group);
  return {x,id:x.id,date:sale?x.sale_date:x.expense_date,total,paid,due:usage?0:round(total-paid),party,key:normalize(party),group,label,usage,
    extra:sale?fmt(+x.quantity)+' × '+money(+x.unit_price):[x.description,pens.find(p=>p.id===x.flock_id)?.pen_name].filter(Boolean).join(' · ')};
 }
 const sort=(a,b)=>b.date.localeCompare(a.date)||String(b.x.created_at).localeCompare(String(a.x.created_at));
 const ref=(r,sale)=>(sale?'S':'E')+'-'+r.date.replaceAll('-','')+'-'+r.id.slice(0,8).toUpperCase();
 function receipt(r,sale,owner,events){
  const title=sale?(r.paid>0?L('Sales receipt','Rasit ɗin ciniki'):L('Sales invoice','Takardar ciniki')):L('Expense voucher','Takardar kashe kuɗi');
  const doc=document.createElement('article');doc.className='trade-paper';
  const history=owner&&events?events.map(x=>line(x.paid_on,money(+x.change))).join(''):'';
  const prior=events?round(r.paid-all(events.map(x=>({amount:+x.change})),'amount')):0;
  doc.innerHTML='<div class="trade-brand"><img src="mark.svg" alt="" width="42" height="42"><b>'+esc(farm.name)+'</b></div><h2>'+title+'</h2><small>'+esc(ref(r,sale))+'</small>'+
    line(t('date'),r.date)+line(sale?L('Customer','Mai saye'):L('Supplier','Mai kaya'),r.party||'—')+
    '<div class="trade-product"><b>'+esc(r.label)+'</b><p>'+esc(r.extra)+'</p></div>'+
    line(t('total'),money(r.total))+line(sale?L('Received','An karɓa'):L('Paid','An biya'),money(r.paid))+
    line(r.due<0?L('Overpayment','Fiye da kuɗi'):L('Balance due','Sauran kuɗi'),money(Math.abs(r.due)))+
    (sale&&r.x.payment_method?line(L('Original payment method','Hanyar biya'),t('p_'+r.x.payment_method)):'')+
    (history||prior?'<h3>'+L('Payment history','Tarihin biya')+'</h3>'+(prior?line(L('Earlier payment · date unknown','Biyan baya'),money(prior)):'')+history:'')+
    (owner&&!events?'<p>'+L('Payment dates unavailable.','Babu ranakun biya.')+'</p>':'')+
    '<footer>Farm Log · '+esc(today())+'</footer>';
  return doc;
 }
 async function inspect(r,sale,owner,refresh){
  const id=scope,fid=farm.id,dialog=document.createElement('dialog');
  dialog.className='trade-dialog';dialog.id='rsbox';
  const close=()=>{dialog.close();dialog.remove()};
  dialog.innerHTML='<div class="trade-actions"><button data-close>'+L('Close','Rufe')+'</button><button data-print disabled>'+L('Print / Save PDF','Buga / PDF')+'</button></div><p role="status">…</p>';
  document.body.append(dialog);dialog.showModal();farmHistory.overlay(dialog,close);
  const find=s=>dialog.querySelector(s),status=find('[role=status]');
  find('[data-close]').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  const table=sale?'sales':'expenses',field=sale?'amount_received':'amount_paid';
  const [events,latest]=await Promise.all([
   owner?costRows('cash_changes','paid_on,change','paid_on','0001-01-01','9999-12-31',q=>q.eq(sale?'sale_id':'bill_id',r.id)):null,
   sb.from(table).select('*').eq('farm_id',fid).eq('id',r.id).maybeSingle()
  ]);
  if(!dialog.isConnected||scope!==id||fid!==farm?.id)return;
  if(latest.error||!latest.data){status.textContent=L('Record unavailable. Refresh and try again.','A sake dubawa.');return}
  r=entry(latest.data,sale);status.textContent='';
  const doc=receipt(r,sale,owner,events?.data?.sort((a,b)=>a.paid_on.localeCompare(b.paid_on)));
  dialog.insertBefore(doc,status);
  const print=find('[data-print]');print.disabled=false;
  print.onclick=()=>{const copy=doc.cloneNode(true);copy.id='trade-print';document.getElementById('trade-print')?.remove();document.body.append(copy);
    const clear=()=>copy.remove();window.addEventListener('afterprint',clear,{once:true});window.print()};
  dialog.addEventListener('close',()=>document.getElementById('trade-print')?.remove(),{once:true});
  if(!owner||r.due<=0)return;
  const max=r.due;
  status.insertAdjacentHTML('beforebegin','<form><label>'+L(sale?'Payment received today':'Payment made today',sale?'Kuɗin da aka karɓa yau':'Kuɗin da aka biya yau')+' (₦)<input required type="number" inputmode="decimal" min="0.01" step="0.01" max="'+max+'"></label><output></output><div class="trade-actions"><button type="button">'+L('Use full balance','Cika ragowa')+'</button><button class="primary">'+L('Record payment','Adana biya')+'</button></div></form>');
  const form=find('form'),amt=find('input'),submit=find('button.primary');
  amt.oninput=()=>{find('output').textContent=L('Remaining','Ragowa')+' · '+money(max-Number(amt.value))};
  form.querySelector('button').onclick=()=>{amt.value=max;amt.oninput()};
  form.onsubmit=async e=>{
   e.preventDefault();if(submit.disabled||id!==scope||!(owner_ok()||Staff.can('finance')))return;
   const n=round(+amt.value);
   if(!navigator.onLine||offlineSession){status.textContent=L('Reconnect to record payments.','A sake haɗawa.');return}
   if(!form.reportValidity()||n<=0||n>max||!confirm(L('Record payment of ','A adana ')+money(n)+' · '+(r.party||ref(r,sale))+'?'))return;
   submit.disabled=true;
   // Compare the previous balance so another device cannot overwrite a settlement.
   let q=sb.from(table).update({[field]:round(r.paid+n)}).eq('farm_id',fid).eq('id',r.id);
   q=r.x[field]==null?q.is(field,null):q.eq(field,r.x[field]);
   q=sale?q.eq('unit_price',r.x.unit_price).eq('quantity',r.x.quantity):q.eq('amount',r.x.amount);
   const saved=Staff.can('finance')?await sb.rpc('staff_payment',{f:fid,sale,ref:r.id,prior:r.paid,increment:n}):await q.select('id').maybeSingle();
   if(!dialog.isConnected||scope!==id||fid!==farm?.id)return;
   if(saved.error||!saved.data){status.className='err';status.textContent=L('Payment not verified. Close and reopen the record to check the balance before retrying.','Duba sauran kuɗi kafin sake biya.');return}
   close();refresh(r.id);
  };
 }
 async function view(sale,opts={}){
  const v=$('#v'),id=scope,fid=farm.id,owner=owner_ok()||Staff.can('finance'),token=Symbol();
  if(!sale&&!owner)return;
  v.tradeToken=token;
  const valid=()=>tab===(sale?"sales":"exp")&&v.isConnected&&v.tradeToken===token&&scope===id;
  const date=sale?'sale_date':'expense_date',table=sale?'sales':'expenses',start=today().slice(0,8)+'01';
  const people=sale?L('Customers','Masu saye'):L('Suppliers','Masu kaya');
  const balance=sale?L('Customers owe','Bashin masu saye'):L('You owe suppliers','Bashin masu kaya');
  const own=q=>q.eq('farm_id',fid);
  v.innerHTML='<p>…</p>';
  const [res,used,prices]=await Promise.all([
    costRows(table,'*',date,'0001-01-01','9999-12-31',q=>owner?own(q):own(q).eq('created_by',userEmail)),
    sale?null:costRows('operating_expenses','expense_date,created_at,description,amount,category,flock_id,estimated',date,'0001-01-01','9999-12-31',q=>own(q).eq('category','feed')),
    sale?sb.from('egg_prices').select('price,price_date').eq('farm_id',fid).lte('price_date',today()).order('price_date',{ascending:false}).limit(1):null
  ]);
  if(!valid())return;
  const price=Number(prices?.data?.[0]?.price||(prices?.error?localStorage.getItem('price:'+id):0)||0);
  if(sale&&!prices.error)try{localStorage.setItem('price:'+id,price)}catch{}
  const bills=(res.data||[]).map(x=>entry(x,sale)).sort(sort);
  const records=sale?bills:[...bills.filter(r=>r.group!=='feed'&&!r.x.feed_purchase_id),...(used.data||[]).map(x=>entry(x,false,true))].sort(sort);
  const missing=res.error||used?.error;
  const month=records.filter(r=>r.date>=start&&r.date<=today());
  const parties=new Map();
  for(const r of bills){if(!parties.has(r.key))parties.set(r.key,[]);parties.get(r.key).push(r)}
  const names=[...parties.values()].map(a=>a[0].party).filter(Boolean).sort();
  const tabs=[['entry',sale?L('New sale','Ciniki'):L('New expense','Kashe kuɗi')],['history',L('History','Tarihi')],...(owner?[['people',people],['report',L('Analysis','Bincike')]]:[])];
  const formId=sale?'sf2':'ef';
  const outstanding=all(bills.filter(r=>r.due>0),'due');
  const total=missing?NaN:all(month,'total');
  const note=sale?owner?L('Sales this month','Cinikin wata'):L('Your sales this month','Cinikin ka na wata'):L('Recorded expenses this month','Kuɗin da aka rubuta a wata');
  v.innerHTML='<section class="op-hero trade-head"><small>'+icon(sale?'sales':'exp')+note+'</small><strong>'+money(total)+'</strong><span>'+month.length+' '+L('entries','rikodi')+'</span>'+
   (owner?'<button id="trade-due">'+balance+' · '+L('All dates','Duk ranaku')+'<br>'+money(res.error?NaN:outstanding)+' ↗</button>':'')+'</section>'+
   (missing?'<p class="err">'+L('Incomplete history. Reconnect and retry before using totals.','Bayanai ba su cika ba.')+'</p>':'')+
   '<div class="op-tabs trade-tabs">'+tabs.map(([k,label])=>'<button data-trade="'+k+'">'+label+'</button>').join('')+'</div><div id="trade-status" role="status"></div>'+
   '<div data-trade-panel="entry" class="trade-inputs"><datalist id="trade-names">'+names.map(n=>option(n,n)).join('')+'</datalist>'+
   (sale&&!FarmMode.meat()?'<div class="trade-price">'+t('currentprice')+' <b>'+money(price||NaN)+'</b></div>':'')+tradeForm(sale,price)+'</div>'+
   tabs.slice(1).map(([k])=>'<div data-trade-panel="'+k+'"></div>').join('');
  const panel=k=>v.querySelector('[data-trade-panel="'+k+'"]'),root=panel('entry');
  if(sale){Broilers.saleForm(root,null,FarmMode.meat());if(FarmMode.meat())FarmMode.sale(root)}
  else {Broilers.selectExpense();$('#feed-go').onclick=()=>document.querySelector('#drawer [data-tab=feed]')?.click()}
  const status=$('#trade-status'),main=$('#'+formId),by=s=>main.querySelector(s);
  const next=async(saved='')=>{
   if(!valid())return;
   const fields='[data-trade-panel=entry] input,[data-trade-panel=entry] select';
   const draft=[...v.querySelectorAll(fields)].map(x=>x.value);
   await view(sale,{saved,page:active});
   if(!v.isConnected||scope!==id)return;
   v.querySelectorAll(fields).forEach((x,i)=>{if(draft[i]!=null)x.value=draft[i]});
   for(const form of v.querySelectorAll('[data-trade-panel=entry] form'))form.dispatchEvent(new Event('input'));
  };
  let active='entry';
  function show(k){
   active=k;
   for(const b of v.querySelectorAll('[data-trade]'))b.setAttribute('aria-pressed',String(b.dataset.trade===k));
   for(const p of v.querySelectorAll('[data-trade-panel]'))p.hidden=p.dataset.tradePanel!==k;
  }
  for(const b of v.querySelectorAll('[data-trade]'))b.onclick=()=>show(b.dataset.trade);
  const customer=by(sale?'#sbuy':'#es'),paid=by(sale?'#sr':'#ep'),value=by(sale?'#su':'#ea'),dateInput=by(sale?'#sd':'#ed'),msg=by(sale?'#smsg':'#em'),btn=by('.primary');
  customer.setAttribute('list','trade-names');root.querySelector('[name=buyer]')?.setAttribute('list','trade-names');
  dateInput.max=today();paid.step='0.01';value.step='0.01';paid.placeholder=L('Enter 0 for full credit','Saka 0 idan bashi ne');
  customer.parentElement.firstChild.textContent=sale?L('Customer · required for credit','Mai saye · wajibi don bashi'):L('Supplier · required for credit','Mai kaya · wajibi don bashi');
  if(sale)by('#stot').remove();
  msg.insertAdjacentHTML('beforebegin','<div class="trade-preview" aria-live="polite"></div>');
  const preview=by('.trade-preview');
  function update(){
   const full=round(+value.value*(sale?+by('#sq').value:1)),got=paid.value===''?full:+paid.value;
   paid.max=String(full);customer.required=got<full;
   preview.innerHTML=line(t('total'),money(full))+line(L('Outstanding','Ragowa'),money(full-got))+
    (got<full?'<small>'+L('Credit · enter a name to track this balance.','Bashi · rubuta suna.')+'</small>':'');
   return {full,got};
  }
  main.addEventListener('input',update);update();
  if(sale){
   by('#st').onchange=()=>{value.value=by('#st').value==='eggs'&&price?price:'';update()};
   const pf=root.querySelector('#pf3');
   if(pf)pf.onsubmit=async e=>{
    e.preventDefault();const b=pf.querySelector('button');if(b.disabled)return;b.disabled=true;
    const r=await sb.from('egg_prices').upsert({farm_id:fid,price_date:$('#pd').value,price:+$('#pp').value},{onConflict:'farm_id,price_date'});
    if(!valid())return;
    if(r.error){b.disabled=false;$('#pm3').textContent=r.error.message;return}
    await view(true,{note:t('saved')});
   };
  }
  main.onsubmit=async e=>{
   e.preventDefault();if(btn.disabled||!valid())return;
   const {full,got}=update(),qty=sale?+by('#sq').value:1,person=customer.value.trim();
   msg.className='err';
   if(!Number.isFinite(full)||qty<=0||got>full||got<0||got<full&&!person||!main.reportValidity()){msg.textContent=L('Check the amount, payment and name.','Duba kuɗi da suna.');return}
   const row={id:crypto.randomUUID(),farm_id:fid,created_by:userEmail,[date]:dateInput.value};
   if(sale)Object.assign(row,{type:by('#st').value,quantity:qty,unit_price:+value.value,buyer:person||null,payment_method:by('#sp2').value,amount_received:got,below_price:by('#st').value==='eggs'&&price>0&&+value.value<price});
   else Object.assign(row,{category:by('#ec').value,description:by('#ex').value.trim()||null,supplier:person||null,flock_id:by('#epn').value||null,amount:full,amount_paid:got});
   btn.disabled=true;
   try{
    if(sale&&row.type==='eggs'&&owner&&navigator.onLine){
     const st=await eggStock(row.sale_date);if(!valid())return;
     if((!Number.isFinite(st)||qty>st)&&!confirm((Number.isFinite(st)?t('stockwarn')+' '+fmt(st)+' '+t('crates'):L('Stock unavailable.','Ba a samu haja ba.'))+' '+t('saveanyway')))return;
    }
    const r=await saveOrQueue(sale?'sale':'expense',row,msg);if(!valid())return;
    if(r.error){msg.textContent=r.error.message;return}
    if(r.queued){main.reset();update();msg.className='ok';msg.textContent=t('savedoffline');return}
    await view(sale,{saved:row.id});
   }finally{btn.disabled=false}
  };
  const ids=new Map(bills.map((r,i)=>[r.id,i]));
  const dueLabel=L('Balance due','Ragowa'),unpaid=L('Outstanding only','Masu bashi kawai');
  const open=r=>inspect(r,sale,owner,next);
  const saved=bills[ids.get(opts.saved)];
  if(opts.saved||opts.note){
   v.scrollTop=0;
   status.textContent=opts.note||t('saved');
   if(saved){const b=document.createElement('button');b.textContent=(sale?(saved.paid?L('Receipt','Rasit'):L('Invoice','Takarda')):L('Voucher','Takarda'))+' ↗';b.onclick=()=>open(saved);status.append(b)}
  }
  function card(r){
   const i=ids.get(r.id);
   const action=sale?(r.paid?L('Receipt','Rasit'):L('Invoice','Takarda')):L('Voucher','Takarda');
   const info=r.usage?(!Number.isFinite(r.total)?L('Price needed','A sa farashi'):r.x.estimated?L('Estimated','Kiyasi'):''):
    (sale?L('Received','An karɓa'):L('Paid','An biya'))+' '+money(r.paid)+(r.due>0?' · '+dueLabel+' '+money(r.due):r.due<0?' · '+L('Overpayment','Fiye da kuɗi')+' '+money(-r.due):'');
   return '<article class="trade-row"><small>'+esc(r.date)+' · '+esc(r.label)+(r.x.below_price?' · '+t('belowp'):'')+'</small>'+
    line(r.party||r.extra||r.label,money(r.total))+(r.party&&r.extra?'<small>'+esc(r.extra)+'</small>':'')+
    '<div class="'+(r.due>0?'trade-owed':'ok')+'">'+info+'</div>'+
    (r.usage?'':'<div class="trade-actions"><button data-doc="'+i+'">'+action+(owner&&r.due>0?L(' & payment',' da biya'):'')+' ↗</button>'+
     (owner_ok()&&!r.x.feed_purchase_id&&r.group!=='feed'?'<button class="link" data-remove="'+i+'">'+L('Delete','Goge')+'</button>':'')+'</div>')+'</article>';
  }
  function list(box,a,render){
   let n=0;box.innerHTML=a.length?'':'<p>'+L('No matching records','Babu rikodi')+'</p>';
   function more(){
    box.querySelector('[data-more]')?.remove();
    box.insertAdjacentHTML('beforeend',a.slice(n,n+12).map(render).join(''));n+=12;
    if(n<a.length){const b=document.createElement('button');b.dataset.more='';b.textContent=L('Show more','Ƙara dubawa')+' ('+(a.length-n)+')';b.onclick=more;box.append(b)}
   }
   more();
  }
  const search='<label>'+L('Search','Nema')+'<input type="search"></label>';
  const check='<label class="trade-check"><input type="checkbox">'+unpaid+'</label>';
  const dates=report=>'<label>'+L('From','Daga')+'<input type="date" value="'+(report?start:'')+'"></label><label>'+L('To','Zuwa')+'<input type="date" value="'+(report?today():'')+'"></label>';
  const groups=new Map(records.map(r=>[r.group,r.label]));
  const warning=L('Check the date range.','Duba ranaku.');
  const feedNote=L('Feed is counted on feeding dates. Purchases appear under Suppliers.','Ana lissafin abinci a ranar ciyarwa. Duba sayayya a Masu kaya.');
  for(const page of tabs.slice(1).map(a=>a[0])){
   const box=panel(page),report=page==='report',directory=page==='people';
   box.innerHTML='<section class="trade-controls">'+(report?'':search)+(directory?'':dates(report))+
    (report?'<button data-all>'+L('All dates','Duk ranaku')+'</button>':(directory?'':'<label>'+t('category')+'<select>'+option('',L('All','Duka'))+[...groups].map(([k,s])=>option(k,s)).join('')+'</select></label>')+check)+'</section>'+
    (directory?'<p>'+L('Matching names are grouped. Unnamed entries may belong to different people.','An haɗa sunaye iri ɗaya.')+'</p>':'')+
    (!sale?'<p>'+feedNote+'</p>':'')+'<div class="trade-summary"></div><div class="trade-list"></div>';
   const get=s=>box.querySelector(s),[from,to]=box.querySelectorAll('[type=date]'),summary=get('.trade-summary'),out=get('.trade-list');
   function draw(){
    const term=normalize(get('[type=search]')?.value),only=get('[type=checkbox]')?.checked,group=get('select')?.value;
    if(directory){
     const accounts=[...parties.values()].map(rows=>({rows,name:rows[0].party,due:all(rows.filter(r=>r.due>0),'due')}))
      .filter(p=>(!only||p.due>0)&&normalize(p.name).includes(term)).sort((a,b)=>b.due-a.due||a.name.localeCompare(b.name));
     summary.innerHTML=line(balance+' · '+L('All dates','Duk ranaku'),money(res.error?NaN:all(accounts,'due')));
     list(out,accounts,(p,i)=>'<details class="trade-account" data-account="'+i+'"><summary>'+esc(p.name||L('Unnamed','Babu suna'))+
      '<small>'+p.rows.length+' · '+dueLabel+' '+money(p.due)+'</small></summary>'+line(t('total'),money(all(p.rows,'total')))+line(sale?L('Received','An karɓa'):L('Paid','An biya'),money(all(p.rows,'paid')))+
      (p.name?'<button data-prefill="'+i+'">'+(sale?L('New sale','Ciniki'):L('New expense','Kashe kuɗi'))+' →</button>':'')+'<div></div></details>');
     out.onclick=e=>{
      const b=e.target.closest('[data-prefill]');if(!b)return;
      const p=accounts[+b.dataset.prefill];show('entry');customer.value=p.name;customer.focus();update();
     };
     out.accountRows=accounts;
     return;
    }
    out.innerHTML='';
    if(from.value&&to.value&&from.value>to.value){summary.textContent=warning;return}
    const a=records.filter(r=>(!from.value||r.date>=from.value)&&(!to.value||r.date<=to.value)&&(!only||r.due>0)&&(!group||r.group===group)&&
     (!term||normalize([r.party,r.label,r.extra,r.total,ref(r,sale)].join(' ')).includes(term)));
    const sum=missing?NaN:all(a,'total');
    summary.innerHTML=line(a.length+' '+L('entries','rikodi'),money(sum))+
     (a.some(r=>!Number.isFinite(r.total))?'<p>'+L('Feed price needed for totals.','A saka farashin abinci.')+'</p>':'')+
     (a.some(r=>r.x.estimated&&Number.isFinite(r.total))?'<small>'+L('Includes estimated feed costs','Akwai kiyasin kuɗin abinci')+'</small>':'');
    if(!report){list(out,a,card);return}
    const parts=[...groups].map(([k,label])=>{const rows=a.filter(r=>r.group===k);return {label,n:rows.length,total:all(rows,'total')}}).filter(p=>p.n).sort((a,b)=>b.total-a.total);
    list(out,parts,p=>{
     const share=sum>0?Math.min(100,Math.max(0,p.total/sum*100)):0;
     return '<article class="trade-row">'+line(p.label,money(p.total))+'<progress max="100" value="'+share+'"></progress><small>'+p.n+' '+L('entries','rikodi')+(sum>0?' · '+fmt(round(share))+'%':'')+'</small></article>';
    });
   }
   if(directory){
    out.addEventListener('toggle',e=>{
     const d=e.target;if(d.open&&d.matches('[data-account]'))list(d.querySelector(':scope > div:last-child'),out.accountRows[+d.dataset.account].rows,card);
    },true);
    $('#trade-due').onclick=()=>{get('[type=checkbox]').checked=true;get('[type=search]').value='';draw();show(page)};
   }
   if(report)get('[data-all]').onclick=()=>{from.value=to.value='';draw()};
   get('.trade-controls').oninput=draw;
   out.addEventListener('click',async e=>{
    if(!valid())return;
    const b=e.target.closest('[data-doc],[data-remove]');if(!b)return;
    if(b.hasAttribute('data-doc'))return open(bills[+b.dataset.doc]);
    const r=bills[+b.dataset.remove];
    if(!owner_ok()||r.x.feed_purchase_id||r.group==='feed'||!confirm(L('Delete this entry and its payment history?','A goge rikodi da tarihin biya?')+' '+ref(r,sale)+' · '+money(r.total)))return;
    b.disabled=true;
    const result=await sb.from(table).delete().eq('farm_id',fid).eq('id',r.id).select('id').maybeSingle();
    if(!valid())return;
    if(result.error||!result.data){b.disabled=false;alert(result.error?.message||L('Refresh and try again.','A sake dubawa.'));return}
    next();
   });
   draw();
  }
  show(opts.page||'entry');
  if(opts.saved||opts.page||opts.note)await rememberScreen(tab,v,id);
 }
 return {view,round};
})();
