// Staff presets are shortcuts. The database independently checks each saved permission.
const Staff=(()=>{
 let me=null;
 const L=(a,b)=>localLabel(a,b);
 const roles={
  general:['General Duties Staff','Ma’aikacin gama gari','log tasks sales stock feed weather'],
  manager:['Farm Manager','Manajan gona','log production tasks assign sales stock feed purchase weather'],
  accountant:['Accountant','Akawu','finance sales stock tasks'],
  supervisor:['Supervisor','Mai sa ido','production tasks assign stock feed weather'],
  attendant:['Farm Attendant','Mai kula da kaji','log tasks weather'],
  sales:['Sales Officer','Mai sayarwa','sales stock tasks'],
  store:['Storekeeper','Mai kula da ma’aji','feed purchase tasks'],
  vet:['Veterinary Officer','Likitan dabbobi','production tasks assign weather']
 };
 const rights={
  log:['Enter daily records and weights, view pen history','Rubuta rikodi da nauyi'],
  production:['Review production, mortality and health notes','Duba samarwa da mutuwa'],
  tasks:['Complete assigned and shared tasks','Yin ayyuka'],
  assign:['Assign and reschedule team tasks','Raba ayyukan ma’aikata'],
  sales:['Record sales and issue receipts','Rikodin ciniki da rasit'],
  egg_count:['Record whole-farm egg counts','Rubuta ƙidayar ƙwai na gona'],
  stock:['View farm egg quantity','Duba yawan ƙwai'],
  feed:['View feed quantities and days left','Duba ragowar abinci'],
  purchase:['Record feed purchases and supplier bills','Rubuta sayen abinci'],
  finance:['All pens, sales, expenses, payments and financial reports','Duk gidaje da rahoton kuɗi'],
  weather:['View cached heat warnings','Duba gargadin zafi']
 };
 const label=([en,ha])=>L(en,ha);
 const roleNames=a=>a.map(k=>roles[k]?label(roles[k]):'').join(' · ');
 const can=k=>role==='worker'&&me?.enabled===true&&me.permissions.includes(k);
 const managed=()=>role==='worker'&&!!me;
 async function refresh(){
  if(!scope||role!=='worker'||!navigator.onLine)return false;
  const id=scope,epoch=generation;
  try{
   const p=await access();
   if(scope!==id||epoch!==generation)return false;
   if(p?.revision!==me?.revision||p?.enabled!==me?.enabled||p?.fid!==me?.fid||p?.work_day!==me?.work_day&&tab==='work'){
    $('#app').textContent=t('loading');await load();return true;
   }
   if(p&&me){me.done=p.done;me.work_day=p.work_day}
  }catch{}
  return false;
 }
 async function production(){
  const v=$('#v');
  v.innerHTML='<section class="op-hero"><small>'+t('nav_prod')+'</small><strong>'+L('Recent pen records','Rikodin gidaje')+'</strong><span>'+L('Latest 7 records per pen','Rikodi 7 na ƙarshe')+'</span></section>';
  if(!pens.length)v.append(L('No active pens assigned.','Babu gidaje.'));
  for(const p of pens){
   const r=await sb.from('staff_counts').select('log_date,eggs_good,eggs_cracked,feed_kg,water_litres,deaths,note,avg_weight_g').eq('flock_id',p.id).order('log_date',{ascending:false}).limit(7);
   if(!v.isConnected)return;
   const rows=r.data||[];
   v.insertAdjacentHTML('beforeend','<section><h2>'+esc(p.pen_name)+'</h2>'+(r.error?L('Reopen to retry.','A sake dubawa.'):rows.map(x=>'<h3>'+esc(x.log_date)+'</h3>'+line(L('Feed / Water','Abinci / Ruwa'),x.feed_kg+' kg · '+(x.water_litres??'—')+' L')+line(L('Deaths','Mutuwa'),x.deaths||0)+(p.stage==='rearing'?line(L('Weight','Nauyi'),(x.avg_weight_g??'—')+' g'):line(L('Good / Broken eggs','Ƙwai / Fasassu'),x.eggs_good+' / '+(x.eggs_cracked||0)))+(x.note?'<p>'+esc(x.note)+'</p>':'')).join('')||L('No records','Babu rikodi'))+'</section>');
  }
 }
 function links(){
  const items=[['work',L('My work','Ayyukana')],['log',t('nav_log'),'log'],['sched',t('nav_sched'),'tasks'],['sales',t('nav_sales'),'sales'],['dash',t('nav_prod'),'production'],['exp',t('nav_exp'),'finance'],['money',t('nav_fin'),'finance']];
  return items.filter(a=>!a[2]||can(a[2]));
 }
 const line=(k,v)=>'<div class="ops-line"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>';
 const check=(group,k,name,on)=>'<label class="op-check"><input type="checkbox" name="'+group+'" value="'+esc(k)+'" '+(on?'checked':'')+'>'+esc(name)+'</label>';
 async function team(box,workers,loaded){
  const f=farm.id;
  const [results,team,history]=await Promise.all([loaded,sb.rpc('staff_team',{f}),sb.rpc('staff_history',{f})]);
  if(!box.isConnected||farm?.id!==f||!owner_ok())return;
  const heading=box.querySelector('h2');
  heading.textContent=L('Staff & Permissions','Ma’aikata da izini');
  heading.insertAdjacentHTML('afterend','<p>'+L('Share a join code privately. Once the employee joins, choose roles and pens here to activate access.','Bayan shiga da lamba, zaɓi aiki da gidaje don ba da izini.')+'</p>');
  if(team.error||!Array.isArray(team.data)){
   heading.insertAdjacentHTML('afterend','<p class="err">'+L('Unable to load permissions. Reopen to retry.','A sake dubawa.')+'</p>');return;
  }
  for(const b of box.querySelectorAll('[data-rmu]')){
   const u=team.data.find(a=>a.user_id===b.dataset.rmu);if(!u)continue;
   const row=b.closest('.row'),card=document.createElement('section'),st=results?.data?.team?.find(x=>x.user_id===u.user_id);
   card.className='staff-card';row.before(card);card.append(row);
   const profile=u.profile,active=profile?.enabled;
   const info=profile?(active?roleNames(profile.roles):profile.roles.length?L('Suspended','An dakatar'):L('Awaiting activation','Ana jiran izini')):L('Existing access · choose a role to change it','Tsohon izini');
   const ids=(u.pens||[]).filter(id=>pens.some(p=>p.id===id));
   const daily=profile?.daily||[];
   const tasks=results?.data?.tasks?.filter(x=>profile?.all_pens||ids.includes(x.id))||[];
   card.insertAdjacentHTML('beforeend','<h3>'+esc([profile?.full_name,info].filter(Boolean).join(' · '))+'</h3>'+
     line(L('Pens and batches','Gidaje'),profile?.all_pens?L('All','Duka'):ids.length)+
     line(L('Records today','Rikodin yau'),st?.recorded??'—')+line(L('Last entry','Na ƙarshe'),st?.last_entry?new Date(st.last_entry).toLocaleDateString('en-GB',{timeZone:'Africa/Lagos'}):'—')+
     daily.map(x=>line(x,u.done?.includes(x)?'✓':L('Pending','Ana jira'))).join('')+tasks.map(x=>line(x.title,x.due)).join('')+
     '<details class="staff-editor"><summary>'+L('Roles, duties & access','Ayyuka da izini')+'</summary></details>');
   const editor=card.querySelector('details');
   editor.ontoggle=()=>{if(editor.open&&!editor.querySelector('form'))edit(editor,u,ids,f)};
   if(profile?.roles.length){
    const toggle=document.createElement('button');toggle.className='link';
    toggle.textContent=active?L('Suspend access','Dakatar'):L('Reactivate','Sake kunnawa');
    toggle.onclick=async()=>{
     if(!confirm(toggle.textContent+' · '+u.email+'?'))return;
     toggle.disabled=true;
     const {error}=await sb.rpc('staff_save',{f,worker:u.user_id,rev:profile.revision,settings:{...profile,pens:ids,enabled:!active}});
     if(error){toggle.disabled=false;alert(error.message)}else if(box.isConnected)viewFarm(true);
    };
    card.append(toggle);
   }
  }
  const audit=document.createElement('details');audit.className='staff-editor';
  audit.innerHTML='<summary>'+L('Recent staff activity','Ayyukan ma’aikata')+'</summary>';
  if(history.error)audit.append(L('History unavailable','Babu tarihi'));
  else for(const event of history.data||[]){
   const member=id=>workers.find(u=>u.user_id===id)?.email||id?.slice(0,8)||'—';
   const action=event.action==='access'?L('Access changed by owner','An sauya izini'):event.action.replaceAll('_',' ').toLowerCase();
   const d=document.createElement('details');d.innerHTML='<summary>'+esc(member(event.uid)+' · '+action)+'</summary><small>'+esc(new Date(event.created).toLocaleString('en-GB',{timeZone:'Africa/Lagos'}))+' WAT</small>';
   const {before,after}=event.record;
   for(const [key,val] of Object.entries(after||{})){
    if(['fid','uid','farm_id','created_at','id','changed','revision'].includes(key)||JSON.stringify(before?.[key]??null)===JSON.stringify(val))continue;
    d.insertAdjacentHTML('beforeend',line(key.replaceAll('_',' '),(before?.[key]!=null?String(before[key])+' → ':'')+String(val??'—')));
   }
   audit.append(d);
  }
  box.append(audit);
 }
 function edit(root,u,ids,f){
  const p=u.profile||{},form=document.createElement('form');
  const chosen=p.roles?.length?p.roles:['general'];
  const preset=keys=>new Set(keys.flatMap(k=>roles[k][2].split(' ')));
  const permissions=p.roles?.length?new Set(p.permissions):preset(chosen);
  const field=(title,k,type='text')=>'<label>'+title+'<input name="'+k+'" type="'+type+'" maxlength="100" value="'+esc(p[k]||'')+'"></label>';
  form.innerHTML=field(L('Full name','Cikakken suna'),'full_name')+field(L('Job title','Matsayi'),'job')+
   '<fieldset><legend>'+L('Roles · select one or more','Zaɓi aiki')+'</legend>'+Object.entries(roles).map(([k,r])=>check('roles',k,label(r),chosen.includes(k))).join('')+'</fieldset>'+
   '<fieldset><legend>'+L('Pen access','Izinin gidaje')+'</legend>'+check('all_pens','all',L('All current and future pens','Duk gidaje'),p.all_pens||false)+
   '<div class="staff-pens">'+pens.map(x=>check('pens',x.id,x.pen_name,ids.includes(x.id))).join('')+'</div></fieldset>'+
   field(L('Start · WAT','Farawa'),'starts','time')+field(L('Finish · WAT','Rufewa'),'ends','time')+
   '<label class="staff-wide">'+L('Daily checklist · one duty per line','Aikin yau da kullum · layi ɗaya ga kowane aiki')+'<textarea name="daily" rows="4" maxlength="1900">'+esc((p.daily||[]).join('\n'))+'</textarea></label>'+
   '<details><summary>'+L('Custom permissions','Izini na musamman')+'</summary>'+Object.entries(rights).map(([k,v])=>check('permissions',k,label(v),permissions.has(k))).join('')+'</details>'+
   '<p class="staff-rights"></p><p role="alert" class="err"></p><button class="primary">'+(p.enabled?L('Save access','Adana'):L('Activate staff','Ba da izini'))+'</button>';
  root.append(form);
  if(FarmMode.meat())form.querySelectorAll('[name=permissions][value=stock],[name=permissions][value=egg_count]').forEach(i=>i.closest('label').hidden=true);
  const nodes=k=>[...form.querySelectorAll('[name='+k+']')],values=k=>nodes(k).filter(i=>i.checked).map(i=>i.value);
  const input=k=>form.elements.namedItem(k),all=input('all_pens'),err=form.querySelector('[role=alert]');
  function update(){
   const set=new Set(values('permissions'));
   if(set.has('egg_count'))set.add('stock');
   if(set.has('assign'))set.add('tasks');
   if(set.has('purchase'))set.add('feed');
   if(set.has('finance'))set.add('sales');
   for(const b of nodes('permissions'))b.checked=set.has(b.value);
   if(set.has('finance'))all.checked=true;
   all.disabled=set.has('finance');
   form.querySelector('.staff-pens').hidden=all.checked;
   form.querySelector('.staff-rights').textContent=L('Access','Izini')+' · '+[...set].filter(k=>!FarmMode.meat()||!['egg_count','stock'].includes(k)).map(k=>label(rights[k])).join(' • ');
  }
  form.onchange=e=>{
   if(e.target.name==='roles'){
    const set=preset(values('roles'));
    for(const b of nodes('permissions'))b.checked=set.has(b.value);
   }
   if(all.disabled&&!values('permissions').includes('finance'))all.checked=false;
   update();
  };
  update();
  form.onsubmit=async e=>{
   e.preventDefault();const save=form.querySelector('.primary');if(save.disabled||!owner_ok()||farm.id!==f)return;
   const val=k=>input(k).value.trim();
   const settings={enabled:true,roles:values('roles'),permissions:values('permissions'),full_name:val('full_name'),job:val('job'),daily:[...new Set(val('daily').split('\n').map(x=>x.trim()).filter(Boolean))],starts:val('starts')||null,ends:val('ends')||null,all_pens:all.checked,pens:all.checked?[]:values('pens')};
   if(!settings.roles.length){err.textContent=L('Choose a role.','Zaɓi aiki.');return}
   if(settings.daily.length>20){err.textContent=L('Use up to 20 daily duties.','Ayyuka 20 kawai.');return}
   if(!settings.all_pens&&!settings.pens.length&&settings.permissions.some(k=>['production','log'].includes(k))){err.textContent=L('Select pens or allow all pens.','Zaɓi gidaje.');return}
   if(!confirm([u.email,roleNames(settings.roles),all.checked?L('All pens','Duka'):settings.pens.length+' '+L('pens','gidaje'),form.querySelector('.staff-rights').textContent].join('\n')))return;
   save.disabled=true;
   const r=await sb.rpc('staff_save',{f,worker:u.user_id,rev:p.revision||0,settings});
   if(!form.isConnected)return;
   if(r.error){err.textContent=r.error.message;save.disabled=false;return}
   viewFarm(true);
  };
 }
 async function dashboard(){
  const v=$('#v'),p=me,id=scope;
  const daily=p.daily||[],done=p.done||[];
  const captions=[p.job,roleNames(p.roles)].filter(Boolean).join(' · ');
  const shift=[p.starts,p.ends].filter(Boolean).map(x=>x.slice(0,5)).join(' – ');
  v.innerHTML='<section class="op-hero"><small>'+esc(captions)+'</small><strong>'+esc(p.full_name||L('My work','Ayyukana'))+'</strong><span>'+today()+(shift?' · '+esc(shift)+' WAT':'')+'</span></section>'+
   '<div class="staff-nav">'+links().slice(1).map(([k,n])=>'<button data-job="'+k+'">'+icon(k)+esc(n)+'</button>').join('')+'</div>'+
   (daily.length?'<section><h2>'+L('Daily checklist','Ayyukan yau')+'</h2>'+daily.map((d,i)=>'<button class="wd-row" data-duty="'+i+'" '+(done.includes(d)?'disabled':'')+'>'+(done.includes(d)?'✓ ':'○ ')+esc(d)+'</button>').join('')+'</section>':'')+
   '<div id="staff-today"></div><div id="staff-stock"></div>'+
   (pens.length?'<section><h2>'+L('My pens & batches','Gidajena')+'</h2>'+pens.map(x=>line(x.pen_name,x.broiler?'Broilers':t(x.stage==='rearing'?'stagerear':'stagelay'))).join('')+'</section>':'')+
   '<button class="link" id="refresh-access">'+L('Refresh duties & access','Sabunta izini')+'</button>';
  v.querySelector('#refresh-access').onclick=()=>load();
  for(const b of v.querySelectorAll('[data-job]'))b.onclick=()=>{tab=b.dataset.job;renderApp()};
  for(const b of v.querySelectorAll('[data-duty]'))b.onclick=async()=>{
   const d=daily[+b.dataset.duty];if(!confirm(L('Mark complete?','An gama?')+' '+d))return;
   b.disabled=true;
   const r=await sb.rpc('staff_check',{d});
   if(r.error){alert(r.error.message);b.disabled=false;return}
   done.push(d);p.done=done;b.textContent='✓ '+d;
  };
  const [r,tasks,logs,feed]=await Promise.all([
   can('stock')||can('weather')?sb.rpc('staff_summary',{f:farm.id}):null,
   can('tasks')?sb.from('farm_tasks').select('title,due_date,due_time').eq('farm_id',farm.id).is('done_on',null).lte('due_date',today()).order('due_date').limit(6):null,
   can('log')?sb.from('daily_logs').select('flock_id').eq('log_date',today()):null,
   can('feed')?sb.rpc('feed_stock'):null]);
  if(!v.isConnected||id!==scope||me!==p)return;
  const weather=r?.data?.forecast,items=feed?.data||[];
  const cards=[];
  if(logs)cards.push(line(L('Pens recorded today','Rikodin yau'),logs.error?'—':pens.filter(p=>logs.data.some(x=>x.flock_id===p.id)).length+' / '+pens.length));
  if(!FarmMode.meat()&&can('stock'))cards.push(line(L('Egg stock · crates','Kwandon ƙwai'),r?.data?.crates==null?'—':Number(r.data.crates).toLocaleString('en-NG',{maximumFractionDigits:2})));
  if(can('weather'))cards.push(line(L('Next 24h · peak heat risk','Zafin awanni 24'),weather?([L('Low','Ƙasa'),L('Watch','Kula'),L('High','Babba')][weather.risk]||'')+' · '+weather.t+'°C':L('Forecast unavailable','Babu hasashe')));
  if(tasks)cards.push('<h3>'+L('Due and overdue','Ayyukan da suka rage')+'</h3>'+(tasks.error?'—':tasks.data.map(x=>line(x.title,x.due_date+' '+(x.due_time||'').slice(0,5))).join('')||L('None due','Babu')));
  if(cards.length)v.querySelector('#staff-today').innerHTML='<section>'+cards.join('')+'</section>';
  if(!FarmMode.meat()&&can('egg_count')&&!can('finance'))EggCheck.mount(v.querySelector('#staff-today section'),today());
  if(feed){
   const box=v.querySelector('#staff-stock');
   box.innerHTML='<section><h2>'+t('nav_feed')+'</h2>'+(feed.error?'—':items.map(i=>line(i.name,Number(i.stock_kg).toLocaleString('en-NG')+' kg'+(i.days_left!=null?' · '+i.days_left+L(' days',' kwanaki'):''))).join('')||L('No feed items','Babu abinci'))+'</section>';
   if(can('purchase')&&items.length)purchase(box,items);
  }
 }
 function purchase(box,items){
  const form=document.createElement('form'),fid=farm.id,request=crypto.randomUUID();
  form.innerHTML='<h2>'+L('Receive feed','Karɓi abinci')+'</h2><label>'+t('nav_feed')+'<select name="item">'+items.map(i=>'<option value="'+i.feed_item_id+'">'+esc(i.name)+'</option>').join('')+'</select></label>'+
   '<label>'+t('date')+'<input name="day" type="date" required value="'+today()+'" max="'+today()+'"></label>'+
   '<label>kg<input name="kg" type="number" step="0.001" min="0.001" required></label><label>₦ / kg<input name="price" type="number" step="0.01" min="0.01" required></label>'+
   '<label>'+L('Supplier','Mai kawo kaya')+'<input name="supplier" required></label><label>'+L('Amount paid','An biya')+'<input name="paid" type="number" step="0.01" min="0" required></label><output></output><p role="alert"></p><button class="primary">'+t('save')+'</button>';
  box.append(form);
  const x=form.elements,amount=()=>Trade.round(+x.kg.value*+x.price.value);
  form.oninput=()=>{x.paid.max=amount();form.querySelector('output').textContent='₦'+amount().toLocaleString('en-NG')};
  form.onsubmit=async e=>{
   e.preventDefault();const b=form.querySelector('button');
   if(b.disabled||!can('purchase')||!confirm(L('Record purchase?','A adana?')+' ₦'+amount()))return;
   b.disabled=true;
   const r=await sb.rpc('sync_feed_purchase',{p_request:request,p_farm:fid,p_item:x.item.value,p_date:x.day.value,p_qty:+x.kg.value,p_unit:'kg',p_bag_kg:null,p_price:+x.price.value,p_supplier:x.supplier.value.trim(),p_batch:null,p_expiry:null,p_amount_paid:+x.paid.value,p_notes:null});
   if(!form.isConnected)return;
   if(r.error){form.querySelector('[role=alert]').textContent=r.error.message;b.disabled=false;return}
   await dashboard();
  };
 }
 async function access(){
  const r=await sb.rpc('staff_access');
  if(r.error)throw r.error;
  return r.data;
 }
 function wait(){
  $('#app').innerHTML='<main><section><h2>'+L('Staff access paused','An dakatar da izini')+'</h2><p>'+L('Ask the farm owner to activate your account in Staff & Permissions.','Tuntuɓi mai gona domin samun izini.')+'</p><button class="primary">'+L('Check again','Sake dubawa')+'</button><button class="link">'+t('signout')+'</button></section></main>';
  $('#app .primary').onclick=()=>load();$('#app .link').onclick=()=>logout();
 }
 return {production,refresh,team,can,links,managed,dashboard,access,wait,set:p=>{me=p},profile:()=>me,counts:()=>managed()?'staff_counts':'flock_daily'};
})();
