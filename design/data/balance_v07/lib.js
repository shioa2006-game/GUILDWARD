// GUILDWARD v0.6 → v0.7　戦闘バランス研究：読みこみ・計測・ミッションの実行（ネタバレ。解き方・敵の配置に触れる）
// ゲーム本体（js/・tools/）は読むだけ。数値・ルールの変更は、メモリの中の sim.js の写しにだけ当てる（何も書きかえない）。
//
// しくみ：
//   1. js/sim.js を文字列として読み、行の中に直接書かれている数値（矢の傷・落下の傷・大岩の傷など）を、
//      TUNE という一つの表を見る式に差しかえる（PATCHES）。TUNE の既定値は v0.6 と同じ。
//   2. 写しを実行し、require の覚え（cache）に入れる。tools/bot.js などは、この写しを使う。
//   3. モデル（balance_models.js）は、TUNE の値・敵の数値（ENEMY）・冒険者の数値（HERO）・地図の差しかえだけを書く。
//   一つのプロセスで読めるモデルは一つ（worker.js がモデルごとに別のプロセスで動かす）。
'use strict';
const path = require('path');
const fs = require('fs');
const Module = require('module');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const SIM = path.join(ROOT, 'js', 'sim.js');
const DATA = path.join(ROOT, 'js', 'data.js');
const TOOL = (f) => path.join(ROOT, 'tools', f);

// ---------- つまみ（既定値＝v0.6） ----------
const TUNE_DEFAULT = {
  // リコの矢
  arrow: 2, bowDmg: 1, bow2Dmg: 1, bowRange: 1, bow2Range: 0,
  high: 1, bowHigh: 0, bow2High: 0,           // 2段上からの矢の +（長弓・風切りの弓を持つときの追加）
  frozenArrow: 1, bowFrozen: 0, bow2Frozen: 0, // 凍った相手への矢の +
  bow2Heavy: 0,                                // 風切りの弓：重い敵（岩人形・大亀・大猪）への矢の +
  bow2Pierce: 0,                               // 風切りの弓：矢が貫いて、同じ向きのすぐ後ろの敵にも（傷はこの値。0 で無効）
  // トビの発破
  blast: 2, bigDmg: 1, frozenBlast: 1, blastSide: 1,
  blastDist: 1, bigDist: 2, heavyBlastDist: 1, heavyBigDist: 2,   // 爆風で動く升の数（重い敵は別に決められる。0 なら動かない）
  // ガルド・セナ・ナギ
  push: 1, push2: 2, frost: 1, frozenTurns: 1, frozenWaft: 1,
  freezeSplash: 0,                             // 凍らせた相手のとなりの敵も、足が凍る（1：動けないだけ・傷なし）
  waftHit: 0,                                  // あおいだ敵が、下りた先で受ける傷（どこへ下ろしても。落下の傷に足す。0 で無効＝v0.6）
  waftBump: 0,                                 // あおいだ敵が、下りる先の敵にぶつかる（両方にこの傷。0 で無効＝手前に下りる）
  // 地形・仕掛け
  fall2: 1, fall3: 3,                          // 2段・3段の落下（4段以上は一撃）
  rock: 3, rockLight: 0,                       // 転がる大岩（rockLight > 0 なら、重くない敵にはこの傷）
  drop: 3, dropLight: 0,                       // 上から落ちる物（つらら・あおいだ木箱）
  fallLight3: 0,                               // 3段の落下（重くない敵。0 なら fall3 と同じ）
  // 戦いのあとの回復（1：全回復＝v0.6／0：倒れた仲間が体力1で起きるだけ）
  heal: 1,
};

// [名前, 差しかえ前, 差しかえ後, 当たる数]
const PATCHES = [
  ['arrowDmg', 'let n = 2 + (st.up.bow ? 1 : 0) + (st.up.bow2 ? 1 : 0) + fangBonus(st, credit);',
    'let n = TUNE.arrow + (st.up.bow ? TUNE.bowDmg : 0) + (st.up.bow2 ? TUNE.bow2Dmg + (ENEMY[t.k].heavy ? TUNE.bow2Heavy : 0) : 0) + fangBonus(st, credit);'],
  ['arrowHigh', 'if (high) n++;', 'if (high) n += TUNE.high + (st.up.bow ? TUNE.bowHigh : 0) + (st.up.bow2 ? TUNE.bow2High : 0);'],
  ['arrowFrozen', "if (shatter) { n++; if (t.frozenBy === 'sena') addWho(credit, 'sena'); }",
    "if (shatter) { n += TUNE.frozenArrow + (st.up.bow ? TUNE.bowFrozen : 0) + (st.up.bow2 ? TUNE.bow2Frozen : 0); if (t.frozenBy === 'sena') addWho(credit, 'sena'); }"],
  ['arrowRange', 'R = RANGE.shoot + (st.up.bow ? 1 : 0) + (u.rangeUp || 0);',
    'R = RANGE.shoot + (st.up.bow ? TUNE.bowRange : 0) + (st.up.bow2 ? TUNE.bow2Range : 0) + (u.rangeUp || 0);'],
  // 風切りの弓の「貫く矢」（実験）：射た相手のすぐ後ろ（リコから見て同じ向きの1升先）の敵にも傷
  ['arrowPierce', "hurt(st, t, n, high ? 'arrowHigh' : 'arrow', evs, credit);",
    "hurt(st, t, n, high ? 'arrowHigh' : 'arrow', evs, credit);\n" +
    "      if (TUNE.bow2Pierce && st.up.bow2) { const ddx = Math.sign(t.x - r.x), ddy = Math.sign(t.y - r.y); const ax = Math.abs(t.x - r.x) >= Math.abs(t.y - r.y) ? ddx : 0, ay = ax ? 0 : ddy; const b2 = unitAt(st, t.x + ax, t.y + ay); if (b2 && isFoe(b2) && !b2.ko && b2.active && Math.abs(b2.z - t.z) <= 1) hurt(st, b2, TUNE.bow2Pierce, 'arrow', evs, credit); }"],
  ['blastDmg', 'let n = 2 + (big ? 1 : 0) + fangBonus(st, credit);', 'let n = TUNE.blast + (big ? TUNE.bigDmg : 0) + fangBonus(st, credit);'],
  ['blastFrozen', "if (c.frozen > 0) { n++; if (c.frozenBy === 'sena') addWho(credit, 'sena'); }",
    "if (c.frozen > 0) { n += TUNE.frozenBlast; if (c.frozenBy === 'sena') addWho(credit, 'sena'); }"],
  ['blastDist', "const r = pushEntity(st, ent, isU, it.dir, evs, credit, { dist: big ? 2 : 1, why: 'blast' });",
    "const hv = isU && ENEMY[ent.k].heavy && !(ent.frozen > 0);\n" +
    "      const bd = hv ? (big ? TUNE.heavyBigDist : TUNE.heavyBlastDist) : (big ? TUNE.bigDist : TUNE.blastDist);\n" +
    "      if (bd <= 0) { if (isU) hurt(st, ent, TUNE.blastSide, 'blast', evs, credit); if (isU && ent.ko) felled++; continue; }\n" +
    "      const r = pushEntity(st, ent, isU, it.dir, evs, credit, { dist: bd, why: 'blast' });"],
  ['pushDmg', '(!opt.why && st.up.gauntlet2 ? 2 : 1)', "(!opt.why ? (st.up.gauntlet2 ? TUNE.push2 : TUNE.push) : opt.why === 'blast' ? TUNE.blastSide : 1)"],
  ['fallDmg', 'function fallDmg(drop) { return drop >= 4 ? 99 : drop === 3 ? 3 : drop === 2 ? 1 : 0; }',
    'function fallDmg(drop, u) { return drop >= 4 ? 99 : drop === 3 ? (TUNE.fallLight3 && u && isFoe(u) && !ENEMY[u.k].heavy ? TUNE.fallLight3 : TUNE.fall3) : drop === 2 ? TUNE.fall2 : 0; }'],
  ['fallCall1', 'const fd = fallDmg(drop);', 'const fd = fallDmg(drop, ent);'],
  ['fallCall2', 'const dmg = fallDmg(drop) + (ent.frozen > 0 ? 1 : 0);', 'const dmg = TUNE.waftHit + fallDmg(drop, ent) + (ent.frozen > 0 ? TUNE.frozenWaft : 0);'],
  ['fallCall3', "if (drop >= 2) hurt(st, t, fallDmg(drop), 'fall', evs, credit);", "if (drop >= 2) hurt(st, t, fallDmg(drop, t), 'fall', evs, credit);"],
  ['rockDmg1', 'const dmg = snowball ? SNOW_DMG[ent.sz || 1] : 3;', 'const dmg = snowball ? SNOW_DMG[ent.sz || 1] : (TUNE.rockLight && !ENEMY[occ.k].heavy ? TUNE.rockLight : TUNE.rock);'],
  ['rockDmg2', "if (isFoe(occ)) hurt(st, occ, snowball ? SNOW_DMG[ent.sz || 1] : 3, 'rock', evs, credit);",
    "if (isFoe(occ)) hurt(st, occ, snowball ? SNOW_DMG[ent.sz || 1] : !roll ? (TUNE.dropLight && !ENEMY[occ.k].heavy ? TUNE.dropLight : TUNE.drop) : (TUNE.rockLight && !ENEMY[occ.k].heavy ? TUNE.rockLight : TUNE.rock), 'rock', evs, credit);"],
  ['dropDmg', "hurt(st, foe, 3, 'drop', evs, credit);", "hurt(st, foe, TUNE.dropLight && !ENEMY[foe.k].heavy ? TUNE.dropLight : TUNE.drop, 'drop', evs, credit);", 2],
  ['frostDmg', "hurt(st, t, 1 + fangBonus(st, credit), 'frost', evs, credit);", "hurt(st, t, TUNE.frost + fangBonus(st, credit), 'frost', evs, credit);", 2],
  ['frozenTurns', "t.frozen = 1; t.frozenBy = 'sena'; t.flipped = 0;",
    "t.frozen = TUNE.frozenTurns; t.frozenBy = 'sena'; t.flipped = 0;\n" +
    "      if (TUNE.freezeSplash) for (const [sdx, sdy] of DIRS) { const nb = unitAt(st, t.x + sdx, t.y + sdy); if (nb && isFoe(nb) && !nb.ko && nb.active && !ENEMY[nb.k].iceBody && !ENEMY[nb.k].armor && !(nb.frozen > 0) && Math.abs(nb.z - t.z) <= 1) { nb.frozen = 1; nb.frozenBy = 'sena'; evs.push({ k: 'freezeUnit', id: nb.id, splash: true }); } }"],
  ['heal', 'for (const h of heroes(st)) { h.ko = false; h.hp = h.mhp; h.acted = false;',
    'for (const h of heroes(st)) { if (TUNE.heal) h.hp = h.mhp; else if (h.ko) h.hp = 1; h.ko = false; h.acted = false;'],
  // あおいだ敵が、下りる先の敵にぶつかる（実験。05 2.1 では「ふさがった升の手前に下りる」）
  ['waftBump', "if (u || here) { blocked = true; continue; }\n        if (s.water) return { d, x, y, z: st.h[idx(st, x, y)], land: 'drown' };",
    "if (TUNE.waftBump && u && isFoe(u) && !u.ko && d >= 2 && Math.abs(u.z - z0) <= 2) { const px = ent.x + dx * (d - 1), py = ent.y + dy * (d - 1); const ps = surface(st, px, py); const pu = unitAt(st, px, py, ent); if (ps.stand && !pu && !(stand && stand[0] === px && stand[1] === py) && ps.z <= z0 + 2) return { d: d - 1, x: px, y: py, z: ps.z, land: ps.ice ? 'ice' : 'floor', bumpFoe: u.id }; }\n" +
    "        if (u || here) { blocked = true; continue; }\n        if (s.water) return { d, x, y, z: st.h[idx(st, x, y)], land: 'drown' };"],
  ['waftBump2', "const dmg = TUNE.waftHit + fallDmg(drop, ent) + (ent.frozen > 0 ? TUNE.frozenWaft : 0);\n      if (dmg) hurt(st, ent, dmg, 'fall', evs, credit);",
    "const dmg = TUNE.waftHit + fallDmg(drop, ent) + (ent.frozen > 0 ? TUNE.frozenWaft : 0);\n      if (dmg) hurt(st, ent, dmg, 'fall', evs, credit);\n" +
    "      if (dest.bumpFoe && TUNE.waftBump) { const bf = unitById(st, dest.bumpFoe); if (!ent.ko) hurt(st, ent, TUNE.waftBump, 'bump', evs, credit); if (bf && !bf.ko) hurt(st, bf, TUNE.waftBump, 'bump', evs, credit); }"],
  ['export', 'rollBadges, chainMarks, RULES, setRule, carryFree,', 'rollBadges, chainMarks, RULES, setRule, carryFree, TUNE,'],
];

const PARTY = { GS: ['riko', 'gard', 'sena'], GT: ['riko', 'gard', 'tobi'], ST: ['riko', 'sena', 'tobi'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'], TN: ['riko', 'tobi', 'nagi'] };
const PAIRS = Object.keys(PARTY);
// ランクによる体力の上のせ（その依頼を、必須の順に受けるころ。campaign.js の carry と同じ：ランクの番号）
const HPB = { m1: 0, m2: 0, m3: 1, m4: 1, m5: 1, m6: 2, m7: 3, m8: 3, m9: 4, m10: 4, m11: 4, m12: 4, m13: 5, m14: 5 };

// ---------- 装備の状態（その依頼を初めて受けるころに、実際に持てる物。README の表） ----------
// 並ぶ時（data.js の SHOP）：長弓 m1 のあと／氷晶の杖・鋼の籠手 m2 のあと／大玉 m3 のあと／胸当て m3 のあと／大うちわ・鷹の目 m8 のあと／
//   霜降りの杖 m9 のあと／熊の籠手 m10 のあと／置き発破 m11 のあと／風切りの弓 m12 のあと。峠の三つは m9 → m10 → m11 の順に受けたものとする。
const STORY = (id) => { const n = +id.slice(1); return n <= 2 ? {} : n <= 7 ? { rope2: true } : { rope2: true, hook: true }; };
const T1 = { bow: true, staff: true, gauntlet: true, bigbomb: true };
function gear(id, g, pair) {
  const n = +id.slice(1);
  const up = STORY(id);
  const charms = {};
  if (g === 'G0') return { up, charms };
  // G1：その時点で現実に買える一段目（銀貨の流れ：08 3.1・3.2。m2 の初回は 110 しかなく、長弓 120 に届かない）
  const t1 = n <= 2 ? {} : n === 3 ? { bow: true } : n === 4 ? { bow: true, staff: true } : n === 5 ? { bow: true, staff: true, gauntlet: true } : T1;
  Object.assign(up, t1);
  if (g === 'G1') return { up, charms };
  // G2：ふつうに探索・購入する人（必須＋寄り道の宝箱。08 3.3 の二行目）。二段目は並んだ順に一つずつ、風切りの弓はまだ買えない
  if (n >= 6) charms.gard = 'c_plate';
  if (n >= 9) { up.fan = true; charms.riko = 'c_hawk'; }
  if (n >= 10) up.staff2 = true;
  if (n >= 11) up.gauntlet2 = true;
  if (n >= 12) up.setbomb = true;
  if (g === 'G2') return { up, charms };
  // G3：その時点で店にある物を全部（お守りは持たせない：道具の効果だけを見る）
  if (n >= 4) Object.assign(up, T1);
  if (n >= 13) up.bow2 = true;
  if (g === 'G3') return { up, charms: {} };
  // G4：G3 ＋ 有効なお守り。お守りは、同じ物が二つとない（03 5章）。その時点で持てる物から、リコ → 同行の二人の順に、望む物を一つずつ取る
  //   持てる時：胸当て m4〜（店）／木札 m4〜（印3つ）／足袋 m9〜（印9つ）／鷹の目 m9〜（店）／狼の牙 m13〜（m12 の報酬）
  const have = [];
  if (n >= 4) have.push('c_plate', 'c_tag');
  if (n >= 9) have.push('c_hawk', 'c_tabi');
  if (n >= 13) have.push('c_fang');
  const want = { riko: ['c_fang', 'c_hawk', 'c_plate'], tobi: ['c_hawk', 'c_plate', 'c_tag', 'c_tabi'], sena: ['c_hawk', 'c_plate', 'c_tag', 'c_tabi'], nagi: ['c_plate', 'c_tabi', 'c_tag'], gard: ['c_tag', 'c_tabi', 'c_plate'] };
  const c4 = {};
  for (const h of ['riko'].concat((PARTY[pair] || []).slice(1))) { const c = want[h].find(q => have.includes(q)); if (c) { c4[h] = c; have.splice(have.indexOf(c), 1); } }
  return { up, charms: c4 };
}

const flat = (evs) => { const out = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else out.push(e); } }; w(evs); return out; };

// ---------- 読みこみ ----------
let S = null, D = null, BOT = null, ROUTES = null, SKIP = null, MODEL = null;
function load(model) {
  if (S) throw new Error('一つのプロセスで読めるモデルは一つ');
  MODEL = model || { id: 'A' };
  let src = fs.readFileSync(SIM, 'utf8').replace(/\r\n/g, '\n');
  for (const [label, from, to, want] of PATCHES) {
    const n = src.split(from).length - 1;
    if (n !== (want || 1)) throw new Error('差しかえ「' + label + '」が ' + n + ' か所に当たった（本体が変わった？）');
    src = src.split(from).join(to);
  }
  const TUNE = Object.assign({}, TUNE_DEFAULT, MODEL.tune || {});
  const m = { exports: {} };
  new Function('module', 'TUNE', src)(m, TUNE);
  S = m.exports;
  const cm = new Module(SIM); cm.filename = SIM; cm.exports = S; cm.loaded = true;
  require.cache[require.resolve(SIM)] = cm;   // tools/bot.js などが、この写しを使う
  globalThis.S21 = S;
  require(DATA);
  D = globalThis.D21;
  // 敵・冒険者の数値
  for (const k of Object.keys(MODEL.enemy || {})) Object.assign(S.ENEMY[k], MODEL.enemy[k]);
  for (const k of Object.keys(MODEL.hero || {})) Object.assign(S.HERO[k], MODEL.hero[k]);
  if (MODEL.snow) for (let i = 1; i <= 3; i++) S.SNOW_DMG[i] = MODEL.snow[i - 1];
  if (MODEL.range) Object.assign(S.RANGE, MODEL.range);
  if (MODEL.stuck) Object.assign(S.STUCK, MODEL.stuck);   // 行き場のない敵が去るまでの手番（確かめ用。99 にすると、去らない）
  if (MODEL.rules) for (const k of Object.keys(MODEL.rules)) S.setRule(k, MODEL.rules[k]);
  // 地図の差しかえ（依頼ごと。敵の体力だけを章で変える、敵を足す、など）
  if (MODEL.maps) for (const id of Object.keys(D.MAPS)) { const f = MODEL.maps[id] || MODEL.maps['*']; if (f) D.MAPS[id] = f(JSON.parse(JSON.stringify(mapData(D.MAPS[id]))), D.MAPS[id], id) || D.MAPS[id]; }
  BOT = require(TOOL('bot.js'));
  ROUTES = require(TOOL('routes.js'));
  SKIP = require(TOOL('skip.js'));
  installTracker();
  return { S, D, BOT, ROUTES, SKIP, TUNE };
}
// 地図のうち、関数でない部分（JSON にできる部分）。関数（台詞の条件など）は、差しかえ後の地図にそのまま引きつぐ
function mapData(def) { const o = {}; for (const k of Object.keys(def)) if (typeof def[k] !== 'function') o[k] = def[k]; return o; }
// 地図の差しかえの助け：もとの地図（関数つき）に、enemies・waves・objs・hmap・tmap・npcs だけを上書きする
function patchMap(orig, fields) { return Object.assign({}, orig, fields); }

// ---------- 計測 ----------
const TRACK = new WeakMap();
const DIRECT = ['arrow', 'arrowHigh', 'blast', 'push', 'frost', 'stepbomb'];
const TERRAIN = ['fall', 'void', 'drown', 'ice', 'bump', 'away', 'chargeFall'];
const GIMMICK = ['crush', 'rock', 'drop', 'pillar', 'chargeHit', 'chargeCrash'];
function newMetrics(st) {
  return { foes: {}, heroes: {}, turns: 0, acts: 0, taken: 0, downs: 0, enemyAttacks: 0, maxAttackers: 0, lethal: 0, lethalTurns: 0, escortAtk: 0, escortDmg: 0,
    frozenSkips: 0, multi: 0, bestMulti: 0, fights: [], pool: S.heroes(st).reduce((s, h) => s + h.mhp, 0), log: [] };
}
function heroM(M, id) { return M.heroes[id] || (M.heroes[id] = { dmg: 0, kills: 0, acts: {}, prevented: 0, preventedCtl: 0, moved: 0, carries: 0, taken: 0, downs: 0, frozenSkips: 0, multi: 0 }); }
function foeM(M, u) { return M.foes[u.id] || (M.foes[u.id] = { k: u.k, mhp: u.mhp, hits: 0, attacks: 0, ko: null, seen: -1, by: {} }); }
function incoming(st) {
  let n = 0;
  if (st.mode !== 'combat' || st.lost) return 0;
  const rec = S.intents(st);
  for (const r of rec) { if (r.target) { n += r.dmg; for (const a of r.also || []) n += a.dmg; } }
  if (rec.bomb) { /* 置き発破の見こみは、与える側なので数えない */ }
  return n;
}
function installTracker() {
  const apply0 = S.apply, end0 = S.endPlayerPhase;
  S.apply = function (st, p) {
    const M = TRACK.get(st);
    if (!M) return apply0(st, p);
    const combat = st.mode === 'combat';
    const pre = {};
    for (const e of S.liveEnemies(st)) pre[e.id] = { hp: e.hp, frozen: e.frozen > 0, hurt: e.hp < e.mhp };
    const inc0 = combat && p.intent.k !== 'move' ? incoming(st) : null;
    const evs = apply0(st, p);
    const fl = flat(evs);
    const H = heroM(M, p.hero), verb = p.intent.k;
    if (verb !== 'move') { M.acts++; H.acts[verb] = (H.acts[verb] || 0) + 1; }
    const hit = new Set(); let kills = 0;
    for (const e of fl) {
      const u = e.id ? S.unitById(st, e.id) : null;
      if (e.k === 'dmg' && u && u.team === 'e') { H.dmg += e.n; hit.add(u.id); foeM(M, u).by[p.hero] = 1; }
      if (e.k === 'ko' && u && u.team === 'e') {
        const F = foeM(M, u); hit.add(u.id); kills++;
        F.ko = { how: e.how, by: p.hero, turn: st.turn, combat, frozen: !!(pre[u.id] && pre[u.id].frozen), verb };
        F.by[p.hero] = 1; H.kills++;
      }
      if ((e.k === 'slide' || e.k === 'waft') && e.ref && e.ref.u) { const t = S.unitById(st, e.ref.u); if (t && t.team === 'e') H.moved++; else if (t && t.team === 'h' && e.k === 'waft') H.carries++; }
    }
    for (const id of hit) { const u = S.unitById(st, id); const F = foeM(M, u); F.hits++; if (F.ko && F.ko.acts === undefined) F.ko.acts = Math.max(1, F.hits); }
    if (kills >= 2) { M.multi++; H.multi++; } if (kills > M.bestMulti) M.bestMulti = kills;
    if (inc0 !== null) { const d = inc0 - incoming(st); if (d > 0) { H.prevented += d; if (!kills) H.preventedCtl += d; } }
    if (M.keepLog) M.log.push('T' + st.turn + ' ' + label(p.hero, p) + (kills ? ' ×' + kills : ''));
    return evs;
  };
  S.endPlayerPhase = function (st) {
    const M = TRACK.get(st);
    if (!M) return end0(st);
    const bombBy = st.setBomb ? st.setBomb.by : null;
    const evs = end0(st);
    const fl = flat(evs);
    let attackers = 0;
    for (const e of fl) {
      const u = e.id ? S.unitById(st, e.id) : null;
      if (e.k === 'eatk') { if (u) foeM(M, u).attacks++; attackers++; M.enemyAttacks++; const t = S.unitById(st, e.target); if (t && t.escort) M.escortAtk++; }
      if (e.k === 'dmg' && u && u.team === 'h') { M.taken += e.n; const H = heroM(M, u.id); H.taken += e.n; }
      if (e.k === 'dmg' && u && u.escort) M.escortDmg += e.n;
      if (e.k === 'dmg' && u && u.team === 'e' && bombBy) { heroM(M, bombBy).dmg += e.n; foeM(M, u).hits++; foeM(M, u).by[bombBy] = 1; }
      if (e.k === 'ko' && u && u.team === 'h') { M.downs++; heroM(M, u.id).downs++; }
      if (e.k === 'ko' && u && u.team === 'e') { const F = foeM(M, u); const by = bombBy || 'field'; F.ko = { how: e.how, by, turn: st.turn, combat: true, acts: Math.max(1, F.hits), verb: bombBy ? 'setbomb' : 'enemyPhase' }; if (bombBy) heroM(M, bombBy).kills++; }
      if (e.k === 'frozenSkip') { M.frozenSkips++; }
      if (e.k === 'flee' && u) foeM(M, u).left = 'flee';
      if (e.k === 'steal' && u) foeM(M, u).left = 'steal';
      if (e.k === 'spawn') for (const q of e.units) { const F = foeM(M, q); if (F.seen < 0) F.seen = st.turn; }
    }
    if (attackers > M.maxAttackers) M.maxAttackers = attackers;
    return evs;
  };
}
function label(h, p) { const I = p.intent; return h + ':' + I.k + (I.ref ? '>' + (I.ref.u || I.ref.o) : '') + (I.o ? '>' + I.o : '') + (I.x !== undefined ? '@' + I.x + ',' + I.y : '') + (I.dir !== undefined ? '/d' + I.dir : '') + (I.d ? '/' + I.d : '') + (I.set ? '/set' : '') + (I.floor ? '/floor' : ''); }

// 手番の始め：起きている敵を数える／致死的な予告（このまま手番を終えると、だれかが倒れる）
function phaseStart(st, M) {
  for (const e of S.liveEnemies(st)) if (e.active) { const F = foeM(M, e); if (F.seen < 0) F.seen = st.turn; }
  const rec = S.intents(st);
  let ko = 0;
  for (const id of Object.keys(rec.heroes || {})) if (rec.heroes[id].ko) { const h = S.unitById(st, id); if (h && !h.ko) ko++; }
  for (const n of S.escorts(st)) if (n.found && !n.safe && !n.ko) { let d = 0; for (const r of rec) if (r.target === n.id) d += r.dmg; if (d >= n.hp) ko++; }
  if (ko) { M.lethal += ko; M.lethalTurns++; }
  // 「いま転がすと ×N」の札（v0.6・S3 と同じ計算）：この手番の始めに、転がす物ひとつで倒せる数の最大
  if (S.rollBadges && st.objs.some(o => !o.gone && S.ROLLERS.includes(o.k))) {
    let n = 0; try { for (const b of S.rollBadges(st)) n = Math.max(n, b.n); } catch (e) { n = 0; }
    M.rollTurns = (M.rollTurns || 0) + 1;
    if (n >= 2) M.roll2 = (M.roll2 || 0) + 1;
    if (n >= 3) M.roll3 = (M.roll3 || 0) + 1;
    if (n > (M.rollBest || 0)) M.rollBest = n;
  }
}

// ---------- 一つの依頼を通す ----------
// o: { g:'G0'..'G4' | up, charms, hpb, policy（battle_policies.js の名前）, maxTurns, route, keepLog, noRoute }
function runMission(id, pk, o) {
  o = o || {};
  const POL = require('./battle_policies.js');
  const def = D.MAPS[id];
  const pair = pk.split(':')[0];
  const G = o.up ? { up: o.up, charms: o.charms || {} } : gear(id, o.g || 'G0', pair);
  const hpb = o.hpb === undefined ? HPB[id] : o.hpb;
  let def1 = def;
  if (pk.endsWith(':none') && id !== 'm12') def1 = Object.assign({}, def, { objs: def.objs.filter(q => !['snowball', 'boulder', 'crate'].includes(q.k)) });
  const st = S.create(def1, { party: PARTY[pair], up: Object.assign({}, G.up), hpb, charms: Object.assign({}, G.charms, o.charms || {}) });
  const M = newMetrics(st); M.keepLog = !!o.keepLog;
  TRACK.set(st, M);
  if (def.startFight) S.startCombat(st, def.startFight, []);
  const policy = POL.get(o.policy || 'greedy', { S, D, BOT, id, pk, lib: module.exports, opts: o });
  let ok = true, why = '';
  const fightNow = () => {
    while (st.mode === 'combat' && !st.lost) {
      const F = { grp: st.grp, turns: 0, result: '' };
      let t = 0;
      const lim = o.maxTurns || 40;
      if (policy.begin) policy.begin(st, M);
      while (st.mode === 'combat' && !st.lost && t < lim) {
        phaseStart(st, M);
        policy.phase(st, M);
        if (st.mode !== 'combat' || st.lost) break;
        S.endPlayerPhase(st);
        t++;
      }
      F.turns = t + (st.mode !== 'combat' || st.lost ? 1 : 0);
      F.result = st.lost ? 'lose' : st.mode !== 'combat' ? 'win' : 'timeout';
      M.fights.push(F); M.turns += F.turns;
      if (F.result !== 'win') return false;
    }
    return true;
  };
  const route = o.noRoute ? [] : (o.route || (ROUTES[id] && (ROUTES[id][pk] || ROUTES[id][pair])) || []);
  for (const step of route) {
    if (!fightNow()) { ok = false; why = 'fight'; break; }
    if (o.stopWhenDone && S.objective(st).done) break;
    const [hero, intent0, skipIf] = step;
    if (skipIf && SKIP.skipped(S, st, skipIf)) continue;
    const p = S.plan(st, hero, SKIP.resolveRef(S, st, intent0));
    if (!p.ok) { if (o.softRoute !== false) continue; ok = false; why = 'route:' + hero + ':' + p.why; break; }
    S.apply(st, p);
  }
  if (ok && !fightNow()) { ok = false; why = 'fight'; }
  const obj = S.objective(st);
  const cleared = !!st.flags.cleared || !!obj.done;
  return summarize(id, pk, o, st, M, ok && cleared, ok && !cleared ? 'notCleared' : why);
}

function summarize(id, pk, o, st, M, ok, why) {
  const foes = Object.values(M.foes);
  const killed = foes.filter(f => f.ko);
  const cat = (h) => DIRECT.includes(h) ? 'direct' : GIMMICK.includes(h) ? 'gimmick' : TERRAIN.includes(h) ? 'terrain' : 'other';
  const byCat = { direct: 0, terrain: 0, gimmick: 0, other: 0 };
  const byHow = {};
  for (const f of killed) { byCat[cat(f.ko.how)]++; byHow[f.ko.how] = (byHow[f.ko.how] || 0) + 1; }
  const light = killed.filter(f => !S.ENEMY[f.k].heavy && !S.ENEMY[f.k].big);
  const oneAct = light.filter(f => (f.ko.acts || 1) <= 1);
  const oneDirect = oneAct.filter(f => DIRECT.includes(f.ko.how));
  const heroes = {};
  for (const h of S.heroes(st)) { const H = heroM(M, h.id); heroes[h.id] = Object.assign({ hp: h.hp, mhp: h.mhp, ko: !!h.ko }, H); }
  const last = M.fights[M.fights.length - 1];
  return {
    model: MODEL.id, id, pk, g: o.g || (o.up ? 'custom' : 'G0'), policy: o.policy || 'greedy', tag: o.tag || '',
    ok, why: why || '', result: st.lost ? 'lose' : last ? last.result : 'none', fightsOk: !st.lost && M.fights.every(f => f.result === 'win'),
    turns: M.turns, fights: M.fights.map(f => f.turns), acts: M.acts,
    pool: M.pool, taken: M.taken, takenPct: M.pool ? Math.round(100 * M.taken / M.pool) : 0, downs: M.downs,
    nFoes: foes.length, nKilled: killed.length, nAttacked: foes.filter(f => f.attacks > 0).length, nNoAtk: killed.filter(f => !f.attacks).length,
    enemyAttacks: M.enemyAttacks, maxAttackers: M.maxAttackers, lethal: M.lethal, lethalTurns: M.lethalTurns,
    kDirect: byCat.direct, kTerrain: byCat.terrain, kGimmick: byCat.gimmick, kOther: byCat.other, byHow,
    lightKilled: light.length, oneAct: oneAct.length, oneDirect: oneDirect.length,
    multi: M.multi, bestMulti: M.bestMulti, frozenKills: killed.filter(f => f.ko.frozen).length, teamKills: killed.filter(f => Object.keys(f.by).length >= 2).length,
    frozenSkips: M.frozenSkips, escortAtk: M.escortAtk, escortDmg: M.escortDmg,
    rollTurns: M.rollTurns || 0, roll2: M.roll2 || 0, roll3: M.roll3 || 0, rollBest: M.rollBest || 0,
    golems: killed.filter(f => S.ENEMY[f.k].heavy && !S.ENEMY[f.k].big).map(f => f.ko.how),
    left: S.liveEnemies(st).length, heroes, stats: { bestRoll: st.stats.bestRoll || 0, combos: st.stats.combos || 0, bossTurn: st.stats.bossTurn || 0 },
    log: M.keepLog ? M.log : undefined,
  };
}

module.exports = { ROOT, TOOL, TUNE_DEFAULT, PATCHES, PARTY, PAIRS, HPB, gear, STORY, flat, load, patchMap, runMission, summarize, newMetrics, TRACK, phaseStart, incoming, label,
  DIRECT, TERRAIN, GIMMICK, get S() { return S; }, get D() { return D; }, get BOT() { return BOT; }, get MODEL() { return MODEL; } };
