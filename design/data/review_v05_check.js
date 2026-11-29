// GUILDWARD — REVIEW_v0.5.md（第二章完結のあとの総合設計レビュー）に書いた事実と、v0.6 の改善案の確かめ
// ゲーム本体（js/・tools/）は読むだけ。地図・数値・ルールの変更は、メモリの中の写しにだけ当てる（何も書きかえない）。
// 解き方・敵の配置に触れる。
//
//   node design/data/review_v05_check.js              … 早い確かめ（経済・m12 の狼の到達・m10 のひと転がり）。1分ほど
//   node design/data/review_v05_check.js gear [依頼,…] … 持ち物と体力の切り分け（ボット。既定は m10,m12,m13。10分ほど）
//   node design/data/review_v05_check.js m12bot [案]   … m12 の現行（cur）と改善案（new）を、六組×手順でボットに通す
//   node design/data/review_v05_check.js m13bot [案]   … m13 の現行（cur）と改善案（new・lite）を、六組×持ち物でボットに通す
//   node design/data/review_v05_check.js m10roll       … m10 の「ひと転がりの最大」を、ほかの組・ボットの戦い方でも
//   node design/data/review_v05_check.js curve         … 依頼ごとの受けた傷（ボット。初期の三人の三組）。4分ほど
//   node design/data/review_v05_check.js m13edge       … m13 の v0.6 の地図で、「谷のふちで受ける」がルールとして成り立つか（すぐ終わる。2026-11-29 に追加）
//   node design/data/review_v05_check.js m12edge       … m12 の待ち伏せの二匹（(8,10)・(8,11)）を、谷へ落とす手（すぐ終わる。2026-11-29 に追加）
//   node design/data/review_v05_check.js m13hold [案] [組] [受ける所] … m13 を、物語の持ち物で、受ける場所を決めたボットに通す
//                                                        （案：new・g3・lite・g3lite／組：GS,GN,SN など／受ける所：free,low,south,mid。一組一か所で20秒ほど）
//
// 注意：ボットは、一手番先しか読まない。待って並ばせる・段のふちへさそう・けが人の前に立つ、といった段取りは組めない。
//       ボットの勝ち負け・手番数は、難しさそのものではない（「まっすぐ戦うと、どうなるか」の目安として読む）。
'use strict';
const path = require('path');
const fs = require('fs');
const Module = require('module');
const ROOT = path.resolve(__dirname, '..', '..');
const SIM = path.join(ROOT, 'js', 'sim.js');
const TOOLS = ['bot.js', 'routes.js', 'skip.js'].map(f => path.join(ROOT, 'tools', f));
const PARTY = { GS: ['riko', 'gard', 'sena'], GT: ['riko', 'gard', 'tobi'], ST: ['riko', 'sena', 'tobi'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'], TN: ['riko', 'tobi', 'nagi'] };
const PAIRS = Object.keys(PARTY);
// ランクによる体力の上のせ（その依頼を、必須の順に受けるころ。campaign.js の carry と同じ：ランクの番号）
const HPB = { m1: 0, m2: 0, m3: 1, m4: 1, m5: 1, m6: 2, m7: 3, m8: 3, m9: 4, m10: 4, m11: 4, m12: 4, m13: 5, m14: 5 };
// 物語で必ず持っている物
const STORY = {}; for (let i = 1; i <= 14; i++) STORY['m' + i] = i <= 2 ? {} : i <= 7 ? { rope2: true } : { rope2: true, hook: true };
const TIER1 = { bow: true, staff: true, gauntlet: true, bigbomb: true };   // 一段目の道具（第一章の店）
const ALL_UP = { bow: true, rope2: true, staff: true, gauntlet: true, bigbomb: true, hook: true, fan: true, staff2: true, gauntlet2: true, setbomb: true, bow2: true };
const flat = (evs) => { const out = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else out.push(e); } }; w(evs); return out; };

// ---------- 改善案（REVIEW_v0.5.md の4章。ここを変えれば、案を差しかえて確かめられる） ----------
// 波に組の指定（grp）を足す：その組の戦いの中でだけ出る（m12 の見張りの戦いでは出ない）
const P_WAVE = [
  ['waveGrp1', 'if (w.done || w.turn > st.turn) continue;', 'if (w.done || w.turn > st.turn || (w.grp && w.grp !== st.grp)) continue;'],
  ['waveGrp2', 'function pendingWaves(st) { return (st.waves || []).filter(w => !w.done).length; }', 'function pendingWaves(st) { return (st.waves || []).filter(w => !w.done && (!w.grp || w.grp === st.grp)).length; }'],
];
const M12 = {
  cur: { dens: [[5, 9], [6, 10], [3, 8], [1, 10], [2, 9]], golem: [5, 11] },
  // 改善案：追っ手のねぐらを下の段のまんなかへ／西の群れ（第3手番）／荷馬車の前の待ち伏せ（第5手番）／けが人の体力8
  new: { dens: [[6, 8], [7, 10], [8, 9], [5, 10]], golem: [6, 11], hp: 8,
    wave: [{ turn: 3, at: [[0, 5], [1, 6], [1, 4]] }, { turn: 5, at: [[8, 10], [8, 11], [12, 8]] }] },
};
const M13 = {
  cur: {},
  // 改善案：一つの巣（二つの組を一つに）／東の坂を下の段までのばす／氷の岩人形+1・雪狼+2・射手+1
  new: { merge: true, eastSlope: true, add: [{ k: 'icegolem', x: 2, y: 8 }, { k: 'wolf', x: 3, y: 2 }, { k: 'wolf', x: 9, y: 3 }, { k: 'archer', x: 10, y: 4, wake: 6 }] },
  // 軽い案（きついときの下げ先）：氷の岩人形+1・射手+1 だけ
  lite: { merge: true, eastSlope: true, add: [{ k: 'icegolem', x: 2, y: 8 }, { k: 'archer', x: 10, y: 4, wake: 6 }] },
  // 下げ先①（2026-11-29 に追加）：足した氷の岩人形 (2,8) を、雪狼に置きかえる（14体のまま。岩人形は3体）
  g3: { merge: true, eastSlope: true, add: [{ k: 'wolf', x: 2, y: 8 }, { k: 'wolf', x: 3, y: 2 }, { k: 'wolf', x: 9, y: 3 }, { k: 'archer', x: 10, y: 4, wake: 6 }] },
  g3lite: { merge: true, eastSlope: true, add: [{ k: 'wolf', x: 2, y: 8 }, { k: 'archer', x: 10, y: 4, wake: 6 }] },
};
function m12def(D, v) {
  const m = Object.assign({}, D.MAPS.m12);
  m.enemies = m.enemies.filter(e => e.grp !== 2).concat(v.dens.map(([x, y]) => ({ k: 'wolf', x, y, wake: 0, grp: 2, hide: true })), v.golem ? [{ k: 'icegolem', x: v.golem[0], y: v.golem[1], wake: 0, grp: 2, hide: true }] : []);
  if (v.wave) m.waves = v.wave.map(w => ({ turn: w.turn, grp: 2, text: '遠ぼえ', units: w.at.map(([x, y, k]) => ({ k: k || 'wolf', x, y })) }));
  if (v.hp) m.npcs = m.npcs.map(n => Object.assign({}, n, { hp: v.hp }));
  return m;
}
function m13def(D, v) {
  const setRow = (rows, y, x, ch) => { const r = rows.slice(); r[y] = r[y].slice(0, x) + ch + r[y].slice(x + ch.length); return r; };
  const m = Object.assign({}, D.MAPS.m13);
  let en = m.enemies.map(e => Object.assign({}, e));
  if (v.merge) en = en.map(e => Object.assign(e, { grp: 1 }));
  for (const a of v.add || []) en.push(Object.assign({ wake: 4, grp: 1 }, a));
  m.enemies = en;
  if (v.eastSlope) { m.hmap = setRow(m.hmap, 10, 10, '23'); m.tmap = setRow(m.tmap, 10, 10, 'ff'); }
  return m;
}

// ---------- 読みこみ（sim.js の写しに差しかえを当てられる） ----------
function load(patches) {
  let src = fs.readFileSync(SIM, 'utf8');
  for (const [label, from, to, want] of patches || []) {
    const n = src.split(from).length - 1;
    if (n !== (want || 1)) throw new Error('差しかえ「' + label + '」が ' + n + ' か所に当たった（本体が変わった？）');
    src = src.split(from).join(to);
  }
  const m = { exports: {} };
  new Function('module', src)(m);
  const S = m.exports;
  for (const f of TOOLS.concat([SIM])) delete require.cache[require.resolve(f)];
  const cm = new Module(SIM); cm.filename = SIM; cm.exports = S; cm.loaded = true;
  require.cache[require.resolve(SIM)] = cm;   // tools/bot.js などが、この写しを使う
  if (!globalThis.D21) require(path.join(ROOT, 'js', 'data.js'));
  const D = globalThis.D21;
  const BOT = require(TOOLS[0]), ROUTES = require(TOOLS[1]), SKIP = require(TOOLS[2]);
  // 一つの戦い。policy：greedy／evade／patient（tools/bot.js）・pass（何もしない）
  function fight(st, policy, maxTurns, o) {
    o = o || {};
    const r = { policy, result: '', turns: 0, taken: 0, downs: 0, escortHurt: 0, escortHit: 0, firstEscortHit: null, track: [], pool: S.heroes(st).reduce((s, h) => s + h.mhp, 0), foes: {}, bit: {} };
    const ids = S.heroes(st).map(h => h.id);
    let t = 0;
    while (st.mode === 'combat' && !st.lost && t < (maxTurns || 40)) {
      for (const e of S.liveEnemies(st)) if (e.active) r.foes[e.id] = 1;
      if (policy !== 'pass') BOT.playerPhase(st, policy);
      if (st.mode !== 'combat' || st.lost) break;
      if (o.onTurn) o.onTurn(st, r, t);
      const line = [];
      for (const e of flat(S.endPlayerPhase(st))) {
        if (e.k === 'dmg' && ids.includes(e.id)) r.taken += e.n;
        const u = e.id && S.unitById(st, e.id);
        if (e.k === 'dmg' && u && u.escort) { r.escortHurt += e.n; r.escortHit++; if (r.firstEscortHit === null) r.firstEscortHit = t + 1; }
        if (e.k === 'ko' && ids.includes(e.id)) r.downs++;
        if (e.k === 'eatk') { r.bit[e.id] = 1; line.push(e.id + '>' + e.target); }
        if (e.k === 'spawn') for (const q of e.units) r.foes[q.id] = 1;
      }
      r.track.push(line.join(' '));
      t++;
    }
    r.turns = t + (st.mode !== 'combat' || st.lost ? 1 : 0);
    r.result = st.lost ? 'lose' : st.mode !== 'combat' ? 'win' : 'timeout';
    r.nFoes = Object.keys(r.foes).length; r.nBit = Object.keys(r.bit).length;
    return r;
  }
  // 依頼を通す（探索は tools/routes.js の手順、戦いはボット。勝てなければ、次の方針で戦いの前からやりなおす）
  function run(id, pk, o) {
    o = o || {};
    const def = o.def || D.MAPS[id];
    const st = S.create(def, { party: PARTY[pk.split(':')[0]], up: Object.assign({}, o.up || STORY[id]), hpb: o.hpb === undefined ? HPB[id] : o.hpb });
    if (def.startFight) S.startCombat(st, def.startFight, []);
    const fights = [];
    const fightNow = () => {
      while (st.mode === 'combat' && !st.lost) {
        const st0 = S.clone(st);
        const pols = o.policyFor ? o.policyFor(fights.length) : (o.policies || ['greedy', 'evade']);
        let last = null, c = null;
        for (const pol of pols) { c = S.clone(st0); last = fight(c, pol, o.maxTurns || 40, o); if (last.result === 'win') break; }
        for (const k of Object.keys(st)) delete st[k]; Object.assign(st, c);
        fights.push(last);
        if (last.result !== 'win') return false;
      }
      return true;
    };
    let ok = true;
    for (const step of o.route || (ROUTES[id] && ROUTES[id][pk]) || []) {
      if (!fightNow()) { ok = false; break; }
      if (o.stopWhenDone && S.objective(st).done) break;
      const [hero, intent0, skipIf] = step;
      if (skipIf && SKIP.skipped(S, st, skipIf)) continue;
      const p = S.plan(st, hero, SKIP.resolveRef(S, st, intent0));
      if (!p.ok) { if (o.softRoute) continue; ok = false; break; }
      S.apply(st, p);
    }
    if (ok && !fightNow()) ok = false;
    const obj = S.objective(st);
    return { ok: ok && (!!st.flags.cleared || obj.done), fights, st, obj };
  }
  return { S, D, BOT, ROUTES, fight, run };
}
const total = (fights) => { const t = { turns: 0, taken: 0, downs: 0, nF: 0, nB: 0, eh: 0, ed: 0, pool: fights.length ? fights[0].pool : 0 }; for (const q of fights) { t.turns += q.turns; t.taken += q.taken; t.downs += q.downs; t.nF += q.nFoes; t.nB += q.nBit; t.eh += q.escortHit; t.ed += q.escortHurt; } return t; };
const line = (r) => { const t = total(r.fights); return (r.ok ? 'OK ' : 'NG ') + '手番' + t.turns + ' 受けた傷' + t.taken + '/' + t.pool + '（' + (t.pool ? Math.round(100 * t.taken / t.pool) : 0) + '%） 倒れた' + t.downs + ' 一度も攻撃せずに倒れた敵' + (t.nF - t.nB) + '/' + t.nF + (t.eh ? ' けが人' + t.eh + '回・傷' + t.ed : '') + ' 倒した数' + JSON.stringify(r.st.stats.kills || {}) + ' 方針' + r.fights.map(q => q.policy[0]).join(''); };

// ---------- 1. 経済・功績・敵の数（実装値） ----------
function economy() {
  const g = load();
  const D = g.D, S = g.S;
  console.log('\n■ 報酬・功績・敵の数（js/data.js の値から）');
  const cum = { coins: 0, merit: 0, chest: 0 };
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm14', 'm13']) {
    const r = D.req(id), m = D.MAPS[r.map];
    const chest = (m.objs || []).filter(o => o.k === 'chest' && o.coins).reduce((s, o) => s + o.coins, 0);
    const sack = r.reward.perSack ? r.reward.perSack * 3 : 0;
    cum.coins += r.reward.coins + sack; cum.chest += chest; cum.merit += r.reward.merit;
    const star = D.RANKS.filter(k => cum.merit >= k.merit).pop().star;
    const en = (m.enemies || []).concat(...(m.waves || []).map(w => w.units));
    const hp = en.reduce((s, e) => s + (e.hp || S.ENEMY[e.k].hp), 0);
    console.log('  ' + id + ' 報酬' + (r.reward.coins + sack) + ' 宝箱' + chest + ' 功績' + r.reward.merit + ' ｜累計 報酬' + cum.coins + '・宝箱こみ' + (cum.coins + cum.chest) + '・功績' + cum.merit + '（★' + star + '）｜敵' + en.length + '体・体力の合計' + hp);
  }
  console.log('  店の品の合計 ' + D.SHOP.reduce((s, x) => s + x.cost, 0) + '（' + D.SHOP.map(s => s.id + ':' + s.cost).join(' ') + '）');
  console.log('  印のごほうびの銀貨 ' + D.LEDGER.reduce((s, t) => s + (t.coins || 0), 0) + '／印の数 ' + Object.values(D.STAMPS).reduce((s, l) => s + l.length, 0));
  console.log('  冒険者の体力（★1→★7）：' + Object.keys(S.HERO).map(k => S.HERO[k].name + ' ' + S.HERO[k].hp + '→' + (S.HERO[k].hp + 6)).join('、'));
  console.log('  敵（体力・傷・移動）：' + Object.keys(S.ENEMY).map(k => S.ENEMY[k].name + ' ' + S.ENEMY[k].hp + '・' + S.ENEMY[k].atk + '・' + S.ENEMY[k].mov).join('、'));
}
// ---------- 2. m12：冒険者が何もしないとき、狼はいつ・何匹で、けが人に届くか ----------
function m12time(names) {
  for (const name of names) {
    const g = load(P_WAVE), S = g.S, def = m12def(g.D, M12[name]);
    console.log('\n■ m12（' + (name === 'cur' ? '現行' : '改善案') + '）：見つけたあと、冒険者が何もしないとき');
    for (const pk of ['GS', 'GS:A', 'GS:none']) {
      const rows = []; let n = 0;
      const r = g.run('m12', pk, { def, policyFor: (i) => i === 0 ? ['greedy'] : ['pass'], maxTurns: 12,
        onTurn: (st) => { if (st.grp !== 2) return; n++; rows.push('    第' + n + '手番 敵:' + S.liveEnemies(st).filter(e => e.active).map(e => (e.k === 'icegolem' ? '岩' : '') + '(' + e.x + ',' + e.y + ')').join('') + ' けが人:' + st.units.filter(u => u.escort).map(u => '(' + u.x + ',' + u.y + ')体力' + u.hp).join('')); } });
      const f = r.fights[r.fights.length - 1];
      console.log('  近道 ' + (pk === 'GS' ? 'A・B ともひらく' : pk === 'GS:A' ? 'A だけ' : 'なし') + '：けが人が最初にかまれる ＝ 第' + f.firstEscortHit + '手番／倒れる ＝ 第' + f.turns + '手番');
      rows.forEach((l, i) => console.log(l + '  → かむ: ' + (f.track[i] || 'なし')));
    }
  }
}
function m12bot(names) {
  for (const name of names) {
    const g = load(P_WAVE), def = m12def(g.D, M12[name]);
    console.log('\n■ m12（' + (name === 'cur' ? '現行' : '改善案') + '）をボットで（手順：その組らしい近道を両方／:A 上だけ／:none なし／:pull 引き鉤だけ）');
    for (const gear of ['物語の持ち物', '全部買った']) for (const pair of PAIRS) for (const rt of ['', ':A', ':none', ':pull']) {
      const pk = pair + rt;
      let r; try { r = g.run('m12', pk, { def, up: gear === '全部買った' ? ALL_UP : undefined }); } catch (e) { console.log('  ' + gear + ' ' + pk + ' エラー ' + e.message); continue; }
      console.log('  ' + gear + ' ' + pk + ' ' + line(r));
    }
  }
}
// ---------- 3. m13 ----------
function m13bot(names) {
  // 西の坂 → 中の段 → 東の坂 → 上の段（宝箱へは行かない。全滅したら止める。歩けない手はとばす）
  const route = [['riko', { k: 'move', x: 6, y: 10 }], ['riko', { k: 'move', x: 1, y: 9 }], ['riko', { k: 'move', x: 1, y: 5 }], ['riko', { k: 'move', x: 11, y: 7 }], ['riko', { k: 'move', x: 11, y: 4 }], ['riko', { k: 'move', x: 6, y: 2 }]];
  for (const name of names) {
    const g = load(), def = m13def(g.D, M13[name]);
    console.log('\n■ m13（' + (name === 'cur' ? '現行' : name === 'new' ? '改善案' : '軽い案') + '）をボットで');
    for (const [gear, up] of [['物語の持ち物', STORY.m13], ['一段目の道具', Object.assign({}, STORY.m13, TIER1)], ['全部買った', ALL_UP]]) for (const pk of PAIRS) {
      let r; try { r = g.run('m13', pk, { def, up, route, softRoute: true, stopWhenDone: true, maxTurns: 32 }); } catch (e) { console.log('  ' + gear + ' ' + pk + ' エラー ' + e.message); continue; }
      console.log('  ' + gear + ' ' + pk + ' ' + line(r) + (r.obj.done ? '' : ' 残り' + r.obj.left));
    }
  }
}
// ---------- 4. 持ち物と体力の切り分け ----------
function gear(ids) {
  const g = load();
  console.log('\n■ 持ち物と体力の切り分け（ボット）。story＝物語の持ち物／tier1＝＋一段目の道具四つ／full＝全部／_hp0＝ランクの体力なし／full-◯＝二段目を一つ外す');
  const OWNER = { bow2: 'R', setbomb: 'T', gauntlet2: 'G', staff2: 'S', fan: 'N' };
  for (const id of ids) for (const pk of PAIRS) {
    const one = (label, o) => { let r; try { r = g.run(id, pk, o); } catch (e) { console.log('  ' + id + ' ' + pk + ' ' + label + ' エラー ' + e.message); return; } console.log('  ' + id + ' ' + pk + ' ' + label + ' ' + line(r)); };
    one('story', {}); one('story_hp0', { hpb: 0 });
    one('tier1', { up: Object.assign({}, STORY[id], TIER1) });
    one('full', { up: ALL_UP }); one('full_hp0', { up: ALL_UP, hpb: 0 });
    for (const t of Object.keys(OWNER)) { if (OWNER[t] !== 'R' && !pk.includes(OWNER[t])) continue; const up = Object.assign({}, ALL_UP); delete up[t]; one('full-' + t, { up }); }
  }
}
// ---------- 5. m10：ひと転がりで、何体倒せるか ----------
function m10roll(full) {
  const g = load(), S = g.S, D = g.D;
  const census = (pk, up, policy, maxT) => {
    const def = D.MAPS.m10;
    const st = S.create(def, { party: PARTY[pk], up: Object.assign({}, up), hpb: HPB.m10 });
    S.startCombat(st, def.startFight, []);
    for (let t = 1; t <= maxT && st.mode === 'combat' && !st.lost; t++) {
      const live = S.liveEnemies(st).filter(e => e.active);
      const lanes = {}; for (const e of live) lanes[e.x] = (lanes[e.x] || []).concat([e.y]);
      let best = { n: 0, what: '' };
      for (const h of S.heroes(st)) { if (h.ko) continue; for (const p of S.options(st, h.id)) { const c = S.clone(st); c.stats.bestRoll = 0; S.apply(c, p); const n = c.stats.bestRoll || 0; if (n > best.n) best = { n, what: h.id + ' ' + p.intent.k + (p.intent.ref ? ' ' + (p.intent.ref.o || '') : '') }; } }
      console.log('    第' + t + '手番 敵' + live.length + '体（関所の段の上 ' + live.filter(e => e.y <= 4).length + '）列ごとの y：' + Object.keys(lanes).map(k => 'x' + k + '[' + lanes[k].sort((a, b) => a - b).join(',') + ']').join(' ') + ' → ひと転がりの最大 ' + best.n + '体' + (best.what ? '（' + best.what + '）' : ''));
      if (policy === 'pass') S.endPlayerPhase(st); else { g.BOT.playerPhase(st, policy); if (st.mode === 'combat') S.endPlayerPhase(st); }
    }
  };
  console.log('\n■ m10：その手番に、だれかが転がす物を一つ動かして倒せる数の最大（印①は 4体以上）');
  for (const pk of full ? ['GS', 'GT', 'ST', 'GN', 'SN', 'TN'] : ['GS']) { console.log('  ' + pk + '：冒険者は出発の升で待つ（何もしない）'); census(pk, STORY.m10, 'pass', 8); }
  for (const pk of full ? ['GS', 'GT', 'ST'] : ['GS']) { console.log('  ' + pk + '：ボットがふつうに戦う（一段目の道具あり）'); census(pk, Object.assign({}, STORY.m10, TIER1), 'greedy', 9); }
}

// ---------- 6. 難しさの曲線（ボット。初期の三人の組＝ガルド・セナ・トビの三通り） ----------
function curve() {
  const g = load();
  console.log('\n■ 依頼ごとの、受けた傷（三人の体力の合計に対する割合）。ボット・初期の三人の三組。m6・m14（強敵）はボットが段取りを組めないので見ない');
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13']) {
    const row = [];
    for (const [label, full] of [['物語の持ち物', false], ['全部買った', true]]) {
      const cells = [];
      for (const pk of ['GS', 'GT', 'ST']) {
        if (id === 'm3' && pk !== 'GS') continue;                       // m3 はトビを選べない
        const up = Object.assign({}, STORY[id], ['m1', 'm2'].includes(id) && pk !== 'GS' ? { rope2: true } : {}, full ? ALL_UP : {});   // m1・m2 のトビ入りは受けなおし
        let r; try { r = g.run(id, pk, { up }); } catch (e) { cells.push(pk + ' エラー'); continue; }
        const t = total(r.fights);
        cells.push(pk + ' ' + (r.ok ? '' : '×') + (t.pool ? Math.round(100 * t.taken / t.pool) : 0) + '%' + (t.downs ? '（倒れ' + t.downs + '）' : ''));
      }
      row.push(label + '：' + cells.join('・'));
    }
    console.log('  ' + id + ' ' + row.join(' ｜ '));
  }
}

// ---------- 7. m13（v0.6 の地図）：「谷のふちで受ける」は、ルールとして成り立つか（2026-11-29 に追加） ----------
// トビのいない組が、買い物なしで、氷の岩人形を手ぎわよく片づけられるか（人の補足）の、ルールの段の確かめ。通しの確かめではない。
function m13edge() {
  const g = load(), S = g.S, D = g.D;
  const mk = (party) => S.create(m13def(D, M13.new), { party, up: Object.assign({}, STORY.m13), hpb: HPB.m13 });
  const place = (st, id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); return u; };
  const only = (st, keep) => { for (const e of st.units) if (e.team === 'e' && e !== keep) { e.ko = true; e.gone = true; } };
  const combat = (st) => { st.mode = 'combat'; st.turn = 1; st.grp = 1; for (const e of st.units) if (e.team === 'e' && !e.ko) e.active = true; for (const h of S.heroes(st)) { h.acted = false; h.mv = S.HERO[h.k].mov; } };
  let pass = 0, fail = 0;
  const ok = (c, msg) => { if (c) pass++; else fail++; console.log('  ' + (c ? 'ok ' : 'NG ') + msg); };
  console.log('\n■ m13（v0.6 の地図・物語の持ち物）：谷のふちで受ける手の、ルールの確かめ');
  { // 1. ふちの列の岩人形を、籠手なしのガルドが谷へ
    const st = mk(PARTY.GN), e = st.units.find(u => u.k === 'icegolem'); only(st, e); combat(st);
    place(st, e.id, 6, 12); place(st, 'gard', 6, 11); place(st, 'riko', 5, 12); place(st, 'nagi', 2, 11);
    const p = S.plan(st, 'gard', { k: 'push', ref: { u: e.id }, dir: 1 }); if (p.ok) S.apply(st, p);
    ok(p.ok && e.ko, 'ふちの列 (6,12) の氷の岩人形を、ガルド（籠手なし）が南へ押す → 谷へ落ちて倒れる');
    const st2 = mk(PARTY.GN), e2 = st2.units.find(u => u.k === 'icegolem'); only(st2, e2); combat(st2);
    place(st2, e2.id, 6, 11); place(st2, 'gard', 6, 10); place(st2, 'riko', 3, 11); place(st2, 'nagi', 2, 11);
    ok(!S.plan(st2, 'gard', { k: 'push', ref: { u: e2.id }, dir: 1 }).ok, '一つ北 (6,11) の岩人形は、平らなので押せない（ふちの列まで来させる必要がある）');
  }
  { // 2. y=11 の雪狼：押す・あおぐ → ふちの氷をすべって谷へ
    for (const [who, label] of [['gard', 'ガルドが押す'], ['nagi', 'ナギがあおぐ']]) {
      const st = mk(PARTY.GN), e = st.units.find(u => u.k === 'wolf'); only(st, e); combat(st);
      place(st, e.id, 6, 11); place(st, who, 6, 10); place(st, 'riko', 3, 11); place(st, who === 'gard' ? 'nagi' : 'gard', 2, 11);
      const p = S.plan(st, who, { k: who === 'gard' ? 'push' : 'waft', ref: { u: e.id }, dir: 1 }); if (p.ok) S.apply(st, p);
      ok(p.ok && e.ko, '(6,11) の雪狼を、' + label + ' → ふちの氷をすべって谷へ');
    }
  }
  { // 3. ナギの木箱
    const st = mk(PARTY.SN), e = st.units.find(u => u.k === 'icegolem'); only(st, e); combat(st);
    place(st, e.id, 7, 11); place(st, 'nagi', 4, 11); place(st, 'riko', 2, 11); place(st, 'sena', 2, 12);
    const c = st.objs.find(o => o.k === 'crate' && o.x === 5 && o.y === 11);
    const p = S.plan(st, 'nagi', { k: 'waft', ref: { o: c.id }, dir: 0 }); const hp0 = e.hp; if (p.ok) S.apply(st, p);
    ok(p.ok && hp0 - e.hp === 3 && c.gone, 'ナギが木箱 (5,11) を、2升先の岩人形 (7,11) へあおぐ → 傷3。木箱はこわれる（一度きり）');
  }
  for (const kind of ['icegolem', 'wolf']) { // 4. えさ：リコをふちの列、ガルドをその北
    const st = mk(PARTY.GN), e = st.units.find(u => u.k === kind && u.y >= 5 && u.y <= 9); only(st, e); combat(st);
    place(st, 'riko', 6, 12); place(st, 'gard', 6, 11); place(st, 'nagi', 9, 12); place(st, e.id, kind === 'wolf' ? 3 : 4, 10);
    let came = false, bit = 0;
    for (let t = 1; t <= 4 && !came; t++) { for (const v of flat(S.endPlayerPhase(st))) if (v.k === 'eatk') bit++; came = e.y === 12 && Math.abs(e.x - 6) === 1; }
    const p = came ? S.plan(st, 'gard', { k: 'push', ref: { u: e.id }, dir: 1 }) : { ok: false }; if (p.ok) S.apply(st, p);
    ok(came && p.ok && e.ko, 'リコ (6,12)・ガルド (6,11) で待つと、' + S.ENEMY[kind].name + 'は、となりのふちの升へ来る（リコは' + bit + '回かまれる）→ ガルドが一歩動いて南へ押す → 谷へ');
  }
  console.log('  → ' + pass + ' 項目 ok／' + fail + ' 項目 NG');
}
// ---------- 8. m12（v0.6）：荷馬車のそばの待ち伏せ（(8,10)・(8,11)。南の谷へ向かって縦に並ぶ）を落とす手（2026-11-29 に追加） ----------
function m12edge() {
  const g = load(), S = g.S, D = g.D;
  const mk = (party, up) => {
    const st = S.create(D.MAPS.m12, { party, up: Object.assign({}, STORY.m12, up || {}), hpb: HPB.m12 });
    const proto = JSON.parse(JSON.stringify(st.units.find(u => u.k === 'wolf')));
    for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; }
    st.mode = 'combat'; st.turn = 5; st.grp = 2;
    const w = (id, x, y) => { const u = JSON.parse(JSON.stringify(proto)); Object.assign(u, { id, x, y, ko: false, gone: false, hp: 3, active: true }); u.z = S.standZ(st, x, y, u); st.units.push(u); return u; };
    const a = w('wa', 8, 10), b = w('wb', 8, 11);
    for (const h of S.heroes(st)) { h.acted = false; h.mv = S.HERO[h.k].mov; }
    return { st, a, b };
  };
  const place = (st, id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); };
  let pass = 0, fail = 0;
  const ok = (c, msg) => { if (c) pass++; else fail++; console.log('  ' + (c ? 'ok ' : 'NG ') + msg); };
  const tell = (a, b) => '手前 ' + (a.ko ? '倒れた' : '残り' + a.hp + ' @' + a.x + ',' + a.y) + '／奥 ' + (b.ko ? '倒れた' : '残り' + b.hp + ' @' + b.x + ',' + b.y);
  console.log('\n■ m12（v0.6）：待ち伏せの二匹 (8,10)・(8,11) を、谷へ落とす手');
  { const { st, a, b } = mk(PARTY.GS, { gauntlet: true, gauntlet2: true }); place(st, 'gard', 8, 9); place(st, 'riko', 12, 10); place(st, 'sena', 12, 11);
    const p = S.plan(st, 'gard', { k: 'push', ref: { u: 'wa' }, dir: 1 }); if (p.ok) S.apply(st, p);
    ok(p.ok && b.ko && !a.ko && a.y === 11, '熊の籠手：(8,9) から南へ押す → 連ね押しで、奥は谷へ・手前はふちへ（' + tell(a, b) + '）'); }
  { const { st, a, b } = mk(PARTY.GS); place(st, 'gard', 8, 9); place(st, 'riko', 12, 10); place(st, 'sena', 12, 11);
    const p = S.plan(st, 'gard', { k: 'push', ref: { u: 'wa' }, dir: 1 }); if (p.ok) S.apply(st, p);
    ok(!a.ko && !b.ko, '籠手なしのガルド：押しても、二匹がぶつかるだけで落ちない（' + tell(a, b) + '）'); }
  { const { st, a, b } = mk(PARTY.GN); place(st, 'nagi', 8, 9); place(st, 'riko', 12, 10); place(st, 'gard', 12, 11);
    const p = S.plan(st, 'nagi', { k: 'waft', ref: { u: 'wa' }, dir: 1 }); if (p.ok) S.apply(st, p);
    ok(p.ok && a.ko, 'ナギ：(8,9) から手前の一匹をあおぐ → 奥を飛びこえて谷へ（' + tell(a, b) + '）'); }
  { const { st, a, b } = mk(PARTY.GT); place(st, 'tobi', 8, 6); place(st, 'riko', 12, 10); place(st, 'gard', 12, 11);
    const p = S.plan(st, 'tobi', { k: 'blast', x: 8, y: 10 }); if (p.ok) S.apply(st, p);
    ok(p.ok && b.ko, 'トビ：手前の一匹の升 (8,10) へ発破 → 奥の一匹が、爆風で谷へ（' + tell(a, b) + '）'); }
  console.log('  → ' + pass + ' 項目 ok／' + fail + ' 項目 NG');
}
// 受ける場所を決めたボット（tools/bot.js の ZONE：仲間が、その範囲の外へ出ない）。買い物なし。三つの方針のうち、いちばん良かったものを出す
function m13hold(names, pairs, zones) {
  const ZONES = { free: null, low: (x, y) => y >= 10, south: (x, y) => y >= 11, mid: (x, y) => y >= 5 };
  const ZN = { free: 'きめない', low: '下の段', south: '谷のふち（y≧11）', mid: '下の段と中の段' };
  for (const name of names) {
    const g = load(), S = g.S, D = g.D;
    console.log('\n■ m13（' + name + '）：物語の持ち物・受ける場所を決めたボット（24手番まで）');
    for (const pk of pairs) for (const zn of zones) {
      let best = null;
      for (const pol of ['greedy', 'evade', 'patient']) {
        const st = S.create(m13def(D, M13[name]), { party: PARTY[pk], up: Object.assign({}, STORY.m13), hpb: HPB.m13 });
        const p = S.plan(st, 'riko', { k: 'move', x: 6, y: 10 }); if (p.ok) S.apply(st, p);
        if (st.mode !== 'combat') continue;
        const pool = S.heroes(st).reduce((a, h) => a + h.mhp, 0), n0 = S.liveEnemies(st).length;
        const r = g.BOT.fight(st, pol, 24, false, { zone: ZONES[zn] });
        const row = { pol, res: r.result, turns: r.turns, pct: Math.round(100 * r.taken / pool), downs: r.downs, left: S.liveEnemies(st).length, n0, kills: JSON.stringify(st.stats.kills || {}) };
        if (!best || (row.res === 'win' && (best.res !== 'win' || row.turns < best.turns)) || (best.res !== 'win' && row.res !== 'win' && row.left < best.left)) best = row;
      }
      if (best) console.log('  ' + pk + ' 受ける所：' + ZN[zn] + ' → ' + (best.res === 'win' ? '達成' : best.res === 'lose' ? '負け' : '倒しきれず') + ' 手番' + best.turns + ' 受けた傷' + best.pct + '% 倒れた' + best.downs + ' 残り' + best.left + '/' + best.n0 + ' 倒した数' + best.kills + ' 方針' + best.pol[0]);
    }
  }
}

const mode = process.argv[2] || 'quick';
const arg = process.argv[3];
if (mode === 'quick') { economy(); m12time(['cur', 'new']); m10roll(false); }
else if (mode === 'economy') economy();
else if (mode === 'm12time') m12time((arg || 'cur,new').split(','));
else if (mode === 'm12bot') m12bot((arg || 'cur,new').split(','));
else if (mode === 'm13bot') m13bot((arg || 'cur,new').split(','));
else if (mode === 'gear') gear((arg || 'm10,m12,m13').split(','));
else if (mode === 'm10roll') m10roll(true);
else if (mode === 'curve') curve();
else if (mode === 'm13edge') m13edge();
else if (mode === 'm12edge') m12edge();
else if (mode === 'm13hold') m13hold((arg || 'new').split(','), (process.argv[4] || 'GS,GN,SN').split(','), (process.argv[5] || 'free,low,south').split(','));
else console.log('使い方は、このファイルの先頭の注釈を見る');
