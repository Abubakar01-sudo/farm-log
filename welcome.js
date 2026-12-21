const supportNumber = '2348104153174';
function welcome(register=false) {
  const ha=lang==='ha', tr=(a,b)=>ha?b:a;
  const start=tr('Get started','Fara yanzu'), login=tr('Log in','Shiga');
  const help='https://wa.me/'+supportNumber+'?text='+encodeURIComponent(tr('Hello, I would like help setting up my poultry farm on Farm Log.','Sannu, ina bukatar taimako wajen kafa asusun gonata a Farm Log.'));
  const assist=`<a class="under" href="${help}" target="_blank" rel="noopener noreferrer">${supportNumber?tr('Get WhatsApp help','Taimako a WhatsApp'):tr('Share request via WhatsApp','Aika bukata ta WhatsApp')} ↗</a>`;
  const cta=`<button class="cta" data-start>${tr('Start 14-day trial','Gwada kyauta kwana 14')} <span>→</span></button>`;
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
  <button class="brand" id="brand"><img src="icon-192.png" alt="">Farm Log</button>
  ${register?'':`<div class="links"><a href="#features">${tr('Features','Ayyuka')}</a><a href="#pricing">${tr('Pricing','Farashi')}</a><a href="#faq">${tr('FAQs','Tambayoyi')}</a></div>`}
  <div class="actions"><button id="language">${langBtn()}</button><button data-login>${login}</button>${register?'':`<button class="cta" data-start>${start} →</button>`}</div></div>
  ${register?`<form class="signup" id="signup"><h2>${tr('Create your farm account','Kirkiri asusun gona')}</h2>
  <label>${t('email')}<input type="email" autocomplete="email" required id="ownerEmail"></label>
  <label>${t('pw')}<input type="password" autocomplete="new-password" minlength="8" required id="ownerPass"></label>
  <p id="signupMessage" role="status"></p><button class="cta" id="createOwner">${tr('Create account','Kirkiri asusu')}</button>
  <button type="button" data-join>${tr('Have a staff join code?','Kana da lambar shiga?')}</button><p>${assist}</p></form></div>`:
  `<div class="hero"><div><div class="tag">${tr('For Nigerian poultry farms','Domin masu kiwon kaji a Najeriya')}</div>
  <h1>${ha?'Gonarka a<br><em>hannunka.</em>':'Your poultry<br>farm, <em>in focus.</em>'}</h1>
  <p class="intro">${tr('Track eggs, feed and sales from your phone. See how each pen is performing and what you earn per crate.','Rubuta kwai, abinci da tallace-tallace a wayarka. Duba yadda kowane gidan kaji yake da ribar kowace kwalin kwai.')}</p>
  <div class="actions">${cta}${assist}</div></div>
  <div class="photo"><img src="hens.jpg" alt="${tr('Brown laying hens on a farm','Kajin kwai a gona')}" fetchpriority="high">
  <div class="sample"><span>${tr('Example','Misali')}</span>${tr('Eggs today','Kwai yau')}<strong>1,260</strong><div class="week" aria-hidden="true">${[52,67,62,75,73,89,98].map(h=>'<i style="height:'+h+'%"></i>').join('')}</div></div></div></div></div>
  <div class="band" id="features"><div class="wrap"><div class="tag">Farm Log</div><h2>${tr('From the pen to the ledger','Daga gidan kaji zuwa lissafi')}</h2>
  <div class="features">${features.map(([a,b])=>'<article><h3>'+a+'</h3><p>'+b+'</p></article>').join('')}</div></div></div>
  <div class="wrap"><div class="two"><div id="pricing"><h2>${tr('Try it for 14 days','Gwada kyauta kwana 14')}</h2>
  <p>${tr('Create an account, name your farm and add your first pen. After the trial, your monthly fee is based on birds placed in active pens, subject to a minimum fee. See your rate in Subscription & Billing.','Bude asusu, saka sunan gona da gidan kaji. Bayan gwaji, kudin wata ya danganta da yawan kajin da aka saka da mafi karancin kudin biyan wata. Duba farashi a Billing.')}</p>${cta}</div>
  <div id="faq"><h2>${tr('Questions','Tambayoyi')}</h2>
  <details><summary>${tr('Can someone help me set up?','Zan iya samun taimako?')}</summary><p>${assist}</p>${supportNumber?'':tr('Choose your Farm Log contact in WhatsApp to send the message.','Zabi mai taimakon Farm Log a WhatsApp.')}</details>
  <details><summary>${tr('How do workers join?','Yaya ma’aikaci zai shiga?')}</summary><p>${tr('Ask your manager for a join code.','Nemi lambar shiga daga manaja.')}</p><button data-join>${t('joinfarm')} →</button></details>
  <details><summary>${tr('Do I need internet?','Sai da intanet?')}</summary><p>${tr('Sign in online first. Keep this browser on your own device and sync pending records before switching devices or clearing site data. AI and account changes require internet.','Fara shiga da intanet. Tura bayanan da ka adana kafin canja waya. AI da canjin asusu suna bukatar intanet.')}</p></details></div></div>
  <div class="foot">Farm Log <button data-join>${t('joinfarm')}</button><button data-login>${login} →</button></div></div>`}</div>`;
  window.scrollTo(0,0);
  $('#brand').onclick=()=>welcome();
  $('#language').onclick=()=>{flipLang();welcome(register)};
  document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>welcome(true));
  document.querySelectorAll('[data-login]').forEach(b=>b.onclick=()=>{window.scrollTo(0,0);renderLogin()});
  document.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>{window.scrollTo(0,0);renderJoin()});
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
