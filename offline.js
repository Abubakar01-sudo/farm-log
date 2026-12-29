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
  Staff.set(null);
  serverUnavailable=false;
  offlineSession=false;generation++;scope='';farm=null;pens=[];feedChoices=[];role='worker';userEmail='';
  farmHistory.reset();
  isAdmin=adminMode=aiOn=false;aiConv++;aiBusy=false;aiDraft='';aiMsgs=[];
  document.querySelectorAll('#rsbox,.sync-panel').forEach(x=>x.remove());
}
async function logout(){
  const old=scope;
  if(old)await forgetPush(old).catch(()=>{});
  clearIdentity();
  if(old){
    await local('delete','task-team:'+old).catch(()=>{});
    await local('delete','weather:'+old).catch(()=>{});
    await local('delete',reportKey(old)).catch(()=>{});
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
  if(Staff.managed())return local('delete','ctx:'+scope.split(':')[0]);
  await local('put','ctx:'+scope.split(':')[0],{scope,farm,role,pens,userEmail,feedChoices,aiOn:role==='owner'&&aiOn});
}
async function offlineStart(session){
  if(!session?.user||session.expires_at*1000<=Date.now())return renderLogin(t('needonline'));
  const c=await local('get','ctx:'+session.user.id).catch(()=>null);
  if(!c||c.scope!==session.user.id+':'+c.farm.id)return renderLogin(t('needonline'));
  ({scope,farm,role,pens,userEmail,feedChoices}=c);isAdmin=adminMode=false;aiOn=role==='owner'&&c.aiOn===true;
  offlineSession=true;serverUnavailable=true;tab='log';renderApp();
}
function syncState(rows){
  const L=localLabel,review=rows.filter(x=>x.review).length;
  const online=navigator.onLine&&!serverUnavailable;
  if(review)return ['review',review+' · '+L('Review needed','A duba')];
  if(syncing&&navigator.onLine&&rows.length)return ['busy',L('Syncing','Ana turawa')+' · '+rows.length];
  if(!online)return ['offline',L('Offline','Babu intanet')+(rows.length?' · '+rows.length+' '+L('saved','an adana'):'')];
  if(rows.length)return ['pending',rows.length+' · '+L('Pending','Ana jira')];
  return ['clear',L('Online · Synced','Intanet · An tura')];
}
async function updateBadge(){
  const el=$('#pend'),id=scope,ver=++badgeVersion;
  if(!el||!id)return;
  let rows;
  try{rows=await pending(id)}catch{rows=null}
  if(ver!==badgeVersion||scope!==id||!el.isConnected)return;
  const [status,label]=rows?syncState(rows):['review',localLabel('Storage unavailable','Ba a samu ma’aji ba')];
  el.dataset.alert=status!=='clear';
  el.dataset.state=status;
  el.setAttribute('aria-live','polite');
  el.setAttribute('aria-label',localLabel('Pending records','Bayanan da ke jira')+' · '+label);
  if(el.textContent!==label)el.textContent=label;
  const panel=document.querySelector('.sync-panel[open]');
  if(panel)drawPending(panel,id,rows);
}
// Tie feedback to one queued record. A different upload or a feed draft
// must never turn an unrelated message into a success.
function reportSync(item){
  if(item.owner!==scope)return;
  const msg=document.querySelector('#v [data-queued-key="'+item.key+'"]');
  const reviewText=lang==='ha'?'Duba bayanan da ke jira.':'Check Pending records. This entry needs review.';
  if(!msg)return;
  const suffix=msg.textContent.startsWith(t('savedoffline')+' · ')?msg.textContent.slice(t('savedoffline').length):'';
  if(!suffix&&![t('savedoffline'),reviewText].includes(msg.textContent))return;
  msg.className=item.review?'err':'ok';
  msg.textContent=item.review
    ?reviewText
    :(lang==='ha'?'An adana a sabar.':'Synced to server.')+suffix;
  if(!item.review){
    delete msg.dataset.queuedKey;
    if(item.kind==='sale'&&item.row.broiler_id){
      msg.textContent=localLabel('Sale synced.','An tura ciniki.');
      const btn=document.createElement('button');
      btn.type='button';btn.className='link';btn.textContent='Refresh counts';
      btn.onclick=()=>{if(scope===item.owner&&canLeaveRecord())renderApp()};
      msg.append(' ',btn);
    }
    if(item.kind==='feedPurchase'&&navigator.onLine){
      const refresh=document.createElement('button');
      refresh.type='button';refresh.className='link';
      refresh.textContent=lang==='ha'?'Sabunta bayanan abinci':'Refresh stock';
      refresh.onclick=()=>{if(scope===item.owner&&tab==='feed'&&navigator.onLine)renderApp()};
      msg.append(' ',refresh);
    }
  }
}
async function finishUpload(item){
  await local('delete',recordKey(item));
  reportSync(item);
  await local('put','last-upload:'+item.owner,Date.now()).catch(()=>{});
}
async function queueEntry(kind,row,review='',feedback=null){
  if(!scope)throw Error('Sign in again first.');
  const item={owner:scope,key:crypto.randomUUID(),kind,row,review,time:Date.now()};
  const msg=feedback||document.querySelector('#v form [role="status"]');
  await keep(item);
  if(msg&&!review)msg.dataset.queuedKey=item.key;
  updateBadge();return item;
}
async function saveOrQueue(kind,row,feedback=null){
  const owner=scope;
  if(navigator.onLine){
    try{
      const r=kind==='log'?await sb.from('daily_logs').insert(row):await sb.from(kind==='sale'?'sales':'expenses').insert(row);
      if(!r.error||!isNet(r.error)){
        if(owner===scope&&serverUnavailable){serverUnavailable=false;updateBadge()}
        return {error:r.error,queued:false};
      }
      if(owner===scope)serverUnavailable=true;
    }catch(e){if(!isNet(e))return {error:e};if(owner===scope)serverUnavailable=true}
  }
  try{
    if(owner!==scope)throw Error('Account changed');
    await queueEntry(kind,row,'',feedback);return {queued:true};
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
      const feed=x.kind==='feedPurchase';
      if(!table&&!feed)continue;
      if(feed&&role!=='owner')continue;
      const r=feed?await sb.rpc('sync_feed_purchase',{...x.row,p_request:x.key,p_farm:farm.id}):await sb.from(table).insert(x.row);
      if(gen!==generation||id!==scope)break;
      if(feed&&!r.error&&!r.data)break;
      if(r.error){
        if(isNet(r.error)){if(id===scope)serverUnavailable=true;break}
        if(!feed&&r.error.code==='23505'&&x.kind!=='log'&&gen===generation){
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
function entrySummary(x){
  const L=localLabel,r=x.row,n=v=>Number(v||0).toLocaleString('en-NG',{maximumFractionDigits:2});
  const cash=v=>'₦'+n(v);
  const pen=pens.find(p=>p.id===r.flock_id)?.pen_name;
  const item=feedChoices.find(i=>i.feed_item_id===r.p_item)?.name;
  const detail=(...values)=>values.filter(Boolean).join(' · ');
  switch(x.kind){
    case 'log':return [L('Daily record','Rikodin yau'),r.log_date,detail(pen||t('pen'),...(pens.find(p=>p.id===r.flock_id)?.broiler?[]:[n(+r.eggs_good + +r.eggs_cracked)+' '+L('eggs','ƙwai'),t('broken')+' '+n(r.eggs_cracked),t('eused')+' '+n(r.eggs_used)]),n(r.feed_kg)+' kg',r.avg_weight_g!=null?n(r.avg_weight_g)+' g':'',t('dead')+' '+n(r.deaths),r.water_litres!=null?n(r.water_litres)+' L':'',r.note)];
    case 'sale':return [t('nav_sales'),r.sale_date,detail(Broilers.name(r),n(r.quantity)+' × '+cash(r.unit_price),cash(r.quantity*r.unit_price),r.buyer,L('Received','An karɓa')+' '+cash(r.amount_received))];
    case 'expense':return [t('nav_exp'),r.expense_date,detail(t('cat_'+r.category),cash(r.amount),r.supplier,r.description,L('Paid','An biya')+' '+cash(r.amount_paid))];
    case 'task':return [t('nav_sched'),r.due_date,detail(r.title,pen,r.due_time,r.assigned_to?L('Assigned','An miƙa'):L('Shared','Na kowa'),r.notes)];
    case 'flock':return [t('pen'),r.date_placed,detail(r.pen_name,n(r.starting_birds)+' '+L('birds','kaji'),r.stage)];
    case 'feedPurchase':return [L('Feed purchase','Sayen abinci'),r.p_date,detail(item,n(r.p_qty)+' '+(r.p_unit==='bag'?L('bags','buhuna'):'kg'),cash(r.p_price*r.p_qty),r.p_bag_kg?n(r.p_bag_kg)+' kg/bag':'',r.p_amount_paid!=null?L('Paid','An biya')+' '+cash(r.p_amount_paid):'',r.p_supplier,r.p_batch,r.p_expiry,r.p_notes)];
    case 'Feed purchase':return [L('Feed draft · Enter manually','Daftarin abinci · Rubuta da hannu'),r.date,detail(r.feed,n(r.kg)+' kg',cash(r.cost),r.supplier)];
    default:return [x.kind,'',L('Review this saved copy','Duba wannan rikodi')];
  }
}
async function drawPending(panel,id,rows){
  const L=localLabel,rev=++panel.revision;
  const last=await local('get','last-upload:'+id).catch(()=>null);
  if(rev!==panel.revision||scope!==id||!panel.open)return;
  const stamp=time=>new Date(time).toLocaleString(lang==='ha'?'ha-NG':'en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'});
  const box=panel.querySelector('.sync-body');
  const focus=document.activeElement?.dataset.action,scroll=panel.scrollTop;
  box.replaceChildren();
  function add(parent,tag,value,cls){
    const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;parent.append(el);return el;
  }
  function button(parent,label,key,action,style='link'){
    const b=add(parent,'button',label,style);b.dataset.action=key;
    b.onclick=async()=>{
      if(id!==scope||panel.revision!==rev)return;
      b.disabled=true;
      try{await action()}catch{add(box,'p',L('Action failed. Reopen to check your records.','An samu matsala. Sake duba bayanai.'),'err')}
      finally{b.disabled=false}
    };
  }
  if(!rows){add(box,'p',L('Storage unavailable. Do not clear site data.','Ba a samu ma’aji ba. Kada a goge bayanai.'),'err');return}
  const [state,label]=syncState(rows);
  add(box,'b',label,state==='clear'?'ok':'');
  add(box,'p',last?L('Last offline upload','An tura na ƙarshe')+' · '+stamp(last):L('No offline uploads recorded on this device yet.','Ba a taɓa tura bayanan da aka adana a nan ba.'),'sync-time');
  if(rows.length){
    if(state==='review'||!navigator.onLine)add(box,'p',rows.length+' '+L('pending on this device','suna jira a nan'));
    add(box,'p',L('Keep Farm Log open when the connection returns. Do not clear site data or uninstall while records are pending.','Bar Farm Log a buɗe idan intanet ta dawo. Kada ka goge bayanai ko manhajar kafin an tura su.'));
    if(navigator.onLine&&!syncing&&rows.some(x=>!x.review))button(box,L('Sync now','Tura yanzu'),'sync',syncQueue,'primary');
  }else add(box,'p',L('No pending records on this device.','Babu bayanai da ke jira a nan.'));
  for(const x of rows.sort((a,b)=>Number(!!b.review)-Number(!!a.review)||a.time-b.time)){
    const [name,date,summary]=entrySummary(x);
    const card=add(box,'article','',x.review?'review':'');
    add(card,'strong',name+(date?' · '+date:''));
    add(card,'p',summary);
    add(card,'small',L('Saved','An adana')+' · '+stamp(x.time));
    if(!x.review)continue;
    add(card,'p',x.review,'err');
    if(syncing)continue;
    if(navigator.onLine&&['sale','log','expense','task','flock','feedPurchase'].includes(x.kind)){
      button(card,L('Retry','Sake turawa'),'retry'+x.key,async()=>{
        const current=await local('get',recordKey(x));
        if(!current?.review||scope!==id||syncing||!navigator.onLine)return;
        current.review='';await keep(current);if(scope===id){updateBadge();await syncQueue()}
      });
    }
    button(card,L('Discard reviewed copy','Goge kwafin da aka duba'),'discard'+x.key,async()=>{
      if(!confirm(L('Remove this saved copy from this phone?','A goge wannan kwafin daga wayar?')))return;
      const current=await local('get',recordKey(x));
      if(!current?.review||scope!==id||syncing)return;
      await local('delete',recordKey(x));updateBadge();
    });
  }
  if(navigator.onLine&&!syncing)button(box,L('Refresh from server','Sabunta daga sabar'),'refresh',()=>{
    if(confirm(L('Reload Farm Log? Unsaved form input will be lost.','A sake buɗewa? Za a rasa abin da ba a adana ba.')))location.reload();
  });
  if(focus)Array.from(box.querySelectorAll('button')).find(b=>b.dataset.action===focus)?.focus({preventScroll:true});
  panel.scrollTop=scroll;
}
function showPending(){
  if(!scope||document.querySelector('.sync-panel[open]'))return;
  const panel=document.createElement('dialog');panel.className='sync-panel';panel.revision=0;
  panel.setAttribute('aria-labelledby','sync-title');
  panel.innerHTML=`<div class="split"><h2 id="sync-title">${localLabel('Pending records','Bayanan da ke jira')}</h2><button class="link">${localLabel('Close','Rufe')}</button></div><div class="sync-body" aria-live="polite"></div>`;
  panel.querySelector('button').onclick=()=>panel.close();panel.onclose=()=>panel.remove();
  document.body.append(panel);panel.showModal();farmHistory.overlay(panel,()=>panel.close());updateBadge();
}
// Read-only snapshots contain no event handlers or active controls.
async function rememberScreen(view,node,id){
  if(Staff.managed())return;
  if(!id||id!==scope||!navigator.onLine||node!==$('#v')||view!==tab||!['home','dash','money','feed','sched','exp','sales'].includes(view)||adminMode)return;
  const copy=node.cloneNode(true);
  if(view==='feed')copy.querySelectorAll('[data-pane]:not([data-pane="stock"])').forEach(el=>el.remove());
  if(view==='home'){
    copy.querySelectorAll('.home-switch,.priorities,.home-notice,.ex-hero-actions').forEach(el=>el.remove());
    copy.querySelectorAll('.ex-tile').forEach(b=>{const card=document.createElement('div');card.className='ex-tile';card.innerHTML=b.innerHTML;b.replaceWith(card)});
    copy.querySelectorAll('.ex-tile i').forEach(i=>i.remove());
    for(const select of copy.querySelectorAll('.ex-heading select'))select.replaceWith(document.createTextNode(select.selectedOptions[0]?.textContent||''));
  }
  copy.querySelector("#wx-home")?.remove();
  copy.querySelector('.plan-forecast')?.remove();
  copy.querySelector('.plan-tools')?.remove();
  if(view==='sales'||view==='exp'){
    copy.querySelectorAll('.trade-tabs,.trade-inputs,.trade-controls,#trade-status,[data-trade-panel]:not([data-trade-panel="history"])').forEach(x=>x.remove());
  }
  if(view==='money')copy.insertAdjacentHTML('afterbegin','<p>'+esc(node.querySelector('#mf')?.value||'')+' – '+esc(node.querySelector('#mt')?.value||'')+'</p>');
  copy.querySelectorAll('form,button,input,select,textarea,nav,details:has(form),#xb,.noprint,.qa,script,iframe,object,embed,svg,img,a').forEach(x=>x.remove());
  copy.querySelectorAll(view==='home'?'label':'label,summary').forEach(x=>x.remove());
  for(const el of copy.querySelectorAll('*'))for(const a of [...el.attributes])if(!['class','style','colspan'].includes(a.name))el.removeAttribute(a.name);
  await local('put','screen:'+id+':'+role+':'+view,{html:copy.innerHTML,time:Date.now()}).catch(()=>{});
}
async function offlineView(view){
  const node=$('#v'),id=scope;
  if(view==='ai'&&canReadReports(id)){
    node.innerHTML='<p class="offline-note">'+localLabel('Offline · Connect to ask a new question.','Babu intanet · Haɗa intanet don yin tambaya.')+'</p><div id="report-shelf"></div>';
    return drawReports(node.querySelector('#report-shelf'));
  }
  if(view==='log'){
    viewLog();
    node.insertAdjacentHTML('afterbegin','<p class="offline-note">'+localLabel('Saved on this device until you reconnect.','Za a adana a nan har intanet ta dawo.')+'</p>');
    return;
  }
  const snap=await local('get','screen:'+id+':'+role+':'+view).catch(()=>null);
  if(id!==scope||node!==$('#v')||view!==tab)return;
  node.innerHTML='<p class="offline-note">'+localLabel('Offline · Saved reports exclude pending records.','Babu intanet · Rahoton bai ƙunshi bayanan da ke jira ba.')+'</p>';
  const field=(title,name,type='text',extra='')=>`<label>${title}<input name="${name}" type="${type}" ${extra}></label>`;
  const number=(title,name,req='required')=>field(title,name,'number','step="any" min="0" '+req);
  const form=(title,body,save)=>{
    const f=document.createElement('form');
    f.innerHTML='<h2>'+title+'</h2>'+field(t('date'),'date','date','required value="'+today()+'"')+body+'<button class="primary">'+localLabel('Save on phone','Adana a waya')+'</button><p role="status"></p>';
    f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),m=f.querySelector('p');b.disabled=true;
      try{const msg=await save(Object.fromEntries(new FormData(f)));f.reset();m.textContent=msg||t('savedoffline');m.className='ok'}
      catch(err){m.textContent='Not saved. '+err.message;m.className='err'}finally{b.disabled=false}};
    node.append(f);
  };
  if(view==='sales')Broilers.saleForm(node,null,FarmMode.meat());
  if(view==='sales')form(t('addsale'),'<label>Item<select name="type">'+(FarmMode.meat()?['manure','other']:['eggs','hens','manure','other']).map(y=>'<option value="'+y+'">'+t('t_'+y)+'</option>').join('')+'</select></label>'+number(FarmMode.meat()?localLabel('Quantity','Yawa'):t('qty'),'qty')+number(t('uprice'),'price')+field(t('buyer'),'buyer')+number(t('recv'),'paid','')+'<label>Payment<select name="method"><option>cash</option><option>transfer</option><option>other</option></select></label>',async v=>{
    const total=Trade.round(+v.qty * +v.price);if(+v.qty<=0||+v.paid>total)throw Error('Check quantity and payment.');
    if(+v.paid<total&&v.paid!==''&&!v.buyer.trim())throw Error('Enter a buyer for credit sales.');
    const price=Number(localStorage.getItem('price:'+id)||0);
    await queueEntry('sale',{id:crypto.randomUUID(),farm_id:farm.id,sale_date:v.date,type:v.type,quantity:+v.qty,unit_price:+v.price,buyer:v.buyer||null,amount_received:v.paid===''?total:+v.paid,payment_method:v.method,created_by:userEmail,below_price:v.type==='eggs'&&+v.price<price});
  });
  if(role==='owner'&&view==='exp')form(t('addexp'),'<label>Category<select name="cat">'+['chicks','medication','labour','transport','utilities','maintenance','packaging','admin','other'].map(y=>'<option value="'+y+'">'+t('cat_'+y)+'</option>').join('')+'</select></label>'+field(t('desc'),'description')+field(t('supplier'),'supplier')+'<label>Pen / batch<select name="flock"><option value="">–</option>'+pens.map(p=>`<option value="${p.id}">${esc(p.pen_name)}</option>`).join('')+'</select></label>'+number(t('amount'),'amount')+number(t('paid'),'paid',''),async v=>{
    if(v.paid!==''&&+v.paid<+v.amount&&!v.supplier.trim())throw Error('Enter a supplier for unpaid bills.');
    if(+v.paid>+v.amount)throw Error('Payment exceeds expense.');
    await queueEntry('expense',{id:crypto.randomUUID(),farm_id:farm.id,expense_date:v.date,flock_id:v.flock||null,category:v.cat,description:v.description,supplier:v.supplier,amount:+v.amount,amount_paid:v.paid===''?+v.amount:+v.paid,created_by:userEmail});
  });
  if(role==='owner'&&view==='sched'){
    const roster=await Planner.offlineOptions(id);
    if(id!==scope||node!==$('#v')||!owner_ok())return;
    form(t('schedtitle'),field(t('ttitle'),'title','text','required')+'<label>'+localLabel('Assign to · last synced staff','Miƙa wa')+'<select name="worker">'+roster+'</select></label>'+field('Time · WAT','time','time')+'<label>Type<select name="kind">'+['task','feeding','vaccination','medication','health'].map(k=>'<option value="'+k+'">'+t('k_'+k)+'</option>').join('')+'</select></label><label>Pen<select name="flock"><option value="">Whole farm</option>'+pens.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.pen_name)+'</option>').join('')+'</select></label>'+field('Notes','notes'),async v=>{
      if(!v.title.trim())throw Error('Enter a title.');
      await queueEntry('task',{id:crypto.randomUUID(),farm_id:farm.id,title:v.title.trim(),kind:v.kind,due_date:v.date,assigned_to:v.worker||null,due_time:v.time||null,flock_id:v.flock||null,notes:v.notes});
    });
  }
  if(role==='owner'&&view==='farm'){
    form('Add pen',field('Pen name','pen','text','required')+field('Birds','birds','number','min="1" step="1" required')+'<label>Stage<select name="stage"><option>laying</option><option>rearing</option><option>broiler</option></select></label>'+number('Age at placement (weeks)','age',''),async v=>{
      if(!v.pen.trim()||!Number.isInteger(+v.birds)||v.date>today())throw Error('Check pen name, bird count and placement date.');
      await queueEntry('flock',{id:crypto.randomUUID(),farm_id:farm.id,pen_name:v.pen.trim(),starting_birds:+v.birds,date_placed:v.date,stage:v.stage==='broiler'?'rearing':v.stage,broiler:v.stage==='broiler',start_age_weeks:+v.age});
    });
    node.insertAdjacentHTML('beforeend',pens.map(p=>'<p>'+esc(p.pen_name)+' · '+Number(p.starting_birds)+' placed</p>').join(''));
  }
  if(role==='owner'&&view==='feed'&&feedChoices.length){
    const options=feedChoices.map(x=>'<option value="'+esc(x.feed_item_id)+'">'+esc(x.name)+'</option>').join('');
    form('Record a feed purchase','<label>Feed<select name="item" required>'+options+'</select></label>'+
      number('Quantity','qty')+'<label>Unit<select name="unit"><option value="bag">Bags</option><option value="kg">Kilograms</option></select></label>'+
      number('Weight per bag (kg)','bag','')+number('Price per bag or kg (₦)','price')+
      number('Amount paid (₦, blank for fully paid)','paid','')+field('Supplier','supplier')+
      field('Batch number','batch')+field('Expiry date','expiry','date')+field('Notes','notes'),async v=>{
        await saveFeedPurchase({p_item:v.item,p_date:v.date,p_qty:+v.qty,p_unit:v.unit,p_bag_kg:v.unit==='bag'?+v.bag:null,
          p_price:+v.price,p_supplier:v.supplier.trim()||null,p_batch:v.batch.trim()||null,p_expiry:v.expiry||null,
          p_amount_paid:v.paid===''?null:+v.paid,p_notes:v.notes.trim()||null},node.querySelector('form [role=status]'));
      });
    const f=node.querySelector('form'),fields=f.elements;
    const setBag=()=>{fields.bag.value=feedChoices.find(x=>x.feed_item_id===fields.namedItem('item').value)?.bag_kg||''};
    const setUnit=()=>{fields.bag.disabled=fields.unit.value==='kg';fields.bag.required=!fields.bag.disabled};
    fields.namedItem('item').onchange=setBag;fields.unit.onchange=setUnit;
    f.onreset=()=>queueMicrotask(()=>{setBag();setUnit()});
    setBag();setUnit();Ops.calculator(node);
  }else if(role==='owner'&&view==='feed'){
    const type='Feed purchase';
    form(type+' draft',field('Feed name','feed','text','required')+number('Quantity (kg)','kg')+number('Total cost (₦)','cost')+field('Supplier','supplier'),async v=>{
      const msg='Draft only. Enter online after reviewing, then discard the draft under Pending records.';
      await queueEntry(type,v,msg);return msg;
    });
    node.insertAdjacentHTML('afterbegin','<p>Open Feed Inventory online to load your feed list. Until then, drafts require manual entry.</p>');

  }
  if(view==='home'&&role==='owner'&&!adminMode){
    const wx=document.createElement('section');wx.className='wx';node.append(wx);FarmWeather.panel(wx,false,true);
  }
  if(snap){
    node.insertAdjacentHTML('beforeend','<h2>'+localLabel('Saved view','Rahoton da aka adana')+' · '+esc(new Date(snap.time).toLocaleString())+'</h2>'+snap.html);
    if(view==='home'&&node.querySelector('.home-alerts')){
      const weather=node.querySelector('.wx');
      if(weather)node.querySelector('.home-alerts').prepend(weather);
      Executive.navigation(node);
    }
  }
  else if(!node.querySelector('form'))node.append(localLabel('Open this screen online first. AI and account changes require a connection.','Da farko buɗe shafin da intanet. AI da canjin asusu suna buƙatar intanet.'));
}

// Persist the request ID before sending, including when a connection drops mid-save.
async function saveFeedPurchase(row,msg){
  if(role!=='owner'||!feedChoices.some(x=>x.feed_item_id===row.p_item))throw Error('Select an available feed.');
  const total=row.p_qty*row.p_price;
  if(!row.p_date||!(row.p_qty>0)||!Number.isFinite(total)||row.p_price<0||
    (row.p_unit==='bag'&&!(row.p_bag_kg>0))||row.p_amount_paid<0||row.p_amount_paid>total+1e-8)
    throw Error('Check quantity, bag weight, price and amount paid.');
  const item=await queueEntry('feedPurchase',row,'',msg);
  if(msg){msg.className='ok';msg.textContent=t('savedoffline')}
  if(navigator.onLine)setTimeout(()=>{if(item.owner===scope)syncQueue()},0);
}
function handleFeedPurchase(rowFn){
  const f=$('#fp');if(!f)return;
  f.onsubmit=async e=>{
    e.preventDefault();
    const b=f.querySelector('button.primary'),msg=f.querySelector('[role=status]');
    if(b.disabled)return;
    b.disabled=true;
    try{
      const row=rowFn();
      if(row.p_unit==='kg')row.p_bag_kg=null;
      await saveFeedPurchase(row,msg);
      f.reset();$('#fp_i')?.onchange?.();
    }catch(err){msg.className='err';msg.textContent=err.message}
    finally{b.disabled=false}
  };
}

// Only verified standard reports are eligible for storage, never chat history.
const reportKinds=['performance','feed','profit','production','expenses','cost','compare','pens','broilers'];
const reportKey=id=>'ai-reports:'+id+':owner';
const reportAge=7*24*60*60*1000;
function canReadReports(id){return !!id&&scope===id&&role==='owner'&&aiOn&&!adminMode}
async function storedReports(id){
  if(!canReadReports(id))return [];
  const rows=await local('get',reportKey(id))||[];
  if(!canReadReports(id))return [];
  const valid=rows.filter(r=>reportKinds[r.index]===r.kind&&r.owner===id&&Date.now()-r.saved>=0&&Date.now()-r.saved<reportAge);
  if(valid.length!==rows.length)await local('put',reportKey(id),valid);
  return valid;
}
async function storeReport(id,index,r){
  if(!canReadReports(id)||index<0||reportKinds[index]!==r.reportKind||r.partial||r.fallback||!r.sources.length)return;
  const saved=Date.parse(r.asOf);
  if(!Number.isFinite(saved)||Date.now()-saved>=reportAge)return;
  const rows=await storedReports(id);
  if(!canReadReports(id))return;
  await local('put',reportKey(id),[{owner:id,index,kind:r.reportKind,saved,reply:r.reply,sources:r.sources},...rows.filter(x=>x.index!==index)]);
}
function reportStamp(r){
  return new Date(r.saved).toLocaleString(lang==='ha'?'ha-NG':'en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})+' WAT';
}
async function drawReports(target){
  const id=scope,L=localLabel;
  if(!target||!canReadReports(id))return;
  const rows=await storedReports(id).catch(()=>null);
  if(!target.isConnected||!canReadReports(id))return;
  const open=target.querySelector('details')?.open;
  const intro=L('Standard reports are available here for 7 days. They exclude later changes and unsynced records. Signing out removes them.','Ana adana kwafi a nan har kwana 7. Ba su haɗa da sabbin canje-canje ko bayanan da ke jira ba. Fita daga asusu yana goge su.');
  const titles=[L('Farm performance','Ayyukan gona'),t('nav_feed'),L('Profit this week','Ribar mako'),t('nav_prod'),t('nav_exp'),t('cpc'),L('Weekly comparison','Kwatanta makonni'),L('Pen performance','Ayyukan gidajen kaji')];
  titles.push('Broiler forecast');
  target.innerHTML=`<details class="saved-reports" ${open||!navigator.onLine||offlineSession?'open':''}><summary>${L('Saved reports','Rahotannin da aka adana')} · ${rows?.length||0}</summary><p>${intro}</p>
    ${!rows?L('Local storage unavailable.','Ba a samu ma’aji ba.'):!rows.length?L('Open a standard English report online first.','Fara buɗe rahoto da Turanci a kan intanet.'):rows.map(r=>`<details><summary>${esc(titles[r.index])}<small>${esc(reportStamp(r))}</small></summary><p>${aiTxt(r.reply)}</p><small>${esc(r.sources.join(' · '))}</small></details>`).join('')}
    ${rows?.length?'<button class="link" type="button">'+L('Clear saved reports','Goge rahotanni')+'</button>':''}</details>`;
  const clear=target.querySelector('button');
  if(clear)clear.onclick=async()=>{
    if(!canReadReports(id)||!confirm(L('Remove saved AI reports from this device?','A goge rahotannin AI daga nan?')))return;
    try{await local('delete',reportKey(id));drawReports(target)}catch{clear.textContent=L('Could not clear. Try again.','A sake gwadawa.')}
  };
}
