// Small, local SVGs keep navigation usable without network access.
const glyphs={
 work:'M4 5h16v16H4zM9 3h6v4H9zM8 13l3 3 5-6',
 staff:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
 back:'M20 12H4M12 4l-8 8 8 8',
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
 log:'M8 5H4v16h16V5h-4M8 3h8v5H8zM8 12h8M8 16h5',
 ai:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3M19 2v6M16 5h6',
 dash:'M3 3v18h18M8 16v-5M13 16V6M18 16V9',
 farm:'M2 10 6 5l6-3 6 3 4 5M4 10v11h16V10M8 21V11h8v10M8 11l8 10M8 21l8-10',
 feed:'M12 22V6M12 18Q3 18 3 11Q12 11 12 18M12 13Q21 13 21 6Q12 6 12 13M12 9Q5 9 5 3Q12 3 12 9',
 sched:'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15l3 3 5-5',
 money:'M6 21V3l12 18V3M3 9h18M3 15h18',
 sales:'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h6M9 16h3',
 exp:'M3 7h17v14H3zM3 7l14-4v4M21 12h-6v4h6z',
 bill:'M2 5h20v14H2zM2 10h20M6 15h3',
 admin:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
 so:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',
 aact:'M3 12h5l3-9 4 18 2-9h4',
 amy:'M3 7h17l-4-4M21 17H4l4 4',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 more:'M3 6h18M3 12h18M3 18h18',add:'M4 12h16M12 4v16',
 egg:'M20 14a8 8 0 1 1-16 0C4 9 8 2 12 2s8 7 8 12Z',
 birds:'M3 10q4 0 6 3c3 0 1-8 7-8q4 0 4 5l2 2h-2Q18 21 11 21 3 21 3 10zM16 9h.1M8 15q3 4 7 0'
};
function icon(key){
 const name=({broilers:'birds',aov:'dash',afarms:'farm',apay:'bill',acost:'exp'})[key]||key;
 return '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><path d="'+(glyphs[name]||glyphs.home)+'"/></svg>';
}
function localLabel(en,ha){return lang==='ha'?ha:en}
function metric(kind,key,label,value,detail){
 return `<div class="kc ${kind}"><small>${icon(key)}${label}</small><b>${value}</b><span>${detail}</span></div>`;
}
function setupShortcuts(owner,toggleNav){
 const l=localLabel;
 const choices=adminMode?['aov','afarms','apay','aact']:owner?['home','log','add','money']:Staff.managed()?Staff.links().slice(0,4).map(a=>a[0]):['log','dash','sched','sales'];
 const labels={work:l('My work','Ayyuka'),exp:t('nav_exp'),aov:l('Overview','Bayani'),afarms:l('Farms','Gonaki'),apay:l('Payments','Biya'),aact:l('Activity','Ayyuka'),
 home:l('Home','Gida'),log:l('Records','Rajista'),add:l('Add','Ƙara'),money:l('Reports','Rahoto'),more:l('More','Ƙari'),dash:l('Production','Samarwa'),sched:l('Tasks','Ayyuka'),sales:l('Sales','Sayarwa')};
 const dock=document.createElement('nav');
 dock.className='dock';if(Staff.managed())dock.style.gridTemplateColumns='repeat('+(choices.length+1)+',minmax(0,1fr))';
 dock.innerHTML=[...choices,'more'].map(k=>`<button data-route="${k}" ${tab===k?'aria-current="page"':''}>${icon(k)}${labels[k]}</button>`).join('');
 document.querySelector('.shell').append(dock);
 const go=k=>document.querySelector('#drawer [data-tab="'+k+'"]')?.click();
 dock.onclick=e=>{
   const k=e.target.closest('button')?.dataset.route;
   if(!k||k===tab)return;
   if(k==='more'){toggleNav(true);return}
   if(k!=='add'){go(k);return}
   const dialog=document.createElement('dialog');
   dialog.className='quick-menu';
   dialog.setAttribute('aria-labelledby','add-heading');
   const actions=[['sales',t('nav_sales')],['exp',t('nav_exp')],...(SHOW_FEED?[['feed',l('Feed purchase','Sayen abinci')]]:[]),['sched',l('Schedule a task','Tsara aiki')]];
   dialog.innerHTML=`<h2 id="add-heading">${l('Add a record','Ƙara rikodi')}</h2>`+actions.map(([key,title])=>`<button data-add="${key}">${icon(key)}${title}</button>`).join('')+`<button>${l('Cancel','Soke')}</button>`;
   dock.after(dialog);
   dialog.onclose=()=>dialog.remove();
   dialog.onclick=ev=>{
     const b=ev.target.closest('button');if(!b)return;
     dialog.close();
     const key=b.dataset.add;if(!key)return;
     go(key);
     const node=document.querySelector('#v');
     function reveal(){
       const target=key==='sales'?node.querySelector('#sf2')||node.querySelector('form:has([type=date])'):key==='feed'?node.querySelector('#fp,form:not([id])')||node.querySelector('#fi'):node.querySelector(({sched:'#addt,form',exp:'#ef,form'})[key]);
       if(!target)return false;
       if(target.id==='addt')target.click();
       else {if(target.closest('[data-trade-panel]')?.hidden)node.querySelector('[data-trade=entry]')?.click();if(key==='feed'&&target.id!=='fi')node.querySelector('[data-page="buy"]')?.click();const details=target.closest('details');if(details)details.open=true;target.scrollIntoView({block:'start'})}
       return true;
     }
     if(!reveal()){
       const watch=new MutationObserver(()=>{if(!node.isConnected||reveal())watch.disconnect()});
       watch.observe(node,{childList:true,subtree:true});setTimeout(()=>watch.disconnect(),15000);
     }
   };
   dialog.showModal();farmHistory.overlay(dialog,()=>dialog.close());
 };
}

function trendChart(node,rows,labels,monthly=false){
 const l=localLabel;
 const money=n=>'₦'+Math.round(n).toLocaleString('en-NG');
 const format=key=>new Date(key+(monthly?'-01':'')+'T12:00:00Z').toLocaleDateString(lang==='ha'?'ha-NG':'en-GB',monthly?{month:'short',year:'2-digit'}:{day:'numeric',month:'short'});
 node.innerHTML=`<div class="chart-head"><h2>${monthly?t('revmonths'):l('Sales & expenses','Tallace-tallace da kashe kuɗi')}</h2>
 ${monthly?'':`<select aria-label="${l('Period','Lokaci')}">${[7,14,30,90].map(n=>`<option value="${n}" ${n===14?'selected':''}>${n} ${l('days','kwanaki')}</option>`).join('')}</select>`}</div><div class="plot"></div>`;
 const plot=node.querySelector('.plot');
 function draw(count){
   const data=rows.slice(-count),peak=Math.max(1,...data.flatMap(r=>r.slice(1)));
   if(!data.length){plot.textContent=t('nopay');return}
   const last=data.length-1;
   const describe=i=>`<strong>${esc(format(data[i][0]))}</strong><span>${labels[0]} <b>${money(data[i][1])}</b></span><span>${labels[1]} <b>${money(data[i][2])}</b></span>`;
   plot.innerHTML=`<div class="readout" aria-live="polite">${describe(last)}</div>
    <div class="bars" aria-hidden="true">${data.map(([,a,b])=>`<div><i style="height:${100*a/peak}%"></i><i style="height:${100*b/peak}%"></i></div>`).join('')}</div>
    ${last?`<input type="range" aria-label="${l('Explore chart','Duba jadawali')}" min="0" max="${last}" value="${last}">`:''}
    <div class="ticks">${[...new Set([0,Math.floor(last/2),last])].map(i=>`<span>${esc(format(data[i][0]))}</span>`).join('')}</div>`;
   const cursor=plot.querySelector('input'),bars=plot.querySelector('.bars');
   function focusDay(i){
     for(const el of bars.children)el.classList.toggle('selected',el===bars.children[i]);
     const out=plot.querySelector('.readout');out.innerHTML=describe(i);
     if(cursor){cursor.value=i;cursor.setAttribute('aria-valuetext',out.textContent)}
   }
   focusDay(last);
   if(cursor)cursor.oninput=()=>focusDay(+cursor.value);
   bars.onclick=e=>focusDay(Math.min(last,Math.max(0,Math.floor((e.clientX-bars.getBoundingClientRect().left)*data.length/bars.clientWidth))));
 }
 draw(monthly?12:14);
 if(!monthly)node.querySelector('select').onchange=async e=>{
   const count=+e.target.value;
   if(count<=rows.length)return draw(count);
   const control=e.target;
   control.disabled=true;
   plot.textContent=l('Loading…','Ana lodawa…');
   try {
     const end=rows.at(-1)[0];
     const dates=Array.from({length:count},(_,i)=>new Date(Date.parse(end)-(count-i-1)*86400000).toISOString().slice(0,10));
     async function totals(table,field,cols,value){
       const result=new Map();
       for(let start=0;;){
         const {data,count:total,error}=await sb.from(table).select('id,'+field+','+cols,{count:'exact'}).eq('farm_id',farm.id).gte(field,dates[0]).lte(field,end).order('id').range(start,start+499);
         if(error||!node.isConnected)throw Error();
         for(const item of data)result.set(item[field],(result.get(item[field])||0)+value(item));
         start+=data.length;
         if(start>=total)break;
         if(!data.length)throw Error();
       }
       return result;
     }
     const [sales,costs]=await Promise.all([totals('sales','sale_date','quantity,unit_price',r=>r.quantity*r.unit_price),totals('operating_expenses','expense_date','amount',r=>{if(r.amount==null)throw Error();return Number(r.amount)})]);
     rows=dates.map(d=>[d,sales.get(d)||0,costs.get(d)||0]);draw(count);
   }catch{plot.textContent=l('Unable to load this period. Choose a shorter period.','An kasa lodawa. Zaɓi ɗan lokaci.')}
   finally{control.disabled=false}
 };
}

function dailyHints(){
 const l=localLabel, form=$('#f'), eggs=$('#eg'), pen=$('#pen'),date=$('#dt');
 const hint=document.createElement('output');
 hint.setAttribute('for','eg');eggs.closest('label').after(hint);
 function convert(){
   const n=Number(eggs.value||0)+30*Number($('#wd-cr')?.value||0);
   if(!eggs.value&&!$('#wd-cr')?.value){hint.textContent='';return}
   hint.textContent=Number.isInteger(n)&&n>=0?
     `${Math.floor(n/30)} ${l(Math.floor(n/30)===1?'crate':'crates','kwanduna')} + ${n%30} ${l(n%30===1?'egg':'eggs','ƙwai')} · ${l('30 per crate','30 a kwando')}`:'';
 }
 eggs.oninput=convert;
 const prior=document.createElement('div');prior.className='prior';
 form.querySelector('#lay').before(prior);
 let check=0;
 async function compare(){
   const revision=++check;
   prior.textContent='';
   if(!date.value||!date.validity.valid||!navigator.onLine||offlineSession)return;
   const prev=new Date(date.valueAsNumber-86400000).toISOString().slice(0,10);
   const {data,error}=await sb.from('daily_logs').select('eggs_good,eggs_cracked,feed_kg,deaths').eq('flock_id',pen.value).eq('log_date',prev);
   if(error||!data?.length||revision!==check||!form.isConnected)return;
   const total=k=>data.reduce((a,x)=>a+Number(x[k]||0),0);
   prior.textContent=[l('Previous day','Ranar baya')+' · '+prev,...($('#eg').required?[(total('eggs_good')+total('eggs_cracked'))+' '+l('eggs','ƙwai')]:[]),total('feed_kg')+' kg '+l('feed','abinci'),total('deaths')+' '+l('deaths','mutuwa')].join('   ·   ');
 }
 pen.addEventListener('change',compare);date.addEventListener('change',compare);compare();
 return convert;
}

function dailyRecordEdited(form){
 return [...form.querySelectorAll('input:not([type=date])')].some(field=>field.value!==field.defaultValue);
}
// The initial worker or offline screen may itself be the daily record.
// Ask the browser to guard actual exits as well as in-app navigation.
window.addEventListener('beforeunload',event=>{
 const daily=document.getElementById('f');
 if(!document.querySelector('#v form[data-edited]')&&!(daily&&(daily.dataset.drafts||dailyRecordEdited(daily))))return;
 event.preventDefault();
 event.returnValue=true;
});
function canLeaveRecord(){
 const form=document.getElementById('f');
 if(!form){
   const edited=document.querySelector('#v form[data-edited]');
   if(!edited)return true;
   if(edited.querySelector('button.primary:disabled'))return false;
   return confirm(localLabel('Leave without saving your changes?','A fita ba tare da adana canje-canje ba?'));
 }
 if(form.dataset.saving)return false;
 return (!form.dataset.drafts&&!dailyRecordEdited(form))||
   confirm(localLabel('Leave without saving this daily record?','A bar shafin ba tare da adana rikodin yau ba?'));
}

// Feed quantities are compared with the configured minimum, never an assumed silo size.
function stockPanel(x,owner,kg){
 const L=localLabel,q=Number(x.stock_kg),min=Number(x.min_stock_kg),bag=Number(x.bag_kg);
 const low=q<=0||x.is_low||(min>0&&q<min),soon=x.days_left!=null&&Number(x.days_left)<=7;
 const status=q<=0?L('Out of stock','Ya ƙare'):low?L('Low stock','Ya yi kaɗan'):soon?L('Reorder soon','Sake saya nan kusa'):L('In stock','Akwai');
 const cover=x.days_left==null?L('No usage estimate yet','Babu kiyasin amfani'):L('Estimated days left','Kiyasin kwanakin da suka rage')+' · '+kg(Math.max(0,Number(x.days_left)));
 return `<section class="stock-panel">
  <div class="split"><strong>${esc(x.name)}</strong><span class="tag ${low?'danger':soon?'soon':''}">${status}</span></div>
  <small>${esc(x.category||'')}</small>
  <div class="stock-qty">${kg(q)} kg <small>${bag>0?' · '+kg(q/bag)+' '+L('bags','buhuna'):''}</small></div>
  <div>${cover}</div>
  ${min>0?`<div class="rail"><i class="${low?'short':''}" style="width:${Math.min(100,Math.max(0,100*q/min))}%"></i></div>
  <small>${L('Minimum','Mafi ƙaranci')} ${kg(min)} kg · ${kg(Math.abs(q-min))} kg ${q<min?L('below','ƙasa'):L('above','sama')}</small>`:''}
  ${q<0?'<p class="err">Stock is below zero. Check purchases and adjustments.</p>':''}
  ${owner?`<button type="button" class="stock-buy" data-stock="${esc(x.feed_item_id)}">${icon('add')}${L('Record purchase','Rubuta sayayya')}</button>`:''}
 </section>`;
}
function financePanel({rev,profit,opex,feed,labour,byCat,costLabel,costHint,note,cpc,soldCr,avgp,money}){
 const L=localLabel;
 const costs=[[t('feedused'),feed],[t('labourl'),labour],...Object.entries(byCat).map(([k,v])=>[t('cat_'+k),v])]
   .filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
 const margin=cpc!=null&&soldCr?avgp-cpc:null;
 return `<div class="finance-panel">
   <div class="g">
   ${metric('k1','money',t('opprofit'),money(profit),rev?L('Margin','Ribar kashi')+' · '+(profit/rev*100).toFixed(1)+'%':L('No operating sales','Babu ciniki'))}
   ${metric('k2','exp',L('Operating costs','Kuɗin aiki'),money(opex),(FarmMode.meat()?localLabel('Operating sales','Cinikin aiki'):t('revenue'))+' · '+money(rev))}
   ${metric('k3','egg',costLabel,cpc!=null?money(cpc):'—',cpc==null?note:costHint||t('avgp')+' · '+(soldCr?money(avgp):'—'))}
   ${metric('k4','sales',t('mcrate'),margin===null?'—':money(margin),margin===null?L('Requires costs, eggs and sales','Ana buƙatar kuɗi, ƙwai da ciniki'):costHint?costHint:margin<0?L('Below cost','Ƙasa da kuɗin samarwa'):L('Per crate sold','Kowane kwando'))}
   </div>
   ${opex>0?`<section><h2>${L('Where the money goes','Yadda aka kashe kuɗi')}</h2>${costs.map(([name,value])=>`<div class="cost-line"><div class="split"><span>${esc(name)} · ${(100*value/opex).toFixed(1)}%</span><b>${money(value)}</b></div><div class="rail"><i style="width:${Math.min(100,100*value/opex)}%"></i></div></div>`).join('')}</section>`:''}
 </div>`;
}
async function productionRows(from,to,pen){
 const rows=[];
 for(;;){
   let query=sb.from('daily_logs').select('flock_id,log_date,eggs_good,eggs_cracked,eggs_used,feed_kg,deaths,flocks!inner(farm_id,broiler)',{count:'exact'}).eq('flocks.farm_id',farm.id).gte('log_date',from).lte('log_date',to);
   if(pen)query=query.eq('flock_id',pen);
   const {data,count,error}=await query.order('log_date').order('flock_id').range(rows.length,rows.length+499);
   if(error)return {error};
   if(count==null||(!data.length&&rows.length<count))return {error:{message:'Incomplete records. Try a shorter date range.'}};
   rows.push(...data);
   if(rows.length>=count)return {data:rows};
 }
}
function assistantTopics(){
 const L=localLabel;
 const topics=[['home',L('Farm overview','Takaitaccen bayani'),'Yaya gonata ke tafiya?'],
 ['feed',t('nav_feed'),'Nawa ne abincin kaji da ya rage?'],['money',t('nav_fin'),'Riba nawa na samu a wannan makon?'],
 ['dash',t('nav_prod'),'Yaya yawan ƙwai ya canza?'],['exp',t('nav_exp'),'Waɗanne kuɗaɗe ne suke ƙaruwa?'],
 ['egg',t('cpc'),'Nawa nake kashewa wajen samar da kwandon ƙwai ɗaya?'],
 ['sales',L('Weekly comparison','Kwatanta makonni'),'Kwatanta ribar wannan makon da ta makon da ya wuce.'],
 ['farm',L('Pen performance','Ayyukan gidajen kaji'),'Wane gidan kaji ne ya fi yawan ƙwai bisa kason kaji?']];
 if(Broilers.available().length)topics.push(['broilers','Broiler forecast',Growth.question]);
 return `<div class="ai-empty">${icon('ai')}<h3>${L('Ask about your farm','Yi tambaya game da gonarka')}</h3>
 <p>${L('Choose a question to send or write your own.','Zaɓi tambaya don aikawa ko rubuta taka.')}</p></div>
 <div class="ai-sug">${topics.map(([key,title,ha],i)=>{
  if(FarmMode.meat()&&i===5)return '<button type="button" data-ai-q="'+esc(FarmMode.costQuestion())+'"><strong>'+icon('broilers')+L('Cost per broiler','Kuɗin kaza')+'</strong>'+esc(FarmMode.costQuestion())+'</button>';
  if(FarmMode.meat()&&[3,7].includes(i))return '';
  const q=L(AI_SUGGEST[i]||'How much does it cost me to produce a crate of eggs?',ha);
  return `<button type="button" data-ai-q="${esc(q)}"><strong>${icon(key)}${esc(title)}</strong>${esc(q)}</button>`;
 }).join('')}</div>`;
}

// Browser entries carry only an opaque run ID and index. Routes are trusted
// only while the same signed-in app instance is active.
const farmHistory=(()=>{
 let run, routes=[], index=-1, layer=null;
 const state=()=>({farmRun:run,index});
 function reset(){
   run=null;routes=[];index=-1;
   const old=layer;layer=null;old?.dismiss();
 }
 function record(){
   if(!scope)return;
   const route={tab,admin:adminMode}, previous=routes[index];
   if(!previous){
     run=crypto.randomUUID();
     index=0;routes=[route];history.replaceState(state(),'');
   }else if(previous.tab!==tab||previous.admin!==adminMode){
     const old=layer;layer=null;
     old?.dismiss();
     routes.splice(++index,Infinity,route);
     // A destination chosen from a menu takes the menu's place.
     if(old)history.replaceState(state(),'');
     else history.pushState(state(),'');
   }else if(layer)closeLayer();
 }
 function closeLayer(){
   if(!layer)return;
   const old=layer;layer=null;old.dismiss();
   if(history.state?.layer&&history.state.farmRun===run)history.back();
 }
 function overlay(node,dismiss=()=>node.remove()){
   if(!run||layer)return;
   const observer=new MutationObserver(()=>{
     if(!node.isConnected||(node.matches('dialog')&&!node.open))closeLayer();
   });
   observer.observe(node.parentNode,{childList:true});
   if(node.matches('dialog'))observer.observe(node,{attributes:true,attributeFilter:['open']});
   layer={dismiss(){
     observer.disconnect();
     if(node.isConnected)dismiss();
   }};
   history.pushState({...state(),layer:true},'');
 }
 window.addEventListener('popstate',event=>{
   if(!run||!scope)return;
   const entry=event.state;
   if(entry?.farmRun!==run||!routes[entry.index])return;
   const old=layer;layer=null;old?.dismiss();
   // Forward into a dismissed overlay must never reopen a stale dialog.
   if(entry.layer){history.back();return}
   if(entry.index===index)return;
   const target=routes[entry.index];
   if((target.admin&&!isAdmin)||!canLeaveRecord()){
     history.go(index-entry.index);
     return;
   }
   index=entry.index;tab=target.tab;adminMode=target.admin;
   renderApp();
 });
 function mount(){
   if(index<1)return;
   const button=document.createElement('button');
   button.id='screen-back';button.type='button';
   button.title=localLabel('Back','Koma baya');
   button.setAttribute('aria-label',button.title);
   button.innerHTML=icon('back');
   button.onclick=()=>history.back();
   document.getElementById('hmb').after(button);
 }
 return {reset,record,mount,overlay,closeLayer};
})();

// Track user edits only. Filters, AI drafts and initial server values are not edits.
document.addEventListener('input',event=>{
 const form=event.target.closest('#v form:not(#f):not(#ai-form)');
 if(form)form.dataset.edited='true';
});
document.addEventListener('reset',event=>{delete event.target.dataset.edited});

// Reuse the briefing snapshot. Missing or incomplete days are not zero production.
function eggWeek(data,todayKey){
 const layers=pens.filter(p=>!p.broiler&&p.stage!=='rearing');
 if(!layers.length||data.errors.has('rows'))return '';
 const days=Array.from({length:7},(_,i)=>{
   const date=new Date(Date.parse(todayKey+'T00:00:00Z')-(6-i)*86400000).toISOString().slice(0,10);
   const active=layers.filter(p=>!p.date_placed||p.date_placed<=date);
   const rows=data.rows.filter(r=>r.log_date===date&&active.some(p=>p.id===r.flock_id));
   const complete=active.length&&rows.length===active.length&&new Set(rows.map(r=>r.flock_id)).size===active.length&&rows.every(r=>r.eggs_good!=null&&r.eggs_cracked!=null);
   return {date,good:complete?rows.reduce((a,r)=>a+Number(r.eggs_good),0):null,n:complete?rows.reduce((a,r)=>a+Number(r.eggs_good)+Number(r.eggs_cracked),0):null};
 });
 const peak=Math.max(1,...days.map(x=>x.n));
 return `<section class="egg-week"><h2>${localLabel('Egg collection · 7 days','Ƙwai · Kwanaki 7')}</h2>
   <output aria-live="polite"></output>
   <div>${days.map(({date,n,good})=>`<div role="button" tabindex="0" data-good="${good??''}" data-eggs="${n??''}" aria-pressed="false"><b>${n??'—'}</b><i style="height:${100*n/peak}px"></i><time datetime="${date}">${date.slice(8)}/${date.slice(5,7)}</time></div>`).join('')}</div>
   <small>${localLabel('— Missing or incomplete records','— Babu cikakken rikodi')}</small></section>`;
}

function watchEggCount(){
 const pen=$('#pen'),date=$('#dt'),eggs=$('#eg'),hint=document.createElement('div');
 hint.className='count-check';hint.id='egg-check';hint.setAttribute('role','status');
 eggs.setAttribute('aria-describedby',hint.id);
 eggs.closest('label').after(hint);
 let last=null,revision=0;
 function update(){
   const p=pens.find(x=>x.id===pen.value);
   const current=last&&last.id===pen.value&&last.date===date.value;
   const n=current?last.count:Number(p?.starting_birds);
   const warn=p&&!p.broiler&&p.stage!=='rearing'&&Number.isFinite(n)&&n>=0&&Number(eggs.value)+30*Number($('#wd-cr')?.value||0)>n;
   hint.hidden=!warn;
   hint.textContent=warn?localLabel('Eggs exceed the '+(current?'last recorded':'starting')+' bird count ('+n+'). Check the pen, date and eggs.',
      'Ƙwai sun fi adadin kaji ('+n+'). Duba gidan kaji, rana da ƙwai.'):'';
   return hint.textContent;
 }
 async function compare(){
   const seq=++revision,id=pen.value,day=date.value;
   last=null;update();
   if(!navigator.onLine||offlineSession||!day||!date.validity.valid||pens.find(p=>p.id===id)?.stage==='rearing')return;
   try{
     const r=await sb.from(Staff.counts()).select('live_birds').eq('flock_id',id).lt('log_date',day).order('log_date',{ascending:false}).limit(1);
     if(seq===revision&&hint.isConnected&&!r.error&&r.data?.[0]?.live_birds!=null){
       last={id,date:day,count:Number(r.data[0].live_birds)};update();
     }
   }catch{ /* The placed count remains available offline. */ }
 }
 pen.addEventListener('change',compare);date.addEventListener('change',compare);
 eggs.addEventListener('input',update);compare();return update;
}

// Fetch complete periods for unit costs, including farms above the API row cap.
async function costRows(table,fields,date,from,to,filter=q=>q){
 const rows=[];
 for(;;){
   const q=sb.from(table).select(fields==='*'?'*':'id,'+fields,{count:'exact'}).gte(date,from).lte(date,to);
   const {data,count,error}=await filter(q).order('id').range(rows.length,rows.length+499);
   if(error||count==null||!data||(!data.length&&rows.length<count))return {error:error||{message:'Incomplete period'}};
   rows.push(...data);
   if(rows.length>=count)return {data:rows};
 }
}

async function crateCost(from,to,logs,expenses,costs,sales,labour,fullCost){
 const L=localLabel;
 const unavailable=note=>({cpc:null,note,eggs:0});
 const incomplete=()=>unavailable(L('Incomplete records. Retry the report.','Bayanan ba su cika ba. A sake gwadawa.'));
 if([logs,expenses,costs,sales].some(r=>r.error))return incomplete();
 const assigned=[...logs.data,...expenses.data,...costs.data];
 if(assigned.some(x=>x.flock_id&&!x.flocks))return incomplete();
 const layers=logs.data.filter(x=>!x.flocks?.broiler);
 const eggs=layers.reduce((n,x)=>n+Number(x.eggs_good),0);
 if(!eggs)return unavailable(L('No saleable eggs recorded for this period.','Ba a rubuta ƙwai a wannan lokacin ba.'));
 const mixed=Broilers.available().some(b=>!b.date_placed||b.date_placed<=to)||sales.data.some(s=>s.broiler_id)||assigned.some(x=>x.flocks?.broiler);
 const direct=expenses.data.filter(x=>!['feed','admin'].includes(x.category)&&!(x.category==='labour'&&Number(farm.monthly_labour)>0))
   .concat(costs.data.filter(x=>!['feed','labour','admin'].includes(x.type)));
 const sum=items=>items.reduce((n,x)=>n+Number(x.amount),0);
 const shared=mixed?sum(direct.filter(x=>!x.flock_id))+(Number(farm.monthly_labour)>0?labour:0):0;
 let total=fullCost,estimated=false;
 const fallback=Number(farm.feed_price_per_bag)/Number(farm.bag_kg);
 if(mixed){
   total=sum(direct.filter(x=>x.flock_id&&!x.flocks.broiler));
   const ledger=await costRows('feed_ledger','ref_id,flock_id,qty_kg,unit_cost','tx_date',from,to,
     q=>q.eq('farm_id',farm.id).eq('tx_type','consumption').eq('ref_type','daily_log'));
   if(ledger.error)return incomplete();
   const used=new Map();
   for(const r of ledger.data){
     if(!(Number(r.unit_cost)>0))continue;
     const key=r.flock_id+'/'+r.ref_id,a=used.get(key)||{kg:0,cost:0};
     a.kg-=Number(r.qty_kg);a.cost-=Number(r.qty_kg)*Number(r.unit_cost);used.set(key,a);
   }
   for(const x of layers){
     const a=used.get(x.flock_id+'/'+x.id)||{kg:0,cost:0};
     const gap=Number(x.feed_kg)-a.kg;
     if(gap< -0.00001)return incomplete();
     total+=a.cost;
     if(gap>0.00001){
       if(!(fallback>0&&Number.isFinite(fallback)))return unavailable(L('Add a feed price in Farm Management.','A sa farashin abinci a Saitin gona.'));
       total+=gap*fallback;estimated=true;
     }
   }
 }
 if(!Number.isFinite(total))return incomplete();
 if(total<=0)return unavailable(L('No layer costs recorded. Assign expenses to the layer pen.','A rubuta kuɗin gidan kajin ƙwai.'));
 return {eggs,total,cpc:total*30/eggs,mixed,estimated,shared,
   note:mixed?L('Layer feed and assigned production expenses only. Excludes broilers, administration and unassigned costs.','Abincin kajin ƙwai da kuɗin da aka ware musu kawai. Ba a haɗa kajin nama da kuɗin gama gari ba.'):t('costnote')};
}

// Reuse the current briefing, tasks and batch reports. No new network calls.
function priorityList(checks,tasks,batches,day,batchError){
 const l=localLabel,items=[];
 const add=(k,title,detail,to,urgent=false)=>items.push({k,title,detail,to,urgent});
 const due=(tasks.data||[]).slice().sort((a,b)=>a.due_date.localeCompare(b.due_date));
 const signals=checks.signals;
 if(signals.length){
   const first=signals[0];
   add(first.kind==='stock'?'feed':'aact',first.title,first.name+' · '+first.detail,'.brief',!first.priority);
 }
 if(due.length)add('sched',due[0].title,due[0].due_date+(due.length>1?' · +'+(due.length-1):''),'sched',due[0].due_date<day);
 else if(tasks.error)add('sched',t('nav_sched'),l('Schedule unavailable','Ba a samu jadawali ba'),'sched');
 const dueBirds=batches.filter(b=>b.live&&b.last_log!==day);
 if(batchError||dueBirds.length)add('birds',l('Broiler records','Rikodin kajin nama'),batchError?l('Check batch totals','Duba yawan kaji'):dueBirds.length+' '+l(dueBirds.length===1?'batch due':'batches due','rukuni masu jiran rikodi'),'broilers');
 if(checks.gaps.length)add('log',l('Check missing records','Duba rikodin da babu'),checks.gaps.join(', '),'log');
 if(!signals.length)add('aact',l('Daily briefing','Rahoton yau'),l('Review feed, water and production','Duba abinci, ruwa da samarwa'),'.brief');
 if(!due.length&&!tasks.error)add('sched',t('nav_sched'),l('View upcoming tasks','Duba ayyuka masu zuwa'),'sched');
 const row=({k,title,detail,to,urgent})=>`<button class="focus-row${urgent?' urgent':''}" ${to.startsWith('.')?'data-jump':'data-qa'}="${to}">${icon(k)}<span><b>${esc(title)}</b><small>${esc(detail)}</small></span><i aria-hidden="true">›</i></button>`;
 items.sort((a,b)=>Number(b.urgent)-Number(a.urgent));
 const extra=items.slice(2);
 return `<section class="priorities"><h2>${l('Today’s priorities','Abubuwan yau')}</h2>
 <button class="focus-row" data-jump="#wx-home">${icon('sun')}<span><b>${l('Farm weather','Yanayin gona')}</b><small>${l('View forecast','Duba hasashe')}</small></span><i aria-hidden="true">›</i></button>
 ${items.slice(0,2).map(row).join('')}
 ${extra.length?`<details><summary>${l('More checks','Ƙarin dubawa')} (${extra.length})</summary>${extra.map(row).join('')}</details>`:''}</section>`;
}
function refreshWeatherLink(screen){
 const box=screen.querySelector('#wx-home'),row=screen.querySelector('[data-jump="#wx-home"]');
 if(!box||!row)return;
 const risk=box.querySelector('.al strong'),current=box.querySelector('.wx-now strong');
 const alert=box.querySelector('.al');
 row.classList.toggle('urgent',!!alert);
 if(risk)row.querySelector('b').textContent=risk.textContent;
 else row.querySelector('b').textContent=current&&!alert?localLabel('Outdoor forecast','Hasashen waje')+' · '+current.textContent:localLabel('Farm weather','Yanayin gona');
 const detail=alert&&!risk?alert.textContent:box.querySelector(':scope > b')?.textContent||box.querySelector('p')?.textContent||box.textContent;
 row.querySelector('small').textContent=detail&&detail.trim()!==row.querySelector('b').textContent.trim()?detail:localLabel('View forecast','Duba hasashe');
 const notice=screen.querySelector('.home-notice');
 if(!notice)return;
 const urgent=screen.querySelectorAll('.priorities .focus-row.urgent');
 const title=urgent[0]?.querySelector('b')?.textContent;
 const badge=screen.querySelector('[data-home="alerts"]');
 badge.classList.toggle('needs-review',urgent.length>0);
 notice.classList.toggle('urgent',urgent.length>0);
 notice.querySelector('span').textContent=title||row.querySelector('b').textContent;
 notice.querySelector('b').textContent=urgent.length>1?'+'+(urgent.length-1):urgent.length?localLabel('Review','Duba'):localLabel('Forecast','Hasashe');
 notice.querySelector('.glyph')?.remove();
 notice.insertAdjacentHTML('afterbegin',icon(alert||!urgent.length?'sun':'aact'));
}
function bindEggWeek(screen){
 const box=screen.querySelector('.egg-week');
 if(!box)return;
 const bars=Array.from(box.querySelectorAll('[data-eggs]')),l=localLabel;
 const pick=bar=>{
   bars.forEach(el=>el.setAttribute('aria-pressed',String(el===bar)));
   const n=bar.dataset.good;
   const date=new Date(bar.querySelector('time').dateTime+'T12:00:00Z').toLocaleDateString(lang==='ha'?'ha-NG':'en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
   box.querySelector('output').textContent=date+' · '+(n===''?l('Incomplete records','Babu cikakken rikodi'):Math.floor(n/30)+' '+l('crates','kwanduna')+' + '+n%30+' '+l('eggs','ƙwai')+' · '+(Number(bar.dataset.eggs)-Number(n))+' '+l('broken','fashe'));
 };
 bars.forEach(bar=>{
   bar.onclick=()=>pick(bar);
   bar.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(bar)}};
 });
 pick(bars[bars.length-1]);
}
