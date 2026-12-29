// Physical checks never post stock movements. Financial Overview remains the book balance.
const EggCheck=(()=>{
 const L=(a,b)=>localLabel(a,b);
 const fmt=n=>Number(n).toLocaleString('en-NG',{maximumFractionDigits:6});
 const eggs=n=>fmt(n)+' '+L(n===1?'egg':'eggs','ƙwai');
 const pack=n=>{
  const units=Math.round(Math.abs(n)*1e6),full=Math.floor(units/30000000),loose=(units%30000000)/1e6;
  return (n<0?'−':'')+[full?fmt(full)+' '+L(full===1?'crate':'crates','kwando'):'',loose||!full?eggs(loose):''].filter(Boolean).join(' + ');
 };
 const delta=(a,b)=>Math.round((a-b)*1e6)/1e6;
 const result=n=>n===0?L('Stock matches','An dace'):eggs(Math.abs(n))+' '+(n<0?L('short','sun rage'):L('extra','sun ƙaru'));
 function mount(host,d,book){
  if(!host||!(owner_ok()||Staff.can('finance')||Staff.can('egg_count')))return;
  const id=scope,f=farm.id;
  const box=document.createElement('details');
  box.className='egg-check noprint';
  box.innerHTML='<summary>'+L('Physical count & history','Ƙidaya da tarihi')+'</summary><div></div>';
  host.append(box);
  const body=box.lastChild,valid=()=>box.isConnected&&scope===id;
  let busy=false;
  box.ontoggle=()=>{if(box.open&&!body.childNodes.length)load()};
  async function load(saved=false){
   if(busy||!valid())return;
   busy=true;body.textContent='…';
   let r;
   try{r=await sb.rpc('egg_review',{f,d})}catch{}finally{busy=false}
   if(!valid())return;
   const data=r?.data;
   if(r?.error||!Array.isArray(data?.history)||!Number.isFinite(data.expected)){
    body.textContent=L('Connect and check your access.','Haɗa intanet ka duba izini.');
    const retry=document.createElement('button');retry.textContent=t('retry')==='retry'?L('Retry','Sake gwadawa'):t('retry');retry.onclick=()=>load();body.append(retry);return;
   }
   const {expected,history,team}=data;
   const stale=book!=null&&Math.abs(book-expected)>.00001;
   const last=history.find(h=>h.counted_on===d);
   const message=(s,c='')=>{const p=document.createElement('p');p.textContent=s;p.className=c;body.append(p)};
   body.replaceChildren();
   if(saved)message(L('Count saved. Book stock is unchanged.','An adana. Ba a canza haja ba.'),'ok');
   if(stale)message(L('Figures changed. Reopen the report before counting.','An canza bayanai. Sake buɗe rahoton.'),'err');
   message(d+' · '+L('Expected','A lissafi')+' · '+pack(expected),'egg-expected');
   if(last)message(L('Latest count','Ƙidayar ƙarshe')+' · '+pack(last.actual)+' · '+result(delta(last.actual,last.expected))+(last.expected!==expected?' · '+L('Records changed since then. Count again.','Bayanai sun canza. Sake ƙidaya.') :''),last.expected!==expected||last.expected!==last.actual?'err':'ok');
   if(data.can_save&&!stale){
    const form=document.createElement('form'),ref=crypto.randomUUID();
    form.innerHTML='<p>'+L('Count saleable eggs across the whole farm after recording production and sales. One crate holds 30 eggs.','Ƙirga ƙwan sayarwa na gonar bayan rubuta samarwa da ciniki. Kwando ɗaya ƙwai 30.')+'</p>'+
     '<div class="egg-fields"><label>'+L('Full crates','Cikakkun kwanduna')+'<input name="crates" type="number" min="0" max="1000000000" step="1" inputmode="numeric" required placeholder="0"></label>'+
     '<label>'+L('Loose eggs','Ƙwai ɗaiɗai')+'<input name="loose" type="number" min="0" max="29" step="1" inputmode="numeric" value="0" required></label></div>'+
     '<output aria-live="polite"></output><label>'+L('Reason or note','Dalili ko bayani')+'<textarea name="memo" rows="2" maxlength="400"></textarea></label><p role="alert"></p><button class="primary">'+(last?L('Save recount','Adana sabuwar ƙidaya'):L('Save physical count','Adana ƙidaya'))+'</button>';
    body.append(form);
    const {crates,loose,memo}=form.elements,out=form.querySelector('output'),msg=form.querySelector('[role=alert]'),btn=form.querySelector('button');
    function preview(){
     const qty=crates.valueAsNumber*30+loose.valueAsNumber;
     const ready=crates.validity.valid&&loose.validity.valid,change=delta(qty,expected);
     memo.required=ready&&change!==0;
     memo.placeholder=memo.required?L('Required · explain or flag for review','Dole ne a rubuta dalili'):L('Optional','Ba dole ba');
     out.textContent=ready?eggs(qty)+' · '+result(change):L('Enter full crates and 0–29 loose eggs.','Shigar da kwanduna da ƙwai 0–29.');
     out.className=ready?(change?'egg-gap':'egg-match'):'';
     return qty;
    }
    form.oninput=preview;preview();
    form.onsubmit=async e=>{
     e.preventDefault();if(busy||!valid())return;
     const qty=preview(),reason=memo.value.trim();
     if(!form.reportValidity())return;
     if(memo.required&&!reason){msg.textContent=L('Please explain the difference.','Bayyana dalili.');return}
     if(!navigator.onLine){msg.textContent=t('needonline');return}
     if(!confirm(d+' · '+pack(qty)+'\n'+result(delta(qty,expected))+'\n'+L('Save this count? This will not adjust stock.','A adana? Ba zai canza haja ba.')))return;
     busy=true;const fields=[crates,loose,memo,btn];fields.forEach(x=>x.disabled=true);
     let reply;
     try{reply=await sb.rpc('egg_record',{f,d,ref,seen:expected,qty,memo:reason})}catch{}finally{busy=false}
     if(!valid())return;
     if(reply?.data===ref&&!reply.error){load(true);return}
     msg.textContent=reply?.error?.message||L('Save unconfirmed. Refresh history before retrying.','Duba tarihi kafin sake gwadawa.');
     fields.forEach(x=>x.disabled=false);
    };
   }
   const refresh=document.createElement('button');refresh.className='link';refresh.textContent=L('Refresh count history','Sabunta tarihin ƙidaya');
   refresh.onclick=()=>{if(!busy&&(!body.querySelector('input')?.value||confirm(L('Discard unsaved count?','A bar ƙidayar?'))))load()};body.append(refresh);
   message((team?L('Farm counts','Ƙidayar gona'):L('My counts','Ƙidayata'))+' · '+L('Last 30 through ','Na ƙarshe 30 zuwa ')+d);
   if(!history.length)message(L('No counts yet.','Babu ƙidaya tukuna.'));
   for(const h of history){
    const item=document.createElement('article'),diff=delta(h.actual,h.expected);
    const when=new Date(h.saved_at).toLocaleString('en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'});
    item.innerHTML='<b>'+esc(h.counted_on)+' · '+esc(result(diff))+'</b><div>'+L('Expected','Lissafi')+' · '+pack(h.expected)+'</div><div>'+L('Counted','An ƙirga')+' · '+pack(h.actual)+'</div><small>'+esc(h.counted_by)+' · '+esc(when)+' WAT</small>'+(h.note?'<p>'+esc(h.note)+'</p>':'');
    body.append(item);
   }
  }
 }
 return {mount,pack};
})();
