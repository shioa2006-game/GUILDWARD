// GUILDWARD 戦闘バランス研究：保存した結果（results/*.json）を、表にまとめる
//   node design/data/balance_v07/report.js <実験> [--by=model,id,g,policy] [--where=id:m13,g:G3] [--split=tobi] [--md]
//   列：通し（達成/全部）・手番・受けた傷%・倒れた仲間・攻撃されずに倒した敵%・敵の攻撃回数・同時の攻撃の最大・致死の予告のあった手番・
//       倒し方（直接/地形/仕掛け）・軽い敵を直接の一手で倒した割合・一手で倒した最多
'use strict';
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'results');
const arg = (k, d) => { const a = process.argv.find(q => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const avg = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const pct = (x) => Math.round(x * 100) + '%';

function table(rows, by, split) {
  const groups = new Map();
  for (const r of rows) {
    const k = by.map(c => c === 'tobi' ? (r.pk.includes('T') ? 'トビ入り' : 'トビなし') : c === 'nagi' ? (r.pk.includes('N') ? 'ナギ入り' : 'ナギなし') : r[c]).join('|');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const head = by.concat(['達成', '手番', '受けた傷', '倒れた', '攻撃前に倒した', '敵の攻撃', '同時最大', '致死予告', '直接:地形:仕掛け', '直接一撃', '最多同時撃破']);
  const out = [head];
  for (const [k, g] of groups) {
    const w = g.filter(r => r.fightsOk === undefined ? r.ok : r.fightsOk);   // 戦いにすべて勝った通し（探索の道すじが途中で止まった通しも、戦いの数字は数える）
    const nk = g.reduce((s, r) => s + (r.nKilled || 0), 0) || 1;
    out.push(k.split('|').concat([
      w.length + '/' + g.length,
      w.length ? f1(avg(w.map(r => r.turns))) : '―',
      w.length ? Math.round(avg(w.map(r => r.takenPct))) + '%' : '―',
      f1(avg(g.map(r => r.downs || 0))),
      pct(avg(g.map(r => r.nFoes ? r.nNoAtk / r.nFoes : 0))),
      f1(avg(g.map(r => r.enemyAttacks || 0))),
      String(Math.max(...g.map(r => r.maxAttackers || 0))),
      f1(avg(g.map(r => r.lethalTurns || 0))),
      [g.reduce((s, r) => s + (r.kDirect || 0), 0), g.reduce((s, r) => s + (r.kTerrain || 0), 0), g.reduce((s, r) => s + (r.kGimmick || 0), 0)].map(x => Math.round(100 * x / nk)).join(':'),
      pct(avg(g.map(r => r.lightKilled ? r.oneDirect / r.lightKilled : 0))),
      String(Math.max(...g.map(r => r.bestMulti || 0))),
    ]));
  }
  return out;
}
function print(t, md) {
  if (md) { console.log('| ' + t[0].join(' | ') + ' |'); console.log('|' + ' --- |'.repeat(t[0].length)); for (const r of t.slice(1)) console.log('| ' + r.join(' | ') + ' |'); return; }
  const W = t[0].map((_, i) => Math.max(...t.map(r => [...String(r[i])].reduce((s, ch) => s + (ch.charCodeAt(0) > 255 ? 2 : 1), 0))));
  const pad = (s, w) => { const n = [...String(s)].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 2 : 1), 0); return String(s) + ' '.repeat(Math.max(0, w - n)); };
  for (const r of t) console.log(r.map((c, i) => pad(c, W[i])).join('  '));
}
function load(names) { let rows = []; for (const n of names.split(',')) rows = rows.concat(JSON.parse(fs.readFileSync(path.join(OUT, n + '.json'), 'utf8'))); return rows; }
function filter(rows, where) {
  if (!where) return rows;
  for (const c of where.split(',')) { const [k, v] = c.split(':'); const vs = v.split('/'); rows = rows.filter(r => k === 'tobi' ? (vs[0] === '1') === r.pk.includes('T') : k === 'nagi' ? (vs[0] === '1') === r.pk.includes('N') : vs.includes(String(r[k]))); }
  return rows;
}
// 仲間ごとの貢献（平均）
function heroTable(rows, by) {
  const H = ['riko', 'gard', 'sena', 'tobi', 'nagi'];
  const groups = new Map();
  for (const r of rows) { const k = by.map(c => r[c]).join('|'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const out = [by.concat(['仲間', '出た通し', '倒した数', '与えた傷', '防いだ傷', 'うち倒さずに防いだ', '敵を動かした', '仲間を運んだ', '受けた傷'])];
  for (const [k, g] of groups) for (const h of H) {
    const hs = g.filter(r => r.heroes && r.heroes[h]).map(r => r.heroes[h]);
    if (!hs.length) continue;
    out.push(k.split('|').concat([h, hs.length, f1(avg(hs.map(x => x.kills))), f1(avg(hs.map(x => x.dmg))), f1(avg(hs.map(x => x.prevented))), f1(avg(hs.map(x => x.preventedCtl))), f1(avg(hs.map(x => x.moved))), f1(avg(hs.map(x => x.carries))), f1(avg(hs.map(x => x.taken)))]));
  }
  return out;
}
module.exports = { table, heroTable, load, filter, print, avg };
if (require.main === module) {
  const name = process.argv[2];
  const rows = filter(load(name), arg('where'));
  const by = arg('by', 'model,id,g,policy').split(',');
  if (process.argv.includes('--hero')) print(heroTable(rows, by), process.argv.includes('--md'));
  else print(table(rows, by), process.argv.includes('--md'));
}
