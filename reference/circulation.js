'use strict';
// The printed reference plates are never loaded by the application.
const Circulation = (() => {
  const fmt = n => n.toLocaleString('en-US');
  function read(data, month, cross) {
    const byId = new Map(data.branches.map(b=>[b.id,b]));
    const ids = [...byId.keys()].sort();
    if(ids.length !== 6 || ids.join('') !== 'ABCDEF') throw Error('需要 A 到 F 六馆');
    const active = new Map();
    for(const [batch,rev,period,from,to,n,kind] of data.rows) {
      if(!Number.isInteger(n)||n<0||n>9999||!byId.has(from)||
        !['in','void','open'].includes(kind)||(kind==='in'&&!byId.has(to))) throw Error('数据不完整');
      const current=active.get(batch);
      if(!current || current.rev<rev) active.set(batch,{rev,period,from,to,n,kind});
    }
    const sums=()=>Object.fromEntries(ids.map(k=>[k,0]));
    const left=sums(), right=sums(), matrix={};
    for(const a of ids)for(const b of ids)matrix[a+b]=0;
    let total=0, returned=0, pending=0, others=0;
    for(const item of active.values()){
      if(item.period!==month || item.kind==='void')continue;
      if(item.kind==='open'){pending+=item.n; continue}
      const {from,to,n}=item;
      returned+=n;
      if(from!==to)others+=n;
      if(cross && from===to)continue;
      left[from]+=n;
      right[to]+=n;
      matrix[from+to]+=n;
      total+=n;
    }
    const ranked=s=>[...ids].sort((a,b)=>s[b]-s[a]||a.charCodeAt(0)-b.charCodeAt(0));
    const order=[ranked(left),ranked(right)];
    const tags = Object.fromEntries(byId);
    return {ids,order,left,right,matrix,total,returned,pending,others,tags,month,cross};
  }

  function layout(stats,w) {
    const compact=w<680;
    const rail=compact ? 65 : 148;
    const block=compact ? 7 : 10;
    const x1=rail,x2=w-rail;
    const bend=(x2-x1)*0.43;
    const pitch=stats.total ? 28 : 448/5;
    const scale=stats.total ? (448-5*pitch)/stats.total : 0;
    const nodes={},channels={},cursor={};
    for(const [bank,side] of ['L','R'].entries()) {
      let y=48;
      for(const id of stats.order[bank]) {
        const key=side+id;
        const count=(bank===0 ? stats.left : stats.right)[id];
        const h=count*scale;
        nodes[key]={id,side,count,y,h,center:y+h/2,x:bank?x2:x1-block};
        cursor[key]=y;
        y+=h+pitch;
      }
    }
    for(const origin of stats.order[0]) {
      for(const end of stats.order[1]) {
        const k=origin+end, count=stats.matrix[k];
        if(!count)continue;
        const a=cursor['L'+origin], b=cursor['R'+end], h=count*scale;
        const d=['M',x1,a,'C',x1+bend,a,x2-bend,b,x2,b,'L',x2,b+h,
                 'C',x2-bend,b+h,x1+bend,a+h,x1,a+h,'Z'].join(' ');
        channels[k]={count,a,b,h,d};
        cursor['L'+origin]+=h;
        cursor['R'+end]+=h;
      }
    }
    return {compact,w,rail,block,x1,x2,nodes,channels};
  }
  return {read,layout,fmt};
})();
if(typeof module!=='undefined') module.exports=Circulation;
