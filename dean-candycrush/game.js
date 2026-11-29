'use strict';
const $=id=>document.getElementById(id);
const catalog=helmetCatalog;
const orders=[
  ['Đơn đầu ca',12,{0:6}],['Đơn hai màu',15,{0:5,1:5}],['Ghép liên hoàn',15,{2:8}],
  ['Đơn hỗn hợp',18,{0:4,2:5,3:4}],['Chốt ca',18,{1:5,3:5,4:5}]
];
function saved(key,fallback){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,String(value))}catch{}}
const progressKey='dean_candy_level', bestKey='arcade_best_helmet-match';
let level,board,moves,counts,points,selected,locked,finished,last,draw,paused=false;
const voice=$('voice'),synth=window.speechSynthesis;
voice.value=saved('dean_candy_voice','zh-CN');
if(!voice.value)voice.value='zh-CN';
function silence(){synth?.cancel()}
function say(id, field='color'){
  const m=catalog[id], lang=field==='name'?'en-US':voice.value;
  if(voice.value==='off')return;
  const phrase=field==='name'?m.model:(lang==='zh-CN'?m.zh:m.en);
  if(m.pendingReview || !phrase){
    $('soundState').textContent=m.pendingReview?'EON đang có hai nhãn khác nhau. Chờ đối chiếu.':'EON chưa có nhãn đã xác minh cho lựa chọn này.';
    return;
  }
  $('soundState').textContent='';
  if(!synth || !window.SpeechSynthesisUtterance){$('soundState').textContent='Trình duyệt này chưa hỗ trợ đọc thành tiếng.';return}
  const utterance=new SpeechSynthesisUtterance(phrase);
  utterance.lang=lang;utterance.rate=.88;
  const match=synth.getVoices().find(v=>v.lang.toLowerCase().startsWith(lang.slice(0,2)));
  if(match)utterance.voice=match;
  utterance.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))$('soundState').textContent='Giọng đọc chưa sẵn sàng. Bạn có thể nghe lại hoặc đổi ngôn ngữ.'};
  synth.speak(utterance);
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
$('nameAudio').onclick=()=>{silence();say(last,'name')};
window.addEventListener('pagehide',silence);
const goalEntries=()=>Object.entries(orders[level][2]);
const types=()=>level<2?4:5;
function render(){
  $('moves').textContent=moves;
  $('goals').replaceChildren(...goalEntries().map(([id,n])=>{
    const el=document.createElement('span');el.className='goal';const thumb=document.createElement('img');thumb.src=catalog[id].photo;thumb.alt=catalog[id].model || catalog[id].code;el.append(thumb,(catalog[id].en || catalog[id].zh)+' '+Math.min(counts[id],n)+'/'+n);return el;
  }));
  board.forEach((id,i)=>{
    const tile=$('tray').children[i],m=catalog[id];
    tile.querySelector('img').src=m.photo;
    tile.querySelector('i').textContent='ABCDE'[id];
    tile.setAttribute('aria-label',(m.model || m.code)+' '+(m.en || m.zh)+' · hàng '+(1+Math.floor(i/7))+', cột '+(1+i%7));
    tile.setAttribute('aria-pressed',String(selected===i));
  });
}
function start(n){
  level=n;counts=[0,0,0,0,0];moves=orders[n][1];points=0;selected=-1;locked=false;finished=false;paused=false;
  if($('dialog').open)$('dialog').close();
  silence();draw=()=>Math.floor(Math.random()*types());
  board=HelmetRules.fresh(types());
  if(n===0 || n===2){
    // Choose a stable opening and a repeatable first refill for the guided swap.
    let seed=173;
    const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
    const target=n===0?0:2;
    for(;;){
      const candidate=HelmetRules.fresh(types(),random);
      const changed=HelmetRules.swapped(candidate,23,24), hits=HelmetRules.matches(changed);
      if(hits.length!==3 || changed[hits[0]]!==target)continue;
      const tape=[],after=HelmetRules.fall(changed,hits,()=>{const x=Math.floor(random()*types());tape.push(x);return x});
      if(Boolean(HelmetRules.matches(after).length)!==(n===2))continue;
      board=candidate;draw=()=>tape.length?tape.shift():Math.floor(Math.random()*types());break;
    }
  }
  $('order').textContent='PHIẾU SOẠN · 0'+(n+1)+'/05';$('title').textContent=orders[n][0];
  $('hint').textContent=(n===0||n===2)?'Vuốt ô hàng 4, cột 3 sang phải để ghép.':'Ghép 3 mũ cùng màu để soạn đủ đơn.';
  $('repeat').disabled=voice.value==='off';lesson(Number(goalEntries()[0][0]));render();
}
function action(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b}
function modal(title,details,buttons){
  $('dialogOrder').textContent=$('order').textContent;$('result').textContent=title;$('stats').textContent=details;
  const back=document.createElement('a');back.href='../index.html';back.textContent='Về sảnh';
  $('actions').replaceChildren(...buttons,back);$('dialog').showModal();
}
function settle(won){
  if(finished)return;finished=true;
  const best=Math.max(points,Number(saved(bestKey,0))||0);save(bestKey,best);
  if(won)save(progressKey,Math.max(Number(saved(progressKey,0))||0,Math.min(level+1,4)));
  const buttons=[];
  if(won && level<4)buttons.push(action('Màn tiếp',()=>start(level+1)));
  buttons.push(action('Chơi lại',()=>start(level)));
  modal(won?(level===4?'Hoàn tất 5 đơn hàng':'Giao đủ đơn'):'Hết lượt',points+' điểm · Kỷ lục '+best+' · '+$('color').textContent,buttons);
}
function pause(){
  if(paused||finished)return;paused=true;silence();
  modal('Tạm dừng','Phiếu soạn của bạn được giữ tại đây.',[action('Tiếp tục',()=>{$('dialog').close();paused=false})]);
}
$('pause').onclick=pause;$('dialog').oncancel=e=>e.preventDefault();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function swap(a,b){
  if(locked||finished||paused||!HelmetRules.adjacent(a,b))return;
  selected=-1;const changed=HelmetRules.swapped(board,a,b);let hits=HelmetRules.matches(changed);
  if(!hits.length){$('hint').textContent='Chưa thành hàng ba. Bạn vẫn còn '+moves+' lượt.';render();return}
  locked=true;board=changed;moves--;render();
  silence();
  let direct=true;
  while(hits.length){
    for(const i of hits)$('tray').children[i].classList.add('clear');
    await wait(170);while(paused)await wait(80);
    for(const i of hits){counts[board[i]]++;$('tray').children[i].classList.remove('clear')}
    if(direct){
      const id=hits.includes(b)?board[b]:board[a];
      lesson(id);say(id);direct=false;
    }
    points+=hits.length*10;
    board=HelmetRules.fall(board,hits,draw);render();hits=HelmetRules.matches(board);
  }
  $('hint').textContent='Đã thu mũ. Chạm hai ô cạnh nhau hoặc vuốt để ghép tiếp.';
  const won=goalEntries().every(([id,n])=>counts[id]>=n);
  if(won||moves===0)settle(won);
  else if(!HelmetRules.possible(board)){board=HelmetRules.fresh(types());render();$('hint').textContent='Đã xếp lại khay. Bạn giữ nguyên số lượt.'}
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
  tile.onpointercancel=()=>{origin=null};
  tile.onpointerup=e=>{
    if(!origin)return;
    const dx=e.clientX-origin[0],dy=e.clientY-origin[1];origin=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))<14)pick(i);
    else swap(i,i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):7*Math.sign(dy)));
  };
  $('tray').append(tile);
}
start(Math.max(0,Math.min(4,parseInt(saved(progressKey,0),10)||0)));
