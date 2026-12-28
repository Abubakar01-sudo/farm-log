const supportNumber = '2348104153174';
const farmPlans=[['Mini', 100, 2000], ['Starter', 250, 4000], ['Basic', 500, 7000], ['Standard', 1000, 12000], ['Growth', 2000, 20000], ['Professional', 5000, 40000], ['Commercial', 10000, 70000], ['Enterprise', 20000, 120000]];
// Round once, before term discounts, as in subscription_info.
function farmPlan(n){
  const i=farmPlans.findIndex(([,cap])=>n<=cap);
  if(i<1)return farmPlans[i];
  const [name,cap,price]=farmPlans[i], [,base,fee]=farmPlans[i-1];
  return [name,cap,fee+Math.round((n-base)*(price-fee)/(cap-base))];
}
function welcome(register=false) {
  const ha=lang==='ha', tr=(a,b)=>ha?b:a;
  const start=tr('Get started','Fara yanzu'), login=tr('Log in','Shiga');
  const help='https://wa.me/'+supportNumber+'?text='+encodeURIComponent(tr('Hello, I would like help setting up my poultry farm on Farm Log.','Sannu, ina bukatar taimako wajen kafa asusun gonata a Farm Log.'));
  const assist=`<a class="under" href="${help}" target="_blank" rel="noopener noreferrer">${supportNumber?tr('Get WhatsApp help','Taimako a WhatsApp'):tr('Share request via WhatsApp','Aika bukata ta WhatsApp')} ↗</a>`;
  const cta=`<button class="cta" data-start>${tr('Start 30-day trial','Gwada kyauta kwana 30')} <span>→</span></button>`;
  const features=ha?[
    ['Bayanin kullum','Rubuta kwai, ruwa, abinci da yawan kajin da suka mutu.'],
    ['Adana abinci','Duba abincin da ya rage da lokacin sayen kari.'],
    ['Kudin gona','Duba tallace-tallace, kashe kudi da ribar gona a naira.'],
    ['Kula da ma’aikata','Gayyaci ma’aikata kuma ka tsara ayyukan gona.'],
    ['Aiki ba tare da intanet ba','Adana bayanai a waya sannan ka tura su idan an samu intanet.'],
    ['Farm Log AI','Idan an kunna shi, manaja zai iya yin tambayoyi game da gona.']
  ]:[
    ['Daily production','Track eggs, breakage, water and mortality for each pen, from pullets to laying hens.'],
    ['Feed inventory','Record purchases in bags or kilograms and see when feed is running low.'],
    ['Sales and expenses','See what a crate costs to produce, who owes you and how much you spent in naira.'],
    ['Staff and schedules','Invite workers with a join code and keep feeding and vaccination reminders in one place.'],
    ['Offline records','Save daily entries and sales on your phone, then sync when your connection returns.'],
    ['Farm Log AI','Managers on enabled farms can ask questions about production, feed and profit.']
  ];
  document.documentElement.lang=lang;
  $('#app').innerHTML=`<div class="welcome"><div class="wrap"><div class="top">
  <button class="brand" id="brand"><img src="mark.svg" alt="">Farm Log</button>
  ${register?'':`<div class="links"><a href="#offline">${tr('Offline','Ba intanet')}</a><a href="#features">${tr('Features','Ayyuka')}</a><a href="#pricing">${tr('Pricing','Farashi')}</a><a href="#faq">${tr('FAQs','Tambayoyi')}</a></div>`}
  <div class="actions"><button id="language">${langBtn()}</button><button data-login>${login}</button>${register?'':`<button class="cta" data-start>${start} →</button>`}</div></div>
  ${register?`<form class="signup" id="signup"><h2>${tr('Create your farm account','Kirkiri asusun gona')}</h2>
  <label>${t('email')}<input type="email" autocomplete="email" required id="ownerEmail"></label>
  <label>${t('pw')}<input type="password" autocomplete="new-password" minlength="8" required id="ownerPass"></label>
  <p id="signupMessage" role="status"></p><button class="cta" id="createOwner">${tr('Create account','Kirkiri asusu')}</button>
  <button type="button" data-join>${tr('Have a staff join code?','Kana da lambar shiga?')}</button><p>${assist}</p></form></div>`:
  `<div class="hero"><div><div class="tag">${tr('For Nigerian poultry farms','Domin masu kiwon kaji a Najeriya')}</div>
  <h1>${ha?'Gonarka a<br><em>hannunka.</em>':'Know what your<br>flock <em>earns.</em>'}</h1>
  <p class="intro">${tr('Manage layers and broilers from your phone. Track eggs, growth, feed and sales. Record daily work offline and sync when you reconnect.','Kula da kajin ƙwai da na nama daga wayarka. Rubuta ƙwai, girma, abinci da ciniki ko da babu intanet. Bayanai za su daidaita idan intanet ta dawo.')}</p>
  <div class="actions">${cta}<a class="demo-link" href="#demo">${tr('Try an example','Gwada misali')} ↓</a></div>
  <div class="help-line">${assist}</div></div>
  <div class="photo"><img src="hens.jpg" alt="${tr('Brown laying hens on a farm','Kajin kwai a gona')}" fetchpriority="high">
  <div class="sample"><span>${tr('Example','Misali')}</span>${tr('Eggs today','Kwai yau')}<strong>1,260</strong><div class="week" aria-hidden="true">${[52,67,62,75,73,89,98].map(h=>'<i style="height:'+h+'%"></i>').join('')}</div></div></div></div></div>
  <div class="band" id="features"><div class="wrap"><div class="tag">Farm Log</div><h2>${tr('From the pen to the ledger','Daga gidan kaji zuwa lissafi')}</h2>
  <div class="features">${features.map(([a,b],i)=>'<article>'+icon(['egg','feed','money','sched','log','ai'][i])+'<h3>'+a+'</h3><p>'+b+'</p></article>').join('')}</div></div></div>
  <div class="wrap walk" id="demo">
    <div><div class="tag">${tr('Interactive example','Misali')}</div>
      <h2>${tr('What are today’s eggs worth?','Nawa ne darajar ƙwan yau?')}</h2>
      <p>${tr('Try your numbers. Farm Log counts 30 eggs per crate and shows what you could earn from selling the full crates.','Gwada lambobinka. Farm Log yana lissafin ƙwai 30 a kwando ɗaya kuma ya nuna kuɗin sayar da cikakkun kwanduna.')}</p>
      <p class="fine">${tr('This example stays on your device. It won’t create a farm record.','Wannan misali yana kan na’urarka kawai. Ba zai shiga rikodin gona ba.')}</p>
    </div>
    <div class="example">
      <div class="example-top"><b>${tr('Egg sales','Sayar da ƙwai')}</b><button id="reset-example">${tr('Reset example','Sake farawa')}</button></div>
      <div class="inputs">
        <label>${tr('Saleable eggs','Ƙwan sayarwa')}<input id="eggs-example" type="number" min="0" step="1" max="99999999" required inputmode="numeric" value="1260"></label>
        <label>${tr('Price per crate (₦)','Farashin kwando (₦)')}<input id="price-example" type="number" min="0" step="0.01" max="9999999" required inputmode="decimal" value="5000"></label>
      </div>
      <output for="eggs-example price-example" id="estimate" aria-live="polite"></output>
      <small>${tr('Estimated sales before expenses. Loose eggs are excluded.','Kuɗin sayarwa kafin cire kuɗin aiki. Ba a haɗa ragowar ƙwai ba.')}</small>
    </div>
  </div>
  <div class="offline-band" id="offline"><div class="wrap walk">
    <div><div class="tag">${tr('Offline records','Rikodi ba tare da intanet ba')}</div>
    <h2>${tr('No signal at the pen?','Babu intanet a gidan kaji?')}</h2>
    <p>${tr('Keep recording eggs, feed purchases, sales and expenses. AI and account changes need an internet connection.','Ka ci gaba da rubuta ƙwai, sayen abinci, ciniki da kuɗin aiki. AI da canjin asusu suna buƙatar intanet.')}</p></div>
    <ol>
      <li><b>${tr('Sign in online first','Da farko shiga da intanet')}</b>${tr('Open the screens you need and check that your pens and feed items are listed.','Buɗe shafukan da kake buƙata ka tabbatar gidajen kaji da abinci suna ciki.')}</li>
      <li><b>${tr('Save on your phone','Adana a wayarka')}</b>${tr('Use the same browser. Saved reports won’t include pending entries.','Yi amfani da manhajar bincike ɗaya. Rahotannin da aka adana ba su haɗa da bayanan da ke jira ba.')}</li>
      <li><b>${tr('Reconnect and check','Haɗa intanet ka duba')}</b>${tr('Reopen Farm Log and tap the sync status. Review pending items before clearing data or changing phones.','Sake buɗe Farm Log ka danna matsayin turawa. Duba bayanan da ke jira kafin ka goge bayanai ko canja waya.')}</li>
    </ol>
  </div></div>
  <div class="wrap"><div class="two"><div id="pricing"><h2>${tr('Try it for 30 days','Gwada kyauta kwana 30')}</h2>
  <p>${tr('Enter birds placed in active pens and batches. Combine layers and broilers. Leave out closed batches.','Shigar da adadin kajin ƙwai da na nama da aka fara sakawa a gidajen da ke aiki. Kada a haɗa rukunin da aka rufe.')}</p>
  <div class="plan-box">
  <div class="inputs"><label>${tr('Birds placed','Yawan kaji')}<input id="plan-count" type="number" inputmode="numeric" required min="1" max="9007199254740991" step="1" value="720"></label>
  <label>${tr('Pay for','Lokacin biya')}<select id="plan-term">${[[1,0],[3,5],[6,10],[12,15]].map(([m,d])=>`<option value="${m}" data-discount="${d}">${m} ${tr(m===1?'month':'months',m===1?'wata':'watanni')}${d?' · −'+d+'%':''}</option>`).join('')}</select></label></div>
  <output id="plan-result" aria-live="polite" for="plan-count plan-term"></output>
  <a id="plan-help" href="https://wa.me/${supportNumber}" hidden>WhatsApp · ${tr('Request a quote','Nemi farashi')}</a></div>
  <p>${tr('The minimum is ₦2,000 for up to 100 birds. Above 100, each additional bird increases your price proportionally between the examples below. We round the monthly fee to the nearest naira before discounts.','Mafi ƙarancin kuɗi shi ne ₦2,000 ga kaji har 100. Bayan 100, kuɗin yana ƙaruwa da kowane ƙarin kaza tsakanin misalan da ke ƙasa. Ana zagaye kuɗin wata zuwa naira mafi kusa kafin rangwame.')}</p>
  <div class="plan-row"><b>${tr('Plan','Tsari')}</b><b>${tr('Birds','Kaji')}</b><b>${tr('Monthly','A wata')}</b></div>
  ${farmPlans.map(([name,n,fee])=>`<div class="plan-row" data-cap="${n}"><b>${name}</b><span>${n.toLocaleString('en-NG')}</span><span>₦${fee.toLocaleString('en-NG')}</span></div>`).join('')}
  <p>Corporate · ${tr('Over 20,000 birds? Ask for a custom quote.','Sama da kaji 20,000? Ku tuntube mu don samun farashi.')}</p>
  <p>${tr('Pay upfront and save 5% for 3 months, 10% for 6 months or 15% for 12 months. Monthly payments have no discount.','Ku biya gaba domin samun rangwame. Watanni 3 suna da rangwamen 5%, watanni 6 suna da 10%, watanni 12 kuma 15%. Biyan wata ɗaya ba shi da rangwame.')}</p>${cta}</div>
  <div id="faq"><h2>${tr('Questions','Tambayoyi')}</h2>
  <details><summary>${tr('How do I install Farm Log?','Yaya zan girka Farm Log?')}</summary>
  <p>${tr('Android · Open this page in Chrome. Tap the three dots, then Add to Home screen and choose Install if offered.','Android · Buɗe shafin a Chrome. Danna ɗigo uku, sai Add to Home screen, sai Install idan ya bayyana.')}</p>
  <p>${tr('iPhone · Open in Safari, tap Share, then Add to Home Screen.','iPhone · Buɗe a Safari, danna Share sannan Add to Home Screen.')}</p></details>
  <details><summary>${tr('Can someone help me set up?','Zan iya samun taimako?')}</summary><p>${assist}</p>${supportNumber?'':tr('Choose your Farm Log contact in WhatsApp to send the message.','Zabi mai taimakon Farm Log a WhatsApp.')}</details>
  <details><summary>${tr('How do workers join?','Yaya ma’aikaci zai shiga?')}</summary><p>${tr('Ask your manager for a join code.','Nemi lambar shiga daga manaja.')}</p><button data-join>${t('joinfarm')} →</button></details>
  <details><summary>${tr('Do I need internet?','Sai da intanet?')}</summary><p>${tr('Sign in online first. Keep this browser on your own device and sync pending records before switching devices or clearing site data. AI and account changes require internet.','Fara shiga da intanet. Tura bayanan da ka adana kafin canja waya. AI da canjin asusu suna bukatar intanet.')}</p></details></div></div>
  <div class="foot">Farm Log <button data-join>${t('joinfarm')}</button><button data-login>${login} →</button></div></div>`}</div>`;
  if(!register&&location.hash==='#pricing')requestAnimationFrame(()=>document.getElementById('pricing')?.scrollIntoView());else window.scrollTo(0,0);
  $('#brand').onclick=()=>welcome();
  $('#language').onclick=()=>{flipLang();welcome(register)};
  document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>welcome(true));
  document.querySelectorAll('[data-login]').forEach(b=>b.onclick=()=>{window.scrollTo(0,0);renderLogin()});
  document.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>{window.scrollTo(0,0);renderJoin()});
  if(!register){
    const eggs=$('#eggs-example'),price=$('#price-example'),estimate=$('#estimate');
    const fmt=n=>n.toLocaleString('en-NG',{maximumFractionDigits:2});
    const count=$('#plan-count'),term=$('#plan-term'),out=$('#plan-result');
    function quote(){
      const valid=count.validity.valid,plan=valid&&farmPlan(count.valueAsNumber);
      document.querySelectorAll('[data-cap]').forEach(row=>row.classList.toggle('chosen',valid&&+row.dataset.cap===count.valueAsNumber));
      $('#plan-help').hidden=!valid||!!plan;
      if(!valid){out.textContent=tr('Enter a whole number of birds above zero.','Shigar da cikakken adadin kaji sama da sifili.');return}
      if(!plan){out.textContent=tr('Corporate · Custom quote','Corporate · Nemi farashi');return}
      const full=plan[2]*Number(term.value),save=full*Number(term.selectedOptions[0].dataset.discount)/100;
      out.innerHTML=fmt(count.valueAsNumber)+' '+ tr(count.valueAsNumber===1?'bird':'birds','kaji')+' · '+plan[0]+' · ₦'+fmt(plan[2])+' '+tr('per month','a wata')+'<strong>₦'+fmt(full-save)+' '+tr('total','jimilla')+'</strong>'+(save?tr('You save','Rangwame')+' ₦'+fmt(save):'');
    }
    count.oninput=term.onchange=quote;
    quote();
    function calculate(){
      if(!eggs.validity.valid||!price.validity.valid){
        estimate.textContent=tr('Enter a whole egg count and a valid price of zero or more.','Rubuta adadin ƙwai da farashi daga sifili zuwa sama.');return;
      }
      const count=eggs.valueAsNumber,crates=Math.floor(count/30),loose=count%30;
      const gross=Math.round(price.valueAsNumber*100)*crates/100;
      estimate.innerHTML=`<span>${fmt(crates)} ${tr(crates===1?'full crate':'full crates','cikakkun kwanduna')} · ${loose} ${tr(loose===1?'loose egg':'loose eggs','ragowar ƙwai')}</span><strong>₦${fmt(gross)}</strong>`;
    }
    eggs.oninput=price.oninput=calculate;
    $('#reset-example').onclick=()=>{eggs.value=eggs.defaultValue;price.value=price.defaultValue;calculate()};
    calculate();
  }
  if(register) $('#signup').onsubmit=async e=>{
    e.preventDefault();
    const msg=$('#signupMessage'), button=$('#createOwner');
    button.disabled=true;
    try {
      if(!navigator.onLine)throw Error(t('needonline'));
      const {data,error}=await sb.auth.signUp({email:$('#ownerEmail').value.trim(),password:$('#ownerPass').value,options:{emailRedirectTo:location.origin+location.pathname}});
      if(error)throw error;
      if(data.session)await load();else confirmationScreen($('#ownerEmail').value.trim());
    } catch(err){msg.textContent=err.message}
    finally{button.disabled=false}
  };
}

function confirmationScreen(email,worker=false){
  const tr=(a,b)=>lang==='ha'?b:a;
  $('#app').innerHTML='<main><h1>'+tr('Check your email','Duba imel ɗinka')+'</h1><p>'+tr('Open the Farm Log confirmation link, then sign in. Check your spam folder too.','Buɗe hanyar tabbatarwa a imel, sannan ka shiga. Duba jakar spam ma.')+'</p>'+
    (worker?'<p>'+tr('After confirmation, choose Join a farm and enter your staff code.','Bayan tabbatarwa, zaɓi shiga gona sannan ka saka lambar ma’aikaci.')+'</p>':'')+
    '<button id="confirmLogin" class="primary">'+t('signin')+'</button><button class="link" id="resend">'+tr('Resend confirmation','Sake tura imel')+'</button><p id="confirmationStatus" role="status"></p></main>';
  $('#confirmLogin').onclick=()=>{renderLogin();$('#em').value=email};
  const b=$('#resend'),m=$('#confirmationStatus');
  b.onclick=async()=>{
    b.disabled=true;
    try{
      const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin+location.pathname}});
      m.textContent=error?error.message:tr('Check your inbox for a new link.','Duba imel don sabuwar hanya.');
    }catch(e){m.textContent=e.message}
    finally{setTimeout(()=>{b.disabled=false},60000)}
  };
}
function enableStaffSetup(){
  const join=document.createElement('details');
  join.innerHTML='<summary>'+t('joinfarm')+'</summary><form><label>'+t('code')+'<input required autocapitalize="characters"></label><p role="status" class="err"></p><button class="primary">'+t('joinfarm')+'</button></form>';
  $('#sf').before(join);
  join.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const b=join.querySelector('button');
    b.disabled=true;
    try{
      const {error}=await sb.rpc('redeem_code',{p_code:join.querySelector('input').value.trim()});
      if(error)throw error;
      await load();
    }catch(err){join.querySelector('p').textContent=err.message}
    finally{b.disabled=false}
  };
}
