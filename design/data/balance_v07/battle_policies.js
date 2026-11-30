// GUILDWARD 戦闘バランス研究：戦い方（方針）。ルールだけで戦う。乱数はない（同じ条件なら、同じ結果）
//
//   P1 direct  … 直接攻撃型。敵を射る・発破・凍らせる・押す・あおぐ、だけ。物（大岩・雪玉・木箱・つらら）にはさわらない。一手番先を読む
//   P2 safe    … 安全重視型。赤い線（受ける見こみ）を重く見て、近づかない（tools/bot.js の evade と同じ重み）
//   P3 terrain … 地形活用型。物も使う。落とす・転がす・上から当てる、で倒すほど良い。転がす物は、2体以上を倒せるときだけ使う
//   P4 combo   … 連携重視型。一手番ぶんの三人（ナギは運んだあと、もう一手）の手の並びを、幅をもってさがし、敵の手番まで進めた結果で選ぶ
//   P5 plan    … 計画型。P4 の探索を、何手番も先まで（ビーム探索）。待つ・並ばせる・さそう、が出てくる。重い（一つの戦いに数十秒〜数分）
//   greedy / simple / evade / patient … tools/bot.js のボットそのまま（前の版の記録とくらべるため。ナギの「運んだあとの一手」は使わない）
//   pass       … 何もしない
//   script     … m6・m14 の想定攻略手順（tools/plan_route.js・tools/boar_plan.js）
'use strict';

function perms(a) {
  if (a.length <= 1) return [a.slice()];
  const out = [];
  a.forEach((x, i) => { for (const r of perms(a.slice(0, i).concat(a.slice(i + 1)))) out.push([x].concat(r)); });
  return out;
}
const TERR = ['fall', 'void', 'drown', 'crush', 'rock', 'drop', 'ice', 'bump', 'away'];

function get(name, ctx) {
  const { S, BOT, id, opts } = ctx;
  const LEGACY = ['greedy', 'simple', 'evade', 'patient'];
  if (LEGACY.includes(name)) return { name, phase: (st) => { BOT.playerPhase(st, name); } };
  if (name === 'pass') return { name, phase: () => {} };
  if (name === 'script') return scripted(ctx);

  // ---- 評価 ----
  const terrKills = (st) => (st.stats.foeKo || []).filter(e => TERR.includes(e.how)).length;
  const downs = (st) => S.heroes(st).filter(h => h.ko).length;
  const evals = {
    direct: (st) => BOT.evalState(st, 'greedy'),
    safe: (st) => BOT.evalState(st, 'evade'),
    terrain: (st) => BOT.evalState(st, 'greedy') + terrKills(st) * (opts.terrW === undefined ? 60 : opts.terrW),
    combo: (st) => BOT.evalState(st, 'greedy') - downs(st) * 400,
    plan: (st) => BOT.evalState(st, 'greedy') - downs(st) * (opts.koPen === undefined ? 1500 : opts.koPen) + terrKills(st) * (opts.terrW || 0),
  };
  // 護衛の依頼（m12）：けが人の受ける見こみ・受けた傷を、とても重く（tools/v06_beam.js の escortScore と同じ考え）
  const escortTerm = (st) => {
    if (st.lost) return 0;
    let sc = 0;
    if (!S.escorts(st).length) return 0;
    if (st.mode === 'combat') for (const r of S.intents(st)) { const ids = [r.target].concat((r.also || []).map(a => a.id)); for (const q of ids) { const u = q && S.unitById(st, q); if (u && u.escort) sc -= 4000; } }
    for (const n of S.escorts(st)) if (n.found) sc -= (n.mhp - n.hp) * 8000;
    return sc;
  };
  // 物にさわる手か（P1 では選ばない）
  const usesObject = (p) => {
    const I = p.intent;
    if (I.k === 'move') return false;
    if (I.k === 'rope') return true;
    if (I.ref && I.ref.o) return true;
    if (I.k === 'freeze' && !I.ref) return true;      // 水・床・氷のかたまり
    if (I.k === 'blast') return false;                // 発破は、敵をねらう手として数える（爆風で物が動くことはある）
    return false;
  };
  // 発破が、敵をねらっているか（爆心か、となりに敵がいる）
  const blastHitsFoe = (st, p) => { const b = S.blastSet(st, p.intent.x, p.intent.y); return !!b.center || b.push.some(q => q.ref.u) || !!p.intent.set; };
  const rollsWithFew = (st, c) => {
    const moved = S.ROLLERS.some(k => st.objs.some(o => !o.gone && o.k === k && (() => { const q = S.objById(c, o.id); return !q || q.gone || q.x !== o.x || q.y !== o.y; })()));
    if (!moved) return false;
    return S.liveEnemies(st).length - S.liveEnemies(c).length < 2;
  };
  const filters = {
    direct: (st, p) => !usesObject(p) && (p.intent.k !== 'blast' || blastHitsFoe(st, p)),
  };
  // opts.only === 'direct'：P4・P5 の探索でも、物にさわる手を候補から外す（「直接攻撃だけで、うまく戦う」と「何でも使って、うまく戦う」をくらべるため）
  const planFilter = opts.only === 'direct' ? filters.direct : null;
  const useEscort = id === 'm12';
  const E = (kind) => (st) => { if (st.lost) return -1e9; let v = evals[kind](st); if (useEscort && (kind === 'combo' || kind === 'plan')) v += escortTerm(st); return v; };

  // ---- 一手番先を読む（P1〜P3） ----
  function choose(st, hero, kind) {
    const u = S.unitById(st, hero);
    if (!u || u.ko || u.acted) return null;
    const ev = E(kind), f = filters[kind];
    const base = ev(st);
    let best = null, bs = -1e18;
    for (const p of BOT.candidates(st, hero)) {
      if (f && !f(st, p)) continue;
      const c = S.clone(st);
      try { S.apply(c, p); } catch (e) { continue; }
      if (kind === 'terrain' && rollsWithFew(st, c)) continue;
      const sc = ev(c) - p.cost * 0.01;
      if (sc > bs) { bs = sc; best = p; }
    }
    if (best && bs <= base) return null;
    return best;
  }
  // 一人ぶん（ナギは、仲間を運んだあとに、もう一手を選ぶ）
  function heroTurn(st, h, kind) {
    for (let k = 0; k < 2; k++) {
      if (st.mode !== 'combat' || st.lost) return;
      const a = choose(st, h, kind);
      if (!a) return;
      S.apply(st, a);
      const u = S.unitById(st, h);
      if (!(u && u.carried && !u.acted)) return;
    }
  }
  function onePly(kind) {
    return { name: kind, phase: (st) => {
      const ids = S.heroes(st).filter(h => !h.ko && !h.acted).map(h => h.id);
      const ev = E(kind);
      let best = null;
      for (const o of perms(ids)) {
        const c = S.clone(st);
        for (const h of o) heroTurn(c, h, kind);
        const sc = ev(c);
        if (!best || sc > best.sc) best = { sc, order: o };
      }
      for (const h of best ? best.order : []) heroTurn(st, h, kind);
    } };
  }
  if (name === 'direct' || name === 'safe' || name === 'terrain') return onePly(name);

  // ---- 一手番ぶんの手の並びをさがす（P4・P5 の部品） ----
  const key = (st) => JSON.stringify([st.units.map(u => [u.x, u.y, u.hp, u.ko ? 1 : 0, u.frozen, u.acted ? 1 : 0]), st.objs.filter(o => !o.gone && S.PUSHABLE.includes(o.k)).map(o => [o.x, o.y, o.sz || 0]), st.setBomb ? [st.setBomb.x, st.setBomb.y] : 0]);
  function phasePlans(st, ev, BEAM) {
    const ids = S.heroes(st).filter(h => !h.ko && !h.acted).map(h => h.id);
    const orders = ids.length <= 3 ? perms(ids) : [ids, ids.slice().reverse(), ids.slice(1).concat(ids[0]), ids.slice(2).concat(ids.slice(0, 2))];
    const out = [], seen = new Set();
    for (const ord0 of orders) {
      const ord = [];
      for (const h of ord0) { ord.push(h); if (h === 'nagi' && S.RULES.nagiCarry) ord.push('nagi'); }
      let beam = [{ st, acts: [] }];
      for (const h of ord) {
        const next = [];
        for (const b of beam) {
          next.push(b);   // 何もしない（待つ）
          if (b.st.mode !== 'combat' || b.st.lost) continue;
          for (const p of BOT.candidates(b.st, h)) {
            if (planFilter && !planFilter(b.st, p)) continue;
            const c = S.clone(b.st);
            try { S.apply(c, p); } catch (e) { continue; }
            next.push({ st: c, acts: b.acts.concat([[h, p.intent]]) });
          }
        }
        for (const n of next) if (n.sc === undefined) n.sc = ev(n.st);
        next.sort((a, b) => b.sc - a.sc);
        const pick = [], ks = new Set();
        for (const n of next) { const k = key(n.st); if (ks.has(k)) continue; ks.add(k); pick.push(n); if (pick.length >= BEAM) break; }
        beam = pick;
      }
      for (const b of beam) { const k = key(b.st); if (seen.has(k)) continue; seen.add(k); out.push(b); }
    }
    return out;
  }
  // 敵の手番まで進めた結果で選ぶ
  function afterEnemy(b) {
    const c = S.clone(b.st);
    if (c.mode === 'combat' && !c.lost) S.endPlayerPhase(c);
    return c;
  }
  function replay(st, acts) {
    for (const [h, I] of acts) {
      if (st.mode !== 'combat' || st.lost) return true;
      const p = S.plan(st, h, I);
      if (!p.ok) return false;
      S.apply(st, p);
    }
    return true;
  }
  if (name === 'combo') {
    const BEAM = opts.beam || 4;
    return { name, phase: (st) => {
      const ev = E('combo');
      let best = null;
      for (const b of phasePlans(st, ev, BEAM)) { const sc = ev(afterEnemy(b)); if (!best || sc > best.sc) best = { sc, acts: b.acts }; }
      if (best) replay(st, best.acts);
    } };
  }
  if (name === 'plan') {
    const BEAM = opts.beam || 4, KEEP = opts.keep || 3, TURNS = opts.turns || 30;
    let plan = null, ti = 0;
    const ev = E('plan');
    const left = (st) => S.liveEnemies(st).length + (st.waves || []).filter(w => !w.done).reduce((a, w) => a + w.units.length, 0);
    const final = (st, t) => {
      if (st.lost) return -1e9 + t;
      if (st.mode !== 'combat') return 1e7 - t * 2000 + S.heroes(st).reduce((a, h) => a + (h.ko ? -1500 : h.hp * 10), 0) + (useEscort ? escortTerm(st) : 0) + terrKills(st) * (opts.terrW || 0);
      return ev(st) - left(st) * 30;
    };
    return { name,
      begin: (st) => {
        let states = [{ st: S.clone(st), turns: [], t: 0 }];
        for (let t = 0; t < TURNS; t++) {
          const next = [];
          let open = 0;
          for (const s0 of states) {
            if (s0.st.mode !== 'combat' || s0.st.lost) { next.push(s0); continue; }
            open++;
            for (const b of phasePlans(s0.st, ev, BEAM)) next.push({ st: afterEnemy(b), turns: s0.turns.concat([b.acts]), t: t + 1 });
          }
          if (!open) break;
          for (const n of next) n.sc = final(n.st, n.t);
          next.sort((a, b) => b.sc - a.sc);
          const ks = new Set(); states = [];
          for (const n of next) { const k = key(n.st) + (n.st.mode !== 'combat' ? 'W' + n.t : ''); if (ks.has(k)) continue; ks.add(k); states.push(n); if (states.length >= KEEP) break; }
        }
        plan = states[0].turns; ti = 0;
      },
      phase: (st) => {
        const acts = plan && plan[ti++];
        if (acts && replay(st, acts)) return;
        // 手順が尽きた・合わなくなったときは、一手番ぶんの探索に切りかえる
        const ev2 = E('combo');
        let best = null;
        for (const b of phasePlans(st, ev2, BEAM)) { const sc = ev2(afterEnemy(b)); if (!best || sc > best.sc) best = { sc, acts: b.acts }; }
        if (best) replay(st, best.acts);
      } };
  }
  throw new Error('方針が分からない：' + name);
}

// m6（大亀）・m14（大猪）：ボットは段取りを組めないので、想定攻略手順の道具で戦う。通らなければボットで
function scripted(ctx) {
  const { S, BOT, id, pk, lib } = ctx;
  return { name: 'script',
    begin: (st) => {
      const pair = pk.split(':')[0];
      try {
        if (id === 'm14') { const BP = require(lib.TOOL('boar_plan.js')); BP.fight(st, false, 40); return; }
        if (id === 'm6' && ['GS', 'GT', 'ST', 'GN'].includes(pair)) { const PR = require(lib.TOOL('plan_route.js')); PR.fight(st, pair, false); return; }
        if (id === 'm5' && ['GS', 'GT', 'ST'].includes(pair)) { const PR = require(lib.TOOL('plan_route.js')); PR.fight(st, pair, false); return; }
      } catch (e) { ctx.opts.scriptErr = e.message; }
    },
    phase: (st) => { BOT.playerPhase(st, 'greedy'); } };
}

module.exports = { get, perms };
