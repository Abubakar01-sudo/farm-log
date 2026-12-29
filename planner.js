// Task visibility and completion are checked again by the database.
const Planner=(()=>{
 const manage=()=>owner_ok()||Staff.can('assign');
 const L=(en,ha)=>localLabel(en,ha),shared=()=>L('Shared · whole team','Dukkan ma’aikata');
 const kinds=['task','feeding','vaccination','medication','health'];
 const time=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Lagos',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 const clock=x=>(x.due_time||'').slice(0,5);
 const overdue=x=>!x.done_on&&(x.due_date<today()||x.due_date===today()&&!!clock(x)&&clock(x)<time());
 const staffKey=id=>'task-team:'+id;
 const option=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
 const staffOptions=team=>option('',shared())+team.map(u=>option(u.user_id,u.email||u.user_id.slice(0,8))).join('');
 async function team(){
  const id=scope;
  if(!manage())return [];
  if(Staff.can('assign')){const r=await sb.rpc('staff_team',{f:farm.id});return r.error||id!==scope?null:r.data}
  const r=await sb.from('app_users').select('user_id,email').eq('farm_id',farm.id).eq('role','worker').order('email');
  if(r.error||id!==scope||!manage())return null;
  if(id)await local('put',staffKey(id),r.data).catch(()=>{});
  return r.data;
 }
 async function offlineOptions(id){
  const users=await local('get',staffKey(id)).catch(()=>[]);
  return id===scope&&owner_ok()?staffOptions(users||[]):'';
 }
 function open(users,task={},onSaved){
  if(!manage()||document.querySelector('#rsbox'))return;
  const editing=!!task.id,id=scope,fid=farm.id;
  const box=document.createElement('dialog');box.id='rsbox';box.className='plan-editor';
  const fields=(label,key,html)=>'<label>'+label+'<select id="tk_'+key+'">'+html+'</select></label>';
  box.innerHTML='<form><div class="plan-top"><h2>'+L(editing?'Edit task':'New task',editing?'Gyara aiki':'Sabon aiki')+'</h2><button type="button" id="tk_x">'+t('cancelb')+'</button></div>'+
   '<label>'+t('ttitle')+'<input id="tk_t" required></label>'+
   fields(L('Assign to','Miƙa wa'),'a',staffOptions(users||[]))+
   '<small id="plan-help"></small>'+
   fields(t('tflock'),'f',option('',t('wholefarm'))+pens.map(p=>option(p.id,p.pen_name)).join(''))+
   fields(t('ttype'),'k',kinds.map(k=>option(k,t('k_'+k))).join(''))+
   '<div class="plan-dates"><label>'+t('duedate')+'<input type="date" id="tk_d" required></label><label>'+L('Time · WAT (optional)','Lokaci · WAT')+'<input type="time" id="tk_time"></label></div>'+
   '<label>'+t('notesopt')+'<textarea id="tk_n" rows="2"></textarea></label><small>'+t('remonly')+'</small><p id="tk_m" class="err" role="alert"></p><button class="primary" id="tk_go">'+t('saveb')+'</button></form>';
  const field=k=>box.querySelector('#tk_'+k),msg=field('m'),save=field('go');
  if(task.flock_id&&!pens.some(p=>p.id===task.flock_id))field('f').add(new Option(L('Archived pen','Rufaffen gida'),task.flock_id));
  if(task.assigned_to&&!users?.some(u=>u.user_id===task.assigned_to)){
   field('a').add(new Option(L('Select a new assignee','Zaɓi wani ma’aikaci'),task.assigned_to));
  }
  for(const [k,val] of Object.entries({t:task.title,k:task.kind||'task',d:task.due_date||today(),time:clock(task),f:task.flock_id,a:task.assigned_to,n:task.notes}))field(k).value=val||'';
  const help=box.querySelector('#plan-help');
  field('a').onchange=()=>{help.textContent=!users?L('Staff list unavailable. Reconnect and retry.','A sake haɗawa.'):!users.length?L('Add staff in Farm Management → Team to assign an individual.','Ƙara ma’aikata a Sashen Gona.'):field('a').value?L('Visible to the manager and selected staff member.','Manaja da ma’aikacin da aka zaɓa ne kawai za su gani.'):L('Anyone on your team can complete this task.','Kowane ma’aikaci zai iya yin wannan aiki.')};
  field('a').onchange();
  const close=()=>{box.close();box.remove()};
  field('x').onclick=close;box.oncancel=e=>{e.preventDefault();if(!save.disabled)close()};
  document.body.append(box);box.showModal();farmHistory.overlay(box,close);
  box.querySelector('form').onsubmit=async e=>{
   e.preventDefault();if(save.disabled||scope!==id||!manage())return;
   const val=k=>field(k).value.trim(),assigned=val('a')||null;
   if(!val('t')){msg.textContent=t('ttitle')+'?';return}
   if(assigned&&!users?.some(u=>u.user_id===assigned)){msg.textContent=L('Select a current worker or share with everyone.','Zaɓi ma’aikaci.');return}
   if(!users&&!assigned&&!confirm(L('Staff list unavailable. Share with the whole team?','A raba wa kowa?')))return;
   const row={title:val('t'),kind:val('k'),notes:val('n')||null,assigned_to:assigned,due_date:val('d'),due_time:val('time')||null,flock_id:val('f')||null};
   save.disabled=field('x').disabled=true;msg.textContent='';
   try{
    const r=editing?await sb.from('farm_tasks').update(row).eq('farm_id',fid).eq('id',task.id).eq('task_revision',task.task_revision).is('done_on',null).select('id').maybeSingle():
      await sb.from('farm_tasks').insert({...row,farm_id:fid});
    if(r.error||editing&&!r.data)throw Error(r.error?.message||L('Task changed. Refresh the schedule.','An canza aiki. Sake dubawa.'));
    if(box.isConnected&&id===scope){close();onSaved(row)}
   }catch(err){msg.textContent=err.message}
   finally{save.disabled=field('x').disabled=false}
  };
 }
 async function fromForecast(button,day){
  if(!manage()||offlineSession||!navigator.onLine)return;
  const id=scope;button.disabled=true;const users=await team();button.disabled=false;
  if(!button.isConnected||scope!==id||!manage())return;
  const hot=day.risk>0;
  open(users,{due_date:day.date,kind:hot?'health':'task',title:hot?L('Check pen temperature, water and airflow','Duba zafi, ruwa da iska'):day.rain?L('Check drainage and dry feed storage','Duba magudanar ruwa da ma’ajiyar abinci'):L('Check pen conditions','Duba yanayin gida'),
   notes:L('Outdoor forecast at planning time','Hasashen waje')+' · '+day.date+' · '+Math.round(day.high)+'°C / '+Math.round(day.low)+'°C'+(day.rain?' · '+L('Rain possible','Akwai yiwuwar ruwa'):'')},()=>{
   if(tab==='sched')view('open',L('Task scheduled','An tsara aiki'));
   else {button.textContent=L('Scheduled · View tasks →','An tsara · Duba ayyuka →');button.onclick=()=>{tab='sched';renderApp()}}
  });
 }
 async function view(active='open',notice='',filter='all'){
  const v=$('#v'),id=scope,manager=manage(),fid=farm.id,token=Symbol();
  v.planToken=token;v.innerHTML='<p>…</p>';
  const valid=()=>v.isConnected&&scope===id&&v.planToken===token;
  const [res,users]=await Promise.all([costRows('farm_tasks','flock_id,title,kind,due_date,due_time,notes,done_on,done_by,assigned_to,task_revision','due_date','0001-01-01','9999-12-31',q=>q.eq('farm_id',fid)),team()]);
  if(!valid())return;
  if(res.error){v.innerHTML='<p class="err">'+esc(res.error.message)+'</p><button id="plan-retry">'+L('Retry','Sake dubawa')+'</button>';v.firstElementChild.nextElementSibling.onclick=()=>view(active);return}
  const rows=res.data,who=x=>!x.assigned_to?shared():!manager?L('Assigned to me','An ba ni'):users?.find(u=>u.user_id===x.assigned_to)?.email||L('Check staff assignment','Duba ma’aikaci');
  const staff=manager?option('all',L('All staff','Dukkan ma’aikata'))+staffOptions(users||[]):option('all',L('My tasks & shared','Ayyukana da na kowa'))+option('mine',L('Assigned to me','An ba ni'))+option('',shared());
  const title=manager?L('Team schedule','Jadawalin ma’aikata'):L('My schedule','Jadawalina');
  const categories=[['open','Open','A buɗe'],['today','Today','Yau'],['later','Upcoming','Mai zuwa'],['done','Completed','An gama']];
  v.innerHTML='<section class="op-hero plan-hero"><small>'+icon('sched')+title+' · '+today()+'</small><strong></strong><span></span>'+(manager?'<button id="addt">＋ '+L('New task','Sabon aiki')+'</button>':'')+'</section>'+
    '<p class="ok" role="status" id="plan-msg">'+esc(notice)+'</p>'+
    '<div class="op-tabs plan-nav">'+categories.map(([k,en,ha])=>'<button data-plan="'+k+'">'+L(en,ha)+'</button>').join('')+'</div>'+
    '<div class="plan-tools"><select aria-label="'+L('Filter by staff','Zaɓi ma’aikaci')+'">'+staff+'</select><button id="plan-refresh">'+L('Refresh','Sabunta')+'</button></div>'+
    (users===null?'<p class="err">'+L('Staff list unavailable. Retry to assign tasks.','A sake dubawa.')+'</p>':'')+
    (owner_ok()?'<details class="plan-forecast"><summary>'+icon('sun')+L('Plan around the weather','Tsara bisa yanayi')+'</summary><section class="wx" id="wx-plan"></section></details>':'')+
    '<div id="plan-rows"></div><p class="cost-note">'+t('remonly')+'</p>';
  const out=v.querySelector('#plan-rows'),picker=v.querySelector('.plan-tools select'),msg=v.querySelector('#plan-msg');
  if([...picker.options].some(o=>o.value===filter))picker.value=filter;
  const again=note=>valid()?view(active,note,picker.value):null;
  const saved=()=>valid()?view('open',L('Task saved','An adana aiki')):null;
  if(manager){
   v.querySelector('#addt').onclick=()=>open(users,{},saved);
   const wx=v.querySelector('.plan-forecast');if(wx)wx.ontoggle=()=>{if(wx.open&&!wx.querySelector('.wx').childNodes.length)FarmWeather.panel(wx.querySelector('.wx'))};
  }
  function render(){
   const subset=rows.filter(x=>picker.value==='all'||(picker.value==='mine'?!!x.assigned_to:(x.assigned_to||'')===picker.value));
   const pending=subset.filter(x=>!x.done_on),done=subset.filter(x=>x.done_on).sort((a,b)=>b.done_on.localeCompare(a.done_on));
   const late=pending.filter(overdue),due=pending.filter(x=>x.due_date===today()&&!overdue(x));
   v.querySelector('.plan-hero strong').textContent=pending.length+' '+L('open','a buɗe');
   v.querySelector('.plan-hero span').textContent=late.length+' '+L('overdue','sun makara')+'   ·   '+due.length+' '+L('left today','sun rage yau')+'   ·   '+done.length+' '+L('done','an gama');
   for(const b of v.querySelectorAll('[data-plan]'))b.setAttribute('aria-pressed',String(active===b.dataset.plan));
   const order=x=>x.due_date+'T'+(clock(x)||'23:59');
   pending.sort((a,b)=>order(a).localeCompare(order(b)));
   const display=active==='done'?done:pending.filter(x=>active==='open'||(active==='today'?x.due_date===today():x.due_date>today()));
   out.innerHTML=display.map(x=>{
    const late=overdue(x),place=x.flock_id?pens.find(p=>p.id===x.flock_id)?.pen_name||L('Archived pen','Rufaffen gida'):t('wholefarm');
    return '<section class="plan-item'+(late?' late':'')+'"><div class="plan-top"><small>'+esc(t('k_'+x.kind))+' · '+esc(place)+'</small><b>'+(late?L('Overdue','Ya makara')+' · ':'')+(x.due_date===today()?t('today'):esc(x.due_date))+(clock(x)?' · '+clock(x)+' WAT':'')+'</b></div><h3>'+esc(x.title)+'</h3>'+
     '<div class="plan-who">'+icon('staff')+esc(who(x))+'</div>'+(x.notes?'<p>'+esc(x.notes)+'</p>':'')+
     (x.done_on?'<p class="ok">✓ '+t('donel')+' · '+esc(x.done_on)+' '+esc(x.done_by||'')+'</p>':'')+
     '<div class="plan-actions">'+(!x.done_on?'<button class="primary" data-dn="'+x.id+'">'+t('markdone')+'</button>':'')+
     (manager&&!owner_ok()?(!x.done_on?'<button data-edit="'+x.id+'">'+L('Edit / assign','Gyara / miƙa')+'</button>':''):manager?(x.done_on?'<button data-un="'+x.id+'">'+t('undo')+'</button>':'<button data-edit="'+x.id+'">'+L('Edit / assign','Gyara / miƙa')+'</button>')+'<button data-dt="'+x.id+'">'+t('remove')+'</button>':'')+'</div></section>';
   }).join('')||'<section class="plan-empty">'+L('No tasks in this view.','Babu aiki a nan.')+'</section>';
  }
  picker.onchange=render;
  for(const b of v.querySelectorAll('[data-plan]'))b.onclick=()=>{active=b.dataset.plan;render()};
  v.querySelector('#plan-refresh').onclick=()=>again('');
  out.onclick=async e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   const d=b.dataset,x=rows.find(r=>r.id===(d.edit||d.dn||d.un||d.dt));if(!x)return;
   if(d.edit)return open(users,x,saved);
   if(d.dt&&!confirm(t('remove')+' · '+x.title+'?'))return;
   b.disabled=true;
   const r=d.dt?await sb.from('farm_tasks').delete().eq('farm_id',fid).eq('id',x.id).eq('task_revision',x.task_revision).select('id').maybeSingle():
     await sb.rpc('complete_task',{p_id:x.id,p_undo:!!d.un});
   if(!valid())return;
   if(r.error||d.dt&&!r.data){b.disabled=false;msg.className='err';msg.textContent=r.error?.message||L('Task changed. Refresh.','A sake dubawa.');msg.scrollIntoView({block:'center'});return}
   await again(d.dn?L('Completed','An gama'):d.un?L('Reopened','An sake buɗewa'):L('Removed','An cire'));
  };
  render();
  if(valid())await rememberScreen('sched',v,id);
 }
 async function dueBanner(v){
  if(role!=='worker'||!scope||offlineSession||!navigator.onLine)return;
  const id=scope;
  const r=await sb.from('farm_tasks').select('id',{count:'exact',head:true}).eq('farm_id',farm.id).is('done_on',null).lte('due_date',today());
  if(!v.isConnected||id!==scope||r.error||!r.count)return;
  const btn=document.createElement('button');btn.type='button';btn.className='plan-banner';
  btn.textContent=L('Due today or overdue','Ayyukan yau da na baya')+' · '+r.count+' →';
  btn.onclick=()=>document.querySelector('#drawer [data-tab="sched"]')?.click();
  v.prepend(btn);
 }
 return {view,fromForecast,offlineOptions,dueBanner};
})();
