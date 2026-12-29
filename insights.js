// Compare matched calendar windows using recorded pen-days. Missing entries stay missing.
const Insights=(()=>{
 const L=(en,ha)=>localLabel(en,ha),day=(d,i)=>new Date(Date.parse(d)+i*86400000).toISOString().slice(0,10);
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-NG',{maximumFractionDigits:2}):'—';
 const money=n=>Number.isFinite(n)?'₦'+fmt(Math.round(n)):'—';
 const sum=(a,k)=>a.reduce((n,r)=>n+Number(r[k]??0),0);
 const count=a=>new Set(a.map(r=>r.log_date)).size;
 const options=()=>({eggs:L('Eggs collected','Ƙwai'),good:L('Good eggs','Ƙwai masu kyau'),rate:L('Laying rate (%)','Kason ƙwai (%)'),kg:L('Feed used (kg)','Abinci (kg)'),per:L('Feed per good crate (kg)','Abinci a kwando (kg)'),broken:L('Broken eggs','Fasassun ƙwai'),loss:L('Mortality','Mutuwa')});
 function stats(rows){
  if(!rows.length)return {};
  const good=sum(rows,'eggs_good'),broken=sum(rows,'eggs_cracked'),eggs=good+broken;
  const layers=rows.filter(r=>r.layer),birds=sum(layers,'live_birds'),saleable=sum(layers,'eggs_good');
  const feed=a=>a.some(r=>r.feed_kg==null)?NaN:sum(a,'feed_kg');
  return {good,eggs,broken,kg:feed(rows),loss:sum(rows,'deaths'),used:sum(rows,'eggs_used'),
   rate:birds&&layers.every(r=>r.live_birds>0)?100*(saleable+sum(layers,'eggs_cracked'))/birds:null,
   per:saleable?30*feed(layers)/saleable:null};
 }
 function groups(rows,mode){
  const map=new Map();
  for(const r of rows){
   const d=r.log_date,k=mode==='month'?d.slice(0,7):mode==='week'?day(d,-((new Date(d).getUTCDay()+6)%7)):d;
   if(!map.has(k))map.set(k,[]);
   map.get(k).push(r);
  }
  return [...map].sort(([a],[b])=>a.localeCompare(b)).map(([date,a])=>({date,...stats(a)}));
 }
 function breakdown(box,rows,prior,mode,days){
  const now=stats(rows),then=stats(prior),labels=options(),points=groups(rows,mode);
  if(!rows.length){box.innerHTML='<section>'+L('No records in this period.','Babu rikodi a wannan lokacin.')+'</section>';return}
  const byPen=new Map();
  for(const r of rows){
   if(!byPen.has(r.flock_id))byPen.set(r.flock_id,[]);
   byPen.get(r.flock_id).push(r);
  }
  const broilers=rows.every(r=>r.broiler);
  const tile=(title,x)=>'<div>'+title+'<b>'+fmt(x)+'</b></div>';
  const part=(x,y)=>y?fmt(100*x/y)+'%':'—';
  const coverage=count(rows)+' / '+days+' '+L('days with entries','kwanakin rikodi');
  box.innerHTML=(broilers?'<section class="op-hero ix-hero"><small>'+icon('broilers')+coverage+'</small><strong>'+fmt(now.kg)+' kg '+L('feed used','abinci')+'</strong><span>'+fmt(now.loss)+' '+L('deaths','sun mutu')+' · '+byPen.size+' '+L('batches','rukuni')+'</span></section>':'<section class="op-hero ix-hero"><small>'+icon('dash')+coverage+'</small><strong>'+fmt(now.good/30)+' '+L('good crates','kwando masu kyau')+'</strong><span>'+fmt(now.eggs)+' '+L('collected','ƙwai')+' · '+fmt(now.broken)+' '+L('broken','sun fashe')+' ('+part(now.broken,now.eggs)+') · '+fmt(now.used)+' '+L('used','an yi amfani')+'</span></section>'+
   '<div class="op-stats">'+tile(labels.rate,now.rate)+tile(labels.per,now.per)+tile(labels.kg,now.kg)+tile(labels.loss,now.loss)+'</div>')+
   '<section class="ix-chart"><label>'+L('Compare periods','Kwatanta lokuta')+'<select id="pt_metric">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
   '<div class="ix-pair"></div><div class="ix-bars"></div><output aria-live="polite"></output><small>'+L('Tap a bar for details. Only recorded dates are shown.','Danna don ƙarin bayani. Ranakun da aka rubuta kawai.')+'</small></section>'+
   '<section class="ix-pens"><h2>'+L('Flock comparison','Kwatanta gidaje')+'</h2><p></p><div></div><small>'+L('Rate and feed per crate use active laying pens only. Rate uses all eggs divided by live bird-days. A good crate is 30 unbroken eggs. Compare similar ages and days logged.','Ana amfani da gidajen ƙwai kawai don kason ƙwai da abincin kwando. Kwando ɗaya ƙwai 30 ne marasa fashewa.')+'</small></section>'+
   '<details class="ix-table"><summary>'+L('Production table','Teburin samarwa')+'</summary><div><table><tr><th>'+(mode==='week'?L('Week of','Mako'):mode==='month'?L('Month','Wata'):t('date'))+'</th><th>'+L('Collected','Ƙwai')+'</th><th>'+L('Broken','Fashe')+'</th><th>%</th></tr>'+points.map(r=>'<tr><td>'+r.date+'</td><td>'+fmt(r.eggs)+'</td><td>'+fmt(r.broken)+'</td><td>'+part(r.broken,r.eggs)+'</td></tr>').join('')+'</table></div></details>';
  const el=q=>box.querySelector(q),metric=el('#pt_metric');
  if(broilers){
   for(const opt of [...metric.options])if(!['kg','loss'].includes(opt.value))opt.remove();
   metric.value='kg';
   el('.ix-pens small').textContent=L('Compare batches of similar ages and recorded days.','Kwatanta rukuni masu shekaru da ranaku iri ɗaya.');
   el('.ix-table table').innerHTML='<tr><th>'+t('date')+'</th><th>'+labels.kg+'</th><th>'+labels.loss+'</th></tr>'+points.map(r=>'<tr><td>'+r.date+'</td><td>'+fmt(r.kg)+'</td><td>'+fmt(r.loss)+'</td></tr>').join('');
  }
  function draw(){
   const k=metric.value,x=now[k],y=then[k],diff=x-y;
   const delta=Number.isFinite(x)&&Number.isFinite(y)?(diff>0?'+':'')+fmt(diff)+(k==='rate'?L(' points',' maki'):''):'—';
   const same=rows.length===prior.length&&count(rows)===days&&count(prior)===days&&[...byPen].every(([id,a])=>a.length===days&&prior.filter(r=>r.flock_id===id).length===days);
   el('.ix-pair').innerHTML='<div class="op-stats">'+tile(L('Selected','Zaɓaɓɓe'),x)+tile(L('Previous','Baya'),y)+'</div><p>'+
    (!prior.length?L('No previous records.','Babu bayanan baya.'):same?L('Change','Canji')+' · '+delta:L('Uneven or missing logs. Compare totals with care.','Bayanan ba su cika ba.')+' '+L('Previous days logged','Kwanakin baya')+' '+count(prior)+'/'+days)+'</p>';
   const bars=el('.ix-bars'),max=points.reduce((a,p)=>Math.max(a,p[k]||0),1);
   bars.innerHTML=points.map((p,i)=>'<button data-point="'+i+'" aria-label="'+p.date+' · '+fmt(p[k])+'"><i style="height:'+(Number.isFinite(p[k])?Math.max(1,100*p[k]/max):0)+'%"></i><span>'+p.date.slice(mode==='month'?2:5)+'</span></button>').join('');
   const pick=b=>{
    bars.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');
    const r=points[b.dataset.point];el('output').textContent=r.date+' · '+labels[k]+' · '+fmt(r[k]);
   };
   bars.onclick=e=>{const b=e.target.closest('button');if(b)pick(b)};
   pick(bars.lastElementChild);bars.scrollLeft=bars.scrollWidth;
   el('.ix-pens p').textContent=labels[k];
   const pens=[...byPen].map(([id,a])=>({id,name:a[0].pen_name,n:count(a),v:stats(a)[k]})).sort((a,b)=>(b.v??-1)-(a.v??-1));
   const top=pens.reduce((n,p)=>Math.max(n,p.v||0),1);
   el('.ix-pens>div').innerHTML=pens.map(p=>'<div class="ix-pen"><div class="ops-line"><span>'+esc(p.name)+' · '+p.n+'/'+days+'</span><b>'+fmt(p.v)+'</b></div><progress max="'+top+'" value="'+(p.v||0)+'"></progress></div>').join('');
  }
  metric.onchange=draw;draw();
 }
 async function production(){
  if(tab!=='dash'||!owner_ok())return;
  const v=$('#v'),id=scope,td=today(),fid=farm.id;
  if(v.querySelector('.ix-area'))return;
  const area=document.createElement('div');area.className='ix-area';v.prepend(area);
  area.innerHTML='<div class="ix-line"><h2>'+L('Production trends','Yanayin samarwa')+'</h2><div>'+[7,30,90].map(n=>'<button data-span="'+n+'">'+n+L('d','k')+'</button>').join('')+'</div></div>'+
   '<details class="ix-filters"><summary></summary><section class="trend-filters"><label>'+t('pen')+'<select id="pt_pen"><option value="">'+L('All pens','Duk gidaje')+'</option>'+pens.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.pen_name)+'</option>').join('')+'</select></label>'+
   '<label>'+t('from')+'<input type="date" id="pt_f" max="'+td+'"></label><label>'+t('to')+'<input type="date" id="pt_t" max="'+td+'"></label><label>'+L('Group by','Rukuni')+'<select id="pt_g"><option value="day">'+L('Day','Rana')+'</option><option value="week">'+L('Week','Mako')+'</option><option value="month">'+L('Month','Wata')+'</option></select></label><button class="primary" id="pt_go">'+L('Show','Nuna')+'</button></section></details><div id="pt_out"></div><h2>'+L('Pen records','Rikodin gidaje')+'</h2>';
  const get=q=>area.querySelector(q),out=get('#pt_out'),from=get('#pt_f'),to=get('#pt_t'),mode=get('#pt_g'),pen=get('#pt_pen');
  const filters=get('.ix-filters');filters.open=matchMedia('(min-width:960px)').matches;
  let run=0;
  async function load(){
   const f=from.value,end=to.value,selected=pen.value,seq=++run;
   if(!f||!end||f>end||end>td||f<'1900-01-01'){out.textContent=L('Check the date range.','Duba ranaku.');return}
   filters.querySelector('summary').textContent=pen.selectedOptions[0].textContent+' · '+f+' – '+end;
   const days=(Date.parse(end)-Date.parse(f))/86400000+1;
   out.textContent=L('Loading…','Ana lodawa…');
   try{
    const [logs,flock]=await Promise.all([productionRows(day(f,-days),end,selected),costRows('flock_daily','flock_id,log_date,live_birds,pen_name','log_date',day(f,-days),end,q=>{
     q=q.eq('farm_id',fid);return selected?q.eq('flock_id',selected):q;
    })]);
    if(!area.isConnected||seq!==run||id!==scope)return;
    if(logs.error||flock.error)throw Error();
    const active=new Map(pens.map(p=>[p.id,p])),keys=new Map(flock.data.map(r=>[r.flock_id+'/'+r.log_date,r]));
    const records=logs.data.map(r=>{
     const pen=active.get(r.flock_id),daily=keys.get(r.flock_id+'/'+r.log_date);
     return {...r,pen_name:pen?.pen_name||daily?.pen_name||L('Archived pen','Tsohon gida'),live_birds:daily?.live_birds,layer:!!pen&&!pen.broiler&&pen.stage==='laying',broiler:!!r.flocks?.broiler};
    });
    const visible=FarmMode.meat()?records.filter(r=>r.broiler):records;
    breakdown(out,visible.filter(r=>r.log_date>=f),visible.filter(r=>r.log_date<f),mode.value,days);
   }catch{if(seq===run)out.textContent=L('Could not load the full period. Tap Show to retry.','A sake dubawa.')}
  }
  for(const input of area.querySelectorAll('select,input'))input.onchange=()=>{run++;out.textContent='';area.querySelectorAll('[data-span]').forEach(b=>b.setAttribute('aria-pressed','false'))};
  get('#pt_go').onclick=async()=>{await load();if(out.querySelector('.ix-hero')&&innerWidth<960)filters.open=false};
  for(const b of area.querySelectorAll('[data-span]'))b.onclick=()=>{
   const n=+b.dataset.span;from.value=day(td,1-n);to.value=td;mode.value=n===90?'week':'day';
   area.querySelectorAll('[data-span]').forEach(x=>x.setAttribute('aria-pressed',String(b===x)));return load();
  };
  return get('[data-span="7"]').onclick();
 }
 // Use the same read-only calculations as Financial Overview. Questions contain no client figures.
 async function assistant(box){
  const account=scope;
  if(!box||!canReadReports(account))return;
  const td=today(),end=day(td,-1),start=day(td,-7),active=pens.filter(p=>!p.broiler);
  const valid=()=>box.isConnected&&account===scope&&canReadReports(account);
  box.innerHTML='<section class="ix-brief"><small>'+L('Last 7 complete days','Kwanaki 7 da suka wuce')+' · '+start+' – '+end+'</small><div class="ix-fin" role="status">…</div><div class="ix-alerts">…</div></section>';
  box.onclick=e=>{
   if(!valid())return;
   const link=e.target.closest('[data-open]'),ask=e.target.closest('[data-question]');
   if(link)document.querySelector('#drawer [data-tab="'+link.dataset.open+'"]')?.click();
   if(ask){
    const input=$('#ai-in');
    if(!input.value.trim()||confirm(L('Replace your draft question?','A sauya tambayar da ka rubuta?'))){
     input.value=ask.dataset.question;input.dispatchEvent(new Event('input'));input.focus();
    }
   }
  };
  const button=(key,label)=>'<button class="link" data-open="'+key+'">'+label+' →</button>';
  const question=q=>'<button class="ix-ask" data-question="'+esc(q)+'">'+L('Ask about this','Yi tambaya')+' ↗</button>';
  const line=(label,v)=>'<div class="ops-line"><span>'+label+'</span><b>'+v+'</b></div>';
  const finance=async()=>{
   const dest=box.querySelector('.ix-fin');
   const [a,b]=await Promise.all([viewMoney(start,end,true),viewMoney(day(td,-14),day(td,-8),true)]).catch(()=>[]);
   if(!valid())return;
   const jump=button('money',t('nav_fin'));
   if(!Number.isFinite(a?.profit)||!a.entries){
    dest.innerHTML='<p>'+(!a?.entries&&Number.isFinite(a?.profit)?L('No synced entries for this week.','Babu rikodin wannan makon.'):L('Profit unavailable. Check records and feed prices.','Ba a samu riba ba. Duba rikodi da farashi.'))+'</p>'+jump;return;
   }
   const comparable=Number.isFinite(b?.profit)&&b.entries>0&&a.complete&&b.complete;
   const delta=comparable?a.profit-b.profit:NaN;
   const gap=a.complete&&Number.isFinite(a.cpc)&&a.soldCr>0?a.avgp-a.cpc:null;
   const feedChange=a.feed-b?.feed,revChange=a.rev-b?.rev,otherChange=a.opex-a.feed-(b?.opex-b?.feed);
   const factors=[[L('Operating sales','Ciniki'),revChange],[L('Feed consumed','Abincin da aka ci'),-feedChange],[L('Other costs','Sauran kashe kuɗi'),-otherChange]].sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]));
   const [driver,impact]=factors[0];
   const action=gap<0?L('Egg sales averaged below production cost. Verify prices and feed use.','An sayar ƙasa da kuɗin samarwa. Duba farashi da abinci.'):
    a.complete&&a.profit<0?L('Costs exceeded sales. Check unsold stock and bills before changing prices.','Kashe kuɗi ya fi ciniki. Duba haja da kuɗin da za a biya.'):
    comparable&&delta<0?L('Review the largest change against the previous week.','Duba babban canjin makon baya.'):'';
   const prompt=gap<0?L('How can I improve my margin on egg sales? Check production cost and price per crate.','Yaya zan ƙara riba a kwandon ƙwai?'):
    L('Compare the last seven completed days with the preceding seven. Which sales or costs changed profit most? Give two checks and flag missing data.','Kwatanta kwanaki bakwai da suka wuce da bakwai kafin su. Me ya canza riba?');
   dest.innerHTML='<small>'+L('Operating profit','Ribar aiki')+'</small><div class="ix-line"><strong>'+money(a.profit)+'</strong>'+
    (comparable?'<span>'+(delta>0?'+':'')+money(delta)+' '+L('vs prior 7 days','da makon baya')+'</span>':'')+'</div>'+
    (comparable&&impact?line(L('Largest effect','Babban tasiri')+' · '+driver,(impact>0?'+':'')+money(impact)):'')+
    (a.estimatedFeed?'<p>'+L('Includes estimated feed costs.','Akwai kiyasin kuɗin abinci.')+'</p>':'')+
    (!comparable?'<p>'+L('Weekly comparison paused. Check missing daily logs or the previous period.','A duba rikodin yau da kullum da makon da ya wuce.')+'</p>':'')+
    (action?'<p class="ix-warn">'+action+'</p>':'')+
    '<details><summary>'+L('See the figures','Duba lissafi')+'</summary>'+line(L('Operating sales','Ciniki'),money(a.rev))+line(L('Feed consumed','Abinci'),money(a.feed))+line(L('Other costs','Sauran kuɗi'),money(a.opex-a.feed))+
    (Number.isFinite(a.cpc)?line(esc(a.costLabel),money(a.cpc)):'')+(gap!=null?line(L('Average sale per crate','Farashin kwando'),money(a.avgp))+line(L('Price less cost per crate','Bambancin farashi'),money(gap)):'')+
    (a.costHint?'<small>'+esc(a.costHint)+'</small>':'')+'<p>'+L('Synced entries only. Profit excludes spent hens and can vary with sale dates.','Rikodin da aka tura kawai. Ba a haɗa sayar da tsofaffin kaji ba.')+'</p></details><div class="ix-line">'+jump+question(prompt)+'</div>';
  };
  const warnings=async()=>{
   const [data,batches]=await Promise.all([FarmBrief.load(sb,active,td,SHOW_FEED),Broilers.available().length?Broilers.report():null]);
   if(!valid())return;
   const h=FarmBrief.analyse(active,data,td,THR,L),alerts=h.signals.slice();
   for(const batch of batches?.data||[]){
    const info=Growth.analyze(batch,td);
    if(info.alerts.length)alerts.push({name:batch.name,title:L('Broiler review','Duba broiler'),stamp:td,action:info.alerts.join(' '),to:'broilers'});
   }
   if(h.gaps.length)alerts.push({name:h.gaps.join(', '),stamp:td,title:L('Check daily records','Duba rikodi'),action:L('No usable entry today or yesterday.','Babu rikodi yau ko jiya.'),to:'log'});
   const card=a=>'<article><small>'+esc(a.stamp)+' · '+esc(a.name)+'</small><b>'+esc(a.title)+'</b>'+esc(a.detail||'')+'<p>'+esc(a.action)+'</p><div class="ix-line">'+button(a.to,a.to==='broilers'?'Broilers':t('nav_'+(a.to==='dash'?'prod':a.to)))+
    (a.to==='log'?'':question(a.to==='broilers'?Growth.question:a.to==='feed'?L('Which feed should I reorder first and why?','Wane abinci ya kamata in fara saya?'):L('Review recent daily records for '+({feed:'feed intake',water:'water intake',deaths:'mortality',broken:'egg breakage'}[a.kind]||'laying performance')+'. Which pen needs attention and what should I check first?','Duba rikodin gonata na baya. Wane gida zan fara dubawa?')))+'</div></article>';
   const dest=box.querySelector('.ix-alerts');
   dest.innerHTML='<h3>'+L('Checks for today','Abin dubawa yau')+' · '+alerts.length+'</h3>'+
    (data.errors.size||batches?.error?'<p>'+L('Some checks are unavailable.','Wasu bayanai ba su samu ba.')+'</p>':'')+
    (alerts.length?card(alerts[0])+(alerts.length>1?'<details><summary>'+L('More checks','Ƙarin dubawa')+' ('+(alerts.length-1)+')</summary>'+alerts.slice(1).map(card).join('')+'</details>':''):'<small>'+L('No warnings in available records.','Babu gargadi a bayanan da aka samu.')+'</small>');
  };
  for(const [fn,key] of [[finance,'fin'],[warnings,'alerts']])fn().catch(()=>{if(valid())box.querySelector('.ix-'+key).textContent=L('Unable to load this section.','Ba a samu bayanai ba.')});
 }
 return {production,assistant};
})();
