// Read only. Use Lagos calendar dates supplied by the dashboard, never device-local midnight.
const FarmBrief = (() => {
  const day = (date,n) => new Date(Date.parse(date+'T00:00:00Z') + n*86400000).toISOString().slice(0,10);
  const num = x => x == null || String(x).trim()==='' || !Number.isFinite(+x) || +x<0 ? null : +x;
  const fmt = n => n.toLocaleString('en-NG',{maximumFractionDigits:1});
  const mean = values => values.reduce((a,b)=>a+b,0)/values.length;

  async function load(client,active,date,feedEnabled) {
    const out={rows:[],water:[],stock:[],errors:new Set()};
    async function read(key,query) {
      try {
        const r=await query();
        if(r.error || !Array.isArray(r.data) || (r.count!=null && r.count!==r.data.length)) throw Error();
        out[key].push(...r.data);
      } catch { out.errors.add(key); }
    }
    const jobs=[];
    if(feedEnabled) jobs.push(read('stock',()=>client.rpc('feed_stock')));
    // Nine dates cover yesterday plus seven prior days, even before today's entry.
    for(let i=0;i<active.length;i+=40){
      const ids=active.slice(i,i+40).map(p=>p.id);
      const query=(table,fields)=>client.from(table).select('flock_id,log_date,'+fields,{count:'exact'})
        .in('flock_id',ids).gte('log_date',day(date,-8)).lte('log_date',date);
      jobs.push(read('rows',()=>query('flock_daily','live_birds,eggs_good,eggs_cracked,feed_kg,deaths')),
        read('water',()=>query('daily_logs','water_litres')));
    }
    await Promise.all(jobs);
    return out;
  }

  function analyse(active,data,date,limits,l) {
    const signals=[],gaps=[],previous=day(date,-1);
    let recorded=0,compared=0;
    const byId=new Map(active.map(p=>[p.id,new Map()]));
    const water=new Map();
    for(const x of data.water){
      const key=x.flock_id+':'+x.log_date;
      water.set(key,water.has(key)?null:num(x.water_litres));
    }
    for(const x of data.rows){
      const map=byId.get(x.flock_id);
      if(!map||x.log_date>date||x.log_date<day(date,-8))continue;
      const live=num(x.live_birds),good=num(x.eggs_good),cracked=num(x.eggs_cracked);
      const eggs=good==null||cracked==null?null:good+cracked;
      const per=(v,k)=>live && v!=null?v*k/live:null;
      map.set(x.log_date,map.has(x.log_date)?null:{
        rate:eggs>live?null:per(eggs,100),checkEggs:eggs!=null&&live!=null&&eggs>live,eggs,live,feed:per(num(x.feed_kg),1000),water:per(water.get(x.flock_id+':'+x.log_date),1000),
        deaths:num(x.deaths),broken:eggs?cracked/eggs:null
      });
    }
    for(const p of active){
      const map=byId.get(p.id),stamp=map.has(date)?date:previous,x=map.get(stamp);
      if(!x){
        if(!data.errors.has('rows')||map.has(stamp))gaps.push(p.pen_name);
        continue;
      }
      if(stamp===date)recorded++;
      const baseline=Array.from({length:7},(_,i)=>map.get(day(stamp,-1-i))).filter(Boolean);
      const history=k=>baseline.map(r=>r[k]).filter(v=>v!=null);
      const usual=k=>history(k).length>=3?mean(history(k)):null;
      if(usual('feed')!=null&&x.feed!=null)compared++;
      const add=(priority,kind,title,detail,action)=>signals.push({priority,kind,name:p.pen_name,stamp,title,detail,action,to:'dash'});
      const vs=(k,unit)=>fmt(x[k])+unit+' '+l('vs','da')+' '+fmt(usual(k))+unit+' · '+history(k).length+l(' prior days',' ranakun baya');
      const deaths=usual('deaths');
      if(x.deaths>=Math.max(limits.deaths,2*(deaths??0)))
        add(0,'deaths',l('Check mortality','Duba mace-mace'),deaths==null?fmt(x.deaths)+' '+l('deaths recorded','sun mutu'):vs('deaths',''),
          l('Confirm the count, inspect the flock and contact your poultry vet about unexplained deaths.','Tabbatar da adadin, duba kajin kuma tuntubi likitan dabbobi idan ba a san dalili ba.'));
      const laying=p.stage!=='rearing',prior=map.get(day(stamp,-1))?.rate,rate=usual('rate');
      // A count can include late collections or a flock adjustment. Verify before comparing.
      if(laying)for(const checkDate of [date,previous]){
        const issue=map.get(checkDate);
        if(issue?.checkEggs) signals.push({priority:1,kind:'counts',name:p.pen_name,stamp:checkDate,
          title:l('Verify egg and bird counts','Tabbatar da adadin ƙwai da kaji'),
          detail:fmt(issue.eggs)+l(' eggs',' ƙwai')+' · '+fmt(issue.live)+l(' live birds',' kaji'),
          action:l('Eggs exceed the live bird count. Check the collection date and flock changes. This entry is excluded from laying comparisons.','Ƙwai sun fi kaji yawa. Duba ranar tattarawa da canjin adadin kaji. Ba a yi amfani da wannan rikodi wajen kwatanta ƙwai ba.'),to:'log'});
      }
      if(laying&&x.rate!=null){
        const ref=prior!=null&&prior-x.rate>=5-1e-9?prior:rate;
        if(ref!=null&&ref-x.rate>=5-1e-9)add(1,'rate',l('Laying rate down','Samar da ƙwai ya ragu'),
          fmt(x.rate)+'% '+l('vs','da')+' '+fmt(ref)+'% · '+(ref===prior?l('previous day','ranar da ta gabata'):l('recent average','matsakaicin baya')),
          l('Recount eggs and birds. Check water, feed and lighting.','Sake ƙirga ƙwai da kaji. Duba ruwa, abinci da haske.'));
      }
      if(laying&&x.broken>limits.broken)add(1,'broken',l('Cracked eggs','Fasassun ƙwai'),fmt(x.broken*100)+'%',
          l('Check collection times, trays and handling.','Duba lokacin tattarawa da yadda ake ɗaukar ƙwai.'));
      for(const k of ['water','feed']){
        const base=usual(k);
        if(!base||x[k]==null)continue;
        const delta=x[k]/base-1;
        if(Math.abs(delta)<=limits[k]+1e-9)continue;
        const wet=k==='water',high=delta>0;
        const waste=!wet&&high&&laying&&rate!=null&&x.rate!=null&&x.rate<=rate;
        add(x[k]===0||waste?0:1,k,(wet?l('Water per bird','Ruwan kowace kaza'):l('Feed per bird','Abincin kowace kaza'))+' '+(high?'+':'')+fmt(delta*100)+'%',
          vs(k,wet?' ml':' g'),wet?l('Check drinker flow, leaks and the water entry.','Duba kwararar ruwa, zubewa da rikodin ruwa.'):
          waste?l('Laying rate has not risen. Check spillage and feed weights.','Yawan ƙwai bai ƙaru ba. Duba zubewar abinci da nauyi.'):
          l('Verify feed weights, supply and access to feeders.','Duba nauyin abinci, wadatarsa da wuraren ciyarwa.'));
      }
    }
    for(const item of data.stock){
      const days=num(item.days_left),kg=num(item.stock_kg);
      if(!item.is_low && (days==null||days>7))continue;
      signals.push({priority:days!=null&&days<=2||kg===0?0:1,kind:'stock',name:item.name,stamp:date,
        title:item.is_low?l('Low feed stock','Abinci ya yi kaɗan'):l('Plan a feed order','Shirya sayen abinci'),
        detail:[kg==null?'':fmt(kg)+' kg',days==null?l('Cover unknown','Ba a san tsawon lokaci ba'):l('About ','Kimanin ')+fmt(days)+l(' days left',' kwanaki suka rage')].filter(Boolean).join(' · '),
        action:l('Count bags and confirm delivery time with your supplier.','Ƙirga buhuna ka tabbatar da lokacin isowa da mai kaya.'),to:'feed'});
    }
    return {signals:signals.sort((a,b)=>a.priority-b.priority||b.stamp.localeCompare(a.stamp)),gaps,recorded,compared};
  }

  function render(active,data,date,limits,l,escape,ai){
    const {signals,gaps,recorded,compared}=analyse(active,data,date,limits,l);
    const total=data.stock.length&&!data.errors.has('stock')&&data.stock.every(x=>num(x.stock_kg)!=null)
      ?data.stock.reduce((sum,x)=>sum+Number(x.stock_kg),0):null;
    const action=(to,text)=>'<button class="link" data-qa="'+to+'">'+text+' →</button>';
    const card=s=>'<article class="watch '+(s.priority?'review':'urgent')+'"><small>'+
      (s.priority?l('Review','Duba'):l('Check first','Duba da farko'))+' · '+s.stamp+'</small><strong>'+escape(s.name)+' · '+s.title+
      '</strong><b>'+s.detail+'</b><p>'+s.action+'</p>'+action(s.to,s.to==='log'?l('Review records','Duba rikodi'):s.to==='feed'?l('Feed inventory','Abincin da ke akwai'):l('Production','Samarwa'))+'</article>';
    const grid=a=>'<div class="watch-grid">'+a.map(card).join('')+'</div>';
    const errors=[...data.errors].map(k=>({rows:l('Production','Samarwa'),water:l('Water','Ruwa'),stock:l('Feed stock','Abinci')})[k]);
    return '<section class="brief" aria-labelledby="brief-title"><div class="split"><h2 id="brief-title">'+l('Daily briefing','Rahoton yau')+'</h2><small>'+date+'</small></div>'+
      '<p>'+l('Synced records only','Bayanan da aka tura kawai')+' · '+recorded+'/'+active.length+l(' pens logged today',' gidaje da aka rubuta yau')+'</p>'+
      (total!=null&&signals.some(x=>x.kind==='stock')?'<p>'+l('Total feed stock','Jimillar abinci')+' · '+fmt(total)+' kg</p>':'')+
      (errors.length?'<p class="err">'+l('Some checks unavailable','Wasu bayanai ba su samu ba')+' · '+errors.join(', ')+'</p>':'')+
      (signals.length?grid(signals.slice(0,3))+(signals.length>3?'<details><summary>'+l('More warnings','Ƙarin gargadi')+' ('+(signals.length-3)+')</summary>'+grid(signals.slice(3))+'</details>':''):
      '<p>'+(errors.length?l('Check the unavailable records before relying on this briefing.','Duba bayanan da ba su samu ba kafin amfani da rahoton.') :!active.length?l('Add a pen to start daily checks.','Ƙara gidan kaji don fara dubawa.'):compared===0?l('Building a baseline. Allow at least 3 prior logs in 7 days for feed comparisons.','Ana jiran aƙalla rikodi 3 cikin kwanaki 7 don kwatanta abinci.'):l('No warnings in the available checks.','Babu gargadi daga bayanan da aka samu.'))+'</p>')+
      (gaps.length?'<p>'+l('No usable entry today or yesterday','Babu cikakken rikodin yau ko jiya')+' · '+gaps.map(escape).join(', ')+' '+action('log',l('Review records','Duba rikodi'))+'</p>':'')+
      '<details><summary>'+l('How checks work','Yadda ake dubawa')+'</summary><p>'+l('We use the latest entry from today or yesterday. Feed and water compare each bird’s intake with at least 3 entries in the preceding 7 days. Missing readings are skipped.','Ana amfani da rikodin yau ko jiya. Ana kwatanta abinci da ruwan kowace kaza da aƙalla rikodi 3 cikin kwanaki 7 da suka gabata. Ana tsallake bayanan da babu su.')+
      '</p><p>'+l('Pens with a feed comparison','Gidajen da aka kwatanta abinci')+' · '+compared+'/'+active.length+'</p><p>'+
      l('Check changes over 15% for feed or 20% for water, a laying drop of 5 percentage points, cracks above 5%, or up to 7 days of feed left. Mortality checks start at 2 deaths and use twice the recent average when available. These are review prompts, not diagnoses.','Duba canjin abinci sama da 15% ko ruwa 20%, raguwar ƙwai da maki 5, fashewar ƙwai sama da 5%, ko ragowar abincin kwanaki 7 ko ƙasa. Ana duba mutuwa daga 2 ko ninki biyu na matsakaici idan akwai. Wannan tunatarwa ce kawai.')+'</p></details>'+
      (ai?action('ai',l('Ask Farm Log AI','Tambayi Farm Log AI')):'')+'</section>';
  }
  return {load,analyse,render};
})();
