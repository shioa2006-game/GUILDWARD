// v0.8：m13 の印①（氷の岩人形を三体以上、段から落として倒す）を、正式なモデル Rn で取れる手順を探す・再生する。
//   node tools/v08_stamp13.js            … 固定手順（tools/v08_stamp13.json）を再生して、印を確かめる
//   node tools/v08_stamp13.js search ST ALL [beam] [keep] … 探す（見つかれば tools/v08_stamp13.json に書く）
// 研究の計画型の探索（battle_policies.js の plan）は「地形で倒した敵」を全部数えるので、雪狼を落としても点になる。
// ここでは、印の判定と同じく「氷の岩人形が、段から落ちて（fall）か谷へ（void）倒れた数」だけを重く見る。
'use strict';
// v0.10：この道具は、v0.8〜v0.9.1 の正式バランス（モデル Rn）の記録。v0.10 は敵の数値・配置が違うので、ここでは再生しない。
// 再生は、当時のコミット（v0.9.1：migration/commit-map.tsv・README の「過去の研究の再現」）を取り出して行う。
if (require('../js/sim.js').OFFICIAL_MODEL !== 'Rn') {
  console.log('v0.8 の m13 の印①の手順（tools/v08_stamp13.json。正式モデル Rn）は、v0.9.1 までの版の記録です。');
  console.log('再生するには、当時のコミットを取り出して実行します（README の「過去の研究の再現」）。v0.10 では： node tools/v10_stamp13.js');
  if (require.main === module) process.exit(0);
}
const fs = require('fs');
const path = require('path');
const S = require('../js/sim.js');
globalThis.S21 = S;
require('../js/data.js');
const D = globalThis.D21;
const BOT = require('./bot.js');
const V = require('./v06_sim.js');
const { run } = require('./v07_routes.js');
const R8 = require('./v08_routes.js');
const { perms } = require('../design/data/balance_v07/battle_policies.js');
const FILE = path.join(__dirname, 'v08_stamp13.json');
const PRE = [['riko', { k: 'move', x: 9, y: 11 }]];   // 出発の升から一歩。巣が起きて戦いになる（v0.7 の印の手順と同じ入り方）

function equip(pair, gear) { return gear === 'ALL' ? { up: V.ALL_UP, charms: {}, hpb: 5 } : R8.equipment('m13', pair, gear); }
const fv = (st) => (st.stats.foeKo || []).filter(e => e.k === 'icegolem' && (e.how === 'fall' || e.how === 'void')).length;
const golemsLeft = (st) => S.liveEnemies(st).filter(u => u.k === 'icegolem').length;
const downs = (st) => S.heroes(st).filter(h => h.ko).length;
function score(st, t) {
  if (st.lost) return -1e12;
  const base = BOT.evalState(st, 'greedy') - downs(st) * 1500 + fv(st) * 20000;
  // 岩人形を矢・発破で倒してしまうと、印は取れない（残る岩人形の数が、印に届くか）
  const reach = fv(st) + golemsLeft(st) >= 3 ? 0 : -5e6;
  if (st.mode !== 'combat') return 1e7 + fv(st) * 1e6 - t * 2000 + reach;
  return base + reach;
}
const key = (st) => JSON.stringify([st.units.map(u => [u.x, u.y, u.hp, u.ko ? 1 : 0, u.frozen, u.acted ? 1 : 0]), st.objs.filter(o => !o.gone && S.PUSHABLE.includes(o.k)).map(o => [o.x, o.y, o.sz || 0])]);
function phasePlans(st, BEAM) {
  const ids = S.heroes(st).filter(h => !h.ko && !h.acted).map(h => h.id);
  const out = [], seen = new Set();
  for (const ord of perms(ids)) {
    let beam = [{ st, acts: [] }];
    for (const h of ord) {
      const next = [];
      for (const b of beam) {
        next.push(b);
        if (b.st.mode !== 'combat' || b.st.lost) continue;
        for (const p of BOT.candidates(b.st, h)) {
          const c = S.clone(b.st);
          try { S.apply(c, p); } catch (e) { continue; }
          next.push({ st: c, acts: b.acts.concat([[h, p.intent]]) });
        }
      }
      for (const n of next) if (n.sc === undefined) n.sc = score(n.st, 0);
      next.sort((a, b) => b.sc - a.sc);
      const pick = [], ks = new Set();
      for (const n of next) { const k = key(n.st); if (ks.has(k)) continue; ks.add(k); pick.push(n); if (pick.length >= BEAM) break; }
      beam = pick;
    }
    for (const b of beam) { const k = key(b.st); if (seen.has(k)) continue; seen.add(k); out.push(b); }
  }
  return out;
}
function search(pair, gear, BEAM, KEEP) {
  const st0 = S.create(D.MAPS.m13, { party: V.PARTY[pair], model: S.OFFICIAL_MODEL, ...equip(pair, gear) });
  for (const [h, I] of PRE) S.apply(st0, S.plan(st0, h, I));
  let states = [{ st: st0, turns: [], t: 0 }];
  for (let t = 0; t < 30; t++) {
    const next = [];
    let open = 0;
    for (const s0 of states) {
      if (s0.st.mode !== 'combat' || s0.st.lost) { next.push(s0); continue; }
      open++;
      for (const b of phasePlans(s0.st, BEAM)) {
        const c = S.clone(b.st);
        if (c.mode === 'combat' && !c.lost) S.endPlayerPhase(c);
        next.push({ st: c, turns: s0.turns.concat([b.acts]), t: t + 1 });
      }
    }
    if (!open) break;
    for (const n of next) n.sc = score(n.st, n.t);
    next.sort((a, b) => b.sc - a.sc);
    const ks = new Set(); states = [];
    for (const n of next) { const k = key(n.st) + (n.st.mode !== 'combat' ? 'W' + n.t : ''); if (ks.has(k)) continue; ks.add(k); states.push(n); if (states.length >= KEEP) break; }
  }
  return states[0].turns;
}
function replay(spec) {
  return run('m13', spec.pair, { model: S.OFFICIAL_MODEL, ...equip(spec.pair, spec.gear), pre: PRE, turns: spec.turns, policy: 'pass' });
}
module.exports = { search, replay };
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === 'search') {
    const [, pair, gear, beam, keep] = a;
    const turns = search(pair, gear, +beam || 6, +keep || 5);
    const r = replay({ pair, gear, turns });
    console.log(pair, gear, r.ok, r.turns, r.golems, r.stamps, r.retreats);
    if (r.ok && r.stamps.includes('m13a')) fs.writeFileSync(FILE, JSON.stringify({ pair, gear, turns }));
  } else {
    const spec = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    const r = replay(spec);
    if (a.includes('--explain')) for (const d of r.details) console.log(R8.describe(d));
    console.log('m13 印①の手順', spec.pair, spec.gear, '達成' + r.ok, '戦闘' + r.turns + '手番・被害' + r.damage + '・戦闘不能' + r.downs, '岩人形 ' + r.golems.join(','), '印 ' + r.stamps.join(','), '去った敵 ' + r.retreats.length);
    if (!r.ok || !r.stamps.includes('m13a')) process.exitCode = 1;
  }
}
