// 段階8。予測で盤面を変えず、確定・保存を通っても同じ数値を使うことを確かめる。
// v0.10：期待値を、正式なバランス（S.OFFICIAL_MODEL＝V10）の数値に合わせた。v0.7 の三つのモデル（R・Rn・R7）での期待値は、v0.9.1 までの版に残る。
'use strict';
module.exports = function (S, D, ok) {
  const C = globalThis.C21;
  for (const model of Object.keys(S.MODELS)) {
    for (const [id, small, full] of [['m10',13,16], ['m12',10,13], ['m13',12,14]]) {
      const def = D.MAPS[id], st = S.create(def,{model});
      const count = S.enemies(st).length + (st.hidden || []).length + st.waves.reduce((n,w)=>n+w.units.length,0);
      ok(count === full && small < full, model+' '+id+' 初期＋波 '+count);
      ok(st.waves.every((w,i)=>w.units.length===def.waves[i].units.length), id+' 各波の内訳');
    }
    const boss = S.create(D.MAPS.m14,{model});
    ok(boss.waves.every(w=>w.units.every(e=>e.hp===undefined)) && S.MODELS[model]===S.BAL, model+' 大猪の取り巻きに、体力の例外を書かない');
    function probe(kind, hero, action, up, expected, high=false) {
      const st = S.create({id:'probe',W:7,H:3,hmap:['2222222',(high?'4':'2')+'222222','2222222'],
        start:[[0,1],[1,0],[1,2]],enemies:[{k:kind,x:3,y:1}],objective:{k:'kill'}},
        {party:['riko','gard','sena'],up,model});
      S.startCombat(st,1,[]);
      if (high) S.unitById(st,'riko').fixed=true;
      const p=S.plan(st,hero,{k:action,ref:{u:'e1'},dir:0});
      const label=[model,kind,hero,action,JSON.stringify(up),high].join(' ');
      ok(p.ok,label+' 計画 '+p.why);
      if(!p.ok) return;
      const original=JSON.stringify(st), predicted=S.preview(st,p);
      ok(JSON.stringify(st)===original,label+' 予測は可逆');
      S.apply(st,p);
      ok(predicted.dmg.e1===expected,label+' 傷 '+predicted.dmg.e1+' / '+expected);
      ok(JSON.stringify(st)===JSON.stringify(predicted.state),label+' 実行した盤面');
    }
    for(const k of ['wolf','snowgob']) {
      ok(S.ENEMY[k].hp===(k==='wolf'?5:4),k+' 体力'+S.ENEMY[k].hp);
      probe(k,'riko','shoot',{bow:true,bow2:true},3);
      probe(k,'riko','shoot',{bow:true},4,true);
      probe(k,'gard','push',{},model==='R7'?2:1);
      probe(k,'gard','push',{gauntlet:true,gauntlet2:true},model==='R7'?3:2);
      probe(k,'sena','freeze',{},model==='R7'?2:1);
    }
    probe('icegolem','riko','shoot',{bow:true,bow2:true},4);
    for (const [slot,last,merit,rank] of [['A',8,15,5],['B',11,24,6],['C',12,27,6]]) for(const gear of ['first','standard']) {
      const p=C.evaluationProfile(slot,model,gear), label=[slot,model,gear].join(' ');
      ok(Object.keys(p.done).length===last && p.merit===merit && p.rank===rank,label+' 達成・功績・ランク');
      ok(p.coins===400 && !Object.keys(p.stamps).length && !Object.values(p.equip).some(Boolean),label+' 財布・印・お守り');
      ok(['hook','rope2','bow','gauntlet','staff','bigbomb'].every(k=>p.up[k]),label+' 共通装備');
      const expected = ['rope2','hook','bow','gauntlet','staff','bigbomb'];
      if(gear==='standard'){expected.push('fan'); if(last>=11)expected.push('staff2','gauntlet2','setbomb'); if(last>=12)expected.push('bow2');}
      ok(Object.keys(p.up).filter(k=>p.up[k]).sort().join()===expected.sort().join(),label+' 購入済み全道具');
      ok(p.roster.length===4 && p.charms.length===(last===8?2:last===11?3:4),label+' 仲間とお守り');
    }
  }
  for(const [id,previous] of [['m7',1],['m8',1],['m10',1],['m12',2],['m13',2],['m14',1]]) {
    const p=C.evaluationProfile('C',S.OFFICIAL_MODEL,'standard');
    delete p.evaluation;
    p.stamps.m10=['m10a']; p.equip.riko='c_hawk';
    const raw=JSON.stringify(p), play={req:id,rev:previous,st:{model:undefined,units:[{hp:2,mhp:3}]}};
    const sv=C.migrate({v:2,prof:p,play});
    ok(JSON.stringify(sv.prof)===raw,id+' 旧版の財布・購入・報酬・仲間・印');
    // v0.10：どの地図も版を上げた。前の版の途中の盤面は、どの依頼も受けなおし
    ok(!sv.play&&sv.migratedPlay,id+' 地図版');
    const now={req:id,rev:D.MAPS[id].rev,st:{model:S.OFFICIAL_MODEL,units:[{hp:2,mhp:3}]}};
    ok(C.migrate({v:2,prof:JSON.parse(raw),play:now}).play===now,id+' いまの地図版の途中の盤面は、そのまま');
  }
  for (const [row, ground, sides, sentence] of [
    ['22200','fffwf','00000','木箱が水に沈んで、飛び石になった'],
    ['22202','fffff','22202','木箱が段の下へ落ちて、足場になった'],
    ['22200','fffcf','00000','木箱は、飛び石の上にのった（まだ動かせる）'],
    ['22210','fffff','00000','木箱は、下の段にのった（まだ動かせる）'],
    ['22201','fffff','33333','木箱は段の下へ落ちた。ここでは足場にならない（Z で戻せる）'],
  ]) {
    const st=S.create({id:'crate',W:5,H:3,hmap:[sides,row,sides],tmap:['fffff',ground,'fffff'],
      start:[[0,1],[1,1],[0,0]],objs:[{id:'b',k:'crate',x:2,y:1}]},{party:['riko','gard','sena']});
    const plan=S.plan(st,'gard',{k:'push',ref:{o:'b'},dir:0});
    const predicted=S.preview(st,plan);
    ok(predicted.cap.text===sentence, '木箱の着地点 '+predicted.cap.text);
    S.apply(st,plan);
    ok(JSON.stringify(predicted.state)===JSON.stringify(st), '木箱の見こみ＝実行 '+sentence);
  }
  // 地形で与える一撃と残る体力を、本体の行動・予測の両方で照合する。
  for (const enemy of ['snowgob', 'wolf', 'icegolem']) {
    for (const [kind, size, damage] of [['icicle', 0, 5], ['boulder', 0, 5],
      ['snowball', 1, 3], ['snowball', 2, 5], ['snowball', 3, 6]]) {
      const falling = kind === 'icicle';
      const st = S.create({id:'terrain',W:8,H:3,hmap:Array(3).fill('00000000'),
        start:[[0,0],[0,1],[0,2]],enemies:[{k:enemy,x:5,y:1,active:true}],
        objs:[{id:'tool',k:kind,x:falling ? 5 : 1,y:1,sz:size}],objective:{k:'kill'}},
        {party:['riko','gard','sena']});
      S.startCombat(st,1,[]);
      const e=S.unitById(st,'e1'), before=e.hp;
      const p=S.plan(st,falling?'riko':'gard',{k:falling?'shoot':'push',ref:{o:'tool'},dir:0});
      const label=enemy+' '+kind+' '+size;
      ok(p.ok,label+' 使用できる');
      if (!p.ok) continue;
      const predicted=S.preview(st,p);
      S.apply(st,p);
      ok(predicted.dmg.e1===damage && e.hp===Math.max(0,before-damage),label+' 傷・残り体力');
      ok(JSON.stringify(st)===JSON.stringify(predicted.state),label+' 撃破と盤面が見こみどおり');
    }
  }
  for (const drop of [2,3,4]) {
    const row='444'+String(4-drop).repeat(3);
    const st=S.create({id:'fallTest',W:6,H:3,hmap:[row,row,row],start:[[0,0],[1,1],[0,2]],
      enemies:[{k:'icegolem',x:2,y:1}],objective:{k:'kill'},tripleSay:[['riko','落下を見た']]},
      {party:['riko','gard','sena']});
    S.startCombat(st,1,[]);
    const p=S.plan(st,'gard',{k:'push',ref:{u:'e1'},dir:0});
    const e=S.unitById(st,'e1'), before=e.hp, predicted=S.preview(st,p);
    S.apply(st,p);
    const fd=predicted.evs.find(ev=>ev.k==='dmg'&&ev.why==='fall');
    ok(p.ok && fd && fd.n===(drop===2?1:drop===3?5:99),drop+'段の落下の傷（押す傷と別）');
    ok(e.falls===1 && !st.said.triple && e.ko===(drop===4) && before===8,drop+'段、初めての落下と台詞');
    ok(JSON.stringify(st)===JSON.stringify(predicted.state),drop+'段の落下の結果と予測');
  }
  for (const landing of ['1','.']) {
    const row='444'+landing.repeat(3);
    const st=S.create({id:'m13',W:6,H:3,hmap:[row,row,row],start:[[0,0],[1,1],[0,2]],
      enemies:[{k:'icegolem',x:2,y:1}],objective:{k:'kill'},tripleSay:[['riko','落下を見た']]},
      {party:['riko','gard','sena']});
    S.startCombat(st,1,[]);
    const e=S.unitById(st,'e1');
    e.falls=1; e.hp=4;
    const p=S.plan(st,'gard',{k:'push',ref:{u:e.id},dir:0});
    S.apply(st,p);
    ok(p.ok && e.ko && st.said.triple,'一度落ちた岩人形の二度目が'+(landing==='.'?'谷':'落下')+'で撃破、台詞が出る');
  }
  for (const enemy of ['snowgob','wolf']) {
    const st=S.create({id:'combo',W:7,H:3,hmap:Array(3).fill('0000000'),start:[[0,0],[0,1],[0,2]],
      enemies:[{k:enemy,x:3,y:1}],objective:{k:'kill'}},{party:['riko','sena','tobi'],up:{bigbomb:true}});
    S.startCombat(st,1,[]);
    const trial=S.clone(st), e=S.unitById(st,'e1');
    S.apply(st,S.plan(st,'sena',{k:'freeze',ref:{u:e.id}}));
    const hp0=S.ENEMY[enemy].hp;   // v0.10：雪小鬼4・雪狼5
    ok(e.hp===hp0-1 && e.frozen>0,enemy+' 霜で'+(hp0-1)+'残る');
    S.apply(st,S.plan(st,'riko',{k:'shoot',ref:{u:e.id}}));
    ok(e.hp===hp0-4 && e.ko===(hp0===4),enemy+' 凍った相手を基本弓で射る（雪小鬼は倒れ、雪狼は1残る）');
    const blast=S.plan(trial,'tobi',{k:'blast',x:3,y:1});
    ok(blast.ok && S.preview(trial,blast).state.units.find(u=>u.id==='e1').hp===hp0-3,enemy+' 大玉の爆心で'+(hp0-3)+'残る');
  }

  // 一度傷を受けたあと、戦闘に勝って全回復。比較結果の合計は回復前の実損を保持する。
  {
    const profile=C.evaluationProfile('A',S.OFFICIAL_MODEL,'first');
    // v0.10：地図の敵の hp は読まない。基本の矢の一矢で倒れる骨の射手（体力2）で確かめる
    const st=S.create({id:'m10',W:5,H:3,hmap:['22222','22222','22222'],start:[[1,1],[0,0],[0,2]],
      enemies:[{k:'archer',x:2,y:1}],objective:{k:'kill'}},{party:['riko','gard','sena'],model:S.OFFICIAL_MODEL});
    st.evaluation={slot:'A',model:S.OFFICIAL_MODEL,gear:'first',rank:5,up:{},charms:{}};
    S.startCombat(st,1,[]);S.endPlayerPhase(st);
    const lost=S.heroes(st).reduce((n,h)=>n+h.mhp-h.hp,0);
    ok(lost>0 && st.stats.damageTaken===lost,'敵の手の前後の体力差');
    S.apply(st,S.plan(st,'riko',{k:'shoot',ref:{u:'e1'}}));
    const summary=C.complete(profile,'m10',st).evaluation;
    ok(S.heroes(st).every(h=>h.hp===h.mhp)&&summary.damage===lost&&summary.turns===2,'全回復後の比較結果');
  }
  // 表示に使う字幕の候補を本体から拾い、完了形が予告に紛れ込む追加変更を検出する。
  const fs=require('fs'), path=require('path');
  const source=fs.readFileSync(path.join(__dirname,'../js/sim.js'),'utf8').split('const FUT')[0];
  const lines=source.split('\n').filter(line=>/credit\.text|k: 'caption'/.test(line));
  const literals=new Set(lines.flatMap(l=>Array.from(l.matchAll(/'([^'\n]+)'/g),m=>m[1])));
  for (const value of literals) {
    if(!/[ぁ-龯]/u.test(value)) continue;
    ok(!/[ただ](?:$|[。（、！）])/.test(S.futureCaption(value)), '予告の時制 '+value);
  }
  const isolated = (kind,stay) => {
    const st=S.create({id:'island',W:13,H:3,hmap:['000.........0','000.........0','000.........0'],
      start:[[0,0],[1,0],[0,1]],enemies:[{k:kind,x:12,y:1}],objective:{k:'kill'},stay},
      {party:['riko','gard','sena']});
    S.startCombat(st,1,[]); return st;
  };
  for(const [kind,stay,limit] of [['icegolem','icegolem',3],['icegolem',null,2]]) {
    const st=isolated(kind,stay), e=S.enemies(st)[0];
    for(let i=1;i<=limit;i++) {S.endPlayerPhase(st);ok(!!e.gone===(i===limit),'完全に孤立 '+kind+' '+i+'/'+limit);}
  }
  const st=S.create(D.MAPS.m13,{party:['riko','gard','sena'],hpb:5}), last=require('./v07_stay.js')(S,st);
  for(let i=0;i<4;i++) {ok(S.intents(st).some(v=>v.id===last&&v.staying),'塞いだ坂で待つ '+i);S.endPlayerPhase(st);}
  const p=S.plan(st,'riko',{k:'pull',ref:{o:'east'},dir:1});
  ok(p.ok && S.preview(st,p).state.objs.find(o=>o.id==='east').y===11,'敵がいる東の坂を引いて開ける');

};
