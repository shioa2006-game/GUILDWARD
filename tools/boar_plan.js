// GUILDWARD — 依頼14「雪喰い大猪」の想定攻略手順を、手番ごとに組み立てる（ネタバレ。node でもページの中でも動く）
// design/missions/chapter2/m14 の6章「攻略の例」（型1〜5）を、そのときの盤面に当てはめる：
//   ねらいがない手番（大猪は「ねらう」）：ねらわれる仲間（体力のいちばん低い仲間）を、次の列の先に
//     氷の柱（型1・型2）／くぼ地の手前の氷（型4）／大岩・大きな雪玉／北の壁のつらら（型3）がある升へ立たせる
//   ねらいがある手番（大猪は「突進」）：列の上の仲間は列からよける。トビは置き発破を列の上へ（持っていれば）。
//     セナは、ふちで踏んばる列なら、ふちの手前の床を凍らせる（霜降りの杖）
//   目を回している間：みんなで大猪を攻める（型5の雪玉・ふちから押し落とす・爆心・矢・霜）
//   それ以外の手：取りまきの相手（ボット）。ナギは、手が空けば風鳴り石を鳴らす
// ボットは「ねらう→突進」の二拍子を読めないので、この手順の通しを主にする（10 2.1）。
//   node tools/boar_plan.js [GS|GT|...] [-v] [--full] [--seeds=N]   … 六つの編成で通す（--full：店の品を全部買った持ち物）
// v0.10：この手順は、同じ列を行き来して手づまりになることがある（柱を使いきったあと、えさの升の先にぶつける物がない往復）。
//   そのときは、えさの升の選び方を「ずらしの番号（seed）」で少しずらして、はじめから組みなおす（seed 0＝ずらさない＝v0.9.1 までと同じ手順）。
//   ずらしは、番号・手番・升から決まる（乱数の列を持たない）ので、同じ番号なら、いつも同じ手順になる。ページの中でも、手番ごとに同じ番号を渡せば同じ手順
'use strict';
(function () {
const IN_PAGE = typeof window !== 'undefined' && window.S21;
const S = IN_PAGE ? window.S21 : require(require('path').join(__dirname, '..', 'js', 'sim.js'));
const BOT = IN_PAGE ? window.BOT21 : require('./bot.js');
const GOOD = { pillar: 10, bomb: 10, fall: 9, hit: 8, ko: 12, foe: 1, wall: 0, brace: 0, edge: 0, stop: 0, hero: -20 };
const boss = (st) => st.units.find(u => u.boss && !u.ko);
const fc = (st) => { const b = boss(st); return b ? S.intents(st).find(r => r.id === b.id) || null : null; };
const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
// 北の壁ぎわのつららの真下で止まる列（型3）：リコがいて、つららが残っていれば、すきが作れる
function icicleAt(st, x, y) { return st.objs.some(o => !o.gone && o.k === 'icicle' && o.x === x && o.y === y); }
function chargeValue(st, ch) {
  if (!ch) return -5;
  let v = GOOD[ch.kind] !== undefined ? GOOD[ch.kind] : 0;
  const L = ch.path[ch.path.length - 1];
  if (ch.kind === 'wall' && L && icicleAt(st, L[0], L[1]) && S.unitById(st, 'riko') && !S.unitById(st, 'riko').ko) v = 7;
  return v;
}
// ねらわれる仲間をどかして、ねらいの列の先に何があるか（突進の手番に仲間がよけたあと）
function beyond(st, baitId) {
  const c = S.clone(st);
  for (const h of S.heroes(c)) h.acted = true;
  S.endPlayerPhase(c);
  const b = boss(c);
  if (!b || b.aim === undefined || b.aim === null) return null;
  const bait = S.unitById(c, baitId);
  if (bait) { bait.ko = true; }
  for (const h of S.heroes(c)) if (h.id !== baitId) h.ko = true;   // ほかの仲間も、突進の手番には列からよける
  try { return S.boarCharge(c, b, []); } catch (e) { return null; }
}
function moves(st, h) {
  const out = [];
  if (!h || h.ko || h.fixed) return out;
  const m = S.reach(st, h, { max: h.mv, linkCost: 2 });
  for (const [i] of m) { const x = i % st.W, y = (i / st.W) | 0; if (S.unitAt(st, x, y, h)) continue; const p = S.plan(st, h.id, { k: 'move', x, y }); if (p.ok) out.push(p); }
  return out;
}
// ボットに任せてよい手か：氷の柱を壊さない／すきのない大猪に手を出さない（動かすと列がずれる・毛皮にはじかれる）
function okBot(st, p) {
  const b = boss(st);
  const c = S.clone(st); S.apply(c, p);
  if (st.objs.some(o => !o.gone && o.k === 'icepillar' && S.objById(c, o.id).gone)) return false;
  if (b && !(b.flipped > 0)) { const b2 = S.unitById(c, b.id); if (b2 && !b2.ko && !(b2.flipped > 0) && (b2.x !== b.x || b2.y !== b.y || b2.hp === b.hp && p.intent.ref && p.intent.ref.u === b.id)) return false; }
  return true;
}
function botPick(st, hero, still) {
  let best = null, bs = -1e18;
  for (const p of BOT.candidates(st, hero)) {
    if (still && (p.intent.k === 'move' || (p.path && p.path.length > 1))) continue;
    if (p.intent.k === 'waft' && p.intent.ref && p.intent.ref.u && (S.unitById(st, p.intent.ref.u) || {}).team === 'h') continue;   // 仲間をあおぐ手は、段取りがくずれるので任せない
    if (!okBot(st, p)) continue;
    const c = S.clone(st); S.apply(c, p);
    const sc = BOT.evalState(c, 'greedy') - p.cost * 0.01;
    if (sc > bs) { bs = sc; best = p; }
  }
  return best;
}
// v0.10：えさの升の点数に足す、小さなずらし（seed 0 は 0）
function jitter(opts, st, x, y, amp) {
  const seed = (opts && opts.seed) | 0; if (!seed) return 0;
  let h = (Math.imul(seed, 2654435761) ^ Math.imul(st.turn | 0, 40503) ^ Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
  return (h % 1000) / 1000 * amp;
}
function onPath(ch, x, y) { return !!ch && ch.path.some((q, k) => k > 0 && q[0] === x && q[1] === y); }
// 大猪に入る傷が多い手（目を回している間）。ふちから落とす・雪玉もふくめて、写しで試す
function bestHit(st, hero, still) {
  const b = boss(st); if (!b) return null;
  let best = null, bs = 0;
  for (const p of BOT.candidates(st, hero)) {
    if (p.intent.k === 'move' || (still && p.path && p.path.length > 1)) continue;
    const c = S.clone(st); S.apply(c, p);
    const b2 = S.unitById(c, b.id);
    const d = (b.hp - (b2.ko ? 0 : b2.hp)) + (b2.ko ? 20 : 0);
    if (d > bs) { bs = d; best = p; }
  }
  return best;
}
// 一手番ぶんの行動を、写しの上で順に決める（ページでは、この並びを本物のクリックに置きかえる）
function turnActions(st0, opts) {
  opts = opts || {};
  const st = S.clone(st0);
  const out = [];
  const placed = new Set();   // この手番に、手順で立つ升を決めた仲間（ボットに動かさせない）
  const doP = (p, why) => { out.push({ hero: p.hero, intent: p.intent, why }); S.apply(st, p); if (p.intent.k === 'move') placed.add(p.hero); };
  const b = boss(st);
  if (st.mode !== 'combat') return out;
  // 大猪を倒したあと：残りの取りまきはボットで
  if (!b) { for (const h of S.heroes(st)) { if (h.ko || h.acted || st.mode !== 'combat') continue; const a = botPick(st, h.id, false); if (a) doP(a, 'bot'); } return out; }
  const f = fc(st);
  const charging = !!(f && f.charge);
  // ---- 突進の手番：列の上の仲間はよける。よける先は、突進の結果がいちばん良い升 ----
  if (charging) {
    for (let guard = 0; guard < 4; guard++) {
      const f2 = fc(st); if (!f2 || !f2.charge || f2.charge.kind !== 'hero') break;
      const h = S.unitById(st, f2.charge.hero);
      if (!h || h.acted) break;
      let best = null, bs = -1e9;
      for (const p of moves(st, h)) {
        if (p.stand[0] === h.x && p.stand[1] === h.y) continue;
        const c = S.clone(st); S.apply(c, p);
        const f3 = fc(c);
        const me = f3 && f3.charge && f3.charge.kind === 'hero' && f3.charge.hero === h.id;
        const sc = chargeValue(c, f3 && f3.charge) * 10 - (me ? 500 : 0) - p.cost;
        if (sc > bs) { bs = sc; best = p; }
      }
      if (!best) break;
      doP(best, 'dodge');
    }
    // トビ：置き発破を列の上に（すきにならない突進のとき）
    const t = S.unitById(st, 'tobi');
    const f4 = fc(st);
    if (t && !t.ko && !t.acted && st.up.setbomb && !st.setBomb && f4 && f4.charge && chargeValue(st, f4.charge) < 8) {
      for (let k = 1; k < f4.charge.path.length; k++) {
        const q = f4.charge.path[k];
        const p = S.plan(st, 'tobi', { k: 'blast', x: q[0], y: q[1], set: true });
        if (!p.ok) continue;
        const c = S.clone(st); S.apply(c, p); const f5 = fc(c);
        if (f5 && f5.charge && f5.charge.kind === 'bomb') { doP(p, 'setbomb'); break; }
      }
    }
    // セナ：ふちで踏んばる列なら、ふちの手前（止まる升）の床を凍らせる（霜降りの杖）
    const s = S.unitById(st, 'sena');
    const f6 = fc(st);
    if (s && !s.ko && !s.acted && st.up.staff2 && f6 && f6.charge && f6.charge.kind === 'brace') {
      const L = f6.charge.path[f6.charge.path.length - 1];
      const p = S.plan(st, 'sena', { k: 'freeze', x: L[0], y: L[1], floor: true });
      if (p.ok) { const c = S.clone(st); S.apply(c, p); const f7 = fc(c); if (f7 && f7.charge && f7.charge.kind === 'fall') doP(p, 'floor'); }
    }
  }
  // ---- ねらう手番：ねらわれる仲間を、列の先にぶつける物がある升へ ----
  const f8 = fc(st);
  if (f8 && !f8.charge && !(b.frozen > 0) && !(b.flipped >= 2)) {
    const baitId = f8.aimAt;
    const bait = S.unitById(st, baitId);
    if (bait && !bait.acted && !bait.ko) {
      let best = null, bs = -1e9;
      const cands = [{ p: null }].concat(moves(st, bait).map(p => ({ p })));
      for (const cd of cands) {
        const c = S.clone(st); if (cd.p) S.apply(c, cd.p);
        const f9 = fc(c);
        if (!f9 || f9.aimAt !== baitId) continue;
        const ch = beyond(c, baitId);
        let sc = chargeValue(c, ch) * 10;
        if (f9.target === baitId) sc -= 6;                 // 牙ではらわれる
        if (f9.aimNext === null || f9.aimNext === undefined) sc -= 30;   // 並べず、ねらいが定まらない
        const inc = S.intents(c).filter(r => r.target === baitId).reduce((a, r) => a + r.dmg, 0);
        sc -= inc * 4 + (inc >= S.unitById(c, baitId).hp ? 200 : 0);
        sc -= (cd.p ? cd.p.cost : 0) * 0.1;
        { const at = cd.p ? cd.p.stand : [bait.x, bait.y]; sc += jitter(opts, st, at[0], at[1], 30); }
        if (sc > bs) { bs = sc; best = cd.p; }
      }
      // 一手で良い升へ行けないときは、二手番かけて「列の先にぶつける物がある升」へ向かう（升ごとに、そこにいたらどうなるかを写しで調べる）
      if (bs < 40) {
        const goods = [];
        for (let y = 0; y < st.H; y++) for (let x = 0; x < st.W; x++) {
          const sf = S.surface(st, x, y);
          if (!sf.stand || S.unitAt(st, x, y)) continue;
          const c = S.clone(st); const u = S.unitById(c, baitId); u.x = x; u.y = y; u.z = sf.z;
          const v = chargeValue(c, beyond(c, baitId));
          if (v >= 7) goods.push([x, y, v]);
        }
        if (goods.length) {
          let best2 = null, b2 = 1e9;
          for (const p of moves(st, bait)) {
            const d = Math.min(...goods.map(g => Math.abs(g[0] - p.stand[0]) + Math.abs(g[1] - p.stand[1]) - g[2] * 0.3));
            const c = S.clone(st); S.apply(c, p);
            const inc = S.intents(c).filter(r => r.target === baitId).reduce((a, r) => a + r.dmg, 0);
            const sc = d + inc * 1.5 + (inc >= S.unitById(c, baitId).hp ? 100 : 0) + jitter(opts, st, p.stand[0], p.stand[1], 3);
            if (sc < b2) { b2 = sc; best2 = p; }
          }
          if (best2) best = best2;
        }
      }
      if (best) doP(best, 'bait');
      else placed.add(baitId);   // いまの升がいちばん良い：この手番は動かない
    }
  }
  // ---- すきがないとき：いま目を回させられる手（つららを射る・雪玉・木箱を上から・ふちから落とす）があれば打つ ----
  if (!(b.flipped > 0)) {
    for (const h of S.heroes(st)) {
      if (h.ko || h.acted || (boss(st) && boss(st).flipped > 0)) continue;
      let best = null, bs = 0;
      for (const p of BOT.candidates(st, h.id)) {
        if (p.intent.k === 'move' || (placed.has(h.id) && p.path && p.path.length > 1)) continue;
        const c = S.clone(st); S.apply(c, p);
        const b2 = S.unitById(c, b.id);
        if (!(b2.flipped > 0) && !b2.ko) continue;
        const fx = fc(c);
        const sc = 50 + (b.hp - (b2.ko ? 0 : b2.hp)) - (fx && fx.charge && fx.charge.kind === 'hero' ? 20 : 0);
        if (sc > bs) { bs = sc; best = p; }
      }
      if (best) doP(best, 'flip');
    }
  }
  // ---- 目を回している間：みんなで攻める ----
  if (boss(st) && boss(st).flipped > 0) {
    for (const h of S.heroes(st)) {
      if (h.ko || h.acted) continue;
      const p = bestHit(st, h.id, placed.has(h.id));
      if (p) doP(p, 'hit');
    }
  }
  // ---- 残りの手：取りまきの相手（ボット）。大猪のねらいの列には入らない。ナギは手が空けば風鳴り石 ----
  for (const h of S.heroes(st)) {
    if (h.ko || h.acted || st.mode !== 'combat') continue;
    if (h.id === 'nagi' && !opts.noChime) {
      const ch = st.objs.filter(o => !o.gone && o.k === 'chime' && !o.rung).map(o => S.plan(st, 'nagi', { k: 'waft', ref: { o: o.id } })).filter(p => p.ok).sort((a, b2) => a.cost - b2.cost)[0];
      if (ch) { const c = S.clone(st); S.apply(c, ch); const fx = fc(c); if (!(fx && fx.charge && fx.charge.kind === 'hero' && fx.charge.hero === 'nagi')) { doP(ch, 'chime'); continue; } }
    }
    const fb = fc(st);
    // 手順で立つ升を決めた仲間は、その場から（動かない手だけ）
    const a = botPick(st, h.id, placed.has(h.id));
    if (!a) continue;
    const c = S.clone(st); S.apply(c, a);
    const fa = fc(c);
    if (fa && fa.charge && fa.charge.kind === 'hero' && !(fb && fb.charge && fb.charge.kind === 'hero')) continue;   // 自分から列に入らない
    doP(a, 'bot');
  }
  return out;
}
// ルールだけで通す（記録つき）
function fight(st, verbose, maxTurns, opts) {
  const log = [];
  const flips = [];
  let taken = 0, charges = 0, hits = 0;
  const b0 = boss(st);
  for (let guard = 0; guard < (maxTurns || 30) && st.mode === 'combat' && !st.lost; guard++) {
    const f = fc(st);
    const line = ['T' + st.turn + ' 大猪' + (boss(st) ? boss(st).hp : 0) + (boss(st) && boss(st).flipped ? '(すき' + boss(st).flipped + ')' : '') + (boss(st) && boss(st).frozen ? '(凍)' : '') + ' 予告:' + (f ? (f.charge ? '突進→' + f.charge.kind + '「' + f.charge.text + '」' : f.line ? 'ねらう→' + (f.aimAt || '') + '（' + f.line.text + '）' : f.rest ? '休む' : f.frozen ? '凍って休む' : '-') : '-')];
    for (const a of turnActions(st, opts)) {
      if (st.mode !== 'combat') break;
      const p = S.plan(st, a.hero, a.intent);
      if (!p.ok) { line.push('  NG ' + a.hero + ' ' + JSON.stringify(a.intent) + ' ' + p.why); continue; }
      const evs = S.apply(st, p);
      const fl = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else fl.push(e); } }; w(evs);
      for (const e of fl) if (e.k === 'flip' && b0 && e.id === b0.id) flips.push('T' + st.turn + ':' + a.hero + ':' + a.intent.k + (a.intent.ref && a.intent.ref.o ? '>' + (S.objById(st, a.intent.ref.o) || {}).k : ''));
      const cap = fl.find(e => e.k === 'caption');
      line.push('  ' + a.hero + '[' + a.why + '] ' + a.intent.k + (a.intent.x !== undefined ? '@' + a.intent.x + ',' + a.intent.y : '') + (cap ? '「' + cap.text + '」' : ''));
    }
    if (st.mode !== 'combat' || st.lost) { log.push(line.join('\n')); break; }
    const evs = S.endPlayerPhase(st);
    const fl = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else fl.push(e); } }; w(evs);
    let lastCharge = '';
    for (const e of fl) {
      const u = S.unitById(st, e.id);
      if (e.k === 'dmg' && u && u.team === 'h') taken += e.n;
      if (e.k === 'chargeStart') lastCharge = 'charge';
      if (e.k === 'charge') { charges++; line.push('  （突進）' + e.kind + '「' + e.text + '」'); }
      if (e.k === 'flip' && b0 && e.id === b0.id) flips.push('T' + st.turn + ':突進');
      if (e.k === 'eatk' && e.charge) hits++;
    }
    { const ce = fl.filter(e => e.k === 'charge').pop(); if (ce && flips.length && flips[flips.length - 1] === 'T' + st.turn + ':突進') flips[flips.length - 1] += '(' + ce.kind + ')'; }
    line.push('  （敵の手番）' + S.heroes(st).map(h => h.id + ':' + h.hp + '@' + h.x + ',' + h.y).join(' ') + '　敵 ' + S.liveEnemies(st).filter(e => e.active).map(e => e.k + e.hp + '@' + e.x + ',' + e.y).join(' '));
    log.push(line.join('\n'));
  }
  if (verbose) console.log(log.join('\n'));
  return { win: st.mode !== 'combat' && !st.lost, lost: !!st.lost, bossTurn: st.stats.bossTurn || 0, flips, taken, charges, chargeHits: hits, turns: st.turn, furOff: !!st.flags.furOff, bossFall: !!st.stats.bossFall, log };
}
// v0.10：ずらしの番号を 0 から順に試し、はじめに勝てた手順を返す（make は、戦いの始めの盤面を作る関数。毎回、新しい盤面で試す）
function solve(make, opts) {
  opts = opts || {};
  const n = opts.seeds === undefined ? 12 : opts.seeds;
  let first = null;
  for (let seed = 0; seed <= n; seed++) {
    const st = make();
    const r = fight(st, false, opts.maxTurns || 40, { seed });
    r.seed = seed; r.st = st;
    if (r.win && (!opts.accept || opts.accept(r, st))) { if (opts.verbose) console.log(r.log.join(String.fromCharCode(10))); return r; }
    if (!first) first = r;
  }
  return first;
}
const API = { turnActions, fight, solve, beyond, chargeValue };
if (IN_PAGE) { window.BOAR21 = API; return; }
module.exports = API;

if (require.main === module) {
  const path = require('path');
  require(path.join(__dirname, '..', 'js', 'data.js'));
  const D = globalThis.D21;
  const PARTY = { GS: ['gard', 'sena'], GT: ['gard', 'tobi'], GN: ['gard', 'nagi'], ST: ['sena', 'tobi'], SN: ['sena', 'nagi'], TN: ['tobi', 'nagi'] };
  const args = process.argv.slice(2).filter(a => !a.startsWith('-'));
  const verbose = process.argv.includes('-v');
  const FULL = process.argv.includes('--full');
  const ALL = { bow: true, bow2: true, rope2: true, staff: true, gauntlet: true, bigbomb: true, hook: true, fan: true, staff2: true, gauntlet2: true, setbomb: true };
  let all = true;
  for (const pk of Object.keys(PARTY)) {
    if (args[0] && args[0] !== pk) continue;
    const up = FULL ? ALL : { rope2: true, hook: true };
    const seeds = +((process.argv.find(a => a.startsWith('--seeds=')) || '').slice(8) || 12);
    const r = solve(() => { const st = S.create(D.MAPS.m14, { party: ['riko'].concat(PARTY[pk]), up, hpb: 5 }); S.startCombat(st, 1, []); return st; }, { seeds, verbose });
    const st = r.st;
    if (!r.win) all = false;
    console.log((r.win ? 'OK ' : 'NG ') + 'm14 ' + pk + (FULL ? '（全部買った）' : '（最低限）') + (r.seed ? '〔ずらし ' + r.seed + '〕' : '') + '　倒れた仲間 ' + (st.stats.downs || 0) + '　大猪を倒した手番 ' + (r.bossTurn || '-') + '　戦いの手番 ' + r.turns + '　目を回した ' + r.flips.length + '回（' + r.flips.join(' ') + '）　突進 ' + r.charges + '回（仲間に当たった ' + r.chargeHits + '）　受けた傷 ' + r.taken + (r.furOff ? '　毛皮がはがれた' : '') + (r.bossFall ? '　くぼ地へ落ちた' : ''));
  }
  console.log(all ? '六つの編成で通せた' : '通せないものがある');
  process.exit(all ? 0 : 1);
}
})();
