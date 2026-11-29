'use strict';
const Dispatch = (() => {
  const approved = helmetCatalog.map((m,i)=>i).filter(i=>!helmetCatalog[i].pendingReview);
  const templates = [
    ['Đơn đầu ca',12,[0,1,2,4],[6]], ['Đơn hai màu',15,[0,1,2,4],[5,5]],
    ['Ghép liên hoàn',15,[0,1,2,4,5],[0,0,8]], ['Đơn hỗn hợp',18,[0,1,2,4,5],[4,0,5,4]],
    ['Chốt ca',18,[0,1,2,4,5],[0,5,0,5,5]], ['Kiện hàng mới',14,[5,0,1,2],[6]],
    ['So hai mẫu',16,[18,6,14,2],[3,3]], ['Quét một hàng',16,[31,1,2,26],[8]],
    ['Đơn giao chéo',18,[37,6,1,14],[8]], ['Nghe tìm mũ',16,[14,4,0,6],[6]],
    ['Xếp đúng lô',18,[34,35,2,23],[6,6]], ['Chốt chuyến',20,[33,30,5,1,2],[5,5]]
  ];
  function history(){try{return JSON.parse(localStorage.getItem('eon_study_v1'))||{}}catch{return {}}}
  function entry(id){return history()[helmetCatalog[id].recordId]||{}}
  function record(id,delta){
    const data=history(), key=helmetCatalog[id].recordId;
    data[key]={...data[key],...delta};
    try{localStorage.setItem('eon_study_v1',JSON.stringify(data))}catch{}
  }
  function recall(id,skill,correct){
    const days=[1,3,7,14,30], previous=entry(id)[skill]?.step||0;
    record(id,{[skill]:{step:correct?Math.min(previous+1,5):0,due:Date.now()+86400000*(correct?days[Math.min(previous,4)]:1)}});
  }
  function order(n,forced){
    let row=templates[n];
    if(!row){
      const list=approved.slice().sort((a,b)=>(entry(a).seen||0)-(entry(b).seen||0));
      const first=forced??list[0];
      const due=id=>Math.min(...Object.values(entry(id)).filter(v=>v?.due).map(v=>v.due),Infinity);
      const rest=list.filter(id=>id!==first).sort((a,b)=>due(a)-due(b));
      row=['Đơn luyện '+(n-11),18,[first,...rest.slice(0,4)],[6,3]];
    }
    const [title,moves,slots,amounts]=row;
    return {title,moves,slots,goals:amounts.flatMap((v,i)=>v?[[slots[i],v]]:[])};
  }
  return {order,record,recall,approved};
})();

function specialWave(board,hits,marks,preferred,allowCrates){
  const removed=new Set(hits),placements=new Map();
  const lines=[];
  for(const step of [1,7])for(const i of hits){
    if((step===7||i%7!==0)&&board[i-step]===board[i])continue;
    const line=[i];
    for(let j=i+step;j<49&&(step===7||j%7!==0)&&board[j]===board[i];j+=step)line.push(j);
    if(line.length>=3)lines.push({line,step});
  }
  const consumed=new Set();
  for(const group of lines){
    if(consumed.has(group))continue;
    const cells=new Set(group.line);consumed.add(group);
    let crossed=false, expanded=true;
    while(expanded){expanded=false;for(const other of lines){
      if(consumed.has(other)||!other.line.some(i=>cells.has(i)))continue;
      consumed.add(other);other.line.forEach(i=>cells.add(i));crossed=true;expanded=true;
    }}
    const kind=crossed&&allowCrates?'crate':group.line.length>=4?(group.step===1?'row':'column'):null;
    if(kind){
      const anchor=[...preferred,...cells].find(i=>cells.has(i)&&!marks.has(i));
      if(anchor!==undefined)placements.set(anchor,kind);
    }
  }
  for(const i of removed){
    const kind=marks.get(i);if(!kind)continue;
    for(let j=0;j<49;j++){
      const dx=Math.abs(j%7-i%7),dy=Math.abs(Math.floor(j/7)-Math.floor(i/7));
      if((kind==='row'&&!dy)||(kind==='column'&&!dx)||(kind==='crate'&&Math.max(dx,dy)<=1))removed.add(j);
    }
  }
  for(const [i,kind] of placements){removed.delete(i);marks.set(i,kind)}
  const after=new Map();
  for(let x=0;x<7;x++){let target=42+x;for(let i=target;i>=0;i-=7){
    if(removed.has(i))continue;
    if(marks.has(i))after.set(target,marks.get(i));target-=7;
  }}
  return {removed:[...removed],after,placements};
}
