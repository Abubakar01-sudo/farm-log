// Display only. Ownership, permissions and the original ledgers remain independent.
const FarmMode=(()=>{
 const L=(a,b)=>localLabel(a,b);
 function active(){
  if(!pens.length)return null;
  return pens.every(p=>p.broiler)?'broilers':pens.some(p=>p.broiler)?'mixed':'layers';
 }
 function current(){
  const state=farm?.display||{},pref=state.preference;
  const live=Staff.managed()?state.active||active():active();
  if(pref==='mixed')return pref;
  return live||(pref&&pref!=='auto'?pref:state.detected||'mixed');
 }
 const meat=()=>current()==='broilers';
 const layers=()=>current()==='layers';
 async function read(id){
  try{
   const r=await sb.rpc('farm_display',{f:id});
   if(!r.error&&r.data?.detected)return r.data;
  }catch{}
 }
 function settings(){
  if(!owner_ok())return;
  const node=$('#op-profile'),id=farm.id;
  const names={auto:L('Automatic','Ta atomatik'),layers:L('Layers only','Kajin ƙwai kawai'),broilers:L('Broilers only','Kajin nama kawai'),mixed:L('Mixed farm','Gauraye')};
  const state=farm.display||{},live=active();
  const box=document.createElement('section');box.className='farm-mode';
  box.innerHTML='<h2>'+L('Farm mode','Nau’in gona')+'</h2><p>'+L('Current view','Yanzu')+' · '+names[current()]+'</p><label>'+L('Display preference','Zaɓi')+'<select>'+Object.entries(names).map(([k,n])=>'<option value="'+k+'" '+(live&&k!==live&&!['auto','mixed'].includes(k)?'disabled':'')+'>'+n+'</option>').join('')+'</select></label><p>'+L('Automatic follows active flocks. Between cycles it uses the latest placement. Active flock types always stay visible. Mixed keeps both sets of tools available.','Ana bin nau’in kajin da ake kiwo. Idan an gama rukuni ana bin na ƙarshe. Gauraye yana nuna duka.')+'</p><button type="button">'+L('Save mode','Adana')+'</button><p role="status"></p>';
  node.prepend(box);
  const sel=box.querySelector('select'),btn=box.querySelector('button'),msg=box.lastChild;
  sel.value=state.preference||'auto';
  if(meat())$('#oe').closest('label').hidden=true;
  btn.onclick=async()=>{
   if(!owner_ok()||id!==farm.id||btn.disabled)return;
   const choice=sel.value;
   sel.disabled=btn.disabled=true;
   try{
    const r=await sb.rpc('farm_display',{f:id,choice});
    if(!box.isConnected||farm?.id!==id)return;
    if(r.error||r.data?.preference!==choice)throw Error(r.error?.message||t('needonline'));
    farm.display=r.data;
    box.querySelector('p').textContent=L('Current view','Yanzu')+' · '+names[current()];
    $('#oe').closest('label').hidden=meat();
    msg.textContent=t('saved');
    await cacheIdentity().catch(()=>{});
   }catch(e){msg.textContent=e.message}
   finally{sel.disabled=btn.disabled=false}
  };
 }
 function sale(root){
  const form=root.querySelector('#sf2');
  form.querySelectorAll('option[value=eggs],option[value=hens]').forEach(o=>o.remove());
  form.querySelector('#su').value='';
  form.querySelector('#sq').parentElement.firstChild.textContent=L('Quantity','Yawa');
  form.querySelector('#su').parentElement.firstChild.textContent=L('Unit price (₦)','Farashin guda (₦)');
  const other=document.createElement('details');other.className='br-panel';
  other.innerHTML='<summary>'+L('Manure & other sales','Taki da sauran ciniki')+'</summary>';
  form.before(other);other.append(form);
  if(!Broilers.available().length){
   other.open=true;
   const p=document.createElement('p');p.textContent=L('No active batch available for live bird sales.','Babu rukuni don sayar da kaji.');other.before(p);
  }
 }
 function overview(rows){
  if(!meat()||!rows.length)return;
  const hero=$('#v .farm-today');
  if(!hero)return;
  const host=document.createElement('div');host.className='mode-batches';
  const fmt=n=>Number(n).toLocaleString('en-NG',{maximumFractionDigits:2});
  for(const b of rows){
   const g=Growth.analyze(b,today()),f=b.finance;
   const age=Math.round((Date.parse(today())-Date.parse(b.placed))/86400000+7*Number(b.start_age||0));
   const [date,weight]=b.weights?.[0]||[];
   const eta=g.eta||b.market_day;
   const item=document.createElement('details');
   const row=(a,v)=>'<div class="ops-line"><span>'+esc(a)+'</span><b>'+esc(v)+'</b></div>';
   item.innerHTML='<summary>'+esc(b.name)+' · '+fmt(b.live)+' '+L('live','masu rai')+' · '+(Number.isFinite(age)?age+' '+L('days','kwanaki'):'—')+' · '+(weight?fmt(weight)+' g':L('No weight','Babu nauyi'))+'</summary>'+
    row(L('Last sample','An auna'),date||'—')+row(L('Feed used','Abinci'),fmt(b.feed)+' kg')+row('FCR',g.fcr?.toFixed(2)||'—')+
    row(L('Deaths','Mutuwa'),fmt(b.dead)+(b.initial?' · '+fmt(100*b.dead/b.initial)+'%':''))+
    row(L('Survival','Masu rai'),b.initial?fmt(100*(1-b.dead/b.initial))+'%':'—')+
    row(g.eta?L('Target weight date','Ranar nauyi'):L('Planned market date','Ranar kasuwa'),eta||'—')+Broilers.unitCost(b,true);
   if(f&&b.live>0&&!f.unpriced&&[f.revenue,f.expenses,f.feed_cost].every(x=>x!=null&&Number.isFinite(+x))&&(+f.expenses+ +f.feed_cost)>0){
    item.insertAdjacentHTML('beforeend','<h3>'+L('Estimate batch profit','Hasashen riba')+'</h3><label>'+L('Expected price per bird (₦)','Farashin kaza (₦)')+'<input type="number" min="0" step="0.01" required></label><label>'+L('Remaining costs including overhead (₦)','Sauran kuɗi (₦)')+'<input type="number" min="0" step="0.01" required></label><output aria-live="polite"></output><small>'+L('Assumes all live birds sell. Includes sales to date and recorded batch costs. Include any unassigned costs above. Estimates are not saved.','Ana ɗauka za a sayar da duk kajin da suka rage. Ƙara sauran kuɗi. Ba a adana hasashe.')+'</small>');
    const [price,extra]=item.querySelectorAll('input');
    item.oninput=()=>{item.querySelector('output').textContent=price.validity.valid&&extra.validity.valid?L('Projected profit','Hasashen riba')+' · ₦'+fmt(+f.revenue+b.live*price.valueAsNumber-f.expenses-f.feed_cost-extra.valueAsNumber):''};
   }
   host.append(item);
  }
  hero.after(host);
 }
 const costQuestion=()=>L('What is the cost per broiler in each active batch?','Nawa ne kuɗin kowace kaza a kowane rukuni?');
 async function costReport(){
  const r=await Broilers.report();
  if(r.error)throw r.error;
  const rows=(r.data||[]).filter(b=>b.status==='active'&&b.finance);
  const lines=rows.map(b=>{
   const f=b.finance,n=+b.live+ +b.sold,total=+f.feed_cost+ +f.expenses;
   return b.name+' · '+(n>0&&total>0&&!f.unpriced&&f.expenses!=null&&f.feed_cost!=null?
    (f.estimated?'≈ ':'')+'₦'+(total/n).toLocaleString('en-NG',{maximumFractionDigits:2}):L('Check batch costs and feed prices','Duba kuɗin rukuni da farashin abinci'));
  });
  return {reply:lines.length?lines.join('\n')+'\n\n'+L('Feed consumed and assigned expenses divided by live and sold birds. Shared costs excluded.','Kuɗin abinci da sauran kuɗin rukuni an raba da kaji masu rai da waɗanda aka sayar. Banda kuɗin gama gari.'):L('No active batches.','Babu rukuni.'),sources:[L('Synced batch costs','Kuɗin rukuni')]};
 }
 return {read,current,meat,layers,settings,sale,overview,costQuestion,costReport};
})();
