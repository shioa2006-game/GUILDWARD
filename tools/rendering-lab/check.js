/* 表示時計を任意の位置へ動かす数値検査。実際のクリック試験はbrowser_check.py。 */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.S21=require('../../js/sim.js');
require('../../js/render.js');
require('../../assets/spritestack/gw30/catalog.js');
for (const name of ['space','playback','input']) require('../../js/rendering/'+name+'.js');
require('./scenes.js');
const S=S21, R=GWRender, lib=R.library(GW30);
const base=GWScenes.create('field').st;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' / '+b);
const rows=[[7,1,3,5],[0,2,4,6],[1,3,5,7],[2,4,6,0],[3,5,7,1],[4,6,0,2],[5,7,1,3],[6,0,2,4]];
for(let k=0;k<8;k++) {
  const cam=R.camera(base,k);
  S.DIRS.forEach(([dx,dy],f)=>assert.equal(R.imageRow(k,R.direction(dx,dy)),rows[k][f]));
  for (let y=0;y<base.H;y++) for(let x=0;x<base.W;x++) {
    const sf=S.surface(base,x,y),z=sf.void?0:sf.z;
    const p=R.project(cam,x,y,z);
    const back=R.inverse(cam,...p,z);near(back[0],x);near(back[1],y);
    if (k%2===0) {
      R21.rot=k/2;
      const old=R21.rawProj(base,x,y,z),mid=R21.rawProj(base,cam.cx,cam.cy,0);
      near(old[0]-mid[0]+cam.tx,p[0]);near(old[1]-mid[1]+cam.ty,p[1]);
    }
    const poly=R.tile(cam,x,y,z);
    assert(R.contains(poly,...p));
    for(const [px,py] of poly) assert(px>=0 && px<640 && py>=0 && py<360);
    for(const kind of ['riko','gard','tobi','wolf']) {
      for(const motion of ['idle','walk','attack','breathe']) {
        const a=lib.clip(kind,motion).anchor;
        for (let i=0;i<2;i++) assert(Math.abs(Math.round(p[i]-a[i])+a[i]-p[i])<=.5);
      }
    }
  }
}
for (const zoom of [.5,.75,1,1.25,1.5,1.75,2]) for (let k=0;k<8;k++) {
  const cam=R.camera(base,k,301.4,199.7,zoom);
  for (let y=0;y<base.H;y++) for (let x=0;x<base.W;x++) {
    const z=S.surface(base,x,y).z || 0;
    const p=R.project(cam,x,y,z),back=R.inverse(cam,...p,z);
    near(back[0],x);near(back[1],y);
    near(R.project(cam,x,y,z+1)[1],p[1]-8*zoom);
    const here=R.tile(cam,x,y,z), right=R.tile(cam,x+1,y,z), below=R.tile(cam,x,y+1,z);
    assert.deepEqual([here[1],here[2]],[right[0],right[3]]);
    assert.deepEqual([here[2],here[3]],[below[1],below[0]]);
  }
}
function execute(key,variant,intent,phase=false) {
  const {st,hero}=GWScenes.create(key,variant), before=S.clone(st);
  let ev;
  if (phase) ev=S.endPlayerPhase(st);
  else {
    const p=S.plan(st,hero,intent);assert(p.ok,p.why);
    const pv=S.preview(st,p);ev=S.apply(st,p);assert.deepEqual(S.clone(st),pv.state);
  }
  const seq=R.timeline(before,st,ev,lib), bytes=JSON.stringify(st);
  const sample=t=>R.sample(st,seq,t,t,1,lib);
  for(const t of [...seq.marks,seq.end,0,seq.end]) sample(t);
  assert.equal(JSON.stringify(st),bytes,'サンプル・スキップ・逆シークでsimを変更した');
  return {st,before,seq,sample,hero};
}
for (const [x,y,z] of [[2,2,1],[3,2,2],[2,1,1],[3,1,2],[4,1,3]]) {
  const {st,seq,sample}=execute('field',0,{k:'move',x,y});
  assert.equal(S.surface(st,x,y).z,z);
  const path=seq.tracks.find(t=>t.id==='riko');
  assert.deepEqual(path.path.at(-1),[x,y,z]);
  for(let i=1;i<path.path.length;i++) {
    const [a,b]=path.path.slice(i-1,i+1);near(Math.hypot(a[0]-b[0],a[1]-b[1]),1);
    const walk=sample((i-.5)*path.step).byId.riko;assert.equal(walk.motion,'walk');
    near(walk.x,(a[0]+b[0])/2);near(walk.z,(a[2]+b[2])/2);
  }
  assert.equal(sample(seq.end).byId.riko.motion,'breathe');
}
const results=[];
for(const key of ['shoot','blast']) for(let v=0;v<GWScenes.cases[key][3].length;v++) {
  const {st}=GWScenes.create(key,v),enemy=S.unitById(st,'e1');
  const intent=key==='shoot'?{k:'shoot',ref:{u:'e1'}}:{k:'blast',x:enemy.x,y:enemy.y};
  const {seq,sample,hero}=execute(key,v,intent);
  const attack=seq.tracks.find(t=>t.type==='attack');
  const bullet=seq.tracks.find(t=>t.type==='arrow'||t.type==='bomb');
  const hit=seq.tracks.find(t=>t.type==='dmg');
  near(bullet.start,attack.start+attack.marker.handoff_time_ms);near(hit.start,bullet.end);
  const t=attack.start+attack.marker.time_ms, baked=sample(t);
  assert.equal(R.frameAt(attack.clip,baked.byId[hero].ms),attack.marker.frame);
  assert(!baked.fx.some(f=>f.type===bullet.type));
  const first=sample(bullet.start).fx.filter(f=>f.type===bullet.type);
  if(bullet.passed) {assert.equal(first.length,0);assert(key==='shoot' && [0,6,7].includes(v));}
  else {
    const expect=R.modelPoint(attack.origin,attack.h,attack.marker.handoff_model_xyz);
    assert.equal(first.length,1);assert.deepEqual(first[0].pos,expect);
    const remaining=[];
    for(let t=bullet.start;t<bullet.end;t+=4) {
      const fx=sample(t).fx.filter(f=>f.type===bullet.type);assert.equal(fx.length,1);
      remaining.push(Math.hypot(fx[0].pos[0]-bullet.to[0],fx[0].pos[1]-bullet.to[1]));
    }
    for(let i=1;i<remaining.length;i++) assert(remaining[i]<=remaining[i-1]+1e-10);
  }
  assert.equal(sample(hit.start-.01).byId.e1.hp,enemy.hp);
  assert.equal(sample(hit.start).byId.e1.hp,hit.ev.hp);
  assert.equal(sample(seq.end).byId[hero].motion,'breathe');
  if(key==='blast' && v===4) assert(seq.tracks.some(t=>t.type==='path' && t.id==='e2' && t.path.at(-1)[2]<0));
  results.push([key,v,attack.origin.join(','),attack.to.join(','),bullet.passed?'即着弾':Math.round(bullet.end-bullet.start)+'ms',hit.ev.hp]);
}
for(let n=0;n<4;n++) {
  const {seq,st,sample}=execute('bridge',3-n,{k:'push',ref:{o:'p'},dir:0});
  const tr=seq.tracks.find(t=>t.type==='topple');
  const atk=seq.tracks.find(t=>t.type==='attack');near(tr.start,atk.start+540);near(tr.end-tr.start,600);
  assert.equal(tr.ev.beams.length,n);
  for (const t of seq.marks) {
    const v=sample(t);
    for (const b of v.st.objs.filter(o=>o.k==='beam')) assert(tr.ev.beams.some(q=>q.id===b.id));
    const p=v.byId.p;
    if (p.motion==='topple' && !p.gone) {
      const f=p.frame ?? R.frameAt(tr.clip,p.ms);
      assert(tr.clip.bounds_xyz_by_frame[f][1][1]<=7+n*14+.01);
    }
  }
  for(const b of tr.ev.beams) assert.equal(S.surface(st,b.x,b.y).z,1);
  if(n) assert(S.plan(st,'gard',{k:'move',x:4+n,y:5}).ok);
}
for(const [v,ref] of [[0,{o:'rock'}],[1,{o:'one'}],[2,{u:'e1'}],[4,{o:'rock'}],[5,{o:'rock'}]]) {
  const {st,seq,sample}=execute('push',v,{k:'push',ref,dir:0});
  const tr=seq.tracks.find(t=>t.type==='path' && !t.walk);assert(tr);
  if (v===0) {
    const hit=seq.tracks.find(t=>t.type==='dmg');
    const rock=sample(hit.start).byId.rock;
    assert.deepEqual([rock.x,rock.y,rock.z],[7,4,0]);
    assert.equal(rock.motion,'roll');assert.equal(st.units.find(e=>e.id==='e1').hp,0);
  }
  if (v===4) assert.equal(S.objById(st,'rock').x,5);
  if (v===5) assert(S.objById(st,'rock').gone);
}
const chest=execute('chest',0,{k:'move',x:2,y:6});
assert.equal(chest.st.coins,1);assert.equal(chest.sample(chest.seq.end).byId.ch.motion,'open');
S.apply(chest.st,S.plan(chest.st,'riko',{k:'move',x:2,y:6}));assert.equal(chest.st.coins,1);
const enemy=execute('wolf',0,null,true), bite=enemy.seq.tracks.find(t=>t.type==='attack');
near(enemy.seq.tracks.find(t=>t.type==='dmg').start,bite.start+330);
assert.equal(enemy.sample(bite.start+330).byId.riko.hp,4);
console.table(results);
console.log('32方向・704セル逆投影・接地・歩行・攻撃・梁0～3・転動・取得・敵手番 OK');
