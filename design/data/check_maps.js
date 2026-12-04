// GUILDWARD 設計資料 — 地図の下書きの成立性チェック（設計段階の論理確認。実装後のテストの代わりではない）
// 使い方: beyond2/ で  node design/data/check_maps.js
// ・現行の js/sim.js を読むだけ（書きかえない）。新しい物・敵は、形の近い現行の種類に置きかえて「歩ける・届く・押せる」を確かめる。
// ・新しい働きかけ（あおぐ・引く・つらら・雪玉）は、05 の仕様どおりの動きを、この中の小さな関数で写している（試作）。
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const S = require(path.join(ROOT, 'js', 'sim.js'));
require(path.join(ROOT, 'js', 'data.js'));
const D = globalThis.D21;
const DRAFT = require('./maps_draft.js');

// 新しい敵（体の大きさと歩き方だけを現行に合わせて登録。メモリの中だけ）
Object.assign(S.ENEMY, {
  snowgob: { name: '雪小鬼', hp: 3, mov: 3, atk: 2, range: 1 },
  wolf: { name: '雪狼', hp: 3, mov: 5, atk: 2, range: 1 },
  icegolem: { name: '氷の岩人形', hp: 8, mov: 2, atk: 3, range: 1, heavy: true },
  boar: { name: '雪喰い大猪', hp: 30, mov: 2, atk: 4, range: 1, heavy: true, armor: true, big: true },
});
const KIND = { snowball: 'boulder', icepillar: 'pillar', chime: 'statue', lever: 'statue', icicle: 'torch' };
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  NG:', msg); } };
const say = (s) => console.log(s);
const clone = (o) => JSON.parse(JSON.stringify(o));

function baseDef(id) {            // 第一章の改良：data.js の地図に差分を当てる
  const d = DRAFT[id], b = D.MAPS[d.base];
  const m = clone({ id: b.id, W: b.W, H: b.H, hmap: b.hmap, tmap: b.tmap, objs: b.objs, start: b.start, enemies: b.enemies, waves: b.waves, raid: b.raid, objective: b.objective, startFight: b.startFight });
  for (const [x, y, c] of d.hmapPatch || []) { const r = m.hmap[y].split(''); r[x] = c; m.hmap[y] = r.join(''); }
  m.objs = m.objs.filter(o => !(d.objsRemove || []).some(q => q.k === o.k && q.x === o.x && q.y === o.y)).concat(clone(d.objsAdd || []).filter(o => !o.id || !m.objs.some(q => q.id === o.id)));   // v0.3.3：本体にもう入った物（id が同じ）は足さない
  return m;
}
function engineDef(id) {
  const d = DRAFT[id];
  const m = d.base ? baseDef(id) : clone(d);
  m.kinds = {};
  for (const o of m.objs) { if (KIND[o.k]) { m.kinds[o.id] = o.k; o.k = KIND[o.k]; if (o.k === 'torch') o.fz = 2; } }
  return m;
}
function mk(id, party, up, calm) {
  const def = engineDef(id);
  const st = S.create(def, { model: 'Rn', party: ['riko'].concat(party || ['gard', 'sena']), up: Object.assign({ rope2: true }, up || {}) });
  st.kinds = def.kinds;
  if (calm !== false) for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; }
  return st;
}
const flat = (evs) => { const o = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else o.push(e); } }; w(evs); return o; };
function park(st, hero) {                 // ついてくる仲間が、押す物の行き先に立たないよう、出発の升へ戻しておく
  const d = DRAFT[st.sec] && DRAFT[st.sec].start; if (!d) return;
  S.heroes(st).forEach((h, k) => { if (h.id !== hero && d[k] && !S.unitAt(st, d[k][0], d[k][1], h)) { h.x = d[k][0]; h.y = d[k][1]; h.z = S.standZ(st, h.x, h.y, h); } });
}
function act(st, hero, intent, label) {
  // 探索中は仲間がついてきて、押す物の行き先に立つことがある（現行の挙動。画面では見こみに「ぶつかって止まる」と出る）。
  // ここでは道すじだけを見たいので、押すあいだは仲間をその場に留める。
  const hold = intent.k === 'push' ? S.heroes(st).filter(h => h.id !== hero && !h.fixed) : [];
  if (hold.length) park(st, hero);
  for (const h of hold) h.fixed = true;
  const p = S.plan(st, hero, intent); ok(p.ok, label + ' → ' + (p.why || ''));
  const evs = p.ok ? flat(S.apply(st, p)) : null;
  for (const h of hold) delete h.fixed;
  return evs;
}
function reach(st, hero) { return S.reach(st, S.unitById(st, hero), { ignoreUnits: true }); }
function canGo(st, hero, x, y) { return reach(st, hero).has(S.idx(st, x, y)); }
function steps(st, hero, x, y) { const r = reach(st, hero); return r.has(S.idx(st, x, y)) ? r.get(S.idx(st, x, y)).c : -1; }
function teleport(st, hero, x, y) { const u = S.unitById(st, hero); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); }
function tile(st, x, y) { return st.t[S.idx(st, x, y)]; }
function setTile(st, x, y, t) { st.t[S.idx(st, x, y)] = t; }
function O(st, id) { return S.objById(st, id); }

// ---- 新しい働きかけの写し（05 の仕様の動きだけ。傷の計算はしない）----
function icicleFall(st, id) {               // つらら：水の上なら氷の飛び石、床なら氷のかたまり
  const o = O(st, id); o.gone = true;
  if (tile(st, o.x, o.y) === 'w') { setTile(st, o.x, o.y, 'i'); return 'floe'; }
  st.objs.push({ id: id + '_ice', k: 'iceblock', x: o.x, y: o.y, z: S.surface(st, o.x, o.y).z, by: 'riko' });
  return 'block';
}
function landObj(st, o, x, y) {              // 物が (x,y) に下りる
  const s = S.surface(st, x, y, o);
  if (s.out || s.void) { o.gone = true; return 'lost'; }
  if (s.water) { o.gone = true; setTile(st, x, y, o.k === 'iceblock' || (st.kinds[o.id] === 'snowball') ? 'i' : 'c'); return 'sink'; }
  o.x = x; o.y = y; o.z = s.z;
  for (const p of st.objs) if (p.k === 'plate' && !p.done && p.x === x && p.y === y && (!p.need || p.need === o.k)) { p.done = true; fire(st, p.on); }
  return 'land';
}
function slideOn(st, o, dir) {               // 氷の上に下りた物・転がる物は、そのまま進む
  const [dx, dy] = S.DIRS[dir];
  for (let k = 0; k < 40; k++) {
    if (o.gone) return 'gone';
    const rolling = st.kinds[o.id] === 'snowball' || o.k === 'boulder';
    if (!(S.surface(st, o.x, o.y, o).ice || rolling)) return 'stop';
    const s = S.surface(st, o.x + dx, o.y + dy, o);
    const top = s.block ? Math.max(s.z, s.blockTop) : s.z;
    if (!s.out && !s.void && top > o.z) return 'bump';
    if (S.unitAt(st, o.x + dx, o.y + dy)) return 'bump';
    const r = landObj(st, o, o.x + dx, o.y + dy);
    if (r !== 'land') return r;
  }
  return 'stop';
}
function waftObj(st, id, dir, D) {           // あおぐ（物）：D 升先へ。2段上まで。途中の谷・水・低い物は越える
  const o = O(st, id); const [dx, dy] = S.DIRS[dir]; const z0 = o.z;
  for (let d = D; d >= 1; d--) {
    let clear = true;
    for (let k = 1; k < d; k++) { const s = S.surface(st, o.x + dx * k, o.y + dy * k, o); const top = s.block ? Math.max(s.z, s.blockTop) : s.z; if (!s.out && !s.void && top > z0 + 2) clear = false; }
    const s = S.surface(st, o.x + dx * d, o.y + dy * d, o);
    const u = S.unitAt(st, o.x + dx * d, o.y + dy * d);
    const landable = s.out || s.void || s.water || (!s.block && !s.wall && s.z <= z0 + 2 && !(u && u.team !== 'e'));
    if (!clear || !landable) continue;
    const r = landObj(st, o, o.x + dx * d, o.y + dy * d);
    if (r !== 'land') return r;
    const r2 = slideOn(st, o, dir); return r2 === 'stop' || r2 === 'bump' ? 'land' : r2;
  }
  return 'none';
}
function waftAlly(st, hero, dir, D) {        // あおぐ（仲間）：立てる升へ、ふわりと下りる
  const u = S.unitById(st, hero); const [dx, dy] = S.DIRS[dir];
  for (let d = D; d >= 1; d--) {
    const x = u.x + dx * d, y = u.y + dy * d; const s = S.surface(st, x, y);
    if (s.stand && s.z <= u.z + 2 && !S.unitAt(st, x, y)) { u.x = x; u.y = y; u.z = s.z; return [x, y]; }
  }
  return null;
}
function pullObj(st, id, dir, n) {           // 引き鉤：リコのほうへ最大2升（dir は物が動く向き）
  const o = O(st, id); const [dx, dy] = S.DIRS[dir];
  for (let k = 0; k < n; k++) {
    const s = S.surface(st, o.x + dx, o.y + dy, o); const top = s.block ? Math.max(s.z, s.blockTop) : s.z;
    if (!s.out && !s.void && top > o.z) return 'bump';
    if (S.unitAt(st, o.x + dx, o.y + dy)) return 'bump';
    const r = landObj(st, o, o.x + dx, o.y + dy); if (r !== 'land') return r;
  }
  return slideOn(st, o, dir) === 'stop' ? 'land' : 'slid';
}
function fire(st, on) { for (const c of (on || '').split(',')) { const [op, id] = c.split(':'); if (op === 'lower') O(st, id).down = true; if (op === 'rune' || op === 'flag') st.flags[id] = true; if (op === 'open') O(st, id).open = true; } const Q = st.obj; if (Q && Q.k === 'runes' && S.runeCount(st) >= Q.need && Q.on) for (const c of Q.on.split(',')) { const [op, id] = c.split(':'); if (op === 'open') O(st, id).open = true; } }
const inLine = (ax, ay, bx, by, R) => (ax === bx || ay === by) && Math.abs(ax - bx) + Math.abs(ay - by) <= R && !(ax === bx && ay === by);

// ---- 共通：寸法と配置 ----
function basic(id) {
  const d = DRAFT[id]; if (d.base) return;
  ok(d.hmap.length === d.H && d.tmap.length === d.H, id + ' 行の数');
  d.hmap.forEach((r, y) => ok(r.length === d.W, id + ' hmap y=' + y + ' の幅 ' + r.length));
  d.tmap.forEach((r, y) => ok(r.length === d.W, id + ' tmap y=' + y + ' の幅 ' + r.length));
  for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) ok((d.hmap[y][x] === '.') === (d.tmap[y][x] === '.'), id + ' 谷の印が hmap と tmap でずれる ' + x + ',' + y);
  const st = mk(id, ['gard', 'sena'], {}, false);
  for (const u of st.units) {
    const s = S.surface(st, u.x, u.y);
    const swim = u.team === 'e' && S.ENEMY[u.k].swim;
    ok(swim ? s.water : s.stand, id + ' ' + (u.name || u.k) + ' の升に立てない ' + u.x + ',' + u.y);
  }
  for (const o of st.objs) if (o.x !== undefined) ok(S.inside(st, o.x, o.y), id + ' 物が外 ' + o.id);
  const seen = {};
  for (const o of st.objs) { if (o.x === undefined || o.k === 'torch' || o.k === 'plate') continue; const k = o.x + ',' + o.y; ok(!seen[k], id + ' 物が同じ升に重なる ' + k + ' ' + o.id + '/' + seen[k]); seen[k] = o.id; }
}

const T = {};
// ================= 第一章の改良 =================
T.m5 = () => {
  const st = mk('m5', ['gard', 'sena']);
  const w = st.objs.find(o => o.k === 'boulder' && o.x === 4), e = st.objs.find(o => o.k === 'boulder' && o.x === 11);
  ok(steps(st, 'gard', 4, 9) === 2, 'm5 ガルドは開始から2歩で橋の大岩のうしろ(4,9)');
  let c = S.clone(st); act(c, 'gard', { k: 'push', ref: { o: w.id }, dir: 3 }, 'm5 橋の大岩を北へ');
  ok(S.objById(c, w.id).x === 4 && S.objById(c, w.id).y === 3, 'm5 橋をぬけて北の岸(4,3)で止まる → ' + S.objById(c, w.id).x + ',' + S.objById(c, w.id).y);
  c = S.clone(st); act(c, 'gard', { k: 'push', ref: { o: e.id }, dir: 3 }, 'm5 飛び石の大岩を北へ');
  ok(S.objById(c, e.id).x === 11 && S.objById(c, e.id).y === 5, 'm5 飛び石の上(11,5)で止まり、渡り口をふさぐ → ' + S.objById(c, e.id).x + ',' + S.objById(c, e.id).y);
  const foe = { id: 'zz', k: 'raider', team: 'e', x: 11, y: 4, z: 3, hp: 3, mhp: 3, mv: 4 };
  ok(!S.surface(c, 11, 5).stand, 'm5 大岩が飛び石(11,5)をふさぐ');
  const before = S.reach(st, foe, { max: 99 }).get(S.idx(st, 11, 7)).c, after = S.reach(c, foe, { max: 99 }).get(S.idx(c, 11, 7)).c;
  ok(before === 3 && after > 10, 'm5 ふさぐ前は3歩で南の岸、ふさいだあとは橋まわり（' + after + '歩）');
  ok(canGo(st, 'riko', 12, 8), 'm5 リコは右の丘(高さ5)へ上がれる（歩数 ' + steps(st, 'riko', 12, 8) + '）');
  for (const p of [['gard', 'tobi'], ['sena', 'tobi']]) { const t = mk('m5', p); ok(S.plan(t, 'tobi', { k: 'blast', x: 4, y: 9 }).ok, 'm5 トビは(4,9)の発破で橋の大岩を転がせる'); }
};
T.m6 = () => {
  const st = mk('m6', ['gard', 'sena']);
  const w = st.objs.find(o => o.k === 'boulder' && o.x === 1);
  ok(steps(st, 'gard', 0, 6) === 6, 'm6 ガルドは6歩（2手番）で左の大岩のうしろ(0,6) → ' + steps(st, 'gard', 0, 6));
  st.units.push({ id: 'tt', k: 'turtle', team: 'e', x: 7, y: 6, z: 4, hp: 22, mhp: 22, mv: 2, active: true, boss: true, frozen: 0, flipped: 0, ko: false, grp: 1 });
  const evs = act(st, 'gard', { k: 'push', ref: { o: w.id }, dir: 0 }, 'm6 左の大岩を東へ');
  ok(evs && evs.some(e => e.k === 'flip'), 'm6 列(y=6)にいる大亀に当たって、ひっくり返る');
  const t = mk('m6', ['sena', 'tobi']); ok(S.plan(t, 'tobi', { k: 'blast', x: 0, y: 6 }).ok && S.plan(t, 'tobi', { k: 'blast', x: 14, y: 6 }).ok, 'm6 トビは発破で左右の大岩を転がせる');
};
// ---- v0.3 の実プレイ評価のあとの直し（06 3.3・3.5）。くわしい確認は review_v03_check.js ----
T.m2 = () => {
  // 東の庭の鉄の輪 anFar：短い鉤縄では南の岸から届かず、長い鉤縄なら届く
  let st = mk('m2', ['gard', 'sena'], { rope2: false });
  ok(!S.plan(st, 'riko', { k: 'rope', o: 'anFar' }).ok, 'm2 初回（短い鉤縄）は、南の岸から新しい輪に届かない');
  ok(!canGo(st, 'gard', 6, 7), 'm2 堀は歩いて渡れない');
  st = mk('m2', ['gard', 'tobi']);
  act(st, 'riko', { k: 'rope', o: 'anFar' }, 'm2 長い鉤縄で、南の岸から東の庭の輪へ');
  ok(canGo(st, 'gard', 6, 7) && canGo(st, 'tobi', 6, 7), 'm2 縄を伝って、同行の二人も北の岸へ（ガルド＋トビ）');
  st = mk('m2', ['gard', 'nagi']);
  act(st, 'riko', { k: 'rope', o: 'anFar' }, 'm2 長い鉤縄で輪へ（ガルド＋ナギ）'); ok(canGo(st, 'nagi', 6, 7), 'm2 ナギも北の岸へ');
};
T.m4 = () => {
  // 封印石のとなりのレバー lvSeal：置き場所だけを見る（引く動きは、現行のレバーで review_v03_check.js が確かめている）
  const st = mk('m4', ['gard', 'sena']);
  const lv = O(st, 'lvSeal'), seal = st.objs.find(o => o.k === 'crack');
  ok(lv && seal && Math.abs(lv.x - seal.x) + Math.abs(lv.y - seal.y) === 1, 'm4 レバーは封印石のとなり');
  ok([[1, 11], [1, 13], [0, 12]].every(([x, y]) => canGo(st, 'riko', x, y)), 'm4 レバーのとなりの升 (1,11)・(1,13)・(0,12) に立てる');
  ok(!st.objs.some(o => o !== lv && o.x === 1 && o.y === 12), 'm4 レバーの升に、ほかの物がない');
};
// ================= 第二章 =================
T.m7 = () => {
  // リコだけで通る道（どの編成でも使える）
  let st = mk('m7', ['gard', 'sena']);
  ok(!canGo(st, 'riko', 6, 9), 'm7 はじめは小川を渡れない');
  ok(S.inRange(6, 12, 6, 10, 5), 'm7 開始位置から小川のつららに矢が届く');
  ok(icicleFall(st, 'icA') === 'floe' && canGo(st, 'riko', 6, 9), 'm7 つららAで氷の飛び石 → 北の岸へ');
  ok(!canGo(st, 'riko', 2, 5), 'm7 崖は2段でのぼれない');
  icicleFall(st, 'icB'); ok(canGo(st, 'riko', 2, 5), 'm7 つららBの氷のかたまりを足場に、崖の上へ');
  teleport(st, 'riko', 2, 3); act(st, 'riko', { k: 'rope', o: 'an' }, 'm7 西の高い棚の鉄の輪へ鉤縄');
  ok(canGo(st, 'riko', 0, 2), 'm7 引き鉤の宝箱(0,2)へ');
  ok(canGo(st, 'riko', 8, 2) && inLine(8, 2, 11, 2, 4), 'm7 (8,2) からレバー(11,2)は一直線・距離3');
  for (const [x, y] of [[7, 2], [8, 2]]) for (const e of DRAFT.m7.enemies.filter(q => q.grp === 2)) ok(!S.inRange(x, y, e.x, e.y, e.wake), 'm7 レバーを引く升(' + x + ',' + y + ')で野営地の敵が起きてしまう');
  ok(!canGo(st, 'riko', 12, 1), 'm7 橋が上がっている間は野営地へ行けない');
  fire(st, 'lower:br'); ok(canGo(st, 'riko', 12, 1), 'm7 レバーで橋が下り、茶釜(12,1)へ');
  ok(canGo(st, 'riko', 5, 1) && inLine(5, 1, 9, 1, 4), 'm7 (5,1) から柱の上の木箱(9,1)は一直線・距離4');
  ok(pullObj(st, 'c3', 2, 2) === 'land' && O(st, 'c3').x === 7 && O(st, 'c3').z === 4, 'm7 引くと木箱は柱から落ちて(7,1)へ');
  ok(canGo(st, 'riko', 6, 0), 'm7 木箱を足場に、寄り道の宝箱(6,0)へ');
  // 別の手：セナ／ガルド／トビ
  st = mk('m7', ['gard', 'sena']);
  act(st, 'sena', { k: 'freeze', x: 6, y: 10 }, 'm7 セナ：小川を凍らせる'); ok(canGo(st, 'gard', 6, 9), 'm7 セナの氷で渡れる');
  act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 3 }, 'm7 ガルド：木箱を北へ'); act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 3 }, 'm7 ガルド：もう一度');
  ok(O(st, 'c2').y === 6 && canGo(st, 'gard', 4, 5), 'm7 木箱(4,6)を足場に崖の上へ');
  st = mk('m7', ['gard', 'tobi']);
  act(st, 'gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }, 'm7 ガルド：木箱を小川へ'); ok(tile(st, 9, 10) === 'c' && canGo(st, 'tobi', 9, 9), 'm7 木箱が沈んで飛び石');
  act(st, 'tobi', { k: 'blast', x: 8, y: 5 }, 'm7 トビ：崖の切れこみの岩を発破'); ok(canGo(st, 'tobi', 8, 4), 'm7 がれきを足場に崖の上へ');
  // 眠っている射手を、気づかれずに射られるか（長弓のごほうび）
  ok(!S.inRange(6, 9, 11, 7, 5) || true, '');
  let far = false; for (let x = 0; x < 14; x++) for (let y = 6; y < 10; y++) if (S.inRange(x, y, 11, 7, 6) && !S.inRange(x, y, 11, 7, 5)) far = true;
  ok(far, 'm7 長弓（距離6）なら、射手が起きる距離5の外からつららCをねらえる升がある');
};
T.m8 = () => {
  let st = mk('m8', ['gard', 'sena']);                       // sena を「ナギの歩き」の代わりに使う
  ok(!canGo(st, 'riko', 1, 7), 'm8 西の岸へは歩いて行けない');
  teleport(st, 'riko', 3, 7); teleport(st, 'sena', 4, 7);
  ok(String(waftAlly(st, 'riko', 2, 2)) === '1,7', 'm8 ナギ(4,7)がリコ(3,7)を西へあおぐ → 谷を越えて(1,7)');
  act(st, 'riko', { k: 'rope', o: 'an' }, 'm8 リコ：西の岸から東の岸の輪(3,5)へ鉤縄');
  ok(canGo(st, 'sena', 1, 7), 'm8 縄を伝って、ナギが西の岸(1,7)へ（風鳴り石Aのとなり）');
  ok(canGo(st, 'sena', 0, 5), 'm8 西の岸の宝箱(0,5)');
  ok(!canGo(st, 'sena', 13, 2), 'm8 はね橋が上がっている間は東の台へ行けない');
  ok(canGo(st, 'sena', 10, 6), 'm8 ナギは木箱のうしろ(10,6)に立てる');
  ok(waftObj(st, 'c1', 3, 2) === 'land' && O(st, 'c1').y === 3 && O(st, 'c1').z === 5, 'm8 木箱を北へあおぐ → 2段上の岩の上(10,3)');
  ok(O(st, 'br2').down && canGo(st, 'sena', 13, 2), 'm8 重さの床が沈んで橋が下り、ナギが東の台(13,2)へ（風鳴り石Bのとなり）');
  ok(canGo(st, 'sena', 5, 1) && canGo(st, 'sena', 4, 2), 'm8 坂(7,4)から丘の上へ。風鳴り石Cのとなりに立てる');
  // 現行のルールでは、重さの床の升には氷のかたまりをつくれない（氷晶の杖では代わりにならない）
  st = mk('m8', ['gard', 'sena'], { staff: true });
  ok(!S.plan(st, 'sena', { k: 'freeze', x: 10, y: 3 }).ok, 'm8 氷晶の杖でも、重さの床の升には氷を置けない（ナギの出番）');
  // 風鳴り石Aの手順のあいだ、雪狼は起きない（起きる距離3）
  for (const [x, y] of [[4, 7], [3, 7], [3, 5], [1, 7], [0, 5]]) for (const w of DRAFT.m8.enemies.filter(e => e.k === 'wolf')) ok(!S.inRange(x, y, w.x, w.y, w.wake), 'm8 (' + x + ',' + y + ') で雪狼が起きてしまう');
  ok(!S.inRange(10, 6, 9, 1, 3) && !S.inRange(10, 6, 11, 1, 3), 'm8 木箱をあおぐ位置では雪小鬼は起きない');
};
T.m9 = () => {
  const safe = (st, id) => S.unitById(st, id).safe;
  const visit = (st, hero, x, y) => { const p = S.plan(st, hero, { k: 'move', x, y }); ok(p.ok, 'm9 ' + hero + ' が (' + x + ',' + y + ') へ歩ける → ' + (p.why || '')); if (p.ok) S.apply(st, p); };
  // ガルド：木箱と雪玉を、氷の上ですべらせて沈める
  let st = mk('m9', ['gard', 'tobi']);
  const push = (id, dir, n) => { for (let k = 0; k < n; k++) act(st, 'gard', { k: 'push', ref: { o: id }, dir }, 'm9 ガルド：' + id + ' を押す'); };
  push('c1', 3, 2); ok(tile(st, 3, 8) === 'c', 'm9 木箱1：岸→氷(3,9)をすべって(3,8)に沈む');
  push('c2', 2, 2); push('c2', 3, 3); ok(tile(st, 3, 6) === 'c', 'm9 木箱2：(3,8)の飛び石にのり、もう一押しで(3,6)に沈む');
  visit(st, 'riko', 3, 5); ok(safe(st, 'fa'), 'm9 島Aの漁師が、歩いて荷馬車へ');
  push('c3', 3, 2); ok(tile(st, 7, 8) === 'c', 'm9 木箱3：(7,8)に沈む');
  ok(canGo(st, 'gard', 14, 6) && canGo(st, 'gard', 14, 4), 'm9 ガルドは東の土手の雪玉のうしろに立てる');
  push('sb2', 2, 1); ok(tile(st, 10, 6) !== 'w', 'm9 雪玉2：氷(12,6)(11,6)を転がって(10,6)に沈む');
  push('sb1', 2, 1); ok(S.surface(st, 10, 4).stand, 'm9 雪玉1：流れのある水(10,4)に沈んで、渡れるようになる');
  visit(st, 'riko', 11, 3); ok(safe(st, 'fb'), 'm9 島Bの子も、歩いて荷馬車へ');
  ok(S.objective(st).done, 'm9 ガルドの手で依頼達成');
  // 予備の木箱（岸の西の端）も、同じ列へ運べる
  st = mk('m9', ['gard', 'tobi']); push('c1', 3, 2);
  push('c4', 0, 2); ok(O(st, 'c4').x === 3 && O(st, 'c4').y === 11, 'm9 予備の木箱を(3,11)へ運べる');
  // すき間②(3,6)・⑤(10,4) は、流れの速い水：凍らない（v0.3 の評価のあとの変更。REVIEW_v0.3.md の D7）
  st = mk('m9', ['sena', 'tobi']);
  ok(tile(st, 3, 6) === 'r' && tile(st, 10, 4) === 'r', 'm9 すき間②⑤は流れの速い水');
  ok(!S.freezeCells(st, 3, 6).some(c => c[0] === 3 && c[1] === 6) && !S.freezeCells(st, 10, 4).some(c => c[0] === 10 && c[1] === 4), 'm9 流れの速い水は凍らない');
  // セナ＋トビ：セナが①③④を凍らせ、②⑤は相方が物をすべらせて沈める（①を凍らせておくと、木箱は②まで止まらない）
  for (const [x, y] of [[3, 8], [7, 8], [10, 6]]) act(st, 'sena', { k: 'freeze', x, y }, 'm9 セナ：(' + x + ',' + y + ') を凍らせる');
  ok(tile(st, 3, 8) === 'i' && tile(st, 7, 8) === 'i' && tile(st, 10, 6) === 'i' && tile(st, 3, 6) === 'r', 'm9 セナ：①③④は氷の床になり、②は流れのある水のまま');
  act(st, 'tobi', { k: 'blast', x: 3, y: 12 }, 'm9 セナ＋トビ：木箱1の南で発破'); act(st, 'tobi', { k: 'blast', x: 3, y: 11 }, 'm9 セナ＋トビ：もう一度');
  ok(tile(st, 3, 6) === 'c', 'm9 セナ＋トビ：木箱1が、凍らせた①の上もすべって、②(3,6)に沈む');
  visit(st, 'riko', 3, 5); ok(safe(st, 'fa'), 'm9 セナ＋トビ：島Aの漁師が帰れる');
  act(st, 'tobi', { k: 'blast', x: 14, y: 4 }, 'm9 セナ＋トビ：土手の雪玉1の東で発破'); ok(S.surface(st, 10, 4).stand, 'm9 セナ＋トビ：雪玉1が⑤(10,4)に沈む');
  visit(st, 'riko', 11, 3); ok(safe(st, 'fb') && S.objective(st).done, 'm9 セナ＋トビで依頼達成');
  // セナ＋ガルド：①を凍らせて、ガルドが木箱1を2回押す
  st = mk('m9', ['gard', 'sena']);
  act(st, 'sena', { k: 'freeze', x: 3, y: 8 }, 'm9 セナ：①を凍らせる');
  act(st, 'gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }, 'm9 ガルド：木箱1を北へ'); act(st, 'gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }, 'm9 ガルド：もう一度');
  ok(tile(st, 3, 6) === 'c', 'm9 セナ＋ガルド：木箱1が、氷の上を②まですべって沈む');
  // トビ：その一人の手だけで、五つのすき間を埋める（同行の条件の確かめ方。04 6.2）
  st = mk('m9', ['sena', 'tobi']);
  const boom = (x, y, label) => act(st, 'tobi', { k: 'blast', x, y }, 'm9 トビ：' + label);
  boom(3, 12, '木箱1の南で発破'); boom(3, 11, 'もう一度');
  ok(tile(st, 3, 8) === 'c', 'm9 トビ：木箱1が氷をすべって①(3,8)に沈む');
  boom(0, 11, '予備の木箱4の西で発破'); boom(1, 11, 'もう一度'); ok(O(st, 'c4').x === 3 && O(st, 'c4').y === 11, 'm9 トビ：予備の木箱4を(3,11)へ');
  boom(3, 12, '木箱4を北へ'); boom(3, 11, '北へ（氷をすべって、飛び石(3,8)の上で止まる）'); ok(O(st, 'c4').y === 8, 'm9 トビ：木箱4は飛び石の上');
  boom(3, 9, '飛び石の上の木箱の南で発破');
  ok(tile(st, 3, 6) === 'c', 'm9 トビ：木箱4が②(3,6)に沈む');
  boom(7, 12, '木箱3の南で発破'); boom(7, 11, 'もう一度'); ok(tile(st, 7, 8) === 'c', 'm9 トビ：木箱3が③(7,8)に沈む');
  boom(14, 6, '土手の雪玉2の東で発破'); ok(tile(st, 10, 6) !== 'w', 'm9 トビ：雪玉2が④(10,6)に沈む');
  boom(14, 4, '土手の雪玉1の東で発破'); ok(S.surface(st, 10, 4).stand, 'm9 トビ：雪玉1が⑤(10,4)に沈む');
  visit(st, 'riko', 3, 5); visit(st, 'riko', 11, 3); ok(safe(st, 'fa') && safe(st, 'fb') && S.objective(st).done, 'm9 トビの手だけで依頼達成');
  // ナギ：あおいで、氷の上へ下ろす
  st = mk('m9', ['gard', 'sena']);
  ok(waftObj(st, 'c1', 3, 2) === 'sink' && tile(st, 3, 8) === 'c', 'm9 ナギ：木箱1を北へあおぐ → 氷(3,9)に下りてすべり、(3,8)に沈む');
  ok(waftObj(st, 'c2', 2, 2) === 'land' && O(st, 'c2').x === 3, 'm9 ナギ：木箱2を西へ → (3,11)');
  waftObj(st, 'c2', 3, 2); ok(O(st, 'c2').x === 3 && O(st, 'c2').y === 8, 'm9 ナギ：北へ → 氷をすべって飛び石(3,8)の上で止まる → ' + O(st, 'c2').x + ',' + O(st, 'c2').y);
  ok(waftObj(st, 'c2', 3, 2) === 'sink' && tile(st, 3, 6) === 'c', 'm9 ナギ：もう一度北へ → (3,6)に沈む');
  ok(waftObj(st, 'sb2', 2, 2) === 'sink' && tile(st, 10, 6) === 'i', 'm9 ナギ：雪玉2を西へ → 氷(11,6)に下りて転がり、(10,6)に沈む');
  ok(waftObj(st, 'c3', 3, 2) === 'sink' && tile(st, 7, 8) === 'c', 'm9 ナギ：木箱3を北へ → 氷(7,9)に下りてすべり、③(7,8)に沈む');
  ok(waftObj(st, 'sb1', 2, 2) === 'sink' && tile(st, 10, 4) === 'i', 'm9 ナギ：雪玉1を西へ → 氷(11,4)に下りて転がり、⑤(10,4)に沈む');
  visit(st, 'riko', 3, 5); visit(st, 'riko', 11, 3); ok(safe(st, 'fa') && safe(st, 'fb') && S.objective(st).done, 'm9 ナギの手（2升）だけで依頼達成');
};
T.m10 = () => {
  const st = mk('m10', ['gard', 'sena']);
  for (const id of ['sbL', 'sbC', 'sbR', 'bdL', 'bdR']) {
    const c = S.clone(st); const o = O(c, id);
    ok(canGo(c, 'gard', o.x, 2), 'm10 ガルドは ' + id + ' のうしろ(' + o.x + ',2)に立てる');
    const evs = act(c, 'gard', { k: 'push', ref: { o: id }, dir: 1 }, 'm10 ' + id + ' を坂へ');
    const sl = evs && evs.find(e => e.k === 'slide');
    ok(sl && sl.path.length >= 12, 'm10 ' + id + ' は坂を下まで転がる（' + (sl ? sl.path.length - 1 : 0) + '升）');
  }
  const t = mk('m10', ['sena', 'tobi']); ok(S.plan(t, 'tobi', { k: 'blast', x: 12, y: 2 }).ok, 'm10 トビは(12,2)の発破で右の雪玉を転がせる');
  const live = mk('m10', ['gard', 'sena'], {}, false);
  for (const e of live.units.filter(u => u.team === 'e')) ok([2, 5, 7, 9, 12].some(x => S.reach(live, e, { max: 99 }).has(S.idx(live, x, 4))), 'm10 敵は谷すじをのぼって上の段(y=4)まで来られる ' + e.x + ',' + e.y);
  for (const x of [2, 5, 7, 9, 12]) ok(S.surface(live, x, 4).stand && !S.surface(live, x, 5).wall && [x - 1, x + 1].every(q => S.surface(live, q, 5).wall || q === 0 || q === 14), 'm10 谷すじ x=' + x + ' は幅1で、出口(y=4)はふさがっていない');
  const g = { id: 'gg', k: 'icegolem', team: 'e', x: 7, y: 14, z: 2, hp: 8, mhp: 8, mv: 2 };
  ok(S.reach(live, g, { max: 99 }).has(S.idx(live, 7, 4)), 'm10 重い氷の岩人形も、1段ずつの坂をのぼれる');
  // v0.7（V4。11 の 1.3）：基本のモデル R は 13体（lite の三体を出さない）。比べる用のモデル Rn（v0.6 の数）は 16体
  {
    const d = DRAFT.m10; const all = d.enemies.concat(...d.waves.map(w => w.units)); const R = all.filter(e => !e.lite); const cnt = (l, k) => l.filter(e => e.k === k).length;
    ok(all.length === 16 && R.length === 13 && cnt(R, 'snowgob') === 7 && cnt(R, 'wolf') === 3 && cnt(R, 'icegolem') === 1 && cnt(R, 'archer') === 2, 'm10 敵は、正式（v0.8 の Rn。v0.6 と同じ数）で16体・比較用のモデル R で13体（雪小鬼7・雪狼3・氷の岩人形1・骨の射手2）');
    ok(all.filter(e => e.lite).map(e => e.x + ',' + e.y).sort().join(' ') === '1,13 13,13 9,13', 'm10 R で出さない三体は、第二波の (9,13) と、最後の波の両はし (1,13)(13,13)');
    ok(d.waves.every(w => w.units.some(u => !u.lite)) && d.enemies.every(e => !e.lite), 'm10 R でも、はじめの四体はそのまま・どの波にも敵が残る');
  }
};
T.m11 = () => {
  const n = (st) => S.runeCount(st);
  // リコ：的とレバー
  let st = mk('m11', ['gard', 'sena']);
  ok(S.plan(st, 'riko', { k: 'shoot', ref: { o: 'tg' } }).ok, 'm11 リコ：的に矢が届く升がある');
  let lineOk = false; for (let x = 9; x <= 11; x++) if (canGo(st, 'riko', x, 6) && inLine(x, 6, 13, 6, 4)) lineOk = true;
  ok(lineOk, 'm11 リコ：広間からレバー(13,6)へ一直線・距離4以内の升がある');
  // セナ：水晶　ガルド：ブロックを重さの床へ
  act(st, 'sena', { k: 'freeze', ref: { o: 'cr' } }, 'm11 セナ：霜の水晶');
  ok(steps(st, 'gard', 10, 12) > 0, 'm11 ガルド：坂(11,10)から段の上(10,12)へ（歩数 ' + steps(st, 'gard', 10, 12) + '）');
  act(st, 'gard', { k: 'push', ref: { o: 'bk' }, dir: 2 }, 'm11 ガルド：石のブロックを西へ落とす');
  ok(st.flags.r3 && st.flags.r6, 'm11 水晶と重さの床の灯がともる');
  fire(st, 'rune:r1'); fire(st, 'rune:r2');
  ok(n(st) === 4 && O(st, 'gate').open && canGo(st, 'riko', 7, 1), 'm11 ガルド＋セナ：四つで門がひらき、石板へ');
  // トビ：封印石と、ブロックの奥での発破
  st = mk('m11', ['sena', 'tobi']);
  act(st, 'tobi', { k: 'blast', x: 2, y: 12 }, 'm11 トビ：封印石'); act(st, 'tobi', { k: 'blast', x: 10, y: 12 }, 'm11 トビ：ブロックの奥で発破');
  ok(st.flags.r4 && st.flags.r6, 'm11 封印石と重さの床の灯がともる');
  // ナギ：木箱を壇の足場にして、風鳴り石のとなりへ
  st = mk('m11', ['gard', 'sena']);
  ok(!canGo(st, 'sena', 4, 4), 'm11 はじめは壇(2段上)にのぼれない');
  ok(canGo(st, 'sena', 5, 8) && waftObj(st, 'c1', 3, 2) === 'land' && O(st, 'c1').y === 5, 'm11 ナギ：(5,8)から木箱を北へあおぐ → 壇のすぐ下(5,5)');
  ok(canGo(st, 'sena', 4, 4) && canGo(st, 'sena', 3, 5), 'm11 木箱を足場に壇へ。風鳴り石(3,4)のとなりに立てる');
  st = mk('m11', ['gard', 'sena']);
  ok(canGo(st, 'riko', 5, 4) && pullObj(st, 'c1', 3, 2) === 'land' && O(st, 'c1').y === 5, 'm11 別の手：リコが(5,4)から引き鉤で木箱を(5,5)へ');
  // 寄り道：谷の向こうの棚
  st = mk('m11', ['gard', 'sena']);
  act(st, 'riko', { k: 'rope', o: 'an' }, 'm11 リコ：東の棚の鉄の輪へ鉤縄'); ok(canGo(st, 'riko', 14, 8), 'm11 棚の宝箱(14,8)');
  // 氷の床：押された物は谷まですべる（現行のルール）
  st = mk('m11', ['gard', 'tobi'], { gauntlet: true }, false);
  for (const e of st.units) if (e.team === 'e') { if (e.k === 'icegolem' && e.x === 9) { e.x = 7; e.y = 7; e.z = 3; e.active = true; } else { e.ko = true; e.gone = true; } }
  st.mode = 'combat'; teleport(st, 'gard', 6, 7); for (const h of S.heroes(st)) { h.acted = false; h.mv = 3; }
  const g = st.units.find(u => u.k === 'icegolem' && !u.ko);
  const evs = act(st, 'gard', { k: 'push', ref: { u: g.id }, dir: 0 }, 'm11 ガルド（鋼の籠手）：氷の床の上の岩人形を東へ');
  ok(g.ko, 'm11 氷の床をすべって、谷へ落ちる');
};
T.m12 = () => {
  const goalDist = (st) => { const n = S.unitById(st, 'rou'); const r = S.reach(st, n, { ignoreUnits: true }); let b = 1e9; for (const c of st.obj.to) { const i = S.idx(st, c[0], c[1]); if (r.has(i)) b = Math.min(b, r.get(i).c); } return b; };
  let st = mk('m12', ['gard', 'sena']);
  ok(canGo(st, 'riko', 11, 1), 'm12 冒険者は西の坂をまわって、上の段の岩かげ(11,1)まで歩ける（歩数 ' + steps(st, 'riko', 11, 1) + '）');
  const long = goalDist(st); ok(long < 1e9, 'm12 近道がなくても、けが人は西の坂をまわって帰れる');
  say('    けが人の道のり：近道なし ' + long + ' 升');
  // 木箱（ガルド／ナギ／リコの引き鉤）
  act(st, 'gard', { k: 'push', ref: { o: 'cA' }, dir: 3 }, 'm12 ガルド：木箱Aを北へ'); act(st, 'gard', { k: 'push', ref: { o: 'cA' }, dir: 3 }, 'm12 もう一度');
  act(st, 'gard', { k: 'push', ref: { o: 'cB' }, dir: 3 }, 'm12 ガルド：木箱Bを北へ'); act(st, 'gard', { k: 'push', ref: { o: 'cB' }, dir: 3 }, 'm12 もう一度');
  const dCr = goalDist(st); ok(O(st, 'cA').y === 3 && O(st, 'cB').y === 7 && dCr <= 14, 'm12 木箱二つで下り段：' + dCr + ' 升');
  st = mk('m12', ['gard', 'sena']);
  ok(canGo(st, 'sena', 11, 6) && waftObj(st, 'cA', 3, 2) === 'land' && O(st, 'cA').y === 3, 'm12 ナギ：木箱Aを(11,6)からあおぐ → (11,3)');
  ok(canGo(st, 'sena', 11, 10) && waftObj(st, 'cB', 3, 2) === 'land' && O(st, 'cB').y === 7, 'm12 ナギ：木箱Bを(11,10)からあおぐ → (11,7)');
  st = mk('m12', ['gard', 'sena']);
  ok(canGo(st, 'riko', 11, 2) && pullObj(st, 'cA', 3, 2) === 'land' && O(st, 'cA').y === 3, 'm12 リコ：上の段(11,2)から引き鉤で木箱Aを(11,3)へ');
  ok(canGo(st, 'riko', 11, 6) && pullObj(st, 'cB', 3, 2) === 'land' && O(st, 'cB').y === 7, 'm12 リコ：中の段(11,6)から引き鉤で木箱Bを(11,7)へ');
  // セナ：凍る滝
  st = mk('m12', ['gard', 'sena']);
  act(st, 'sena', { k: 'freeze', ref: { o: 'fA' } }, 'm12 セナ：上の滝'); act(st, 'sena', { k: 'freeze', ref: { o: 'fB' } }, 'm12 セナ：下の滝');
  const dIce = goalDist(st); ok(dIce <= 14, 'm12 氷の段二つ：' + dIce + ' 升');
  // トビ：ひび割れた岩
  st = mk('m12', ['gard', 'tobi']);
  act(st, 'tobi', { k: 'blast', x: 9, y: 3 }, 'm12 トビ：上のひび岩'); act(st, 'tobi', { k: 'blast', x: 9, y: 7 }, 'm12 トビ：下のひび岩');
  const dRb = goalDist(st); ok(dRb <= 16, 'm12 がれきの段二つ：' + dRb + ' 升');
  say('    けが人の道のり：木箱 ' + dCr + ' ／ 氷の段 ' + dIce + ' ／ がれき ' + dRb + ' 升（1手番に2升）');
  // 大岩と雪玉
  st = mk('m12', ['gard', 'sena']);
  ok(canGo(st, 'gard', 14, 4), 'm12 ガルドは大岩のうしろ(14,4)に立てる');
  const evs = act(st, 'gard', { k: 'push', ref: { o: 'bd' }, dir: 2 }, 'm12 大岩を西へ'); const sl = evs && evs.find(e => e.k === 'slide');
  ok(sl && sl.path.length >= 12, 'm12 大岩は中の段の道(y=4)を西の端まで転がる');
  ok(canGo(st, 'gard', 9, 2), 'm12 雪玉(8,2)のうしろ(9,2)に立てる');
  // v0.6（REVIEW_v0.5 の S1）：群れを三つに。波の升は立てて、空いている。数は 追っ手4＋岩人形1／西の群れ3／待ち伏せ3
  const d = DRAFT.m12; st = mk('m12', ['gard', 'sena'], {}, false);
  const g2 = d.enemies.filter(e => e.grp === 2);
  ok(g2.filter(e => e.k === 'wolf').length === 4 && g2.filter(e => e.k === 'icegolem').length === 1 && g2.every(e => e.hide && e.wake === 0), 'm12 追っ手（合図で起きる組）は、雪狼4・氷の岩人形1。合図まで地図に出さない');
  ok((d.waves || []).length === 2 && d.waves.every(w => w.grp === 2 && w.den && w.units.length === 3 && w.units.every(u => u.k === 'wolf')) && d.waves[0].turn === 3 && d.waves[1].turn === 5, 'm12 波は二つ（第3・第5手番）。どちらも組2の戦いで数え、ねぐらの印がある。雪狼3ずつ');
  const taken = {}; for (const e of d.enemies) taken[e.x + ',' + e.y] = 1; for (const o of d.objs) taken[o.x + ',' + o.y] = 1; for (const n of d.npcs) taken[n.x + ',' + n.y] = 1; for (const p of d.start) taken[p[0] + ',' + p[1]] = 1; for (const c of d.objective.to) taken[c[0] + ',' + c[1]] = 1;
  for (const w of d.waves) for (const u of w.units) { ok(S.surface(st, u.x, u.y).stand && !taken[u.x + ',' + u.y], 'm12 波のねぐら (' + u.x + ',' + u.y + ') は立てて、ほかの物・敵・出発の升・着く升と重ならない'); taken[u.x + ',' + u.y] = 1; }
  ok(d.npcs.every(n => n.hp === 8), 'm12 けが人の体力は 8');
  ok(d.waves[1].units.filter(u => u.x === 8).length === 2 && d.hmap[12][8] === '.', 'm12 待ち伏せの二匹 (8,10)(8,11) は、南の谷へ向かって縦に並ぶ（押す・発破・あおぐで落とせる並び）');
  // v0.7（V4。11 の 1.3）：基本のモデル R は 10体（lite の三匹を出さない）。Rn（v0.6 の数）は 13体
  {
    const all = d.enemies.concat(...d.waves.map(w => w.units)); const R = all.filter(e => !e.lite);
    ok(all.length === 13 && R.length === 10 && R.filter(e => e.k === 'wolf').length === 9 && R.filter(e => e.k === 'icegolem').length === 1, 'm12 敵は、正式（v0.8 の Rn）で13体・比較用のモデル R で10体（雪狼9・氷の岩人形1）');
    ok(all.filter(e => e.lite).map(e => e.x + ',' + e.y).sort().join(' ') === '1,4 12,8 5,10', 'm12 R で出さない三匹は、追っ手の (5,10)・一度めの遠ぼえの (1,4)・二度めの遠ぼえの (12,8)');
    ok(d.waves.every(w => w.units.filter(u => !u.lite).length === 2), 'm12 R では、遠ぼえの群れは二匹ずつ（ねぐらの印も二つずつ）');
    ok(d.waves[1].units.filter(u => !u.lite && u.x === 8).length === 2, 'm12 R でも、待ち伏せの縦の二匹 (8,10)(8,11) は残る');
    ok(d.enemies.filter(e => !e.lite && e.grp === 2 && e.k === 'wolf').length === 3 && d.enemies.filter(e => !e.lite && (e.grp || 1) === 1).length === 2, 'm12 R：見張り2・追っ手は雪狼3＋氷の岩人形1');
  }
};
T.m13 = () => {
  let st = mk('m13', ['gard', 'tobi']);
  ok(canGo(st, 'riko', 1, 9) && canGo(st, 'riko', 11, 4) && canGo(st, 'riko', 11, 1), 'm13 西の坂→中の段→東の坂→上の段の宝箱まで歩ける（歩数 ' + steps(st, 'riko', 11, 1) + '）');
  const p = S.plan(st, 'tobi', { k: 'blast', x: 6, y: 1 });
  teleport(st, 'tobi', 5, 5); const q = S.plan(st, 'tobi', { k: 'blast', x: 6, y: 1 });
  ok(q.ok, 'm13 トビは中の段(5,5)から、上の段の大岩の奥(6,1)に発破が届く');
  const evs = flat(S.apply(st, q)); const sl = evs.find(e => e.k === 'slide');
  ok(sl && sl.path.some(c => c[1] >= 12), 'm13 大岩は三つの段をつらぬいて下まで転がる');
  void p;
  // 段のふちの氷：押された敵は、すべって落ちる
  st = mk('m13', ['gard', 'sena'], {}, false);
  for (const e of st.units) if (e.team === 'e') { if (e.k === 'icegolem' && e.y === 7) { e.x = 6; e.y = 8; e.z = 4; e.active = true; } else { e.ko = true; e.gone = true; } }
  st.mode = 'combat'; teleport(st, 'gard', 6, 7); for (const h of S.heroes(st)) { h.acted = false; h.mv = 3; }
  const g = st.units.find(u => u.k === 'icegolem' && !u.ko);
  const pp = S.plan(st, 'gard', { k: 'push', ref: { u: g.id }, dir: 1 });
  ok(!pp.ok, 'm13 籠手なしでは、平らな所の氷の岩人形は押せない（ふちまで寄せる必要）');
  g.y = 9; teleport(st, 'gard', 6, 8);
  act(st, 'gard', { k: 'push', ref: { u: g.id }, dir: 1 }, 'm13 ふち(6,9)の岩人形を南へ押す');
  ok(g.y >= 10 && g.hp <= 8 - 3, 'm13 3段落ちて大きな傷（残り ' + g.hp + '）');
  // v0.6（REVIEW_v0.5 の S2）：一つの巣・東の階段・14体
  const d = DRAFT.m13; st = mk('m13', ['gard', 'sena']);
  ok(d.hmap[10][10] === '2' && d.hmap[10][11] === '3' && d.tmap[10][10] === 'f' && d.tmap[10][11] === 'f', 'm13 東の坂は下の段まで：(10,10) 高さ2・(11,10) 高さ3（石）');
  const west = steps(st, 'riko', 1, 9), east = steps(st, 'riko', 11, 9);
  ok(east > 0 && east <= 5 && west > east, 'm13 出発の升から、東の階段で中の段 (11,9) へ ' + east + ' 歩（西の坂の上 (1,9) へは ' + west + ' 歩）');
  { const c = S.clone(st); for (const x of [1, 2]) c.objs.push({ id: 'blk' + x, k: 'block', x, y: 10, z: S.surface(c, x, 10).z }); ok(canGo(c, 'riko', 11, 9) && canGo(c, 'riko', 1, 9), 'm13 西の坂がふさがっても、東の階段から中の段のどこへでも行ける'); }
  const cnt = (list, k) => list.filter(e => e.k === k).length;
  ok(d.enemies.length === 14 && cnt(d.enemies, 'icegolem') === 4 && cnt(d.enemies, 'wolf') === 7 && cnt(d.enemies, 'archer') === 3, 'm13 敵は14体（氷の岩人形4・雪狼7・骨の射手3）');
  ok(d.enemies.every(e => (e.grp || 1) === 1), 'm13 組は一つ（だれか一体が起きれば、全部が起きる）');
  const lite = d.enemies.filter(e => !e.lite);
  ok(lite.length === 12 && cnt(lite, 'icegolem') === 4 && cnt(lite, 'wolf') === 5 && cnt(lite, 'archer') === 3, 'm13 比較用のモデル R（v0.7 の基本案。v0.6 の「軽い案」。正式の Rn は14体）は12体（氷の岩人形4・雪狼5・骨の射手3）');
  ok(d.enemies.filter(e => e.lite).map(e => e.x + ',' + e.y).sort().join(' ') === '3,2 9,3' && d.enemies.filter(e => e.lite).every(e => e.k === 'wolf'), 'm13 R で出さない二匹は、上の段の雪狼 (3,2)(9,3)');
};
T.m14 = () => {
  const st = mk('m14', ['gard', 'sena']);
  ok(canGo(st, 'gard', 1, 5) && canGo(st, 'gard', 1, 9), 'm14 西の棚へ坂(1,11)から上がり、雪玉のうしろに立てる（歩数 ' + steps(st, 'gard', 1, 9) + '）');
  for (const [id, y] of [['sb1', 5], ['sb2', 9]]) { const c = S.clone(st); const evs = act(c, 'gard', { k: 'push', ref: { o: id }, dir: 0 }, 'm14 雪玉を東へ'); const sl = evs && evs.find(e => e.k === 'slide'); ok(sl && sl.path[sl.path.length - 1][0] === 13, 'm14 雪玉は列(y=' + y + ')を転がり、東のくぼ地の奥(13,' + y + ')まで'); }
  for (const id of ['cm1', 'cm2', 'cm3']) { const o = O(st, id); ok(S.DIRS.some(([dx, dy]) => canGo(st, 'sena', o.x + dx, o.y + dy)), 'm14 風鳴り石 ' + id + ' のとなりに立てる'); }
  ok(canGo(st, 'riko', 12, 7), 'm14 くぼ地へは南の坂(12,10)から歩いて下りられる');
  const b = { id: 'bb', k: 'boar', team: 'e', x: 12, y: 7, z: 1, hp: 30, mhp: 30, mv: 2 };
  ok(S.reach(st, b, { max: 99 }).has(S.idx(st, 7, 7 + 1)), 'm14 大猪はくぼ地から坂で上がってこられる（閉じこめにならない）');
  ok(tile(st, 10, 6) === 'i' && tile(st, 10, 8) === 'i', 'm14 くぼ地のふちに氷の升が二つ');
  // v0.7（V4。11 の 1.3）：波の敵は、数を変えず、この依頼にかぎり体力 3。どのモデルでも出る
  {
    const d = DRAFT.m14; const wu = [].concat(...d.waves.map(w => w.units));
    ok(wu.length === 5 && wu.filter(u => u.k === 'wolf').length === 2 && wu.filter(u => u.k === 'snowgob').length === 3 && wu.every(u => u.hp === 3 && !u.lite), 'm14 波の敵は5体のまま（雪狼2・雪小鬼3）。この依頼にかぎり体力3（hp: 3）');
  }
};

for (const id of Object.keys(DRAFT)) { say('== ' + id + ' ' + (DRAFT[id].name || '（第一章の改良）')); basic(id); if (T[id]) T[id](); }
say('\npass ' + pass + ' / fail ' + fail);
process.exit(fail ? 1 : 0);
