const HelmetRules = (() => {
  const size = 7;
  function adjacent(a,b) {
    return a >= 0 && b >= 0 && a < 49 && b < 49 &&
      Math.abs(a % size - b % size) + Math.abs(Math.floor(a/size)-Math.floor(b/size)) === 1;
  }
  function matches(board) {
    const hits = new Set();
    for (let i=0; i<49; i++) {
      for (const step of [1,7]) {
        if (step === 1 ? i%7 > 4 : i >= 35) continue;
        if (board[i] === board[i+step] && board[i] === board[i+2*step]) {
          hits.add(i); hits.add(i+step); hits.add(i+2*step);
        }
      }
    }
    return [...hits];
  }
  function swapped(board,a,b) {
    const copy=board.slice();
    [copy[a],copy[b]]=[copy[b],copy[a]];
    return copy;
  }
  function possible(board) {
    for(let a=0;a<49;a++) for(const b of [a+1,a+7]) {
      if(adjacent(a,b) && matches(swapped(board,a,b)).length) return true;
    }
    return false;
  }
  function fresh(count,random=Math.random) {
    const board=[];
    for(let i=0;i<49;i++) {
      const allowed=Array.from({length:count},(_,n)=>n).filter(n=>
        !(i%7>=2 && board[i-1]===n && board[i-2]===n) &&
        !(i>=14 && board[i-7]===n && board[i-14]===n));
      board.push(allowed[Math.floor(random()*allowed.length)]);
    }
    return possible(board) ? board : fresh(count,random);
  }
  function fall(board,hits,draw,paths) {
    const removed=new Set(hits), next=board.slice();
    for(let col=0;col<7;col++) {
      let target=42+col;
      for(let i=target;i>=0;i-=7) if(!removed.has(i)){next[target]=board[i]; if(paths)paths.push({from:i,to:target}); target-=7;}
      for(;target>=0;target-=7) {next[target]=draw(); if(paths)paths.push({from:target-49,to:target});}
    }
    return next;
  }
  return {adjacent,matches,swapped,possible,fresh,fall};
})();