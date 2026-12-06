/* 第三章 Mechanics Lab：実証中の決まり（誘う・風の通り道・川の流れと舟・霧）。
   本編（index.html）は、このファイルを読みこまない。js/sim.js の拡張点（EXT）へ入れるのは、Lab のページと、tools/chapter3-lab/c3_test.js だけ。
   ここにあるのは「第三章の正式仕様」ではなく、人が遊んで判断するための試作。数値は LURE・FLOW にまとめてあり、変えやすくしてある。 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory;
  else root.C3 = factory(root.S21);
})(typeof window !== 'undefined' ? window : globalThis, function (S) {
  'use strict';
  const { DIRS, ENEMY, HERO, EXT } = S;

  // ---------- 数値（変えやすいように一か所へ） ----------
  const LURE = { range: 4, hear: 3 };      // 笛の届く距離（キヌから音の升まで）／音の聞こえる広さ（音の升から敵まで）
  const FLOW = { wind: 2, raft: 2 };       // 手番の終わりに、風が運ぶ升数／舟が流れる升数
  // 切りかえ（Lab の画面から変える。地図をつくるときに st.c3.rule へ写すので、戻す・予告の写しでも同じ決まりで動く）
  const RULE = {
    flow: true,        // 風の通り道・川の流れを動かす（切ると、ただの床と水）
    mist: true,        // 霧（切ると、霧の升でもふつうに狙える）
    windHeroes: true,  // 風は、軽い仲間も運ぶ（切ると、敵と物だけ）
    lureNow: true,     // 誘う：吹いたその場で敵が歩く（切ると、次の敵の手番に、音の升へ向かう）
  };

  // ---------- 新しい仲間・物（Lab の中だけ） ----------
  HERO.kinu = { name: 'キヌ', role: '呼び子', hp: 6, mov: 4, verbs: ['lure'], verbName: '誘う', color: '#b9a8d8' };
  for (const list of [S.TOPS, S.PUSHABLE, S.PULLABLE]) if (!list.includes('raft')) list.push('raft');

  const idx = S.idx, inside = S.inside;
  const man = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
  const flowAt = (st, x, y) => (st.c3 && inside(st, x, y) ? st.c3.flow[idx(st, x, y)] : -1);
  const isWater = (st, x, y) => inside(st, x, y) && 'wr'.includes(st.t[idx(st, x, y)]);
  const mistAt = (st, x, y) => !!(st.c3 && st.c3.rule.mist && inside(st, x, y) && st.c3.mist[idx(st, x, y)]);
  const nameOf = (u) => (HERO[u.k] || ENEMY[u.k] || {}).name || '';

  // ---------- 地図をつくる（def.c3 = { flow:[行…], mist:[行…] }。flow の字：> v < ^、mist の字：m） ----------
  EXT.created = function (st, def) {
    if (!def.c3) return;
    const n = st.W * st.H;
    // noFlee：川や崖で行き来が切れても、敵は逃げない（本編の「届かない敵は2手番で去る」を、この地図では止める）
    const c3 = { flow: new Array(n).fill(-1), mist: new Array(n).fill(0), rule: Object.assign({}, RULE), noFlee: !!def.c3.noFlee };
    const arrows = '>v<^';
    for (let y = 0; y < st.H; y++) for (let x = 0; x < st.W; x++) {
      const i = idx(st, x, y);
      const f = def.c3.flow ? def.c3.flow[y][x] : '.';
      const d = arrows.indexOf(f);
      if (d >= 0 && st.t[i] !== 'v') c3.flow[i] = d;
      if (def.c3.mist && def.c3.mist[y][x] === 'm' && st.t[i] !== 'v') c3.mist[i] = 1;
      // 風の通り道には、霧がたまらない
      if (c3.flow[i] >= 0 && !'wr'.includes(st.t[i])) c3.mist[i] = 0;
    }
    st.c3 = c3;
    // 舟：水面と同じ高さに浮く、厚みのない足場（上に立てる。升の当たりは水面のまま）。
    // 厚み rh は「0 ではない、足しても高さが変わらない数」にする（sim の「厚みがなければ1」の決まりを通すため）
    for (const o of st.objs) if (o.k === 'raft') { o.z = st.h[idx(st, o.x, o.y)]; o.rh = Number.MIN_VALUE; }
    for (const u of st.units) { const s = S.surface(st, u.x, u.y); if (s.top && s.top.k === 'raft') u.z = s.z; }
  };

  // ---------- 霧：霧の中にいる者は、となりからしか狙えず、となりしか狙えない（矢・水の弾） ----------
  EXT.aim = function (st, x, y, tx, ty) {
    if (!st.c3 || !st.c3.rule.mist) return true;
    if (man(x, y, tx, ty) <= 1) return true;
    return !(mistAt(st, x, y) || mistAt(st, tx, ty));
  };
  function clearMist(st, cells, evs) {
    if (!st.c3) return;
    const gone = [];
    for (const [x, y] of cells) {
      if (!inside(st, x, y)) continue;
      const i = idx(st, x, y);
      if (st.c3.mist[i]) { st.c3.mist[i] = 0; gone.push([x, y]); }
    }
    if (gone.length) evs.push({ k: 'c3mist', cells: gone });
    return gone.length;
  }

  // ---------- 誘う ----------
  // 音の升のまわり hear 升にいる敵のうち、笛に応じる者（近い順。同じなら、敵の手番と同じ並び）
  function lureWho(st, x, y) {
    const out = [], deaf = [];
    for (const e of S.liveEnemies(st)) {
      if (e.gone) continue;
      const d = man(e.x, e.y, x, y);
      if (d > LURE.hear) continue;
      const E = ENEMY[e.k];
      if (E.big) { deaf.push({ id: e.id, why: E.name + 'は、笛に動じない' }); continue; }
      if (e.frozen > 0) { deaf.push({ id: e.id, why: '凍っている敵は、動けない' }); continue; }
      if (e.flipped > 0) { deaf.push({ id: e.id, why: 'ひっくり返っている' }); continue; }
      out.push({ e, d });
    }
    out.sort((a, b) => a.d - b.d || a.e.id.length - b.e.id.length || (a.e.id < b.e.id ? -1 : 1));
    return { list: out.map(q => q.e), deaf };
  }
  // 一体が、自分の歩き方・自分の移動で、音の升へ向かう。着けなければ、行ける升のうち音の升にいちばん近い升をめざす
  function lureStep(st, e, bx, by, evs) {
    const W = st.W;
    const near = S.reach(st, e, { max: e.mv });
    const all = S.reach(st, e, { max: 99 });
    let goal = -1, gd = 1e9, gc = 1e9;
    for (const [i, d] of all) {
      const m = man(i % W, (i / W) | 0, bx, by);
      if (m < gd || (m === gd && d.c < gc) || (m === gd && d.c === gc && i < goal)) { goal = i; gd = m; gc = d.c; }
    }
    if (goal < 0) return null;
    const full = S.pathTo(st, all, goal);
    let stop = 0;
    for (let k = full.length - 1; k >= 1; k--) {
      const ci = full[k];
      if (near.has(ci) && !S.unitAt(st, ci % W, (ci / W) | 0, e)) { stop = k; break; }
    }
    if (stop <= 0) return null;
    const pth = S.cellsXYZ(st, full.slice(0, stop + 1));
    const ci = full[stop];
    const from = [e.x, e.y, e.z];
    S.rouse(st, e);
    S.moveUnitTo(st, e, ci % W, (ci / W) | 0);
    if (S.fly(e)) e.z = pth[pth.length - 1][2];
    evs.push({ k: 'walk', id: e.id, path: pth, enemy: true });
    S.climbCheck(st, e, pth, evs);
    return { id: e.id, from, to: [e.x, e.y, e.z], path: pth };
  }
  function lureNow(st, x, y, evs) {
    const who = lureWho(st, x, y);
    const moved = [];
    for (const e of who.list) {
      S.rouse(st, e);   // 聞こえた眠っている敵は、歩けなくても起きる
      const r = lureStep(st, e, x, y, evs);
      if (r) moved.push(r);
    }
    return { moved, heard: who.list.map(e => e.id), deaf: who.deaf };
  }
  // 予告：写しの上で吹いてみる（画面のゴーストと、検証の「予告＝実際」に使う）
  function lureForecast(st, x, y) {
    const c = S.clone(st);
    if (!c.c3 || c.c3.rule.lureNow) return lureNow(c, x, y, []);
    const who = lureWho(c, x, y);
    return { moved: [], heard: who.list.map(e => e.id), deaf: who.deaf, later: true };
  }

  EXT.plan = function (st, u, I, ctx) {
    if (I.k !== 'lure') return null;
    if (!S.can(st, u.id, 'lure')) return { ok: false, why: '誘えるのは、呼び子の笛を持つ仲間だけ' };
    const x = I.x, y = I.y;
    if (!inside(st, x, y)) return { ok: false, why: '外' };
    const who = lureWho(st, x, y);
    if (!who.list.length) return { ok: false, why: who.deaf.length ? who.deaf[0].why : 'この升のまわり' + LURE.hear + '升に、笛の聞こえる敵がいない' };
    const cands = [];
    for (const i of ctx.dist.keys()) if (man(i % st.W, (i / st.W) | 0, x, y) <= LURE.range) cands.push(i);
    const best = ctx.pick(cands);
    if (best === null) return { ok: false, why: ctx.combat ? 'この手番では、笛の音が届かない（キヌから' + LURE.range + '升まで）' : '笛の音が届く場所がない', range: LURE.range };
    const sf = S.surface(st, x, y);
    return ctx.res(best, { tx: x, ty: y, tz: sf.void ? 0 : sf.z, range: LURE.range, heard: who.list.map(e => e.id) });
  };

  EXT.apply = function (st, u, I, evs, credit) {
    if (I.k !== 'lure') return null;
    const sf = S.surface(st, I.x, I.y);
    const z = sf.void ? 0 : sf.z;
    evs.push({ k: 'act', id: u.id, verb: 'lure', tx: I.x, ty: I.y, tz: z });
    evs.push({ k: 'c3lure', x: I.x, y: I.y, z, r: LURE.hear, from: [u.x, u.y, u.z] });
    const names = (ids) => { const m = {}; for (const id of ids) { const e = S.unitById(st, id); const n = nameOf(e); m[n] = (m[n] || 0) + 1; } return Object.keys(m).map(n => n + (m[n] > 1 ? '×' + m[n] : '')).join('・'); };
    if (st.c3 && !st.c3.rule.lureNow) {
      // 切りかえ「敵の手番に動く」：聞こえた敵に印をつける。次の敵の手番に、まず音の升へ歩いてから、その場でできる攻撃だけをする
      const who = lureWho(st, I.x, I.y);
      for (const e of who.list) { S.rouse(st, e); e.lure = [I.x, I.y]; }
      credit.text = '笛の音が鳴った。' + names(who.list.map(e => e.id)) + 'が、次の手番に音のほうへ向かう';
      return { keepMove: true };
    }
    const r = lureNow(st, I.x, I.y, evs);
    credit.lure = r;
    if (r.moved.length) credit.text = '笛の音に、' + names(r.moved.map(m => m.id)) + 'が寄ってきた';
    else credit.text = '笛の音は聞こえたが、' + names(r.heard) + 'は動けなかった';
    return { keepMove: true };   // 吹いたあとも、残りの移動はできる（吹いて、逃げる）
  };
  EXT.enemyTurn = function (st, e, evs) {
    if (st.c3 && st.c3.noFlee) e.stuck = 0;
    if (!e.lure) return false;
    const [bx, by] = e.lure; delete e.lure;
    lureStep(st, e, bx, by, evs);
    e._mv = e.mv; e.mv = 0; e.lured = 1;   // 歩きおえた。このあとは、その場でできる攻撃だけ（ふつうの思考を、移動0で通す）
    return false;
  };
  EXT.phaseEnd = function (st, evs, record) {
    for (const e of st.units) {
      if (e._mv !== undefined) { e.mv = e._mv; delete e._mv; }
      if (e.lured) {
        // 予告：「動かない」の印を、歩いた先の印に直す（赤い線が、音の升のほうへ伸びる）
        if (record) for (const r of record) if (r.id === e.id && r.idle) { delete r.idle; delete r.stuck; r.to = [e.x, e.y]; r.lured = true; }
        delete e.lured;
      }
      delete e.lure;
    }
  };

  // ---------- 流れ（風の通り道・川の流れ）：手番を終えると、敵が動く前に一度だけ動く ----------
  const IGNORE = ['icicle', 'torch', 'plate', 'den', 'fall'];
  function raftGroups(st) {
    const groups = new Map();
    for (const o of st.objs) if (!o.gone && o.k === 'raft') { const g = o.g || o.id; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(o); }
    return groups;
  }
  function ridersOf(st, pieces) {
    const on = (e) => pieces.some(p => p.x === e.x && p.y === e.y);
    return { units: st.units.filter(u => !u.ko && !u.gone && on(u) && u.z >= pieces[0].z), objs: st.objs.filter(o => !o.gone && o.k !== 'raft' && !IGNORE.includes(o.k) && on(o) && o.z >= pieces[0].z) };
  }
  // 舟ひとつ（つながった板ぜんぶ）を dir へ1升。行く先がすべて「同じ高さの水」で、ほかの物・人がいなければ動く
  function raftShift(st, pieces, dir, riders) {
    const [dx, dy] = DIRS[dir];
    const h0 = st.h[idx(st, pieces[0].x, pieces[0].y)];
    for (const p of pieces) {
      const nx = p.x + dx, ny = p.y + dy;
      if (!isWater(st, nx, ny) || st.h[idx(st, nx, ny)] !== h0) return false;
      if (pieces.some(q => q.x === nx && q.y === ny)) continue;
      if (st.objs.some(o => !o.gone && o.x === nx && o.y === ny && !IGNORE.includes(o.k) && !riders.objs.includes(o))) return false;
      const u = S.unitAt(st, nx, ny);
      if (u && !riders.units.includes(u)) return false;
    }
    for (const e of [...pieces, ...riders.units, ...riders.objs]) { e.x += dx; e.y += dy; }
    return true;
  }
  function raftMove(st, pieces, dirOf, steps, evs) {
    const riders = ridersOf(st, pieces);
    const all = [...pieces.map(p => ({ o: p })), ...riders.objs.map(o => ({ o })), ...riders.units.map(u => ({ u }))];
    const paths = all.map(q => { const e = q.o || q.u; return [[e.x, e.y, e.z]]; });
    let moved = 0;
    for (let k = 0; k < steps; k++) {
      const d = dirOf();
      if (d < 0 || !raftShift(st, pieces, d, riders)) break;
      moved++;
      all.forEach((q, j) => { const e = q.o || q.u; paths[j].push([e.x, e.y, e.z]); });
    }
    if (moved) evs.push({ k: 'group', evs: all.map((q, j) => ({ k: 'slide', ref: q.o ? { o: q.o.id } : { u: q.u.id }, path: paths[j], slip: true, raft: true })) });
    return { moved, riders, path: paths[0] };
  }
  function runRafts(st, evs, lines) {
    for (const pieces of raftGroups(st).values()) {
      const lead = pieces[0];
      const r = raftMove(st, pieces, () => (isWater(st, lead.x, lead.y) ? flowAt(st, lead.x, lead.y) : -1), FLOW.raft, evs);
      if (r.moved) lines.push('舟が流れにのって、' + r.moved + '升進んだ' + (r.riders.units.length ? '（' + r.riders.units.map(nameOf).join('・') + 'をのせて）' : ''));
    }
  }
  // 風：その升の風向きへ、ナギの「あおぐ」と同じ決まりで2升運ぶ（S.doWaft をそのまま使う。重い者・重い物は動かない）
  function runWind(st, evs, lines, unitsToo) {
    const list = [];
    const onWind = (e) => flowAt(st, e.x, e.y) >= 0 && !isWater(st, e.x, e.y);
    for (const o of st.objs) if (!o.gone && o.k !== 'raft' && onWind(o)) list.push({ ref: { o: o.id }, ent: o });
    if (unitsToo) for (const u of st.units) if (!u.ko && !u.gone && onWind(u)) list.push({ ref: { u: u.id }, ent: u });
    for (const q of list) { const [dx, dy] = DIRS[flowAt(st, q.ent.x, q.ent.y)]; q.key = q.ent.x * dx + q.ent.y * dy; }
    list.sort((a, b) => b.key - a.key || (a.ent.id < b.ent.id ? -1 : 1));   // 風下にあるものから
    let n = 0;
    for (const q of list) {
      const ent = q.ent;
      if (ent.gone || ent.ko) continue;
      const dir = flowAt(st, ent.x, ent.y);
      if (dir < 0) continue;
      const wi = S.waftInfo(st, q.ref, 'wind');
      if (!wi.ok || wi.chime) continue;
      if (wi.kind === 'h' && !st.c3.rule.windHeroes) continue;
      const [dx, dy] = DIRS[dir];
      const fake = { id: 'wind', x: ent.x - dx, y: ent.y - dy, z: ent.z };
      const credit = { who: ['wind'], text: '', kills: 0, combo: false, big: 0 };
      const sub = [];
      S.doWaft(st, fake, { k: 'waft', ref: q.ref, dir, d: FLOW.wind }, sub, credit, null);
      if (/^あおげなかった/.test(credit.text)) continue;
      for (const e of sub) if (!(e.k === 'act' && e.id === 'wind')) evs.push(e);
      lines.push('風の通り道：' + credit.text.replace('ナギの風にのって、', '風にのって、'));
      n++;
    }
    return n;
  }
  function snapshot(st) {
    const m = {};
    for (const u of st.units) m['u:' + u.id] = [u.x, u.y, u.z, !!(u.ko || u.gone)];
    for (const o of st.objs) m['o:' + o.id] = [o.x, o.y, o.z, !!o.gone];
    return m;
  }
  function flowDiff(a, b) {
    const out = [];
    for (const k in a) {
      const p = a[k], q = b[k];
      if (!q) continue;
      if (p[0] !== q[0] || p[1] !== q[1] || p[3] !== q[3]) out.push({ ref: k[0] === 'u' ? { u: k.slice(2) } : { o: k.slice(2) }, from: p.slice(0, 3), to: q.slice(0, 3), lost: q[3] && !p[3] });
    }
    return out;
  }
  EXT.turnEnd = function (st, evs, record) {
    if (!st.c3 || !st.c3.rule.flow || st.mode !== 'combat') return;
    const before = record ? snapshot(st) : null;
    const lines = [];
    runRafts(st, evs, lines);              // ① 舟が流れる
    runWind(st, evs, lines, true);         // ② 風が運ぶ（このあと、敵が動く）
    if (lines.length) evs.push({ k: 'caption', who: [], text: lines.join('／') });
    if (record) record.flow = flowDiff(before, snapshot(st));
  };
  // 探索中：風の通り道の「物」は、何か一つするたびに、止まるまで運ばれる（人と舟は、戦いの中でだけ動く）
  // 霧：あおぐ・発破で払える
  EXT.after = function (st, u, I, evs) {
    if (!st.c3) return;
    if (st.c3.rule.mist) {
      if (I.k === 'waft' && I.dir !== undefined) { const [dx, dy] = DIRS[I.dir]; clearMist(st, [1, 2, 3].map(k => [u.x + dx * k, u.y + dy * k]), evs); }
      if (I.k === 'blast' && !I.set) clearMist(st, [[0, 0], ...DIRS].map(([dx, dy]) => [I.x + dx, I.y + dy]), evs);
    }
    if (st.mode === 'explore' && st.c3.rule.flow) {
      const lines = [];
      for (let k = 0; k < 8; k++) if (!runWind(st, evs, lines, false)) break;
      if (lines.length) evs.push({ k: 'caption', who: [], text: lines.join('／') });
    }
  };

  // ---------- 舟を押す・引く・爆風で動かす：水の上を、つながった板ごとすべる ----------
  EXT.push = function (st, ent, isU, dir, evs, credit, opt) {
    if (isU || ent.k !== 'raft') return null;
    const pieces = raftGroups(st).get(ent.g || ent.id);
    // 自分の乗っている舟は、押しても引いても動かない（爆風は別。舟ごと押される）
    const actor = credit && credit.who ? S.unitById(st, credit.who[0]) : null;
    if (actor && opt.why !== 'blast' && pieces.some(p => p.x === actor.x && p.y === actor.y)) return { end: 'bump', path: [[ent.x, ent.y, ent.z]], moved: 0, iceUsed: false, crushed: 0, rollKills: 0 };
    const r = raftMove(st, pieces, () => dir, opt.dist || 1, evs);
    return { end: r.moved ? 'stop' : 'bump', path: r.path, moved: r.moved, iceUsed: false, crushed: 0, rollKills: 0 };
  };

  // 手番を終えたときの「流れ」の見こみ（画面の青い矢印）。予告の写しを使わずに、流れだけを進めてみる
  function flowForecast(st) {
    if (!st.c3 || !st.c3.rule.flow || st.mode !== 'combat') return [];
    const c = S.clone(st);
    const rec = [];
    EXT.turnEnd(c, [], rec);
    return rec.flow || [];
  }

  return { LURE, FLOW, RULE, flowAt, mistAt, isWater, lureWho, lureForecast, flowForecast, raftGroups, clearMist };
});
