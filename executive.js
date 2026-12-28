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
  const eggs=pens.some(p=>!p.broiler&&p.stage!=='rearing')||cur.closeCr;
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
    link('money',L('Operating sales','Cinikin aiki'),money(a.rev),L('Excludes spent hens','Banda tsofaffin kaji'))+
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
 return {position,financial};
})();
