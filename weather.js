// No location is requested until the manager taps GPS. Keep only the rounded point.
const FarmWeather=(()=>{
  let towns;
  const L=(en,ha)=>localLabel(en,ha);
  const stamp=ms=>new Intl.DateTimeFormat(lang==='ha'?'ha-NG':'en-GB',{timeZone:'Africa/Lagos',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms);
  const credit='<small class="wx-source">Nigeria · <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> / cities.json · rounded · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small>';
  const key=id=>'weather:'+id;
  async function townList(){
    if(!towns){
      const res=await fetch('towns.json');
      if(!res.ok)throw Error();
      towns=await res.json();
    }
    return towns;
  }
  const locationText=x=>[x[1],x[2]&&x[2]!==x[1]?x[2]+' LGA':'',x[0]].filter(Boolean).join(', ');
  function paint(box,area,w,saved=false){
    const head='<div class="split"><h2>'+L('Farm weather','Yanayin gona')+'</h2>'+(saved?'':'<button class="link" data-place>'+ (area?L('Change location','Sauya wuri'):L('Set location','Zaɓi wuri'))+'</button>')+'</div>';
    let html=head;
    if(!area)html+='<p>'+L('Choose your farm location for a seven-day forecast and heat alerts.','Zaɓi wurin gona don hasashen kwana bakwai da gargadin zafi.')+'</p>';
    else html+='<b>'+esc(area)+'</b>';
    if(area&&!w)html+='<p>'+L('Forecast unavailable. Check again shortly.','Ba a samu hasashe ba. Sake dubawa an jima.')+'</p>';
    const stale=!w||saved||w.stale||Date.now()-w.updated>12*3600000||w.days[0]?.date!==today();
    if(w){
      const c=w.current,p=stale?null:w.peak;
      html+='<p>'+L('Outdoor forecast','Hasashen waje')+' · '+L('Updated','An sabunta')+' '+stamp(w.updated)+' WAT</p>';
      if(stale)html+='<p class="al w">'+L('Saved forecast. Check local conditions before acting.','Tsohon hasashe. Duba yanayin wurin yanzu.')+'</p>';
      if(c)html+='<div class="wx-now"><strong>'+Math.round(c.t)+'°C</strong><span>'+L('Humidity','Danshi')+' '+(c.h==null?'—':Math.round(c.h)+'%')+' · '+stamp(c.ms)+'</span></div>';
      if(p)html+='<div class="al'+(p.risk===1?' w':'')+'"><strong>'+ (p.risk===2?L('High heat risk','Haɗarin zafi mai tsanani'):L('Heat watch','Kula da zafi'))+' · '+stamp(p.ms)+' · '+p.t+'°C</strong><br>'+L('Check temperature at bird level, airflow and cool drinking water. Watch for panting.','Duba zafi a inda kaji suke, iska da ruwan sha mai sanyi. Lura da haki.')+'</div>';
      const validDays=w.days.filter(d=>Number.isFinite(d.high));
      if(validDays.length&&!stale){
        const hottest=validDays.reduce((a,b)=>a.high>=b.high?a:b);
        html+='<div class="wx-insight"><span>'+L('Warmest forecast','Mafi zafi')+'</span><b>'+Math.round(hottest.high)+'°C · '+esc(hottest.date)+'</b><span>'+L('Days with rain forecast','Kwanakin ruwa')+'</span><b>'+validDays.filter(d=>d.rain).length+' / '+validDays.length+'</b></div>';
      }
      html+='<div class="wx-week">'+w.days.map((x,i)=>{
        const date=new Date(x.date+'T12:00:00Z');
        const name=date.toLocaleDateString(lang==='ha'?'ha-NG':'en-GB',{weekday:'short',day:'numeric',timeZone:'UTC'});
        return '<button type="button" data-day="'+i+'" class="wx-day '+(!stale&&x.risk?'wx-risk'+x.risk:'')+'"><span>'+esc(name)+'</span><b>'+(x.high==null?'—':Math.round(x.high)+'° / '+Math.round(x.low)+'°')+'</b><small>'+(x.high==null?'—':!stale&&x.risk===2?L('High risk','Haɗari'):!stale&&x.risk?L('Watch','Kula'):L('Outdoors','Waje'))+'</small>'+(x.rain?'<small>'+L('Rain','Ruwa')+'</small>':'')+'</button>';
      }).join('')+'</div><div class="wx-detail" aria-live="polite"></div><details><summary>'+L('Forecast & heat guide','Bayanin zafi')+'</summary><p>'+
      L('High / low estimates use available outdoor samples, starting with the rest of today. For adult layers, watch from 29°C. High risk starts at 32°C or 29°C with at least 70% humidity. These are reminders to check the house. Indoor conditions may differ.','An yi amfani da hasashen waje daga yanzu. Ga manyan kajin ƙwai, a kula daga 29°C. Haɗari daga 32°C ko 29°C tare da danshi 70% ko fiye. A duba cikin gidan kaji.')+
      '</p></details><small class="wx-source">Forecast · <a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · Farm Log daily summaries & heat flags</small>';
    }
    box.innerHTML=html;
    if(navigator.onLine&&!offlineSession&&area){
      const refresh=document.createElement('button');refresh.className='link wx-refresh';refresh.textContent=L('Refresh forecast','Sabunta hasashe');
      refresh.onclick=async()=>{refresh.disabled=true;await panel(box);if(box.id==='wx-home'&&box.isConnected)refreshWeatherLink($('#v'))};
      box.append(refresh);
    }
    if(w){
      const buttons=[...box.querySelectorAll('[data-day]')],detail=box.querySelector('.wx-detail');
      const choose=i=>{
        const d=w.days[i];if(!d)return;
        buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
        const valid=Number.isFinite(d.high)&&Number.isFinite(d.low);
        let status=valid?L('Outdoor high / low','Zafin waje')+' · '+Math.round(d.high)+'°C / '+Math.round(d.low)+'°C':L('No forecast samples','Babu bayanai');
        if(valid&&d.rain)status+=' · '+L('Rain possible','Akwai yiwuwar ruwa');
        detail.innerHTML='<b>'+esc(d.date)+'</b><p>'+esc(status)+'</p>';
        if(!valid||stale||d.date<today()||!owner_ok()||offlineSession||!navigator.onLine)return;
        const prompt=d.risk?L('Check pen temperature, airflow and water.','Duba zafi, iska da ruwan sha.'):d.rain?L('Check drainage and feed storage.','Duba magudanar ruwa da ma’ajiyar abinci.'):'';
        if(prompt)detail.append(Object.assign(document.createElement('p'),{textContent:prompt}));
        const button=document.createElement('button');button.className='wx-plan-action';button.textContent=L('Schedule a check','Tsara dubawa')+' →';
        button.onclick=()=>{
          if(offlineSession||!navigator.onLine||Date.now()-w.updated>12*3600000||d.date<today()){
            button.textContent=L('Reconnect and refresh the forecast','Sake haɗawa kuma a sabunta hasashe');return;
          }
          Planner.fromForecast(button,d);
        };detail.append(button);
      };
      buttons.forEach((b,i)=>b.onclick=()=>choose(i));choose(0);
    }
    const b=box.querySelector('[data-place]');
    if(b)b.onclick=()=>{tab='settings';renderApp();$('#wx-settings')?.scrollIntoView({block:'start'})};
  }
  async function panel(box,settings=false,saved=false){
    const id=scope, fid=farm?.id;
    const valid=()=>id===scope&&owner_ok()&&box.isConnected;
    if(!id||!fid||!valid())return;
    const old=async()=>await local('get',key(id)).catch(()=>null);
    const cached=async()=>{
      const s=await old();
      if(!valid())return;
      if(s&&Array.isArray(s.w?.days)&&Date.now()-s.w.updated<24*3600000)paint(box,s.area,s.w,true);
      else box.textContent=L('Connect to load farm weather.','Haɗa intanet don yanayin gona.');
    };
    if(saved||offlineSession||!navigator.onLine)return cached();
    box.textContent=L('Checking farm weather…','Ana duba yanayi…');
    try{
      const r=await sb.rpc('farm_weather_location',{f:fid});
      if(!valid())return;
      if(r.error)throw Error();
      const loc=r.data;
      if(settings)return await editor(box,id,fid,loc,valid);
      if(!loc){paint(box,null,null);await local('delete',key(id)).catch(()=>{});return}
      const {data}=await sb.functions.invoke('farmlog-push',{body:{action:'weather',farm:fid}});
      if(!valid())return;
      let w=data?.weather;
      if(!w||!Array.isArray(w.days)||w.changed!==loc.changed){
        const s=await old();
        if(!valid())return;
        w=s?.w?.changed===loc.changed&&Array.isArray(s?.w?.days)&&Date.now()-s.w.updated<24*3600000?{...s.w,stale:true}:null;
      }
      paint(box,loc.label,w);
      if(w&&!w.stale)await local('put',key(id),{area:loc.label,w}).catch(()=>{});
    }catch{
      if(!valid())return;
      if(settings)box.textContent=L('Location unavailable. Reopen settings to retry.','Ba a samu wuri ba. Sake buɗe saiti.');
      else await cached();
    }
  }
  async function editor(box,id,fid,loc,valid){
    box.innerHTML='<h2>'+L('Farm location','Wurin gona')+'</h2><b>'+esc(loc?.label||L('Not set','Ba a saita ba'))+'</b><p>'+
      L('Optional. Use GPS only at the farm or choose a nearby town. We save coordinates rounded to 0.01° and send that point to MET Norway. Platform admins see the area label. No tracking. Heat alerts use your background alert preference.',
        'Idan kana gona yi amfani da GPS ko ka zaɓi gari kusa. Ana adana wuri zuwa 0.01° a aika shi ga MET Norway. Mai kula da manhaja zai ga sunan wurin. Ba a bin diddigi. Gargadin zafi na amfani da saitin sanarwa.')+
      '</p><button class="primary" data-gps>'+L('Use my current location','Yi amfani da wurina yanzu')+'</button><p>'+L('Or choose the nearest town in Nigeria','Ko zaɓi gari mafi kusa a Najeriya')+'</p><div class="wx-fields"><label>'+L('State','Jiha')+'<select data-state></select></label><label>'+L('Town / LGA','Gari / Ƙaramar hukuma')+'<select data-town disabled></select></label></div><p role="status"></p><div data-confirm hidden><label>'+L('Area label visible to admin','Sunan wurin da mai kula zai gani')+'<input maxlength="140"></label><button class="primary" data-save>'+L('Confirm and save','Tabbatar ka adana')+'</button></div>'+
      (loc?'<button class="link" data-remove>'+L('Remove farm location','Cire wurin gona')+'</button>':'')+credit;
    const $w=q=>box.querySelector(q),state=$w('[data-state]'),town=$w('[data-town]'),msg=$w('[role=status]'),confirmBox=$w('[data-confirm]'),label=$w('input'),gps=$w('[data-gps]');
    let point=null,version=0,rows=[];
    const reset=()=>{version++;point=null;confirmBox.hidden=true;msg.textContent=''};
    const preview=(lat,lon,name)=>{
      point={latitude:+lat.toFixed(2),longitude:+lon.toFixed(2)};
      label.value=name;
      msg.textContent=L('Check this forecast point','Duba wurin hasashe')+' · '+point.latitude+'°, '+point.longitude+'°';
      confirmBox.hidden=false;
    };
    gps.onclick=()=>{
      reset();state.value='';town.value='';town.disabled=true;
      const v=version;
      const fail=()=>{if(v===version&&valid())msg.textContent=L('GPS unavailable. Allow location access or select a town.','Ba a samu GPS ba. Ba da izini ko zaɓi gari.')};
      if(!navigator.geolocation)return fail();
      msg.textContent=L('Finding your location…','Ana neman wurinka…');
      navigator.geolocation.getCurrentPosition(({coords:c})=>{
        if(!valid()||v!==version)return;
        const {latitude:y,longitude:x}=c;
        if(y<4||y>14.1||x<2.5||x>15){msg.textContent=L('Choose a farm in Nigeria.','Zaɓi gona a Najeriya.');return}
        const dist=t=>(y-t[3])**2+(x-t[4])**2;
        const near=rows.reduce((a,b)=>!a||dist(b)<dist(a)?b:a,null);
        preview(y,x,near?'Near '+locationText(near):'');
      },fail,{timeout:15000,maximumAge:0,enableHighAccuracy:true});
    };
    async function update(remove){
      if(!valid()||(!remove&&(!point||label.value.trim().length<2))){msg.textContent=L('Enter a location label.','Shigar da sunan wuri.');return}
      if(remove&&!confirm(L('Remove location and stop weather alerts for this farm?','A cire wuri kuma a daina gargadin yanayi?')))return;
      version++;
      const args=remove?{f:fid,action:'remove'}:{f:fid,action:'save',area:label.value.trim(),...point};
      const controls=[...box.querySelectorAll('button,select,input')].filter(x=>!x.disabled);
      controls.forEach(x=>x.disabled=true);
      try{
        const res=await sb.rpc('farm_weather_location',args);
        if(res.error)throw Error();
        await local('delete',key(id)).catch(()=>{});
        if(valid()){tab='home';renderApp()}
      }catch{controls.forEach(x=>x.disabled=false);msg.textContent=L('Could not save. Check your connection and retry in 10 seconds.','Ba a adana ba. Sake gwadawa bayan daƙiƙa 10.')}
    }
    $w('[data-save]').onclick=()=>update(false);
    if(loc)$w('[data-remove]').onclick=()=>update(true);
    state.add(new Option(L('Choose state','Zaɓi jiha'),''));
    town.add(new Option(L('Choose town','Zaɓi gari'),''));
    rows=await townList().catch(()=>[]);
    if(!rows.length){msg.textContent=L('Town list unavailable. GPS is still available.','Ba a samu jerin garuruwa ba. Za a iya amfani da GPS.');return}
    for(const name of new Set(rows.map(x=>x[0])))state.add(new Option(name,name));
    state.onchange=()=>{
      reset();town.length=1;town.disabled=!state.value;
      rows.forEach((x,i)=>{if(x[0]===state.value)town.add(new Option(x[1]+(x[2]?' · '+x[2]:''),i))});
    };
    town.onchange=()=>{reset();const x=rows[town.value];if(x)preview(x[3],x[4],locationText(x))};
  }
  return {panel};
})();
