const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(__dirname+'/index.html').href;
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage({viewport:{width:360,height:800}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{let state=423;Math.random=()=>((state=(1664525*state+1013904223)>>>0)/4294967296);window.played=[];document.addEventListener('playing',e=>window.played.push(e.target.currentSrc),true);const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.addEventListener('playing',()=>window.played.push(this.currentSrc),{once:true});return play.call(this)}});
 for(let n=1;n<=13;n++){
  await page.goto(url+'?level='+n);
  for(let attempt=0;attempt<6;attempt++){
   while(await page.evaluate(()=>!finished)){
    const pair=await page.evaluate(()=>{let best=-1,pair;for(let i=0;i<49;i++)for(const j of [i+1,i+7]){
     if(!HelmetRules.adjacent(i,j))continue;const c=HelmetRules.swapped(board,i,j),h=HelmetRules.matches(c);if(!h.length)continue;
     const score=h.reduce((s,k)=>s+1+8*Number(order.goals.some(([id,target])=>slots[c[k]]===id&&counts[id]<target)),0);
     if(score>best){best=score;pair=[i,j]}
    }return pair});
    assert.ok(pair);await page.evaluate(([a,b])=>swap(a,b),pair);
   }
   if(await page.locator('#result').textContent()!=='Hết lượt')break;
   assert.ok(attempt<5);await page.getByText('Chơi lại',{exact:true}).click();
  }
  if(await page.getByText('Bỏ qua',{exact:true}).count())await page.getByText('Bỏ qua',{exact:true}).click();
  assert.equal(await page.locator('#result').textContent(),'Giao đủ đơn');console.log('won',n);
 }
 for(const [lang,key] of [['zh-CN','zh'],['en-US','en']]){
  await page.goto(url+'?level=6');await page.locator('#voice').selectOption(lang);
  const a=await page.locator('.tile').nth(23).boundingBox(),b=await page.locator('.tile').nth(24).boundingBox();
  await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('#goals').textContent.includes('3/6'));
  await page.waitForFunction(k=>window.played.some(x=>x.endsWith('SBC251441004001001-'+k+'.wav')),key);
  assert.equal(await page.locator('#moves').innerText(),'13');console.log('swipe and audible clip',lang);
 }
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
