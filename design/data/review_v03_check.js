// GUILDWARD 設計資料 — v0.3 実プレイ評価のあとの設計レビュー（design/REVIEW_v0.3.md）の確認
// 使い方: beyond2/ で  node design/data/review_v03_check.js
// ・現行の js/sim.js・js/data.js・tools/bot.js を「読むだけ」。ゲーム本体は書きかえない。
// ・提案する地図の差分（鉄の輪・レバー・流れのある水）と、ルールの差分（救助の順）は、メモリの中の写しにだけ当てる。
// ・探索は手順、戦いは現行のボット。ボットの手番数を、難しさとはみなさない。
// ・設計段階の論理確認であり、実装後のテスト（rules_test.js・solve_check.js・本物のクリックの通し）の代わりではない。
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');
const ROOT = path.join(__dirname, '..', '..');
const SIM = path.join(ROOT, 'js', 'sim.js');
const BOTF = path.join(ROOT, 'tools', 'bot.js');

// ---- 読みこみ（ルールの写しを差しかえられるように、sim.js とボットをメモリの中で組み立てる） ----
function load(file, src, inject) {
  const m = new Module(file, null);
  m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  const req = (p) => {
    if (!/^[./]|^[A-Za-z]:/.test(p)) return require(p);
    const full = path.resolve(path.dirname(file), p);
    return inject && path.resolve(full) === path.resolve(SIM) ? inject : require(full);
  };
  vm.runInThisContext(Module.wrap(src), { filename: file }).call(m.exports, m.exports, req, m, file, path.dirname(file));
  return m.exports;
}
function world(patch) {
  let src = fs.readFileSync(SIM, 'utf8');
  if (patch) src = patch(src);
  const S = load(SIM, src);
  const BOT = load(BOTF, fs.readFileSync(BOTF, 'utf8'), S);
  return { S, BOT };
}
require(path.join(ROOT, 'js', 'data.js'));
const D = globalThis.D21;
const DRAFT = require('./maps_draft.js');
const NOW = world(null);

// 案(a)：手を貸してくれる人（ゲストの救助者）は、ほかの助ける人が全員着くまで歩きださない
const PATCH_A = (src) => {
  const a = "      if (!n.found || !n.rescue || !O.to) continue;\n";
  const head = "  function rescueCheck(st, evs) {\n    if (st.mode !== 'explore') return;\n";
  if (!src.includes(a) || !src.includes(head)) throw new Error('sim.js の形が変わった：案(a)の写しを当てられない');
  return src
    .replace(head, "  function rescueCheck(st, evs) { rescuePass(st, evs); rescuePass(st, evs); }\n  function rescuePass(st, evs) {\n    if (st.mode !== 'explore') return;\n")
    .replace(a, a + "      if (n.guest && st.units.some(u => u !== n && !u.ko && isNpc(u) && u.rescue && !u.guest && !u.safe)) continue;\n");
};
const WITH_A = world(PATCH_A);

const PARTY = { GS: ['riko', 'gard', 'sena'], GT: ['riko', 'gard', 'tobi'], ST: ['riko', 'sena', 'tobi'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'], TN: ['riko', 'tobi', 'nagi'] };
const clone = (o) => JSON.parse(JSON.stringify(o));
const mapWith = (id, fn) => { const s = D.MAPS[id]; const d = Object.assign({}, s, { objs: clone(s.objs) }); if (fn) fn(d); return d; };
const N = 3, W = 2, SO = 1;   // 向き（sim.js の DIRS：0 東・1 南・2 西・3 北）

let pass = 0, fail = 0;
const ok = (cond, label, note) => { if (cond) pass++; else fail++; console.log((cond ? '  ○ ' : '  × ') + label + (note ? '  ― ' + note : '')); };

// 手順を通す。step = [仲間, 行動, とばす条件のフラグ]。戦いになったらボットが戦う
function run(Wd, def, pk, up, steps, opt) {
  const { S, BOT } = Wd; opt = opt || {};
  const st = S.create(def, Object.assign({ party: PARTY[pk], up, hpb: opt.hpb || 0 }, opt.carry || {}));
  if (opt.noFoes) for (const e of S.enemies(st)) { e.ko = true; e.gone = true; }
  const log = []; let good = true;
  const fight = () => { if (st.mode !== 'combat') return true; const r = BOT.fight(st, 'greedy', 40, false); log.push('戦い:' + r.result + '（手番' + r.turns + '）'); return r.result === 'win'; };
  for (const [hero, intent, skip] of steps) {
    if (!fight()) { good = false; break; }
    if (skip && st.flags[skip]) continue;
    const p = S.plan(st, hero, intent);
    if (!p.ok) { log.push('不可 ' + hero + ':' + intent.k + '「' + p.why + '」'); good = false; break; }
    const pv = S.preview(st, p); S.apply(st, p);
    log.push(hero + ':' + intent.k + (pv.cap ? '「' + pv.cap.text + '」' : ''));
  }
  if (good && !fight()) good = false;
  return { st, good, done: !!S.objective(st).done, log: log.join(' → '), S };
}

// =====================================================================
console.log('\n■ 1. m2 見張り塔：長い鉤縄だけが届く鉄の輪を (12,4) に足す');
{
  const def = mapWith('m2', (d) => d.objs.push({ k: 'anchor', id: 'anFar', x: 12, y: 4 }));
  const S = NOW.S;
  // 初回（短い鉤縄）：南の岸からは届かない
  const st = S.create(def, { party: PARTY.GS, up: {} });
  for (const e of S.enemies(st)) { e.ko = true; e.gone = true; }
  const p = S.plan(st, 'riko', { k: 'rope', o: 'anFar' });
  ok(!p.ok, '初回（短い鉤縄・堀を凍らせる前）は、新しい輪に届かない', p.why);
  let minD2 = 1e9; for (let y = 10; y <= 12; y++) for (let x = 0; x < 14; x++) minD2 = Math.min(minD2, (x - 12) ** 2 + (y - 4) ** 2);
  ok(minD2 > 30 && minD2 <= 72, '南の岸からの最短の距離は、短い縄（d²≦30）の外・長い縄（d²≦72）の内', 'd²=' + minD2);
  let r = run(NOW, def, 'GS', {}, [['sena', { k: 'freeze', x: 6, y: 9 }], ['gard', { k: 'move', x: 6, y: 7 }], ['riko', { k: 'rope', o: 'o2' }], ['gard', { k: 'push', ref: { o: 'o1' }, dir: W }], ['gard', { k: 'move', x: 5, y: 1 }]]);
  ok(r.good && r.done, '初回の想定手順（ガルド＋セナ）は、そのまま通る');
  const far = { rope2: true };   // 受けなおし：長い鉤縄（依頼2の報酬）だけ。引き鉤・大うちわなし
  r = run(NOW, def, 'GT', far, [['riko', { k: 'rope', o: 'anFar' }], ['riko', { k: 'rope', o: 'o2' }], ['gard', { k: 'push', ref: { o: 'o1' }, dir: W }], ['gard', { k: 'move', x: 5, y: 1 }]], { hpb: 1 });
  ok(r.good && r.done, '受けなおし ガルド＋トビ：長い鉤縄だけで達成', r.good ? '' : r.log);
  r = run(NOW, def, 'GN', far, [['riko', { k: 'rope', o: 'anFar' }], ['riko', { k: 'rope', o: 'o2' }], ['gard', { k: 'push', ref: { o: 'o1' }, dir: W }], ['gard', { k: 'move', x: 5, y: 1 }]], { hpb: 4 });
  ok(r.good && r.done, '受けなおし ガルド＋ナギ：長い鉤縄だけで達成', r.good ? '' : r.log);
  r = run(NOW, def, 'TN', far, [['riko', { k: 'rope', o: 'anFar' }], ['riko', { k: 'rope', o: 'o2' }], ['tobi', { k: 'blast', x: 9, y: 2 }], ['riko', { k: 'move', x: 5, y: 1 }]], { hpb: 4 });
  ok(r.good && r.done, '受けなおし トビ＋ナギ：大うちわなしで達成', r.good ? '' : r.log);
  r = run(NOW, D.MAPS.m2, 'GN', far, [['gard', { k: 'move', x: 6, y: 7 }]], { noFoes: true });
  ok(!r.good, '（現行の地図）ガルド＋ナギは堀を渡れない', r.log);
}

// =====================================================================
console.log('\n■ 2. m3 石切り場：救助の順（先に滝を凍らせると詰む）と、ガルド＋ナギ');
{
  const def = D.MAPS.m3;
  const early = (pk, up) => [[pk === 'GS' ? 'gard' : 'sena', { k: 'move', x: 7, y: 7 }], ['sena', { k: 'freeze', ref: { o: 'o3' } }], ['riko', { k: 'move', x: 2, y: 3 }], ['tb', { k: 'blast', x: 1, y: 6 }]];
  let r = run(NOW, def, 'GS', { rope2: true }, early('GS'), { hpb: 1 });
  ok(!r.done, '（現行のルール）先に滝を凍らせてからトビを見つけると、トビが帰ってしまい達成できない', r.log);
  r = run(WITH_A, def, 'GS', { rope2: true }, early('GS'), { hpb: 1 });
  ok(r.good && r.done, '案(a)の写し：同じ順でも、トビが発破で道をひらいてから帰る（ガルド＋セナ）', r.good ? '' : r.log);
  r = run(WITH_A, def, 'SN', { rope2: true, hook: true }, early('SN'), { hpb: 4 });
  ok(r.good && r.done, '案(a)の写し：同じ順でも達成（セナ＋ナギ）', r.good ? '' : r.log);
  const usual = [['gard', { k: 'move', x: 7, y: 7 }], ['gard', { k: 'push', ref: { o: 'o1' }, dir: N }], ['riko', { k: 'rope', o: 'o2' }], ['tb', { k: 'blast', x: 1, y: 6 }], ['sena', { k: 'freeze', ref: { o: 'o3' } }]];
  r = run(WITH_A, def, 'GS', { rope2: true }, usual, { hpb: 1 });
  ok(r.good && r.done, '案(a)の写し：初回の想定の順（木箱 → 鉤縄 → 発破 → 滝）は変わらず通る');
  // ガルド＋ナギ：大うちわなし（v0.3 の記録では「大うちわが要る」。4手までの探索が浅かった）
  const head = [['gard', { k: 'move', x: 7, y: 7 }], ['riko', { k: 'move', x: 5, y: 3 }], ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: N }], ['riko', { k: 'rope', o: 'o2' }], ['gard', { k: 'push', ref: { o: 'o1' }, dir: SO }]];
  const waft3 = [0, 1, 2].map(() => ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: W }]);
  for (const Wd of [NOW, WITH_A]) {
    const tag = Wd === NOW ? '（現行のルール）' : '案(a)の写し：';
    r = run(Wd, def, 'GN', { rope2: true }, head.concat(waft3, [['tb', { k: 'blast', x: 0, y: 6 }]]), { hpb: 4 });
    ok(r.good && r.done, tag + 'ガルド＋ナギ・大うちわなし・引き鉤も使わない（あおぐ3回 → トビが (0,6) で発破）で達成', r.good ? '' : r.log);
    r = run(Wd, def, 'GN', { rope2: true }, head.concat([0, 1, 2, 3, 4, 5].map(() => ['gard', { k: 'push', ref: { o: 'o1' }, dir: W }]), [['tb', { k: 'blast', x: 0, y: 6 }]]), { hpb: 4 });
    ok(r.good && r.done, tag + 'ガルド＋ナギ：木箱はガルドの押しだけでも運べる（西へ6回）', r.good ? '' : r.log);
  }
  r = run(NOW, def, 'GN', { rope2: true, hook: true }, head.concat([['tb', { k: 'blast', x: 1, y: 6 }]], waft3, [['riko', { k: 'move', x: 5, y: 3 }], ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: N }], ['riko', { k: 'pull', ref: { o: 'o1' }, dir: N }]]), { hpb: 4 });
  ok(r.good && r.done, 'ガルド＋ナギ：先にひび岩を砕いたあとでも、リコが岩棚の上から木箱を引けば、トビの段になる', r.good ? '' : r.log);
}

// =====================================================================
console.log('\n■ 3. m4 風見の遺跡：封印石のとなり (1,12) に、引き鉤で引くレバー（封印石の灯の別の手）');
{
  const def = mapWith('m4', (d) => d.objs.push({ k: 'lever', id: 'lvSeal', x: 1, y: 12, on: 'rune:r4', label: '鎖を引いた。封印石が砕けて、門の灯がひとつともった' }));
  const S = NOW.S;
  const st = S.create(def, { party: PARTY.GS, up: { rope2: true } });
  for (const e of S.enemies(st)) { e.ko = true; e.gone = true; }
  const p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'lvSeal' } });
  ok(!p.ok, '第一章（引き鉤なし）では、レバーは動かせない', p.why);
  const ch1 = { rope2: true }, ch2 = { rope2: true, hook: true };
  const T = ['riko', { k: 'shoot', ref: { o: 'o3' } }, 'r1'], C = ['sena', { k: 'freeze', ref: { o: 'o4' } }, 'r2'], PL = ['gard', { k: 'push', ref: { o: 'o5' }, dir: W }, 'r3'], SE = ['tobi', { k: 'blast', x: 2, y: 12 }, 'r4'], PT = ['tobi', { k: 'blast', x: 12, y: 7 }, 'r3'], LV = ['riko', { k: 'pull', ref: { o: 'lvSeal' } }, 'r4'];
  let r = run(NOW, def, 'GS', ch1, [['gard', { k: 'move', x: 7, y: 9 }], T, C, PL, ['gard', { k: 'move', x: 7, y: 1 }]], { hpb: 1 });
  ok(r.good && r.done, '第一章 ガルド＋セナ：既存の手順のまま達成');
  r = run(NOW, def, 'GT', ch1, [['gard', { k: 'move', x: 7, y: 9 }], T, SE, PL, ['gard', { k: 'move', x: 7, y: 1 }]], { hpb: 1 });
  ok(r.good && r.done, '第一章 ガルド＋トビ：既存の手順のまま達成');
  r = run(NOW, def, 'ST', ch1, [['sena', { k: 'move', x: 7, y: 9 }], C, SE, PT, T, ['riko', { k: 'move', x: 7, y: 1 }]], { hpb: 1 });
  ok(r.good && r.done, '第一章 セナ＋トビ：既存の手順のまま達成');
  r = run(NOW, def, 'GN', ch2, [['gard', { k: 'move', x: 7, y: 9 }], T, PL, LV, ['riko', { k: 'move', x: 7, y: 1 }]], { hpb: 4 });
  ok(r.good && r.done && S.runeCount(r.st) === 3, '受けなおし ガルド＋ナギ：的・重さの床・レバーで三つ', r.good ? '' : r.log);
  r = run(NOW, def, 'SN', ch2, [['sena', { k: 'move', x: 7, y: 9 }], T, C, LV, ['riko', { k: 'move', x: 7, y: 1 }]], { hpb: 4 });
  ok(r.good && r.done, '受けなおし セナ＋ナギ：氷晶の杖なしで三つ（的・水晶・レバー）', r.good ? '' : r.log);
  r = run(NOW, D.MAPS.m4, 'GN', ch2, [['gard', { k: 'move', x: 7, y: 9 }], T, PL, ['riko', { k: 'move', x: 7, y: 1 }]], { hpb: 4 });
  ok(!r.done && S.runeCount(r.st) === 2, '（現行の地図）ガルド＋ナギは灯が二つまで');
  for (const big of [false, true]) {
    const s2 = S.create(D.MAPS.m4, { party: PARTY.TN, up: { rope2: true, bigbomb: big } });
    for (const e of S.enemies(s2)) { e.ko = true; e.gone = true; }
    S.apply(s2, S.plan(s2, 'tobi', { k: 'blast', x: 12, y: 7 }));
    ok(!!s2.flags.r3, '参考：石のブロックは、大玉の発破' + (big ? 'あり' : 'なし') + 'でも重さの床で止まる');
  }
}

// =====================================================================
console.log('\n■ 4. 大うちわ（3升）を持つと、「ちょうど2升先」に置けない');
{
  const S = NOW.S;
  const step = (up, steps) => { const st = S.create(D.MAPS.m8, { party: PARTY.GS, up, hpb: 4, met: true }); for (const e of S.enemies(st)) { e.ko = true; e.gone = true; } for (const [h, I] of steps) { const p = S.plan(st, h, I); if (!p.ok) return { st, why: p.why }; S.apply(st, p); } return { st }; };
  const base = { rope2: true, hook: true };
  let r = step(base, [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: N }]]);
  ok(S.objById(r.st, 'br2').down, 'm8 の石B：大うちわなしなら、木箱は一あおぎで岩の上の重さの床へ');
  r = step(Object.assign({ fan: true }, base), [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: N }]]);
  const c = S.objById(r.st, 'c1');
  ok(!S.objById(r.st, 'br2').down, 'm8 の石B：大うちわありだと、同じ手で重さの床を越えてしまう', '木箱は (' + c.x + ',' + c.y + ')');
  r = step(Object.assign({ fan: true }, base), [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: N }], ['nagi', { k: 'waft', ref: { o: 'c1' }, dir: SO }], ['riko', { k: 'pull', ref: { o: 'c1' }, dir: SO }], ['nagi', { k: 'waft', ref: { o: 'c1' }, dir: N }]]);
  ok(S.objById(r.st, 'br2').down, '（詰みではない）あおぎ戻し → リコが1升引く → あおぐ、で床にのる。ただし3手ふえる');
  // m9 の下書き：ナギの手順（仕様は2升で書かれている）
  const m9 = clone(DRAFT.m9); m9.objs = m9.objs.filter(o => o.k !== 'snowball'); m9.enemies = [];
  const nagiRoute = [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: N }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: W }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: W }], ['nagi', { k: 'waft', ref: { o: 'c2' }, dir: N }], ['nagi', { k: 'waft', ref: { o: 'c2' }, dir: N }], ['riko', { k: 'move', x: 3, y: 5 }]];
  let q = run(NOW, m9, 'GN', { rope2: true, hook: true }, nagiRoute, { hpb: 4 });
  ok(q.good, 'm9（下書き）：ナギの手順は、2升なら島Aまで道がつながる');
  q = run(NOW, m9, 'GN', { rope2: true, hook: true, fan: true }, nagiRoute, { hpb: 4 });
  ok(!q.good, 'm9（下書き）：同じ手順は、大うちわ（3升）だと道がつながらない', q.log.split(' → ').slice(-2).join(' → '));
}

// =====================================================================
console.log('\n■ 5. 眠っている敵（まだ起きていない組）への攻撃');
{
  const S = NOW.S;
  const st = S.create(D.MAPS.m3, { party: PARTY.GS, up: { rope2: true, bow: true }, hpb: 1 });
  const g = S.enemies(st).find(e => e.k === 'golem');
  S.apply(st, S.plan(st, 'gard', { k: 'move', x: 7, y: 7 }));   // コウモリ（組1）との戦い
  const p = S.plan(st, 'riko', { k: 'shoot', ref: { u: g.id } });
  ok(st.mode === 'combat' && !g.active && p.ok, '（現行のルール）組1との戦いの中で、眠っている組2（合図で起きる岩人形）を射られる');
  if (p.ok) { const hp = g.hp; S.apply(st, p); ok(g.hp < hp && !g.active, '（現行のルール）傷は入るが、起きない（一方的に削れる）', '体力 ' + hp + ' → ' + g.hp); }
  const s8 = S.create(D.MAPS.m8, { party: PARTY.GS, up: { rope2: true, hook: true, bow: true }, hpb: 3, met: true });
  let n = 0; for (const w of S.enemies(s8).filter(e => e.k === 'wolf')) { const q = S.plan(s8, 'riko', { k: 'shoot', ref: { u: w.id } }); if (q.ok) { S.apply(s8, q); if (w.ko && s8.mode === 'explore') n++; } }
  ok(n > 0, '（現行のルール・ルール層だけ）探索中に眠っている雪狼を射ても、戦いが始まらない', '倒せた数 ' + n + '（画面では、探索中の敵は指せないので起きない）');
}

// =====================================================================
console.log('\n■ 6. m9（下書き）：すき間②(3,6)・⑤(10,4) を「流れのある水」にする案');
{
  const S = NOW.S;
  const m9 = clone(DRAFT.m9); m9.objs = m9.objs.filter(o => o.k !== 'snowball'); m9.enemies = [];
  const set = (x, y, ch) => { const row = m9.tmap[y].split(''); row[x] = ch; m9.tmap[y] = row.join(''); };
  set(3, 6, 'r'); set(10, 4, 'r');
  const up = { rope2: true, hook: true };
  const st = S.create(m9, { party: PARTY.GS, up });
  ok(!S.freezeCells(st, 3, 6).some(c => c[0] === 3 && c[1] === 6), '流れのある水は凍らない（まわりの水だけが凍る）');
  let r = run(NOW, m9, 'GS', up, [['sena', { k: 'freeze', x: 3, y: 8 }], ['gard', { k: 'push', ref: { o: 'c1' }, dir: N }], ['gard', { k: 'push', ref: { o: 'c1' }, dir: N }], ['riko', { k: 'move', x: 3, y: 5 }]], { hpb: 4 });
  ok(r.good, 'ガルド＋セナ：セナが①を凍らせ、ガルドの木箱が氷の上を②まですべって沈む（二人の手がつながる）', r.good ? '' : r.log);
  r = run(NOW, m9, 'SN', up, [['sena', { k: 'freeze', x: 3, y: 8 }], ['nagi', { k: 'waft', ref: { o: 'c1' }, dir: N }], ['riko', { k: 'move', x: 3, y: 5 }]], { hpb: 4 });
  ok(r.good, 'セナ＋ナギ（2升）：凍らせて、岸から一あおぎ', r.good ? '' : r.log);
  r = run(NOW, m9, 'ST', up, [['sena', { k: 'freeze', x: 3, y: 8 }], ['tobi', { k: 'blast', x: 3, y: 12 }], ['tobi', { k: 'blast', x: 3, y: 11 }], ['riko', { k: 'move', x: 3, y: 5 }]], { hpb: 4 });
  ok(r.good, 'セナ＋トビ：凍らせて、木箱の南で発破', r.good ? '' : r.log);
  r = run(NOW, m9, 'GT', up, [['gard', { k: 'push', ref: { o: 'c1' }, dir: N }], ['gard', { k: 'push', ref: { o: 'c1' }, dir: N }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: W }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: W }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: N }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: N }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: N }], ['riko', { k: 'move', x: 3, y: 5 }]], { hpb: 4 });
  ok(r.good, 'セナのいない組（ガルド）は、下書きと同じ手で通る', r.good ? '' : r.log);
}

console.log('\n確認 ' + (pass + fail) + ' 項目：○ ' + pass + '　× ' + fail);
console.log('（○は「REVIEW_v0.3.md に書いた事実・見こみと同じ結果だった」の意味。雪玉・氷の岩人形・護衛など、まだルールにない物は確かめていない）');
process.exit(fail ? 1 : 0);
