// Each record is committed independently so an upload cannot replace new entries.
let offlineSession=false, scope='', syncing=false, generation=0, feedChoices=[], badgeVersion=0;
let serverUnavailable=false;
const openLocal=new Promise((resolve,reject)=>{
  const r=indexedDB.open('farm-log-local',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('records');
  r.onsuccess=()=>resolve(r.result);
  r.onerror=()=>reject(r.error);
});
openLocal.catch(()=>{});
async function local(op,key,value){
  const db=await openLocal;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('records',op==='get'||op==='getAll'?'readonly':'readwrite');
    const s=tx.objectStore('records');
    const r=op==='put'?s.put(value,key):op==='getAll'?s.getAll(IDBKeyRange.bound(key,key+'\uffff')):s[op](key);
    tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error||Error('Storage unavailable'));
  });
}
const pending=(id=scope)=>local('getAll','pending:'+id+':');
const recordKey=x=>'pending:'+x.owner+':'+x.key;
const keep=x=>local('put',recordKey(x),x);
function clearIdentity(){
  serverUnavailable=false;
  offlineSession=false;generation++;scope='';farm=null;pens=[];feedChoices=[];role='worker';userEmail='';
  isAdmin=adminMode=aiOn=false;aiConv++;aiBusy=false;aiDraft='';aiMsgs=[];
  document.querySelectorAll('#rsbox,.sync-panel').forEach(x=>x.remove());
}
async function logout(){
  const old=scope;
  clearIdentity();
  if(old){
    await local('delete','ctx:'+old.split(':')[0]).catch(()=>{});
    await Promise.all(['home','dash','money','feed','sched','exp','sales'].map(view=>local('delete','screen:'+old+':owner:'+view).catch(()=>{})));
    await Promise.all(['dash','sales','sched'].map(view=>local('delete','screen:'+old+':worker:'+view).catch(()=>{})));
    localStorage.removeItem('price:'+old);
  }
  localStorage.removeItem('farmlog_ctx');localStorage.removeItem('farmlog_price');
  if(!navigator.onLine){localStorage.removeItem(authStorageKey);location.reload();return}
  const {error}=await sb.auth.signOut({scope:'local'});
  if(error&&isNet(error)){localStorage.removeItem(authStorageKey);location.reload();return}
  if(error)renderLogin(error.message);else welcome();
}
async function cacheIdentity(){
  if(!scope)return;
  await local('put','ctx:'+scope.split(':')[0],{scope,farm,role,pens,userEmail,feedChoices});
}
async function offlineStart(session){
  if(!session?.user||session.expires_at*1000<=Date.now())return renderLogin(t('needonline'));
  const c=await local('get','ctx:'+session.user.id).catch(()=>null);
  if(!c||c.scope!==session.user.id+':'+c.farm.id)return renderLogin(t('needonline'));
  ({scope,farm,role,pens,userEmail,feedChoices}=c);isAdmin=adminMode=aiOn=false;
  offlineSession=true;serverUnavailable=true;tab='log';renderApp();
}
async function updateBadge(){
  const el=$('#pend'),id=scope,ver=++badgeVersion;
  if(!el||!id)return;
  try{
    const rows=await pending(id);if(ver!==badgeVersion)return;
    const review=rows.filter(x=>x.review).length;
    const connected=navigator.onLine&&!serverUnavailable;
    el.dataset.alert=!!rows.length||!connected;
    const state=syncing&&navigator.onLine?'Syncing':connected?'Online':'Offline';
    el.textContent=state+' · '+(rows.length?rows.length+' pending'+(review?' · '+review+' review':''):connected?'Synced':'No pending entries');
  }catch{el.textContent='Local storage unavailable'}
}
// Tie feedback to one queued record. A different upload or a feed draft
// must never turn an unrelated message into a success.
function reportSync(item){
  if(item.owner!==scope)return;
  const msg=document.querySelector('#v [data-queued-key="'+item.key+'"]');
  const reviewText=lang==='ha'?'Duba bayanan da ke jira.':'Check Pending records. This entry needs review.';
  if(!msg||![t('savedoffline'),reviewText].includes(msg.textContent))return;
  msg.className=item.review?'err':'ok';
  msg.textContent=item.review
    ?reviewText
    :(lang==='ha'?'An adana a sabar.':'Synced to server.');
  if(!item.review)delete msg.dataset.queuedKey;
}
async function finishUpload(item){
  await local('delete',recordKey(item));
  reportSync(item);
}
async function queueEntry(kind,row,review=''){
  if(!scope)throw Error('Sign in again first.');
  const item={owner:scope,key:crypto.randomUUID(),kind,row,review,time:Date.now()};
  const msg=document.querySelector('#v form [role="status"]');
  await keep(item);
  if(msg&&!review)msg.dataset.queuedKey=item.key;
  updateBadge();return item;
}
async function saveOrQueue(kind,row){
  const owner=scope;
  if(navigator.onLine){
    try{
      const r=kind==='log'?await sb.from('daily_logs').upsert(row,{onConflict:'flock_id,log_date'}):await sb.from(kind==='sale'?'sales':'expenses').insert(row);
      if(!r.error||!isNet(r.error)){
        if(owner===scope&&serverUnavailable){serverUnavailable=false;updateBadge()}
        return {error:r.error,queued:false};
      }
      if(owner===scope)serverUnavailable=true;
    }catch(e){if(!isNet(e))return {error:e};if(owner===scope)serverUnavailable=true}
  }
  try{
    if(owner!==scope)throw Error('Account changed');
    await queueEntry(kind,row);return {queued:true};
  }catch(e){return {error:Error('Not saved. Check phone storage and sign in again. '+e.message)}}
}
async function syncQueue(){
  const id=scope,gen=generation;
  if(!id||syncing||!navigator.onLine)return;
  syncing=true;updateBadge();
  try{
    const rows=(await pending(id)).filter(x=>!x.review).sort((a,b)=>a.time-b.time);
    if(!rows.length&&!serverUnavailable)return;
    const {data:{user},error:authError}=await sb.auth.getUser();
    if(gen!==generation||id!==scope)return;
    if(authError&&isNet(authError))serverUnavailable=true;
    if(!user||gen!==generation||id!==user.id+':'+farm.id)return;
    serverUnavailable=false;
    if(!rows.length)return;
    const membership=await sb.from('app_users').select('farm_id,role').eq('user_id',user.id).maybeSingle();
    if(gen!==generation||id!==scope)return;
    if(membership.error&&isNet(membership.error))serverUnavailable=true;
    if(membership.data?.farm_id!==farm.id||membership.data.role!==role)return;
    for(const x of rows){
      if(gen!==generation||id!==scope||!navigator.onLine)break;
      const table={log:'daily_logs',sale:'sales',expense:'expenses',task:'farm_tasks',flock:'flocks'}[x.kind];
      if(!table)continue;
      const r=await sb.from(table).insert(x.row);
      if(r.error){
        if(isNet(r.error)){if(id===scope)serverUnavailable=true;break}
        if(r.error.code==='23505'&&x.kind!=='log'&&gen===generation){
          const existing=await sb.from(table).select('id').eq('id',x.row.id).eq('farm_id',farm.id).maybeSingle();
          if(existing.data?.id===x.row.id){await finishUpload(x);continue}
        }
        x.review=r.error.code==='23505'?'Record already exists. Compare before discarding this draft.':r.error.message;
        await keep(x);reportSync(x);continue;
      }
      await finishUpload(x);
      if(x.kind==='flock'&&scope===id)await loadPens();
    }
  }catch(e){
    if(isNet(e)){if(id===scope)serverUnavailable=true}
    else if($('#pend'))$('#pend').title='Sync incomplete. Check pending records.';
  }
  finally{syncing=false;updateBadge()}
}
async function showPending(){
  const id=scope,rows=await pending().catch(()=>null);
  if(!id||id!==scope)return;
  if(!rows)return alert('Local storage unavailable. Do not clear your browser data.');
  const panel=document.createElement('dialog');panel.className='sync-panel';
  panel.style.cssText='width:min(92%,460px);border:0;border-radius:18px;background:var(--card);color:var(--ink)';
  panel.innerHTML='<button class="link" style="float:right">Close</button><h2>Pending records</h2><p>Keep this browser data until all entries have synced.</p>';
  panel.querySelector('button').onclick=()=>panel.close();panel.onclose=()=>panel.remove();
  const button=(label,fn)=>{const b=document.createElement('button');b.className='link';b.textContent=label;b.onclick=fn;panel.append(b)};
  for(const x of rows){
    const p=document.createElement('p');p.style.overflowWrap='anywhere';p.style.whiteSpace='pre-wrap';
    p.textContent=x.kind+' · '+new Date(x.time).toLocaleString()+'\n'+(x.review||'Waiting to sync')+'\n'+Object.entries(x.row).map(([k,v])=>k+': '+v).join('\n');panel.append(p);
    if(x.review&&['sale','log','expense','task','flock'].includes(x.kind))button('Retry',async()=>{if(scope!==id)return;x.review='';await keep(x);panel.close();await syncQueue();showPending()});
    if(x.review)button('Discard reviewed copy',async()=>{if(scope===id&&confirm('Remove this saved copy from this phone?')){await local('delete',recordKey(x));panel.close();updateBadge();showPending()}});
  }
  if(navigator.onLine)button('Refresh from server',()=>{if(confirm('Reload your farm? Unsaved form input will be lost.'))location.reload()});
  if(!rows.length)panel.append('No pending entries.');
  else button('Sync now',async()=>{panel.close();await syncQueue();showPending()});
  document.body.append(panel);panel.showModal();
}
// Read-only snapshots contain no event handlers or active controls.
async function rememberScreen(view,node,id){
  if(!id||id!==scope||!navigator.onLine||node!==$('#v')||view!==tab||!['home','dash','money','feed','sched','exp','sales'].includes(view)||adminMode)return;
  const copy=node.cloneNode(true);
  if(view==='money')copy.insertAdjacentHTML('afterbegin','<p>'+esc(node.querySelector('#mf')?.value||'')+' – '+esc(node.querySelector('#mt')?.value||'')+'</p>');
  copy.querySelectorAll('form,button,input,select,textarea,nav,details:has(form),#xb,.noprint,.qa,script,iframe,object,embed,svg,img,a').forEach(x=>x.remove());
  copy.querySelectorAll('label,summary').forEach(x=>x.remove());
  for(const el of copy.querySelectorAll('*'))for(const a of [...el.attributes])if(!['class','style','colspan'].includes(a.name))el.removeAttribute(a.name);
  await local('put','screen:'+id+':'+role+':'+view,{html:copy.innerHTML,time:Date.now()}).catch(()=>{});
}
async function offlineView(view){
  const node=$('#v'),id=scope;
  if(view==='log')return viewLog();
  const snap=await local('get','screen:'+id+':'+role+':'+view).catch(()=>null);
  if(id!==scope||node!==$('#v')||view!==tab)return;
  node.innerHTML='<p class="al w">Offline · Pending changes are excluded from saved reports.</p>';
  const field=(title,name,type='text',extra='')=>`<label>${title}<input name="${name}" type="${type}" ${extra}></label>`;
  const number=(title,name,req='required')=>field(title,name,'number','step="any" min="0" '+req);
  const form=(title,body,save)=>{
    const f=document.createElement('form');
    f.innerHTML='<h2>'+title+'</h2>'+field('Date','date','date','required value="'+today()+'"')+body+'<button class="primary">Save on phone</button><p role="status"></p>';
    f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),m=f.querySelector('p');b.disabled=true;
      try{const msg=await save(Object.fromEntries(new FormData(f)));f.reset();m.textContent=msg||t('savedoffline');m.className='ok'}
      catch(err){m.textContent='Not saved. '+err.message;m.className='err'}finally{b.disabled=false}};
    node.append(f);
  };
  if(view==='sales')form(t('addsale'),'<label>Item<select name="type">'+['eggs','hens','manure','other'].map(y=>'<option value="'+y+'">'+t('t_'+y)+'</option>').join('')+'</select></label>'+number(t('qty'),'qty')+number(t('uprice'),'price')+field(t('buyer'),'buyer')+number(t('recv'),'paid','')+'<label>Payment<select name="method"><option>cash</option><option>transfer</option><option>other</option></select></label>',async v=>{
    const total=+v.qty * +v.price;if(+v.qty<=0||+v.paid>total)throw Error('Check quantity and payment.');
    const price=Number(localStorage.getItem('price:'+id)||0);
    await queueEntry('sale',{id:crypto.randomUUID(),farm_id:farm.id,sale_date:v.date,type:v.type,quantity:+v.qty,unit_price:+v.price,buyer:v.buyer||null,amount_received:v.paid===''?total:+v.paid,payment_method:v.method,created_by:userEmail,below_price:v.type==='eggs'&&+v.price<price});
  });
  if(role==='owner'&&view==='exp')form(t('addexp'),'<label>Category<select name="cat">'+['chicks','medication','labour','transport','utilities','maintenance','packaging','admin','other','feed'].map(y=>'<option value="'+y+'">'+t('cat_'+y)+'</option>').join('')+'</select></label>'+field(t('desc'),'description')+field(t('supplier'),'supplier')+number(t('amount'),'amount')+number(t('paid'),'paid',''),async v=>{
    if(+v.paid>+v.amount)throw Error('Payment exceeds expense.');
    await queueEntry('expense',{id:crypto.randomUUID(),farm_id:farm.id,expense_date:v.date,category:v.cat,description:v.description,supplier:v.supplier,amount:+v.amount,amount_paid:v.paid===''?+v.amount:+v.paid,created_by:userEmail});
  });
  if(role==='owner'&&view==='sched'){
    form('Schedule task',field('Title','title','text','required')+'<label>Type<select name="kind">'+['task','feeding','vaccination','medication','health'].map(k=>'<option value="'+k+'">'+t('k_'+k)+'</option>').join('')+'</select></label><label>Pen<select name="flock"><option value="">Whole farm</option>'+pens.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.pen_name)+'</option>').join('')+'</select></label>'+field('Notes','notes'),async v=>{
      if(!v.title.trim())throw Error('Enter a title.');
      await queueEntry('task',{id:crypto.randomUUID(),farm_id:farm.id,title:v.title.trim(),kind:v.kind,due_date:v.date,flock_id:v.flock||null,notes:v.notes});
    });
  }
  if(role==='owner'&&view==='farm'){
    form('Add pen',field('Pen name','pen','text','required')+field('Birds','birds','number','min="1" step="1" required')+'<label>Stage<select name="stage"><option>laying</option><option>rearing</option></select></label>'+number('Age at placement (weeks)','age',''),async v=>{
      if(!v.pen.trim())throw Error('Enter a pen name.');
      await queueEntry('flock',{id:crypto.randomUUID(),farm_id:farm.id,pen_name:v.pen.trim(),starting_birds:+v.birds,date_placed:v.date,stage:v.stage,start_age_weeks:+v.age});
    });
    node.insertAdjacentHTML('beforeend',pens.map(p=>'<p>'+esc(p.pen_name)+' · '+Number(p.starting_birds)+' placed</p>').join(''));
  }
  if(role==='owner'&&view==='feed'){
    const type='Feed purchase';
    form(type+' draft',field('Feed name','feed','text','required')+number('Quantity (kg)','kg')+number('Total cost (₦)','cost')+field('Supplier','supplier'),async v=>{
      const msg='Draft only. Enter online after reviewing, then discard the draft under Pending records.';
      await queueEntry(type,v,msg);return msg;
    });
    node.insertAdjacentHTML('afterbegin','<p>Drafts require manual entry when online.</p>');

  }
  if(snap)node.insertAdjacentHTML('beforeend','<h2>Saved view · '+esc(new Date(snap.time).toLocaleString())+'</h2>'+snap.html);
  else if(!node.querySelector('form'))node.append('Connect to open this screen or save a first copy.');
}
