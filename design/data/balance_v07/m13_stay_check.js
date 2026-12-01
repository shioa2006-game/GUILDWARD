// GUILDWARD 設計資料 — m13「行き場のない重い敵は、去らない」（v0.7。05 4.9）で、進行不能にならないかの小さな確かめ
// ・ゲーム本体（js/sim.js・js/data.js）は読むだけ。何も書きかえない。v0.6 の地図とルールで動かす。
// ・使い方（beyond2/ で）：node design/data/balance_v07/m13_stay_check.js
// ・見ること：
//   1) 氷の岩人形が歩いて行ける升のすべてに、リコの歩ける升のどこかから、基本弓（距離5）が届くか
//   2) 坂の升に氷のかたまりが残ったとき（岩人形が坂の上で倒れた）、矢の届かない升がどれだけ出るか
//   3) そのとき、リコの引き鉤（物語で必ず持つ）で、氷のかたまりを引いてどけられるか
'use strict';
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const S = require(path.join(ROOT, 'js', 'sim.js'));
globalThis.S21 = S;
require(path.join(ROOT, 'js', 'data.js'));
const def = globalThis.D21.MAPS.m13;
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  NG:', msg); } };
const ice = (x, y, id) => ({ k: 'iceblock', x, y, id });
const mk = (extra, noEnemies) => S.create(Object.assign({}, def, { objs: def.objs.concat(extra || []) }, noEnemies ? { enemies: [] } : {}), { party: ['riko', 'gard', 'sena'], up: { rope2: true, hook: true }, hpb: 5 });

// 1)・2) 矢が届くか
const survey = (label, extra) => {
  const st = mk(extra);
  const G = new Set();
  for (const e of S.enemies(st)) if (e.k === 'icegolem') for (const i of S.reach(st, e, { max: 999, ignoreUnits: true }).keys()) G.add(i);
  const H = [...S.reach(st, S.unitById(st, 'riko'), { max: 999, ignoreUnits: true }).keys()];
  let far = 0;
  for (const i of G) { const x = i % st.W, y = (i / st.W) | 0; if (!H.some(j => S.inRange(j % st.W, (j / st.W) | 0, x, y, 5))) far++; }
  console.log('  ' + label + '：岩人形の行ける升 ' + G.size + '／リコの歩ける升 ' + H.length + '／基本弓がどこからも届かない升 ' + far);
  return { G: G.size, H: H.length, far };
};
console.log('== 1) 待っている岩人形に、矢が届くか');
{ const r = survey('そのまま'); ok(r.far === 0, 'そのままの地図で、矢の届かない升がある'); }
{ const r = survey('西の坂 (2,10) に氷のかたまり', [ice(2, 10)]); ok(r.far === 0, '西の坂が一つふさがると、届かない升がある'); }
{ const r = survey('東の階段 (10,10) に氷のかたまり', [ice(10, 10)]); ok(r.far === 0, '東の階段が一つふさがると、届かない升がある'); }
console.log('== 2) 二つの坂の両方がふさがったら');
const both = [survey('(2,10)・(10,10) に氷のかたまり', [ice(2, 10), ice(10, 10)]), survey('(1,10)・(11,10) に氷のかたまり', [ice(1, 10), ice(11, 10)])];
console.log('  → 届かない升が出る（' + both.map(r => r.far).join('・') + '）。3) の手で、どける');

// 3) 引き鉤で、どけられるか（敵のいない写しで。下の段にいるリコから）
console.log('== 3) リコの引き鉤で、坂の氷のかたまりをどけられるか');
const DN = ['東', '南', '西', '北'];
const pulls = (cells) => {
  const st = mk(cells.map(([x, y], i) => ice(x, y, 'b' + i)), true);
  return cells.map(([x, y], i) => { const ds = []; for (let d = 0; d < 4; d++) if (S.plan(st, 'riko', { k: 'pull', ref: { o: 'b' + i }, dir: d }).ok) ds.push(DN[d]); return { x, y, ds }; });
};
for (const cells of [[[1, 10]], [[2, 10]], [[10, 10]], [[11, 10]], [[1, 10], [2, 10], [10, 10], [11, 10]], [[11, 3]], [[11, 4]], [[11, 5]], [[11, 6]]]) {
  const r = pulls(cells);
  console.log('  ' + r.map(c => '(' + c.x + ',' + c.y + ') → ' + (c.ds.length ? c.ds.join('・') + 'へ引ける' : '引けない')).join('／'));
  ok(r.every(c => c.ds.length > 0), JSON.stringify(cells) + ' の氷のかたまりを、引き鉤で引けない');
}
console.log('\npass ' + pass + ' / fail ' + fail);
process.exit(fail ? 1 : 0);
