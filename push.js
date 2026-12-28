// Notification content stays generic even on a shared lock screen.
async function pushAPI(action,id,subscription){
  if(!id||id!==scope||role!=='owner')throw Error();
  const {data,error}=await sb.functions.invoke('farmlog-push',{body:{
    action,farm:id.split(':')[1],lang,subscription:subscription?.toJSON()
  }});
  if(error||!data||id!==scope)throw Error();
  return data;
}

async function forgetPush(id){
  const reg=await navigator.serviceWorker?.getRegistration();
  const sub=await reg?.pushManager?.getSubscription();
  if(!sub)return;
  if(navigator.onLine&&id===scope&&role==='owner'){
    await Promise.race([pushAPI('remove',id,sub).catch(()=>{}),new Promise(r=>setTimeout(r,2000))]);
  }
  await sub.unsubscribe();
}

async function pushSettings(box){
  const id=scope,l=localLabel;
  const current=()=>box.isConnected&&id===scope&&owner_ok();
  const supported='serviceWorker' in navigator&&'Notification' in window&&'PushManager' in window;
  const status=document.createElement('p'),button=document.createElement('button');
  box.innerHTML='<h2>'+l('Background alerts','Sanarwar gargadi')+'</h2><p>'+
    l('Get a private reminder on this device when synced records need attention. Hourly checks from 7 am to 8 pm (Lagos). One reminder a day, plus one if the risk increases. Signing out turns it off.',
      'Karɓi tunatarwa a nan idan bayanan gona suna buƙatar dubawa. Ana dubawa kowace awa daga 7 na safe zuwa 8 na dare a Legas. Sau ɗaya a rana, da ƙari idan haɗari ya ƙaru. Fita daga asusu yana kashe ta.')+'</p>';
  status.setAttribute('role','status');button.className='primary';button.hidden=true;
  box.append(status,button);
  if(!supported){status.textContent=l('Use a supported browser. On iPhone, install Farm Log on the Home Screen and open it there.','Yi amfani da burauzar da ke karɓar sanarwa. A iPhone, buɗe Farm Log daga Home Screen.');return}
  if(!navigator.onLine||offlineSession){status.textContent=l('Connect to manage alerts.','Haɗa intanet don sarrafa sanarwa.');return}
  const retry=()=>{status.textContent=l('Could not confirm alerts. Check your connection and retry.','Ba a tabbatar da sanarwa ba. Sake dubawa.');button.hidden=false;button.textContent=l('Retry','Sake gwadawa');button.onclick=()=>pushSettings(box)};
  const blocked=()=>{button.hidden=true;status.textContent=l('Notifications are blocked. Allow them in your browser’s site permissions.','An hana sanarwa. Ba da izini a burauzarka.')};
  status.textContent=l('Checking this device…','Ana dubawa…');
  try{
    const reg=await navigator.serviceWorker.getRegistration();
    if(!reg?.active)throw Error();
    let sub=await reg.pushManager.getSubscription();
    if(!current())return;
    const state=await pushAPI('status',id,sub);
    if(!current())return;
    if(Notification.permission==='denied'&&!state.enabled)return blocked();
    status.textContent=state.enabled?l('On for this device','A kunne a nan'):l('Off for this device','A kashe a nan');
    button.hidden=false;button.textContent=state.enabled?l('Turn off alerts','Kashe sanarwa'):l('Enable alerts','Kunna sanarwa');
    button.onclick=async()=>{
      if(!current())return;
      button.disabled=true;
      try{
        if(state.enabled){
          await pushAPI('remove',id,sub);
          await sub.unsubscribe();
        }else{
          const permission=await Notification.requestPermission();
          if(permission==='denied')return blocked();
          if(permission!=='granted'||!current())return;
          if(sub){await sub.unsubscribe();sub=null}
          if(!current())return;
          const bytes=Uint8Array.from(atob(state.publicKey.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
          sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
          try{
            if(!current()||!(await pushAPI('register',id,sub)).enabled)throw Error();
          }catch{await sub.unsubscribe();throw Error()}
        }
        if(current())await pushSettings(box);
      }catch{if(current())retry()}finally{button.disabled=false}
    };
  }catch{if(current())retry()}
}

navigator.serviceWorker?.addEventListener('message',e=>{
  if(e.data?.type!=='brief-request'||role!=='owner'||!scope)return;
  if(document.querySelector('dialog[open]'))return;
  if(tab!=='home'&&!confirm(localLabel('Open your daily briefing? Unsaved changes on this screen will be lost.','A buɗe rahoton yau? Za a rasa canjin da ba a adana ba.')))return;
  adminMode=false;tab='home';renderApp(false,{alerts:true});
});
