// Owner overview. Keep dated cash balances separate from operating results.
const Executive=(()=>{
 const L=(en,ha)=>localLabel(en,ha);
 const offset=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-NG',{maximumFractionDigits:1}):'—';
 const money=n=>Number.isFinite(n)?(n<0?'−':'')+'₦'+fmt(Math.round(Math.abs(n))):'—';
 const link=(to,title,value,sub='')=>'<button class="ex-tile" data-qa="'+to+'"><small>'+title+' <i aria-hidden="true">↗</i></small><b>'+value+'</b>'+(sub?'<span>'+esc(sub)+'</span>':'')+'</button>';
 function position(cur,stock,td){
  const items=(stock||[]).filter(x=>x.stock_kg!=null&&+x.stock_kg>=0);
  const covers=items.filter(x=>x.days_left!=null&&Number.isFinite(+x.days_left)&&+x.days_left>=0).sort((a,b)=>+a.days_left- +b.days_left);
  const low=covers[0],total=items.length&&items.length===stock.length?fmt(items.reduce((n,x)=>n+Number(x.stock_kg),0))+' kg':'—';
  const cover=items.some(x=>+x.stock_kg===0)?L('Item out of stock','Akwai wanda ya ƙare'):low?low.name+' · '+fmt(+low.days_left)+L(' days left',' kwanaki sun rage'):L('Check feed inventory','Duba abinci');
  const eggs=!FarmMode.meat()&&(pens.some(p=>!p.broiler&&p.stage!=='rearing')||cur.closeCr);
  return '<section class="ex-position"><div class="ex-heading"><h2>'+L('Stock & balances','Haja da kuɗi')+'</h2><small>'+td+'</small></div><div class="ex-tiles">'+
    (eggs?link('money',L('Egg stock','Ƙwai a ajiya'),fmt(cur.closeCr),L('Crates after sales and use','Kwando bayan amfani da sayarwa')):'')+
    (SHOW_FEED?link('feed',L('Feed on hand','Abinci a ajiya'),total,cover):'')+
    link('sales',L('Customers owe','Bashin masu saye'),money(cur.customers),L('View customers','Duba masu saye'))+
    link('exp',L('Owed to suppliers','Bashin masu kaya'),money(cur.suppliers),L('View suppliers','Duba masu kaya'))+'</div></section>';
 }
 function financial(screen,cur,prev,td){
  const box=document.createElement('section');
  box.className='ex-fin';
  const ranges=[['30',L('30 days','Kwanaki 30')],['7',L('7 days','Kwanaki 7')],['month',L('This month','Watan nan')]];
  box.innerHTML='<div class="ex-heading"><h2>'+L('Financial snapshot','Takaitaccen kuɗi')+'</h2><select aria-label="'+L('Financial period','Lokacin kuɗi')+'">'+ranges.map(([key,title])=>'<option value="'+key+'">'+title+'</option>').join('')+'</select></div><div class="ex-body" aria-live="polite"></div>';
  screen.querySelector('.day-start').after(box);
  const select=box.querySelector('select'),out=box.querySelector('.ex-body'),account=scope;
  function draw(a,b,start){
   const profit=a.profit,margin=a.rev>0&&Number.isFinite(profit)?fmt(100*profit/a.rev)+'%':'—';
   const span=(Date.parse(td)-Date.parse(start))/86400000+1;
   const prior=L('prior ','baya ')+span+L(' days',' kwanaki');
   const delta=profit-b.profit;
   const comparable=Number.isFinite(delta)&&a.entries>0&&b.entries>0&&a.complete&&b.complete;
   const change=comparable?(delta>0?'+':'')+money(delta)+' '+L('vs ','da ')+prior:'';
   const missing=!Number.isFinite(profit)?L('Check the connection and feed prices.','Duba intanet da farashin abinci.'):!a.entries?L('No entries in this period.','Babu rikodi a lokacin nan.'):!a.complete?L('Partial results · check missing daily logs.','Bayanan ba su cika ba. Duba rikodi.'):'';
   out.innerHTML='<div class="ex-tiles">'+
    link('money',L('Operating profit','Ribar aiki'),money(profit),change||L('Margin','Kason riba')+' · '+margin)+
    link('money',L('Cash balance','Kuɗin hannu'),money(a.cash),L('As of today','Har zuwa yau'))+
    link('money',L('Operating sales','Cinikin aiki'),money(a.rev),FarmMode.meat()?L('Selected period','Lokaci'):L('Excludes spent hens','Banda tsofaffin kaji'))+
    link('money',L('Operating costs','Kuɗin gudanarwa'),money(a.opex),L('Feed used','Abincin da aka ci')+' · '+money(a.feed))+'</div>'+
    (missing?'<p class="ex-caution">'+missing+'</p>':'')+
    '<details><summary>'+start+' – '+td+' · '+L('Breakdown','Ƙarin bayani')+'</summary>'+
    '<div class="ops-line"><span>'+L('Operating margin','Kason riba')+'</span><b>'+margin+'</b></div>'+
    '<div class="ops-line"><span>'+L('Previous profit','Ribar baya')+' · '+offset(start,-span)+' – '+offset(start,-1)+'</span><b>'+money(b.profit)+'</b></div>'+
    '<p>'+L('Synced entries through today. Comparisons require daily logs for active pens. Feed counts when used. Cash reflects payments.','Rikodin da aka tura zuwa yau. Ana buƙatar cikakken rikodi don kwatanci. Ana lissafin abinci bayan amfani.')+'</p>'+
    (a.estimatedFeed||b.estimatedFeed?'<p>'+L('Includes estimated feed costs.','Akwai kiyasin kuɗin abinci.')+'</p>':'')+
    (a.cashEstimated?'<p>'+L('Some earlier payment dates are estimated.','An yi kiyasin wasu ranakun biya.')+'</p>':'')+'</details>';
   out.classList.toggle('ex-loss',profit<0);
   for(const b of out.querySelectorAll('[data-qa]'))b.onclick=()=>{tab='money';renderApp(false,{from:start,to:td})};
  }
  draw(cur,prev,offset(td,-29));
  select.onchange=async()=>{
   const value=select.value,start=value==='month'?td.slice(0,8)+'01':offset(td,1-Number(value));
   select.disabled=true;out.textContent=L('Loading…','Ana lodawa…');
   try{
    const n=(Date.parse(td)-Date.parse(start))/86400000+1;
    const pair=value==='30'?[cur,prev]:await Promise.all([viewMoney(start,td,true),viewMoney(offset(start,-n),offset(start,-1),true)]);
    if(box.isConnected&&scope===account)draw(...pair,start);
   }catch{out.textContent=L('Unable to load. Choose another period to retry.','A sake zaɓar lokaci.')}
   finally{select.disabled=false}
  };
 }
 function navigation(screen,initial='overview'){
  const pages=[['overview',L('Overview','Taƙaitawa')],['performance',L('Performance','Ayyuka')],['alerts',L('Alerts','Gargadi')]];
  const panels=pages.map(([key])=>screen.querySelector('.home-'+key));
  if(panels.some(p=>!p))return;
  const nav=document.createElement('div');nav.className='op-tabs home-switch';nav.setAttribute('role','group');
  nav.setAttribute('aria-label',L('Dashboard views','Shafukan gona'));
  nav.innerHTML=pages.map(([key,name])=>'<button data-home="'+key+'" aria-controls="home-'+key+'">'+name+'</button>').join('');
  panels[0].before(nav);
  function show(key){
   pages.forEach(([name],i)=>{
    const selected=name===key;
    nav.children[i].setAttribute('aria-pressed',String(selected));
    panels[i].id='home-'+name;
    panels[i].hidden=!selected;
   });
  }
  for(const button of nav.children)button.onclick=()=>{show(button.dataset.home);screen.scrollTop=0};
  show(initial);
  return show;
 }
 function layout(screen,cur,initial,td){
  const find=s=>screen.querySelector(s);
  const panel=name=>{
   const box=document.createElement('div');box.className='home-panel home-'+name;screen.append(box);return box;
  };
  const overview=panel('overview'),performance=panel('performance'),alerts=panel('alerts');
  const hero=find('.farm-today'),stats=find('.kp'),birds=stats.querySelector('.k1 b').textContent;
  if(pens.some(p=>!p.broiler)){
   const live=document.createElement('span');
   live.textContent=birds+' '+L('live birds','kaji masu rai');
   hero.querySelector('.day-label').append(live);
  }
  const strip=document.createElement('button');
  strip.className='home-notice';
  strip.innerHTML=icon('sun')+'<span></span><b></b><i aria-hidden="true">›</i>';
  const glance=document.createElement('div');
  glance.className='ex-tiles home-glance'+(cur.profit<0?' negative':'');
  const period=L('30 days','Kwanaki 30');
  const status=!Number.isFinite(cur.profit)?L('Check records','Duba rikodi'):!cur.entries?L('No records','Babu rikodi'):!cur.complete?L('Partial','Bai cika ba'):cur.estimatedFeed?L('Estimated','Kiyasi'):'';
  glance.innerHTML=link('money',L('Operating profit','Ribar aiki'),money(cur.profit),[period,status].filter(Boolean).join(' · '))+
   link('money',L('Cash balance','Kuɗin hannu'),money(cur.cash),L('Today','Yau'));
  for(const b of glance.children)b.onclick=()=>{tab='money';renderApp(false,{from:offset(td,-29),to:td})};
  const stock=document.createElement('details');stock.className='home-stock';
  const position=find('.ex-position'),heading=position.querySelector('.ex-heading');
  stock.innerHTML='<summary>'+heading.querySelector('h2').textContent+'</summary>';
  heading.remove();stock.append(position);
  overview.append(hero,strip,glance,find('.qa'),stock);
  performance.append(find('.ex-fin'),stats);
  const charts=find('.farm-insights');
  if(charts)performance.append(charts);
  performance.append(find('.home-stats'));
  alerts.append(find('.priorities'),find('.today-group'),find('#wx-home'),find('.brief'));
  find('.day-start').remove();
  const show=navigation(screen,initial);
  strip.onclick=()=>{
   show('alerts');screen.scrollTop=0;
   if(strip.classList.contains('urgent'))find('[data-home="alerts"]').focus();
   else find('[data-jump="#wx-home"]').click();
  };
  refreshWeatherLink(screen);
 }
 return {position,financial,layout,navigation};
})();
