// Small, local SVGs keep navigation usable without network access.
const glyphs={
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
 more:'M3 6h18M3 12h18M3 18h18',add:'M4 12h16M12 4v16',
 egg:'M20 14a8 8 0 1 1-16 0C4 9 8 2 12 2s8 7 8 12Z',
 birds:'M3 10q4 0 6 3c3 0 1-8 7-8q4 0 4 5l2 2h-2Q18 21 11 21 3 21 3 10zM16 9h.1M8 15q3 4 7 0'
};
function icon(key){
 const name=({aov:'dash',afarms:'farm',apay:'bill',acost:'exp'})[key]||key;
 return '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><path d="'+(glyphs[name]||glyphs.home)+'"/></svg>';
}
function localLabel(en,ha){return lang==='ha'?ha:en}
function metric(kind,key,label,value,detail){
 return `<div class="kc ${kind}"><small>${icon(key)}${label}</small><b>${value}</b><span>${detail}</span></div>`;
}
function setupShortcuts(owner,toggleNav){
 const l=localLabel;
 const choices=adminMode?['aov','afarms','apay','aact']:owner?['home','log','add','money']:['log','dash','sched','sales'];
 const labels={aov:l('Overview','Bayani'),afarms:l('Farms','Gonaki'),apay:l('Payments','Biya'),aact:l('Activity','Ayyuka'),
 home:l('Home','Gida'),log:l('Records','Rajista'),add:l('Add','Ƙara'),money:l('Reports','Rahoto'),more:l('More','Ƙari'),dash:l('Production','Samarwa'),sched:l('Tasks','Ayyuka'),sales:l('Sales','Sayarwa')};
 const dock=document.createElement('nav');
 dock.className='dock';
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
   const actions=[['log',t('nav_log')],['sales',t('nav_sales')],['exp',t('nav_exp')],...(SHOW_FEED?[['feed',l('Feed purchase','Sayen abinci')]]:[]),['sched',l('Schedule a task','Tsara aiki')]];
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
       const target=node.querySelector(({feed:'#fp,form:not([id])',sched:'#addt,form',sales:'#sf2,form:has([type=date])',log:'#f',exp:'#ef,form'})[key]);
       if(!target)return false;
       if(target.id==='addt')target.click();
       else {const details=target.closest('details');if(details)details.open=true;target.scrollIntoView({block:'start'})}
       return true;
     }
     if(!reveal()){
       const watch=new MutationObserver(()=>{if(!node.isConnected||reveal())watch.disconnect()});
       watch.observe(node,{childList:true,subtree:true});setTimeout(()=>watch.disconnect(),15000);
     }
   };
   dialog.showModal();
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
         const {data,count:total,error}=await sb.from(table).select('id,'+field+','+cols,{count:'exact'}).gte(field,dates[0]).lte(field,end).order('id').range(start,start+499);
         if(error||!node.isConnected)throw Error();
         for(const item of data)result.set(item[field],(result.get(item[field])||0)+value(item));
         start+=data.length;
         if(start>=total)break;
         if(!data.length)throw Error();
       }
       return result;
     }
     const [sales,costs]=await Promise.all([totals('sales','sale_date','quantity,unit_price',r=>r.quantity*r.unit_price),totals('expenses','expense_date','amount',r=>Number(r.amount))]);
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
   const n=eggs.valueAsNumber;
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

function canLeaveRecord(){
 const form=document.getElementById('f');
 if(!form)return true;
 if(form.querySelector('button.primary:disabled'))return false;
 return ![...form.querySelectorAll('input:not([type=date])')].some(field=>field.value!==field.defaultValue)||
   confirm(localLabel('Leave without saving this daily record?','A bar shafin ba tare da adana rikodin yau ba?'));
}
