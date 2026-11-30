'use strict';
const $=id=>document.getElementById(id);
const catalog=helmetCatalog;
let order, generation=0, marks=new Map();
function saved(key,fallback){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,String(value))}catch{}}
const progressKey='dean_candy_level', bestKey='arcade_best_helmet-match';
let level,board,moves,counts,points,selected,locked,finished,last,draw,slots,paused=false;
const voice=$('voice'),synth=window.speechSynthesis;
voice.value=saved('dean_candy_voice','zh-CN');
if(!voice.value)voice.value='zh-CN';
let audio=null, voiceToken=0;
function silence(){voiceToken++;if(audio){audio.pause();audio=null} synth?.cancel()}
async function say(id,field='color',token=voiceToken){
  const m=catalog[id], key=field==='name'?'model':voice.value==='zh-CN'?'zh':'en';
  if(token!==voiceToken||voice.value==='off'||m.pendingReview||!m[key])return;
  const clip=new Audio('speech/'+m.sku+'-'+key+'.wav');audio=clip;
  clip.playbackRate=Number($('speed').value);
  try {
    await new Promise((resolve,reject)=>{
      clip.onended=clip.onpause=resolve;clip.onerror=reject;clip.play().catch(reject);
    });
  } catch {
    if(token!==voiceToken)return;
    const lang=key==='zh'?'zh-CN':'en-US';
    const chosen=synth?.getVoices().find(v=>key==='zh'?/^zh-(CN|Hans)(-|$)/i.test(v.lang):/^en(-|$)/i.test(v.lang));
    if(!chosen){$('soundState').textContent='Âm chưa tải được. Chạm Nghe màu để thử lại.';return}
    const u=new SpeechSynthesisUtterance(m[key]);u.lang=lang;u.voice=chosen;u.rate=Number($('speed').value);
    await new Promise(resolve=>{u.onend=u.onerror=resolve;synth.speak(u)});
  }
}
async function readGroups(ids){
  const token=voiceToken, spoken=new Set();
  for(const id of ids){
    if(token!==voiceToken)return;
    const label=catalog[id][voice.value==='zh-CN'?'zh':'en'];
    if(spoken.has(label))continue;
    spoken.add(label);lesson(id);await say(id,'color',token);
  }
}
function lesson(id){
  last=id;const m=catalog[id];
  $('sample').src=m.photo;$('sample').alt=[m.model || m.code,m.zh,m.en].filter(Boolean).join(' · ');
  $('nameAudio').disabled=!m.model || !!m.pendingReview || voice.value==='off';
  $('soundState').textContent=m.pendingReview?'Tên trong hồ sơ mẫu và PI khác nhau. Chờ đối chiếu.':'';
  $('code').textContent=m.code+' · '+m.sku;
  $('model').textContent=m.model || 'Dòng '+m.code;
  $('color').textContent=[m.en,m.zh].filter(Boolean).join(' · ');
}
voice.onchange=()=>{silence();save('dean_candy_voice',voice.value);$('repeat').disabled=voice.value==='off';lesson(last)};
$('repeat').onclick=()=>{silence();say(last)};
$('sampleButton').onclick=()=>inspectHelmet(last);
$('nameAudio').onclick=()=>{silence();say(last,'name')};
window.addEventListener('pagehide',silence);
const goalEntries=()=>order.goals;
const types=()=>slots.length;
function render(){
  $('moves').textContent=moves;
  $('goals').replaceChildren(...goalEntries().map(([id,n])=>{
    const el=document.createElement('button');el.type='button';el.className='goal';el.onclick=()=>inspectHelmet(Number(id));const thumb=document.createElement('img');thumb.src=catalog[id].photo;thumb.alt=catalog[id].model || catalog[id].code;el.append(thumb,catalog[id].code+' · '+(catalog[id].en || catalog[id].zh)+' '+Math.min(counts[id],n)+'/'+n);return el;
  }));
  board.forEach((id,i)=>{
    const tile=$('tray').children[i],m=catalog[slots[id]];
    tile.querySelector('img').src=m.photo;
    tile.dataset.mark=marks.get(i)||'';
    tile.querySelector('i').textContent='ABCDE'[id];
    tile.setAttribute('aria-label',(m.model || m.code)+' '+(m.en || m.zh)+' · hàng '+(1+Math.floor(i/7))+', cột '+(1+i%7));
    tile.setAttribute('aria-pressed',String(selected===i));
  });
}
let feedbackTimer;
function clearFeedback(){
  clearTimeout(feedbackTimer);
  $('matchFeedback').replaceChildren();
}
function showFeedback(label, detail, cells, style){
  clearFeedback();
  const stamp=document.createElement('div');
  stamp.className='match-stamp '+style;
  // Keep the lettering inside the tray even for matches along its edges.
  const mean=project=>cells.reduce((sum,i)=>sum+project(i),0)/cells.length;
  const x=cells.length?(mean(i=>i%7)+.5)*100/7:50;
  const y=cells.length?(mean(i=>Math.floor(i/7))+.5)*100/7:50;
  stamp.style.setProperty('--x',Math.min(68,Math.max(32,x))+'%');
  stamp.style.setProperty('--y',Math.min(84,Math.max(16,y))+'%');
  const title=document.createElement('strong'),score=document.createElement('small');
  title.textContent=label;score.textContent=detail;stamp.append(title,score);
  $('matchFeedback').append(stamp);
  feedbackTimer=setTimeout(clearFeedback,940);
}
function start(n,forced){
  clearFeedback();
  for(const tile of $('tray').children)tile.classList.remove('clear');
  generation++;marks=new Map();level=n;order=Dispatch.order(n,forced);slots=order.slots;counts=Array(catalog.length).fill(0);moves=order.moves;points=0;selected=-1;locked=false;finished=false;paused=false;
  if($('dialog').open)$('dialog').close();
  silence();draw=()=>Math.floor(Math.random()*types());
  board=HelmetRules.fresh(types());
  if(n===0 || n===2 || n===5){
    // Choose a stable opening and a repeatable first refill for the guided swap.
    let seed=173;
    const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
    const target=n===2?2:0;
    for(;;){
      const candidate=HelmetRules.fresh(types(),random);
      const changed=HelmetRules.swapped(candidate,23,24), hits=HelmetRules.matches(changed);
      if(hits.length!==3 || changed[hits[0]]!==target)continue;
      const tape=[],after=HelmetRules.fall(changed,hits,()=>{const x=Math.floor(random()*types());tape.push(x);return x});
      if(Boolean(HelmetRules.matches(after).length)!==(n===2))continue;
      board=candidate;draw=()=>tape.length?tape.shift():Math.floor(Math.random()*types());break;
    }
  }
  $('order').textContent='PHIẾU SOẠN · '+(n+1);$('title').textContent=order.title;
  $('hint').textContent=(n===0||n===2||n===5)?'Vuốt ô hàng 4, cột 3 sang phải để ghép.':'Ghép 3 mũ cùng mẫu để soạn đủ đơn.';
  if(n===7||n===8){
    const wanted=n===7?'row':'crate'; let found=false;
    for(let attempt=0;attempt<500&&!found;attempt++){
      const candidate=HelmetRules.fresh(types());
      for(let a=0;a<49&&!found;a++)for(const b of [a+1,a+7]){
        if(!HelmetRules.adjacent(a,b))continue;
        const c=HelmetRules.swapped(candidate,a,b), h=HelmetRules.matches(c);
        if(h.length<4)continue;
        const result=specialWave(c,h,new Map(),[b,a],n>=8);
        if(![...result.placements.values()].includes(wanted))continue;
        board=candidate;found=true;
        $('hint').textContent='Hàng '+(1+Math.floor(a/7))+', cột '+(1+a%7)+': vuốt '+(b===a+1?'phải':'xuống')+' để tạo '+(wanted==='row'?'dấu quét hàng.':'kiện 3 × 3.');break;
      }
    }
  }
  $('repeat').disabled=voice.value==='off';lesson(order.goals[0][0]);render();
  const session=generation;
  for(const [id] of order.goals){
    const img=new Image();img.onload=()=>{if(session===generation)Dispatch.record(id,{seen:Date.now()})};img.src=catalog[id].photo;
  }
}
function action(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b}
function modal(title,details,buttons){
  $('dialog').toggleAttribute('data-victory',title==='Giao đủ đơn');
  $('dialogOrder').textContent=$('order').textContent;$('result').textContent=title;$('stats').textContent=details;
  const back=document.createElement('a');back.href='../index.html';back.textContent='Về sảnh';
  $('actions').replaceChildren(...buttons,back);$('dialog').showModal();
}
function settle(won){
  if(finished)return;finished=true;
  const best=Math.max(points,Number(saved(bestKey,0))||0);save(bestKey,best);
  if(won)save(progressKey,Math.max(Number(saved(progressKey,0))||0,level+1));
  const buttons=[];
  if(won)buttons.push(action('Màn tiếp',()=>start(level+1)));
  buttons.push(action('Chơi lại',()=>start(level,order.goals[0][0])));
  if(won&&level>=5){quiz(()=>modal('Giao đủ đơn',points+' điểm · Kỷ lục '+best,buttons));return}
  modal(won?'Giao đủ đơn':'Hết lượt',points+' điểm · Kỷ lục '+best+' · '+$('color').textContent,buttons);
}
function pause(){
  if(paused||finished)return;paused=true;silence();
  const buttons=[action('Tiếp tục',()=>{$('dialog').close();paused=false})];
  buttons.push(action('Chọn đơn',openMap));
  modal('Tạm dừng','Phiếu soạn của bạn được giữ tại đây.',buttons);
}
$('pause').onclick=pause;$('dialog').oncancel=e=>e.preventDefault();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function swap(a,b){
  if(locked||finished||paused||!HelmetRules.adjacent(a,b))return;
  selected=-1;const changed=HelmetRules.swapped(board,a,b);let hits=HelmetRules.matches(changed);
  locked=true;clearFeedback();
  const session=generation, first=$('tray').children[a], second=$('tray').children[b];
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const rectA=first.getBoundingClientRect(),rectB=second.getBoundingClientRect();
    const dx=rectB.left-rectA.left,dy=rectB.top-rectA.top;
    const frames=hits.length?[0,1]:[0,.35,0];
    for(const [el,sign] of [[first,1],[second,-1]])el.animate(frames.map(v=>({transform:'translate('+dx*v*sign+'px,'+dy*v*sign+'px)'})),{duration:hits.length?130:210,easing:'ease-in-out'});
    await wait(hits.length?130:210);
  }
  while(paused&&session===generation)await wait(80);
  if(session!==generation)return;
  if(!hits.length){$('hint').textContent='Chưa thành hàng ba. Bạn vẫn còn '+moves+' lượt.';render();locked=false;return}
  board=changed;moves--;render();
  silence();
  let direct=true,wave=0, speech=Promise.resolve();
  const ma=marks.get(a),mb=marks.get(b);marks.delete(a);marks.delete(b);if(ma)marks.set(b,ma);if(mb)marks.set(a,mb);
  while(hits.length){
    wave++;
    if(direct){
      const ids=[...new Set([b,a].filter(i=>hits.includes(i)).map(i=>slots[board[i]]))];
      for(const id of ids)Dispatch.record(id,{matched:Date.now()});
      speech=readGroups(ids);direct=false;
    }
    let special='';
    if(level>=7){
      const triggered=hits.find(i=>marks.has(i));
      if(triggered!==undefined)special={row:'Quét hàng!',column:'Quét cột!',crate:'Mở kiện!'}[marks.get(triggered)];
      const result=specialWave(board,hits,marks,wave===1?[b,a]:[],level>=8);
      marks=result.after;hits=result.removed;
    }
    const chain=wave>1;
    const label=chain?'Liên hoàn ×'+wave:special||(hits.length===3?'Ghép ba!':'Thu '+hits.length+' mũ!');
    const earned=hits.length*10;
    const detail=(chain&&special?special+' · ':'')+'+'+earned+' điểm';
    showFeedback(label,detail,hits,chain?'chain':'match');
    $('hint').textContent=label+' · '+detail;
    for(const i of hits)$('tray').children[i].classList.add('clear');
    await wait(170);while(paused&&session===generation)await wait(80);if(session!==generation)return;
    for(const i of hits){counts[slots[board[i]]]++;$('tray').children[i].classList.remove('clear')}

    points+=earned;
    const paths=[];
    board=HelmetRules.fall(board,hits,draw,paths);render();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const height=$('tray').children[7].getBoundingClientRect().top-$('tray').children[0].getBoundingClientRect().top;
      for(const path of paths){
        const distance=(path.from-path.to)/7*height;
        if(distance)$('tray').children[path.to].animate([{transform:'translateY('+distance+'px)'},{transform:'translateY(0)'}],{duration:145,easing:'ease-out'});
      }
    }
    await wait(145);if(session!==generation)return;hits=HelmetRules.matches(board);
  }
  // Keep the last score available after its animated stamp fades.
  const won=goalEntries().every(([id,n])=>counts[id]>=n);
  if(won){
    showFeedback('Đủ đơn!',points+' điểm',[],'complete');
    $('hint').textContent='Đã soạn đủ tất cả mẫu mũ.';
  }
  if(won||moves===0){await Promise.all([speech,won?wait(800):Promise.resolve()]);if(session!==generation)return;settle(won);}
  else if(!HelmetRules.possible(board)){marks.clear();board=HelmetRules.fresh(types());render();$('hint').textContent='Đã xếp lại khay. Bạn giữ nguyên số lượt.'}
  locked=false;
}
function pick(i){
  if(locked||finished||paused)return;
  if(HelmetRules.adjacent(selected,i)){swap(selected,i);return}
  selected=selected===i?-1:i;render();
}
for(let i=0;i<49;i++){
  const tile=document.createElement('button');tile.className='tile';tile.innerHTML='<img alt="" draggable="false"><i></i>';
  tile.onclick=e=>{if(e.detail===0)pick(i)};
  let origin;
  tile.onpointerdown=e=>{if(!e.isPrimary)return;origin=[e.clientX,e.clientY];tile.setPointerCapture(e.pointerId)};
  tile.onpointercancel=()=>{origin=null;selected=-1;render()};
  tile.onpointerup=e=>{
    if(!origin)return;
    const dx=e.clientX-origin[0],dy=e.clientY-origin[1];origin=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))<14)pick(i);
    else swap(i,i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):7*Math.sign(dy)));
  };
  $('tray').append(tile);
}
$('speed').value=saved('eon_speed','1');$('speed').onchange=()=>save('eon_speed',$('speed').value);
$('map').onclick=openMap;
const requested=Number(new URLSearchParams(location.search).get('level'));
start(requested>=1&&requested<=13&&Number.isInteger(requested)?requested-1:Math.max(0,parseInt(saved(progressKey,0),10)||0));
function openMap(){
  paused=true;silence();const buttons=Array.from({length:12},(_,i)=>action((i+1)+'. '+Dispatch.order(i).title,()=>start(i)));
  for(const id of Dispatch.approved)buttons.push(action(catalog[id].code+' · '+(catalog[id].model||catalog[id].en||catalog[id].zh),()=>start(12,id)));
  modal('Chọn đơn hoặc mẫu để luyện','',buttons);
}
function quiz(done){
  silence();
  const id=order.goals[0][0],m=catalog[id];
  const listen=level===9&&voice.value!=='off',key=voice.value==='zh-CN'?'zh':'en';
  const skill=listen?'listen_'+key:m.model?'model':'color_'+key;
  const field=skill==='model'?'model':key;
  const used=new Set([m[field].toLowerCase()]);
  const others=Dispatch.approved.filter(i=>{
    const value=catalog[i][field]?.toLowerCase();
    if(!value||used.has(value))return false;
    used.add(value);return true;
  });
  const options=[id,...others.slice(0,2)].sort(()=>Math.random()-.5);
  let answered=false;
  const buttons=options.map(i=>{
    const b=action(listen?'':catalog[i][field],()=>{
      if(answered)return;answered=true;silence();Dispatch.recall(id,skill,i===id);
      modal(i===id?'Nhớ đúng':'Ôn lại mẫu này',m.code+' · '+m[field],[action('Xem phiếu',done)]);
    });
    if(listen){const img=document.createElement('img');img.src=catalog[i].photo;img.alt=catalog[i].code;b.append(img)}
    return b;
  });
  if(listen)buttons.push(action('Nghe lại',()=>{silence();say(id)}));
  buttons.push(action('Bỏ qua',done));
  modal(listen?'Nghe màu, chọn mũ':skill==='model'?'Ảnh này có tên gì?':'Chọn màu của mũ','',buttons);
  if(listen)say(id);else{const img=document.createElement('img');img.src=m.photo;img.alt='Mẫu cần nhận diện';$('stats').append(img)}
}


if(location.protocol==='https:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});

function inspectHelmet(id){
  if(locked||finished)return;
  paused=true;silence();const m=catalog[id];
  modal(m.model||'Dòng '+m.code,[m.code,m.sku,m.en,m.zh].filter(Boolean).join(' · '),[
    action('Nghe màu',()=>{silence();say(id)}),
    ...(m.model&&!m.pendingReview?[action('Nghe tên gốc',()=>{silence();say(id,'name')})]:[]),
    action('Về bàn',()=>{$('dialog').close();silence();paused=false})
  ]);
  const img=document.createElement('img');img.src=m.photo;img.alt=m.model||m.code;$('stats').prepend(img);
}
