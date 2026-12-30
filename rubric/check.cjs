'use strict';
// Node standard library. Compares the runtime with the separately drawn press proofs.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const {read, layout}=require(path.join(root,'reference','circulation.js'));
const parse=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8').replace(/^\uFEFF/,''));
const data=parse('inputs/register.json');
const embedded=fs.readFileSync(path.join(root,'reference','desk-data.js'),'utf8').trim();
const sample=JSON.parse(embedded.replace(/^const DESK_DATA =\s*/,'').replace(/;$/,''));
assert.deepEqual(sample,data,'Embedded register should match input');
const control=parse('inputs/proofs/coordinates.json');
let channels=0,nodes=0,max=0,comparisons=0,matrices=0;
function near(x,y){
  assert.ok(Number.isFinite(x)&&Number.isFinite(y));
  const diff=Math.abs(x-y);
  max=Math.max(max,diff);
  assert.ok(diff<=1e-7,x+' vs '+y);
  comparisons++;
}
const widths=[288,343,358,382,512,679,680,742,901,1024,1120];
for(const [code,gold] of Object.entries(control)){
  const stats=read(sample,gold.month,gold.cross);
  assert.equal(stats.total,gold.total);
  assert.equal(stats.pending,gold.pending);
  assert.equal(stats.returned,gold.returned);
  assert.deepEqual(stats.order,gold.order);
  assert.deepEqual(stats.matrix,gold.matrix);
  matrices+=Object.keys(stats.matrix).length;
  const rev=read({...sample,rows:sample.rows.slice().reverse()},gold.month,gold.cross);
  assert.deepEqual(rev,stats);
  for(const width of widths){
    const frame=layout(stats,width);
    assert.equal(frame.x1,width<680?65:148);
    assert.equal(frame.x2,width-frame.x1);
    const ends={};
    for(const [key,[n,y,h]] of Object.entries(gold.nodes)){
      const actual=frame.nodes[key];
      assert.equal(n,actual.count);
      near(actual.y,y);near(actual.h,h);
      ends[key]=actual.y;
      nodes++;
    }
    assert.deepEqual(Object.keys(frame.channels),Object.keys(gold.channels));
    for(const [key,[n,a,b,h]] of Object.entries(gold.channels)){
      const actual=frame.channels[key];
      assert.equal(n,actual.count);
      near(actual.a,a);near(actual.b,b);near(actual.h,h);
      near(actual.h*stats.total,n*308);
      const L='L'+key[0],R='R'+key[1];
      near(actual.a,ends[L]);near(actual.b,ends[R]);ends[L]+=h;ends[R]+=h;
      const p=actual.d.split(' ').filter(x=>!/[MCLZ]/.test(x)).map(Number);
      assert.equal(p.length,16);
      const bend=(frame.x2-frame.x1)*0.43;
      [frame.x1,a,frame.x1+bend,a,frame.x2-bend,b,frame.x2,b,frame.x2,b+h,frame.x2-bend,b+h,
        frame.x1+bend,a+h,frame.x1,a+h].forEach((v,i)=>near(p[i],v));
      channels++;
    }
    for(const [k,v] of Object.entries(frame.nodes))near(ends[k],v.y+v.h);
  }
}
// Unseen conditions. A superseding row changes month, source, target and amount at once.
const shifted=structuredClone(data);
const seed=shifted.rows.find(r=>r[6]==='in'&&r[2]==='10'&&r[3]==='A'&&r[4]==='C'&&r[1]===1);
assert(seed);
const orig=read(shifted,'10',true);
shifted.rows.unshift([seed[0],99,'09','D','F',13,'in']);
const sep=read(shifted,'09',true),oct=read(shifted,'10',true);
assert.equal(sep.matrix.DF,13);assert.equal(sep.total,2143);
const hit=read(data,'10',true).matrix.AC;
assert.equal(oct.total,orig.total-hit);
assert.equal(oct.matrix.AC,0);
assert.equal(orig.matrix.AC,446);
const empty=read({...data,rows:[]},'10',false);
const blank=layout(empty,288);
assert.equal(Object.keys(blank.channels).length,0);near(blank.nodes.RF.y,496);
assert.equal(empty.total,0);
console.log(JSON.stringify({matrixCells:matrices,layoutCount:widths.length*4,nodes,channels,comparisons,
 maxAbsError:max,reversal:true,monthChange:true,empty:true},null,2));
