(function (root) {
  'use strict';
  const cases = {
    field:['冒険者と地形','リコ','床を指して経路を確認し、クリックして歩きます。', ['探索','戦闘']],
    steps:['木箱と段差','リコ','木箱の天板や北側の階段を選び、靴底を見比べます。',['単箱','二段箱','三段の地形']],
    shoot:['リコの射撃','リコ','雪狼を指すと、射撃位置と予測ダメージが表示されます。',['隣接','遠距離','高所から','低所から','斜め','箱の上から','長弓と重なった敵','斜め隣接']],
    blast:['トビの発破','トビ','雪狼かその隣の床を選び、爆風と押し出し先を確認します。',['近距離','斜め','高所から','低所から','谷際の二体']],
    push:['ガルドの押す','ガルド','対象の胴を選び、矢印で押す向きを確認します。',['大岩','木箱','雪狼','石柱','岩が止まる','谷へ転がす']],
    bridge:['石柱と橋','ガルド','石柱を東へ倒します。移動に切り替えて橋を渡れます。',['梁3本','梁2本','梁1本','梁0本']],
    chest:['宝箱','リコ','宝箱まで歩きます。蓋の動きと獲得銀貨を確認します。',['閉じた宝箱']],
    wolf:['雪狼との戦闘','リコ','手番終了で、雪狼が歩いて噛み付く様子を観察します。',['接近戦']],
    crowd:['密集と遮蔽','リコ','重なった相手を指し、Fで選択候補を切り替えます。',['雪狼14体','雪狼16体','雪狼4体']]
  };
  function create(key, variant=0) {
    const def={id:'rendering-lab',W:11,H:8,
      hmap:['00000000000','00123000000','00000000000','00000000000','00000000000','00000...100','00000000000','00000000000'],
      start:[[1,3,0],[2,4,0],[1,5,0]],party:['riko','gard','tobi'],objective:{k:'none'},
      objs:[['one','crate',2,2],['lo','crate',3,2],['hi','crate',3,2],['rock','boulder',3,4],
        ['p','pillar',4,5],['ch','chest',2,6]].map(([id,k,x,y])=>({id,k,x,y,...(k==='chest'?{coins:1}:{})})),
      enemies:[{k:'wolf',x:7,y:4,grp:1,wake:0,face:2}]};
    const foe=def.enemies[0];
    const height=(x,y,v)=>{const row=def.hmap[y]; def.hmap[y]=row.slice(0,x)+v+row.slice(x+1);};
    let hero='riko', verb='move', combat=false;
    if (key==='field') combat=variant===1;
    if (key==='steps') def.start[0]=[[2,2,0],[3,2,0],[4,1,0]][variant];
    if (key==='shoot' || key==='blast') {
      const shot=key==='shoot';
      hero=shot?'riko':'tobi'; verb=shot?'shoot':'blast'; combat=true;
      const setup=(shot?[[5,3,6,3],[2,3,6,3],[4,1,6,1],[6,1,4,1],[4,3,6,4],[3,2,6,2],[5,3,6,3],[5,3,6,4]]:
        [[4,3,6,3],[4,3,6,4],[4,1,6,1],[6,1,4,1],[4,3,6,3]])[variant];
      def.start[shot?0:2]=[setup[0],setup[1],0];
      Object.assign(foe,{x:setup[2],y:setup[3]});
      if (shot && variant===6) {height(7,4,'1');def.enemies.push({...foe,x:7,y:4});}
      if (!shot && variant===4) def.enemies.push({...foe,x:6,y:4});
    }
    if (key==='bridge' || key==='push') {
      hero='gard'; verb='push';
      if (key==='bridge' || variant===3) def.start[1]=[3,5,0];
      if (key==='bridge' && variant>0) height(8-variant,5,'1');
      if (key==='push') {
        if (variant===1) {Object.assign(def.objs[0],{x:3,y:3});def.start[1]=[2,3,0];}
        if (variant===2) def.start[1]=[6,4,0];
        if (variant===4) height(6,4,'2');
        if (variant===5) height(6,4,'.');
      }
    }
    if (key==='chest') def.start[0]=[1,6,0];
    if (key==='wolf') {combat=true; Object.assign(foe,{x:4,y:3});}
    if (key==='crowd') {
      combat=true; verb='shoot';
      const cells=[[3,3],[3,1],[4,2],[4,3],[5,3],[6,3],[5,2],[6,2],[7,2],[5,4],[6,4],[7,4],[8,4],[7,3],[8,3],[8,2]];
      def.enemies=cells.slice(0,[14,16,4][variant]).map(([x,y])=>({...foe,x,y}));
    }
    const st=S21.create(def,{party:def.party,model:'Rn',up:{gauntlet:true,bow:key==='shoot' && variant===6}});
    if (combat) S21.startCombat(st,1,[]);
    return {st,hero,verb};
  }
  root.GWScenes={cases,create};
})(globalThis);
