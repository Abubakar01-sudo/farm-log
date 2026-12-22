// Shared, reproducible forecasts for the dashboard, batch screen and AI shortcut.
const Growth=(()=>{
 const span=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
 const plus=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
 const kg=g=>(g/1000).toFixed(2)+' kg';
 const question='When should I sell my broilers, and how efficient is their feed use?';
 function analyze(b,now){
   const [last,g]=b.weights?.[0]||[];
   const goal=b.market_target_g,plan=b.market_day;
   const rows=[],alerts=[];
   const result={rows,alerts};
   if(!b.live||b.status!=='active')return result;
   if(last)rows.push(['Last sample · '+last,kg(g)+' per bird']);
   if(goal)rows.push(['Growth target',kg(goal)+' by '+plan]);
   const gain=b.sold_kg+(b.live*g-b.initial*b.placement_g)/1000;
   const full=b.logged>=span(last,b.placed)+(b.first_log===b.placed?1:0);
   const current=last&&span(now,last)<=7&&(!b.last_sale||last>b.last_sale);
   if(!current||last!==b.last_log||!full||b.unweighed||!b.placement_g||!(gain>0&&b.feed>0)){
     rows.push(['Feed efficiency',!b.placement_g?'Missing arrival weight':b.unweighed?'Missing sold weight':!current?'Awaiting a fresh sample':last!==b.last_log?'Weigh on the latest log date':!full?'Check missing daily logs':'Check feed and weight gain']);
   }else{
     const fcr=b.feed/gain;
     result.fcr=fcr;
     rows.push(['Feed / gain',fcr.toFixed(2)+(b.fcr_limit?' · limit '+b.fcr_limit:' · no limit set')]);
     if(b.fcr_limit&&Number(fcr.toFixed(2))>b.fcr_limit)alerts.push('FCR exceeds your limit. Check feed entries, spillage and sample weights.');
   }
   if(!full&&last&&b.fcr_limit)alerts.push('Feed warning paused. Review missing daily records.');
   if(!current){
     alerts.push(!last?'Record an average weight to begin.':b.last_sale>=last?'Record a fresh weight for the remaining birds on a date after the sale.':'Weigh again. The latest sample is over seven days old.');
     return result;
   }
   if(goal&&g>=goal){
     result.eta=last;
     rows.push(['Target reached','Sample on '+last+' · verify before sale']);
   }
   if(goal>g&&plan>last){
     const required=(goal-g)/span(plan,last);
     rows.push(['Gain needed by '+plan,required.toFixed(1)+' g/day']);
     const checkpoint=plus(now,7);
     if(checkpoint<plan)rows.push(['Target for '+checkpoint,kg(g+required*span(checkpoint,last))]);
   }
   // Least-squares trend anchored at the most recent measured weight.
   const samples=b.weights.filter(([d])=>span(last,d)<=14&&(!b.last_sale||d>b.last_sale));
   const width=span(last,samples.at(-1)?.[0]);
   if(samples.length<2||width<4){
     rows.push(['Forecast','Need two samples at least 4 days apart within 14 days'+(b.last_sale?' after the last sale.':'.')]);
     return result;
   }
   const rate=samples.reduce((s,[d,w])=>s+span(last,d)*(g-w),0)/samples.reduce((s,[d])=>s+span(last,d)**2,0);
   rows.push(['Recent daily gain',rate.toFixed(1)+' g · '+width+' days']);
   if(!(rate>0)||g<=samples[1][1]){
     alerts.push('Growth is flat or declining. Verify sample weights before estimating a sale.');
     return result;
   }
   const projected=d=>g+rate*span(d,last);
   const forecastDay=plan&&plan>now&&span(plan,last)<=21?plan:plus(now,7);
   result.weight=projected(forecastDay);
   rows.push(['Predicted live weight · '+forecastDay,kg(result.weight)+' per bird']);
   if(goal&&g<goal){
     const remaining=Math.ceil((goal-g)/rate);
     if(remaining<=21){
       const eta=plus(last,remaining);
       result.eta=eta;
       rows.push(['Estimated selling date',eta<=now?'Reweigh now · estimated '+eta:eta]);
       if(eta>plan)alerts.push('Expected '+span(eta,plan)+(span(eta,plan)===1?' day':' days')+' after the planned date.');
     }else rows.push(['Estimated selling date','Beyond the 21-day forecast window']);

     if(plan<=last)alerts.push('The planned date has passed or is due. The last sample was below target.');
     else if(remaining>21&&projected(plan)<goal)alerts.push('Current growth is below the pace needed for your target.');
   }
   return result;
 }
 function panel(b){
   if(b.status!=='active'||!b.live)return '';
   const a=analyze(b,today());
   return `<div class="growth"><h3>Growth &amp; sale forecast</h3>
    ${a.alerts.map(m=>`<p class="err">${esc(m)}</p>`).join('')}
    ${a.rows.map(([k,v])=>`<div class="split"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}
    <p>Estimates assume recent growth continues. Weigh before selling.</p>
    ${role==='owner'?`<details><summary>${b.market_day?'Edit':'Set'} growth targets</summary>
     <form data-goal="${b.id}">
      <label>Target live kg per bird<input name="target" type="number" step="0.001" min="0.001" max="50" required value="${b.market_target_g?b.market_target_g/1000:''}"></label>
      <label>Planned sale date<input name="planned" type="date" min="${b.placed}" max="${plus(b.placed,730)}" required value="${b.market_day||''}"></label>
      <label>FCR warning limit (optional)<input name="limit" type="number" step="0.01" min="0.01" max="100" value="${b.fcr_limit||''}"></label>
      <small>Use your own feed per kg of live weight gain limit. Review it as the batch grows.</small>
      <button class="primary">Save targets</button><p role="status"></p>
     </form></details>`:''}</div>`;
 }
 function bind(node,reload){
   node.querySelectorAll('[data-goal]').forEach(f=>f.onsubmit=async e=>{
     e.preventDefault();
     const btn=f.querySelector('button'),v=new FormData(f);
     if(btn.disabled||role!=='owner')return;
     btn.disabled=true;
     try{
       const {error}=await sb.from('flocks').update({market_target_g:Math.round(Number(v.get('target'))*1000),
          market_day:v.get('planned'),fcr_limit:Number(v.get('limit'))||null})
          .eq('id',f.dataset.goal).eq('farm_id',farm.id).eq('broiler',true).eq('status','active').select('id').single();
       if(error)throw error;
       if(node.isConnected)await reload('Targets saved');
     }catch(e){btn.disabled=false;f.querySelector('[role=status]').textContent=e.message}
   });
 }
 function matches(q){
   return q===question||(/\b(broilers?|fcr|market weight)\b/i.test(q)&&/\b(fcr|forecast|market weight|market date|sell|weights?|growth|growing|targets?|feed efficiency|feed conversion|ready|selling date|when|projection)\b/i.test(q));
 }
 async function answer(){
   const {data,error}=await Broilers.report();
   if(error)throw error;
   const live=data.filter(b=>b.status==='active'&&b.live);
   const reports=live.map(b=>{
     const a=analyze(b,today());
     return [b.name+' · '+b.live+' live · '+b.sold+' sold · '+b.dead+' deaths',...a.alerts,...a.rows.map(r=>r.join(' · ')),!b.market_day?'Set your target weight and sale date in Broilers.':''].filter(Boolean).join('\n');
   });
   return {reply:reports.length?reports.join('\n\n')+'\n\nOnly synced records are included. Verify weights before selling.':'No active broiler batches with live birds.',sources:['Synced batch records, weights, feed and live sales'],reportKind:'broilers',asOf:new Date().toISOString()};
 }
 return {analyze,panel,bind,matches,question,answer};
})();
