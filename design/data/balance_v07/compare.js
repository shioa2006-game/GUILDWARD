// GUILDWARD 戦闘バランス研究：モデルどうしをくらべる表（同じ依頼・編成・装備・方針の通しを、モデルごとに平均する）
//   node design/data/balance_v07/compare.js <実験[,実験…]> [--where=id:m13,g:G2/G3] [--rows=model] [--split=id|g|tobi|policy] [--md]
//   列（どれも、六組 × 選んだ装備 × 方針の平均）：
//     勝ち      … 戦いにすべて勝った通しの割合
//     手番      … 勝った通しの、戦いの手番
//     傷        … 受けた傷（三人の体力の合計に対する％。負けた通しも入れる）
//     倒れ      … 倒れた仲間（のべ）
//     攻撃前    … 一度も攻撃せずに倒れた敵の割合
//     敵の攻撃  … 敵が攻撃した回数
//     致死      … 「このまま手番を終えると、だれかが倒れる」予告で始まった手番
//     一撃      … 倒した軽い敵のうち、直接攻撃の一手で倒した割合
//     地形・仕掛け … 倒した敵のうち、落下・谷・水・ぶつける／大岩・雪玉・上から落ちる物で倒した割合
//     直接−作戦 … 方針 P1（直接攻撃）の「傷」から、P3・P4（地形・連携）の良いほうの「傷」を引いた差（＋が大きいほど、作戦を使う値うちがある）
'use strict';
const R = require('./report.js');
const arg = (k, d) => { const a = process.argv.find(q => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const avg = R.avg;
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const won = (r) => r.fightsOk === undefined ? r.ok : r.fightsOk;

function stats(g) {
  const w = g.filter(won);
  const nk = g.reduce((s, r) => s + (r.nKilled || 0), 0) || 1;
  // 直接−作戦：同じ依頼・編成・装備で、P1 と（P3・P4 の良いほう）をくらべる
  const key = (r) => [r.model, r.id, r.pk, r.g, r.tag].join('|');
  const by = new Map();
  for (const r of g) { if (!by.has(key(r))) by.set(key(r), {}); by.get(key(r))[r.policy] = r; }
  const gaps = [], gapT = [];
  for (const q of by.values()) {
    if (!q.direct) continue;
    const alt = [q.terrain, q.combo, q.plan].filter(Boolean);
    if (!alt.length) continue;
    const cost = (r) => (won(r) ? r.takenPct : 130);
    gaps.push(cost(q.direct) - Math.min(...alt.map(cost)));
    const wa = alt.filter(won);
    if (won(q.direct) && wa.length) gapT.push(q.direct.turns - Math.min(...wa.map(r => r.turns)));
  }
  return {
    n: g.length, win: w.length / g.length, turns: w.length ? avg(w.map(r => r.turns)) : NaN, taken: avg(g.map(r => Math.min(r.takenPct, 110))), downs: avg(g.map(r => r.downs || 0)),
    noAtk: avg(g.map(r => r.nFoes ? r.nNoAtk / r.nFoes : 0)), atk: avg(g.map(r => r.enemyAttacks || 0)), lethal: avg(g.map(r => r.lethalTurns || 0)),
    one: avg(g.map(r => r.lightKilled ? r.oneDirect / r.lightKilled : 0)),
    terr: g.reduce((s, r) => s + (r.kTerrain || 0), 0) / nk, gim: g.reduce((s, r) => s + (r.kGimmick || 0), 0) / nk,
    gap: gaps.length ? avg(gaps) : NaN, gapT: gapT.length ? avg(gapT) : NaN, multi: Math.max(...g.map(r => r.bestMulti || 0)),
  };
}
function fmt(s) {
  const p = (x) => isNaN(x) ? '―' : Math.round(x * 100) + '%';
  return [p(s.win), isNaN(s.turns) ? '―' : f1(s.turns), Math.round(s.taken) + '%', f1(s.downs), p(s.noAtk), f1(s.atk), f1(s.lethal), p(s.one), p(s.terr) + '・' + p(s.gim), isNaN(s.gap) ? '―' : (s.gap >= 0 ? '+' : '') + Math.round(s.gap), isNaN(s.gapT) ? '―' : (s.gapT >= 0 ? '+' : '') + f1(s.gapT)];
}
const HEAD = ['勝ち', '手番', '傷', '倒れ', '攻撃前', '敵の攻撃', '致死', '一撃', '地形・仕掛け', '直接−作戦（傷）', '直接−作戦（手番）'];
function main() {
  let rows = R.filter(R.load(process.argv[2]), arg('where'));
  const split = arg('split', 'id');
  const sv = (r) => split === 'tobi' ? (r.pk.includes('T') ? 'トビ入り' : 'トビなし') : split === 'nagi' ? (r.pk.includes('N') ? 'ナギ入り' : 'ナギなし') : split === 'none' ? '全部' : r[split];
  const models = [...new Set(rows.map(r => r.model))];
  const splits = [...new Set(rows.map(sv))];
  const out = [['モデル', split === 'none' ? '' : split].concat(HEAD)];
  for (const s of splits) for (const m of models) {
    const g = rows.filter(r => r.model === m && sv(r) === s);
    if (!g.length) continue;
    out.push([m, s].concat(fmt(stats(g))));
  }
  R.print(out, process.argv.includes('--md'));
}
module.exports = { stats, fmt, HEAD };
if (require.main === module) main();
