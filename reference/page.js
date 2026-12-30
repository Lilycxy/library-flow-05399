'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const graph=$('flow');
  const {read,layout,fmt}=Circulation;
  const state={month:'10',cross:true,locked:'',hover:'',stats:null};
  let lastWidth=0;
  function svg(tag,attrs,text){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));
    if(text!==undefined)el.textContent=text;
    return el;
  }
  function label(x,y,anchor,size,text,weight=400,fill='#172f2c'){
    return svg('text',{x,y,'text-anchor':anchor,'font-size':size,'font-weight':weight,fill},text);
  }
  function name(id){return state.stats.tags[id].name}
  function connected(k,chosen){
    if(!chosen||k===chosen)return true;
    const [a,b]=k,[c,d]=chosen;
    const first=a==='L'||a==='R', next=c==='L'||c==='R';
    if(first&&next) {
      if(a===c)return false;
      return Boolean(state.stats.matrix[a==='L'?b+d:d+b]);
    }
    if(first) return a==='L'?b===c:b===d;
    if(next) return c==='L'?d===a:d===b;
    return false;
  }
  function toggle(key){
    state.locked=key===state.locked?'':key;
    state.hover='';
    refresh();
  }
  function chip(el,key,desc){
    el.setAttribute('role','button');
    el.setAttribute('aria-label',desc);
    el.setAttribute('tabindex',0);
    el.setAttribute('data-key',key);
    el.addEventListener('pointerenter',e=>{
      if(e.pointerType==='mouse'&&!state.locked){state.hover=key;refresh()}
    });
    el.addEventListener('pointerleave',()=>{if(state.hover===key){state.hover='';refresh()}});
    el.addEventListener('click',()=>toggle(key));
    el.addEventListener('keydown',ev=>{
      if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();if(!ev.repeat)toggle(key)}
    });
  }
  function percent(a,b){
    if(b===0)return '—';
    const tenths=Math.round(a*1000/b);
    return Math.floor(tenths/10)+'.'+tenths%10+'%';
  }
  function renderChart(){
    const w=Math.round(graph.getBoundingClientRect().width);
    if(!w)return;
    const focusKey=graph.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const s=state.stats;
    const frame=layout(s,w);
    lastWidth=w;
    const {nodes,channels,block,compact,x1,x2}=frame;
    graph.replaceChildren();
    graph.setAttribute('viewBox','0 0 '+w+' 520');
    graph.append(svg('rect',{width:w,height:520,fill:'#faf9f4'}),
      label(0,19,'start',13,'借出馆',700,'#526663'),label(w,19,'end',13,'归还馆',700,'#526663'),
      svg('path',{d:'M'+x1+' 14H'+x2+'m-6 -4 6 4-6 4',fill:'none',stroke:'#a7b5ac','stroke-width':1.2}));
    for(const [pair,band] of Object.entries(channels)){
      const path=svg('path',{d:band.d,fill:s.tags[pair[0]].ink,'fill-opacity':.54,stroke:'#faf9f4','stroke-width':.85});
      chip(path,pair,name(pair[0])+'借出，'+name(pair[1])+'归还，'+fmt(band.count)+'册');
      graph.append(path);
    }
    for(const [key,node] of Object.entries(nodes)){
      const left=node.side==='L',y=node.center;
      const g=svg('g',{});
      const h=Math.max(28,node.h);
      g.append(svg('rect',{x:left?0:x2,y:y-h/2,width:x1,height:h,fill:'transparent'}),
        svg('rect',{x:node.x,y:node.count?node.y:node.y-1,width:block,height:node.count?node.h:2,
          fill:node.count?s.tags[node.id].ink:'#96a69d'}));
      if(compact){
        const align=left?'end':'start',pos=left?x1-block-9:x2+block+9;
        g.append(label(pos,y-2,align,14,name(node.id),700),label(pos,y+13,align,12,fmt(node.count),400,'#526663'));
      }else{
        g.append(label(left?0:x2+block+16,y+6,'start',17,name(node.id),700),
          label(left?x1-block-16:w,y+5,'end',16,fmt(node.count),400,'#526663'));
      }
      chip(g,key,name(node.id)+(left?'借出':'归还')+fmt(node.count)+'册');
      graph.append(g);
    }
    if(!s.total)graph.append(label(w/2,271,'middle',14,'暂无记录',700));
    refresh();
    if(focusKey)graph.querySelector('[data-key="'+focusKey+'"]')?.focus({preventScroll:true});
  }
  function refresh(){
    const s=state.stats;
    const chosen=state.locked||state.hover;
    for(const el of graph.querySelectorAll('[data-key]')){
      const k=el.dataset.key;
      el.classList.toggle('fade',!connected(k,chosen));
      el.classList.toggle('hot',!!chosen&&connected(k,chosen));
      el.setAttribute('aria-pressed',k===state.locked?'true':'false');
    }
    for(const el of $('matrix').querySelectorAll('button')){
      el.setAttribute('aria-pressed',el.dataset.key===state.locked?'true':'false');
    }
    $('clear').disabled=!state.locked;
    $('freeze').textContent=state.locked?'已固定':chosen?'查看中':'全馆';
    const [a,b]=chosen;
    let title='', body='';
    if(!chosen){
      const best=Object.keys(s.matrix).filter(k=>s.matrix[k]).sort((j,k)=>s.matrix[k]-s.matrix[j]||j.localeCompare(k,'en'))[0];
      if(best){
        title=name(best[0])+' → '+name(best[1]);
        body='　'+fmt(s.matrix[best])+' 册，流量居首，占所示册数的 '+percent(s.matrix[best],s.total)+'。';
      }else title='当前没有符合条件的归还记录。';
    }else if(a==='L'||a==='R'){
      const n=(a==='L'?s.left:s.right)[b];
      title=name(b)+(a==='L'?'借出':'归还')+' '+fmt(n)+' 册';
      const links=Object.keys(s.matrix).filter(k=>s.matrix[k]&&k[a==='L'?0:1]===b).length;
      body=n?'　涉及 '+links+' 个'+(a==='L'?'归还':'借出')+'馆，占所示册数的 '+percent(n,s.total)+'。':'　当前范围内没有相关记录。';
    }else{
      const n=s.matrix[chosen];
      title=name(a)+' → '+name(b)+'　'+fmt(n)+' 册';
      body='　占'+name(a)+'借出量的 '+percent(n,s.left[a])+'，占'+name(b)+'归还量的 '+percent(n,s.right[b])+'。';
    }
    const strong=document.createElement('b');strong.textContent=title;
    $('detail').replaceChildren(strong,document.createTextNode(body));
  }
  function fillTable(){
    const s=state.stats, table=$('matrix');
    table.replaceChildren();
    function cell(row,str,th=false,scope='row'){
      const e=document.createElement(th?'th':'td');if(th)e.scope=scope;
      if(typeof str==='string')e.textContent=str;else e.append(str);row.append(e);
    }
    const top=table.createTHead().insertRow();
    ['借出 ↓ / 归还 →',...s.order[1].map(name),'借出合计'].forEach(t=>cell(top,t,true,'col'));
    const tbody=table.createTBody();
    for(const a of s.order[0]){
      const row=tbody.insertRow();cell(row,name(a),true);
      for(const b of s.order[1]){
        const n=s.matrix[a+b];
        if(!n){cell(row,'—'); continue}
        const button=document.createElement('button');button.type='button';button.dataset.key=a+b;
        button.textContent=fmt(n);
        button.setAttribute('aria-label',name(a)+'至'+name(b)+'，'+fmt(n)+'册');
        button.addEventListener('click',()=>toggle(a+b));
        cell(row,button);
      }
      cell(row,fmt(s.left[a]));
    }
    const foot=table.createTFoot().insertRow();
    cell(foot,'归还合计',true);
    for(const b of s.order[1])cell(foot,fmt(s.right[b]));
    cell(foot,fmt(s.total));
  }
  function paint(){
    state.locked=state.hover='';
    const s=state.stats=read(DESK_DATA,state.month,state.cross);
    for(const group of ['month','range']){
      const value=group==='month'?state.month:state.cross?'other':'all';
      for(const el of $(group).querySelectorAll('button'))el.setAttribute('aria-pressed',String(value===el.dataset.value));
    }
    $('period').textContent=DESK_DATA.edition+'.'+state.month;
    const share=document.createElement('b');share.textContent=percent(s.others,s.returned);
    if(s.returned)$('intro').replaceChildren(Number(state.month)+' 月共还书 '+fmt(s.returned)+' 册，跨馆占 ',share,'。');
    else $('intro').textContent=Number(state.month)+' 月暂无归还记录。';
    $('total').textContent=fmt(s.total);
    $('type').textContent=state.cross?'册跨馆归还':'册已归还';
    $('exclude').textContent=fmt(s.pending)+' 册未归还，已从流量中排除。';
    fillTable();
    renderChart();
  }
  for(const group of ['month','range'])for(const btn of $(group).querySelectorAll('button')){
    btn.addEventListener('click',()=>{
      if(btn.getAttribute('aria-pressed')==='true')return;
      if(group==='month')state.month=btn.dataset.value;
      else state.cross=btn.dataset.value==='other';
      paint();
    });
  }
  function clear(){state.locked=state.hover='';refresh()}
  $('clear').addEventListener('click',clear);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()});
  paint();
  new ResizeObserver(()=>{if(lastWidth!==Math.round(graph.getBoundingClientRect().width))renderChart()}).observe(graph);
})();
