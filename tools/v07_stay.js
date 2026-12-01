// m13 の実地図。最終盤に、上段の岩人形一体と、坂で倒れた岩人形の氷塊が残った状態。
function blockedRamps(S, st) {
  const enemies = S.enemies(st);
  const last = enemies.filter(e => e.k === 'icegolem').sort((a,b)=>a.y-b.y)[0];
  for (const e of enemies) if (e !== last) {e.ko=true; e.gone=true;}
  for (const [id,x] of [['west',2],['east',10]]) {
    st.objs.push({id,k:'iceblock',x,y:10,z:st.h[S.idx(st,x,10)],golem:true});
  }
  st.up.hook=true; st.up.rope2=true;
  for (const [i,h] of S.heroes(st).entries()) {
    h.x=10-i; h.y=12; h.z=S.standZ(st,h.x,h.y,h);
  }
  S.startCombat(st,1,[]);
  return last.id;
}
if(typeof module!=='undefined') module.exports=blockedRamps;
if(typeof module!=='undefined' && require.main===module) {
  const S=require('../js/sim.js'); globalThis.S21=S; require('../js/data.js');
  const st=S.create(D21.MAPS.m13,{party:['riko','gard','sena'],up:{rope2:true,hook:true},hpb:5});
  const last=blockedRamps(S,st);
  for(let i=0;i<4;i++){
    const pred=S.intents(st).find(v=>v.id===last);
    if(!pred?.staying) throw Error('待機予告 '+JSON.stringify(pred));
    S.endPlayerPhase(st);
  }
  const golem=S.unitById(st,last);
  if(golem.ko||golem.stuck)throw Error('氷塊で離脱');
  const dir=[0,1,2,3].find(dir=>S.plan(st,'riko',{k:'pull',ref:{o:'east'},dir}).ok);
  if(dir===undefined)throw Error('東の氷塊を引けない');
  S.apply(st,S.plan(st,'riko',{k:'pull',ref:{o:'east'},dir}));
  const o=S.objById(st,'east');
  if(o.x===10&&o.y===10)throw Error('坂がまだ塞がっている');
  console.log('残敵',last,'東の氷塊を引く',dir,'→',o.x,o.y);
  const plan=require('./v07_routes.js').battlePlan(st);
  for(const turn of plan){
    for(const {hero,intent} of turn){const p=S.plan(st,hero,intent);if(!p.ok)throw Error(p.why);S.apply(st,p);}
    if(st.mode==='combat')S.endPlayerPhase(st);
  }
  if(!st.flags.cleared||!st.stats.foeKo.some(k=>k.k==='icegolem'))throw Error('撃破未了 '+JSON.stringify(st.stats.foeKo));
  console.log('待機4手番、東の坂を開け、残った氷の岩人形を撃破。', st.stats.foeKo);
}
