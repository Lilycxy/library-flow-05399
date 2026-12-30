'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
const url=p=>pathToFileURL(path.join(base,p)).href;
const output=path.resolve(process.argv[2]||path.join(base,'check-results'));
const out=n=>path.join(output,n);
fs.mkdirSync(output,{recursive:true});
const golden=JSON.parse(fs.readFileSync(path.join(base,'inputs/proofs/coordinates.json'),'utf8'));
const tick=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function dimensions(p,width){
 await p.setViewportSize({width,height:970});
 await p.evaluate(()=>document.fonts.ready);
 await tick(p);
}
async function check(){
 const browser=await chromium.launch({headless:true,...(process.env.PROOF_BROWSER?{channel:process.env.PROOF_BROWSER}:{})});
 const findings={browser:browser.version(),widths:[],pairs:[],errors:[],external:[]};
 try{
  const ctx=await browser.newContext({offline:true,reducedMotion:'reduce',deviceScaleFactor:1,locale:'zh-CN'});
  ctx.on('request',req=>{if(!req.url().startsWith('file:'))findings.external.push('unexpected connection')});
  const p=await ctx.newPage(), proof=await ctx.newPage();
  for(const el of [p,proof])el.on('pageerror',err=>findings.errors.push(err.name));
  await p.goto(url('reference/index.html'));
  await p.mouse.move(1,1);
  const flow=p.locator('#flow');
  const text=s=>p.locator(s).innerText();
  const press=async (g,v)=>{const item=p.locator('#'+g+' [data-value="'+v+'"]');await item.click();assert.equal(await item.getAttribute('aria-pressed'),'true')};
  const key=k=>p.locator('#flow [data-key="'+k+'"]');
  for(const w of [1440,390]){
    await dimensions(p,w);
    const cw=w===1440?1120:358;
    for(const m of ['10','09'])for(const subset of ['other','all']){
      await press('month',m);await press('range',subset);await p.mouse.move(1,1);await tick(p);
      const code=m+'-'+subset,tag=code+'-'+cw;
      const g=golden[code];
      const top=await text('#total');
      assert.equal(top,g.total.toLocaleString('en-US'));
      assert.match(await text('#exclude'),new RegExp(String(g.pending)));
      assert.equal(await p.locator('#flow path[data-key]').count(),Object.keys(g.channels).length);
      assert.equal(await p.locator('#flow g[data-key]').count(),12);
      assert.equal(await p.locator('#flow .fade').count(),0);
      const table=await p.locator('#matrix tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells).slice(1,-1).map(c=>Number(c.textContent.replaceAll(',',''))||0)));
      assert.deepEqual(table,g.order[0].map(a=>g.order[1].map(b=>g.matrix[a+b])));
      if(code==='10-other')await p.screenshot({path:out('page-'+w+'.png'),fullPage:true});
      const rect=await flow.boundingBox();
      assert.ok(Math.abs(rect.height-520)<0.01 && Math.abs(rect.width-cw)<0.01,JSON.stringify(rect));
      assert.ok(rect.y>=0&&rect.y+520<=970);
      // Fractional CSS origins make locator.screenshot round outward to 521 pixels.
      // Fix the same viewport raster grid for every subject without scaling the SVG.
      const clip={x:Math.round(rect.x),y:Math.round(rect.y),width:cw,height:520};
      await p.screenshot({clip,path:out(tag+'-actual.png')});
      await dimensions(proof,cw);
      await proof.goto(url('inputs/proofs/'+tag+'.svg'));
      await proof.evaluate(()=>document.fonts.ready);
      await proof.locator('svg').screenshot({path:out(tag+'-target.png')});
      findings.pairs.push({tag,rect,clip,books:g.total,visibleBands:Object.keys(g.channels).length});
    }
  }
  await press('month','10');await press('range','other');
  await dimensions(p,1440);
  await key('LA').click();
  assert.match(await text('#detail'),/726.*3.*24\.8%/);
  assert.equal(await p.locator('path.hot').count(),3);
  await key('RC').hover();
  assert.match(await text('#detail'),/晴川借出/);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#flow .fade').count(),0);
  await key('RC').hover({position:{x:8,y:12}});
  await key('LA').hover();await key('RC').hover();
  assert.match(await text('#detail'),/海棠归还 626/);
  await p.mouse.move(1,1);
  await key('AC').focus();
  await p.keyboard.press('Enter');
  assert.match(await text('#detail'),/晴川.*海棠.*446.*61\.4%.*71\.2%/);
  assert.equal(await p.locator('path.hot').count(),1);
  await p.screenshot({path:out('focus-route.png'),fullPage:true});
  await p.keyboard.press('Space');
  assert.equal(await key('AC').getAttribute('aria-pressed'),'false');
  await p.locator('summary').click();
  await p.locator('#matrix button[data-key="BF"]').click();
  assert.match(await text('#detail'),/白榆.*云汀.*156/);
  assert.equal(await key('BF').getAttribute('aria-pressed'),'true');
  for(const width of [320,360,375,390,414,600,680,681,743,744,768,940,941,1024,1280,1440,1920]){
    await dimensions(p,width);
    const v=await p.evaluate(()=>{
      const el=document.getElementById('flow'), box=el.getBoundingClientRect();
      const labels=Array.from(el.querySelectorAll('g text')).map(n=>n.getBoundingClientRect());
      return {scroll:document.documentElement.scrollWidth-window.innerWidth,svg:box.width,
        overflow:labels.some(t=>t.left<box.left-1.5||t.right>box.right+1.5||t.top<box.top-1||t.bottom>box.bottom+1),
        overlap:labels.some((a,i)=>labels.slice(0,i).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)),
        selected:el.querySelector('[aria-pressed=true]')?.dataset.key};
    });
    assert.ok(v.scroll<=0&&!v.overflow&&!v.overlap,JSON.stringify({width,...v}));
    assert.equal(v.selected,'BF');
    findings.widths.push([width,v.svg]);
  }
  await press('month','09');
  assert.equal(await p.locator('#flow .hot').count(),0);
  await key('RF').click();
  assert.match(await text('#detail'),/云汀归还 0.*没有相关记录/);
  assert.equal(await p.locator('path.hot').count(),0);
  await p.locator('#clear').click();assert.ok(await p.locator('#clear').isDisabled());
  const touch=await browser.newPage({viewport:{width:390,height:844},offline:true,hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'zh-CN'});
  touch.on('pageerror',e=>findings.errors.push(e.name));
  touch.on('request',r=>{if(!r.url().startsWith('file:'))findings.external.push('unexpected connection')});
  await touch.goto(url('reference/index.html'));
  await touch.locator('#flow g[data-key="LA"]').tap();
  assert.equal(await touch.locator('#freeze').innerText(),'已固定');
  await touch.locator('#clear').tap();
  assert.equal(await touch.locator('#freeze').innerText(),'全馆');
  assert.deepEqual(findings.errors,[]);assert.deepEqual(findings.external,[]);
  findings.pointer=true;findings.keyboard=true;findings.touch=true;findings.grid=true;findings.emptyTarget=true;
  fs.writeFileSync(out('browser.json'),JSON.stringify(findings,null,2)+'\n');
  console.log('Pass',findings.browser,findings.widths.length,'widths,',findings.pairs.length,'pairs');
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
