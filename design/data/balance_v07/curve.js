// GUILDWARD 戦闘バランス研究：成長と敵の脅威の曲線（依頼ごと。ゲームのデータから数える）
//   node design/data/balance_v07/curve.js [モデル]
// 依頼を必須の順（m1〜m12 → m13 → m14）に受けたものとして、その時点のランク・体力・買える物・手持ちの銀貨（宝箱なし／あり）と、
// 敵の数・体力の合計・攻撃力・一手番で倒しきるのに要る「直接の一手」の数（その時点の矢で）を出す。
'use strict';
const L = require('./lib.js');
const { MODELS } = require('./balance_models.js');
const { S, D, TUNE } = L.load(MODELS[process.argv[2] || 'A']);
const ORDER = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14'];
let coins = 0, chest = 0, merit = 0;
const rank = (m) => { let r = 0; D.RANKS.forEach((k, i) => { if (m >= k.merit) r = i; }); return r; };
const rows = [['依頼', 'ランクの体力', '体力 リコ／ガルド', '矢（G0／G1〜／G3）', '手持ち（報酬だけ／＋宝箱）', '店に並んでいる物の合計', '敵の数（重い）', '敵の体力の合計', '敵の傷', '組・波', '敵の体力÷矢（G0／G2）']];
const done = {};
for (const id of ORDER) {
  const def = D.MAPS[id], req = D.REQUESTS.find(r => r.id === id);
  const hpb = rank(merit);
  const all = (def.enemies || []).concat(...(def.waves || []).map(w => w.units));
  const hpOf = (e) => e.hp || S.ENEMY[e.k].hp;
  const heavy = all.filter(e => S.ENEMY[e.k].heavy).length;
  const sumHp = all.reduce((s, e) => s + hpOf(e), 0);
  const atks = [...new Set(all.map(e => S.ENEMY[e.k].atk))].sort().join('・');
  const grps = new Set((def.enemies || []).map(e => e.grp || 1)).size;
  const n = +id.slice(1);
  const a0 = TUNE.arrow, a1 = TUNE.arrow + (n >= 3 ? TUNE.bowDmg : 0), a3 = a1 + (n >= 13 ? TUNE.bow2Dmg : 0);
  const p = { done, roster: n >= 4 ? ['gard', 'sena', 'tobi'].concat(n >= 9 ? ['nagi'] : []) : ['gard', 'sena'] };
  const shop = D.SHOP.filter(s => { try { return s.when(p); } catch (e) { return false; } }).reduce((s, q) => s + q.cost, 0);
  const shots = (a) => all.reduce((s, e) => s + Math.ceil(hpOf(e) / a), 0);
  rows.push([id + ' ' + def.name, '+' + hpb, (6 + hpb) + '／' + (9 + hpb), a0 + '／' + a1 + '／' + a3, coins + '／' + (coins + chest), shop, all.length + '（' + heavy + '）', sumHp, atks, grps + '組' + ((def.waves || []).length ? '＋波' + def.waves.length : ''), shots(a0) + '／' + shots(a1)]);
  coins += req.reward.coins; merit += req.reward.merit; done[id] = true;
  chest += (def.objs || []).filter(o => o.k === 'chest' && o.coins).reduce((s, o) => s + o.coins, 0);
}
console.log('■ 成長と敵の曲線（モデル ' + (process.argv[2] || 'A') + '）');
console.log('| ' + rows[0].join(' | ') + ' |'); console.log('|' + ' --- |'.repeat(rows[0].length));
for (const r of rows.slice(1)) console.log('| ' + r.join(' | ') + ' |');
console.log('※ 手持ちは、何も買わなかった場合の合計（その依頼を受ける前）。m13 は m12 のあと、m14 は m13 のあとに受けたものとして数えている。');
console.log('※「敵の体力÷矢」は、敵の体力をその時点の矢の傷で割って切り上げた合計（平らな所から矢だけで倒すと、何矢かかるか）。');
