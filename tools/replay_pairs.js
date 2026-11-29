// GUILDWARD — 受けなおしの編成で、探索で主目的まで届くかを調べる
//   node tools/replay_pairs.js [依頼] [編成...] [--up=hook,fan] [--full] [--both] [--depth=8] [--cap=20000]
// 戦いは考えず（敵を消して）、仲間の働きかけ（S.options）と、物・仲間のそばへの移動を、幅優先で数手ためす。
// v0.3：v0.2 の持ち越し（m2 をガルドとトビで受けなおすと堀を渡れない）を、引き鉤・ナギで確かめるために作った。
// v0.3.3（D11）：
//   ・目的の升に届くかではなく、主目的の達成で判定する（回収・装置なら、目的の宝箱まで歩けるか）
//   ・リコや仲間を「物・仲間のとなり」へ動かす手も入れる（v0.3 は入れておらず、m3 のガルド＋ナギを「不可」と誤って出した）
//   ・結果を三つに分ける：見つかった／探しつくして見つからない（この範囲の手では不可能）／上限で打ち切り（不可能とは言えない）
//   ・持ち物は、物語で必ず持つ物だけ（長い鉤縄・引き鉤）が既定。--full は店の品を全部、--both は両方
// 「打ち切り」や「見つからない」と出ても、記録の前に、具体的な手順（tools/routes.js・solve_check.js）で確かめること（10 2.4）
'use strict';
const path = require('path');
const S = require(path.join(__dirname, '..', 'js', 'sim.js'));
require(path.join(__dirname, '..', 'js', 'data.js'));
const D = globalThis.D21;

const args = process.argv.slice(2);
const flag = (k, def) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : def; };
const id = args.find(a => !a.startsWith('--') && /^m\d+$/.test(a)) || 'm2';
const pairs = args.filter(a => !a.startsWith('--') && a.includes('+'));
const upArg = flag('up', '').split(',').filter(Boolean);
const depthMax = +flag('depth', 8), cap = +flag('cap', 20000);
const STORY = { rope2: true, hook: true };                     // 物語で必ず持っている（依頼2の報酬・依頼7の地図）
const SHOP = { bow: true, staff: true, gauntlet: true, bigbomb: true, fan: true };
const modes = args.includes('--both') ? ['min', 'full'] : args.includes('--full') ? ['full'] : ['min'];

const key = (st) => JSON.stringify([
  st.units.filter(u => !u.ko).map(u => [u.id, u.x, u.y, u.z, !!u.safe, !!u.found, u.team]),
  st.objs.map(o => [o.x, o.y, o.z, !!o.gone, !!o.down, !!o.open, !!o.hit, !!o.lit, !!o.done, !!o.rung, !!o.frozen]),
  st.t.join(''), st.links.map(L => L.a.concat(L.b).join(',')).sort(), Object.keys(st.flags).filter(k => st.flags[k]).sort(),
]);
// 主目的：達成ずみか、目的の品の宝箱まで歩けば達成になる
function goal(st) {
  if (S.objective(st).done) return true;
  const O = st.obj || {};
  if (O.item) {
    const ch = st.objs.find(o => o.k === 'chest' && o.item === O.item && !o.gone);
    if (ch && (O.k !== 'runes' || st.flags.runesDone) && S.partyReach(st).has(S.idx(st, ch.x, ch.y))) return true;
  }
  return false;
}
const calm = (st) => { if (st.mode === 'combat') { st.mode = 'explore'; st.grp = 0; S.rescueCheck(st, []); } };
// 物・仲間のとなりの升（歩いて届く所だけ）へ、それぞれの仲間を動かす手
function moves(st) {
  const out = [];
  const spots = new Set();
  const mark = (x, y) => { for (const [dx, dy] of S.DIRS) { const nx = x + dx, ny = y + dy; if (S.inside(st, nx, ny)) spots.add(S.idx(st, nx, ny)); } };
  for (const o of st.objs) if (!o.gone && !['deco', 'torch', 'wagon', 'statue'].includes(o.k)) mark(o.x, o.y);
  for (const u of S.heroes(st)) if (!u.ko) mark(u.x, u.y);
  for (const h of S.heroes(st)) {
    if (h.ko || h.fixed) continue;
    const r = S.reach(st, h, { ignoreUnits: true });
    for (const i of spots) if (r.has(i) && i !== S.idx(st, h.x, h.y)) out.push([h.id, { k: 'move', x: i % st.W, y: (i / st.W) | 0 }]);
  }
  return out;
}
function search(party, up) {
  const st0 = S.create(D.MAPS[id], { party: ['riko'].concat(party), up, hpb: 4, met: true });
  for (const e of S.enemies(st0)) { e.ko = true; e.gone = true; }
  if (goal(st0)) return { found: true, steps: [] };
  let frontier = [{ st: st0, steps: [] }];
  const seen = new Set([key(st0)]);
  let capped = false;
  for (let d = 1; d <= depthMax; d++) {
    const next = [];
    for (const node of frontier) {
      const acts = [];
      for (const h of S.heroes(node.st)) if (!h.ko) for (const p of S.options(node.st, h.id)) acts.push([h.id, p.intent]);
      for (const m of moves(node.st)) acts.push(m);
      for (const [hid, I] of acts) {
        const c = S.clone(node.st);
        const p = S.plan(c, hid, I);
        if (!p.ok) continue;
        try { S.apply(c, p); } catch (e) { continue; }
        calm(c);
        const k = key(c);
        if (seen.has(k)) continue;
        seen.add(k);
        const steps = node.steps.concat([hid + ':' + I.k + (I.ref ? JSON.stringify(I.ref) : I.o ? '(' + I.o + ')' : I.x !== undefined ? '(' + I.x + ',' + I.y + ')' : '') + (I.dir !== undefined ? ' 向き' + I.dir : '') + (I.d ? ' ' + I.d + '升' : '')]);
        if (goal(c)) return { found: true, steps, tried: seen.size };
        if (next.length < cap) next.push({ st: c, steps }); else capped = true;
      }
    }
    if (!next.length) return { found: false, exhausted: !capped, depth: d, tried: seen.size };
    frontier = next;
  }
  return { found: false, exhausted: false, depth: depthMax, tried: seen.size, deep: true };
}

const list = pairs.length ? pairs.map(p => p.split('+')) : [['gard', 'sena'], ['gard', 'tobi'], ['sena', 'tobi'], ['gard', 'nagi'], ['sena', 'nagi'], ['tobi', 'nagi']];
const r = D.req(id);
let anyUnknown = false;
for (const mode of modes) {
  const up = Object.assign({}, STORY, mode === 'full' ? SHOP : {});
  for (const u of upArg) up[u] = true;
  for (const party of list) {
    if ((r.noPick || []).some(x => party.includes(x))) { console.log('―  ' + id + ' ' + party.join('+') + '  （この依頼では選べない）'); continue; }
    const t0 = Date.now();
    const res = search(party, up);
    const tag = mode === 'full' ? '店の品も全部' : '物語の持ち物だけ';
    const sec = ((Date.now() - t0) / 1000).toFixed(1) + '秒';
    if (res.found) console.log('OK ' + id + ' ' + party.join('+') + '（' + tag + '）  ' + res.steps.length + '手：' + res.steps.join(' → ') + '  ［' + sec + '］');
    else if (res.exhausted) console.log('NG ' + id + ' ' + party.join('+') + '（' + tag + '）  探しつくして見つからない（' + res.depth + '手・' + res.tried + '通り。この範囲の手では不可能）  ［' + sec + '］');
    else { anyUnknown = true; console.log('?? ' + id + ' ' + party.join('+') + '（' + tag + '）  ' + (res.deep ? res.depth + '手まで' : '上限 ' + cap + ' で打ち切り') + '・' + res.tried + '通りで見つからない（不可能とは言えない。手順で確かめる）  ［' + sec + '］'); }
  }
}
if (anyUnknown) console.log('（?? は「見つからなかった」だけ。--depth・--cap を上げるか、tools/routes.js の手順で確かめる）');
