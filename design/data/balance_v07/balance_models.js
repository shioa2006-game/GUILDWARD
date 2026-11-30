// GUILDWARD 戦闘バランス研究：くらべるモデル（v0.6 との差だけを書く。数値は実験の候補で、採用を決めたものではない）
//   tune  … lib.js の TUNE（矢・発破・落下・大岩など、行の中に書かれている数値）
//   enemy … 敵の数値（sim.js の ENEMY に上書き）
//   hero  … 冒険者の数値（HERO に上書き）
//   snow  … 雪玉の傷（大きさ 1・2・3）
//   range … 届く距離（RANGE に上書き）
//   maps  … 地図の差しかえ（依頼ごとの関数。'*' は全部の依頼）
'use strict';

// 第二章の依頼（m7〜m14）でだけ、ある種類の敵の体力を変える（骨の射手のように、第一章と共通の敵に使う）
const CH2 = ['m7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14'];
const hpInCh2 = (hpOf) => {
  const f = (m, orig) => {
    const fix = (e) => hpOf[e.k] && !e.hp ? Object.assign({}, e, { hp: hpOf[e.k] }) : e;
    return Object.assign({}, orig, { enemies: (orig.enemies || []).map(fix), waves: (orig.waves || []).map(w => Object.assign({}, w, { units: w.units.map(fix) })) });
  };
  const out = {}; for (const id of CH2) out[id] = f; return out;
};

const M = {};
const add = (id, label, def) => { M[id] = Object.assign({ id, label }, def); };

// ============ A：現行 v0.6 ============
add('A', '現行 v0.6（変更なし）', {});

// ============ 第2段階：単独要因（一つだけ変える） ============
// --- 敵 ---
add('f_hp4', '通常敵の体力：雪小鬼・雪狼 3→4', { enemy: { snowgob: { hp: 4 }, wolf: { hp: 4 } } });
add('f_hp4w', '通常敵の体力：雪小鬼・雪狼・水霊 3→4', { enemy: { snowgob: { hp: 4 }, wolf: { hp: 4 }, wisp: { hp: 4 } } });
add('f_hp5', '通常敵の体力：雪小鬼・雪狼 3→5', { enemy: { snowgob: { hp: 5 }, wolf: { hp: 5 } } });
add('f_atk', '敵の攻撃力：雪小鬼・雪狼 2→3', { enemy: { snowgob: { atk: 3 }, wolf: { atk: 3 } } });
add('f_mov', '敵の移動力：雪小鬼 3→4・雪狼 5→6', { enemy: { snowgob: { mov: 4 }, wolf: { mov: 6 } } });
add('f_pack', '雪狼の群れの+：1→2', { enemy: { wolf: { pack: 2 } } });
add('f_golem10', '氷の岩人形の体力：8→10', { enemy: { icegolem: { hp: 10 } } });
// --- リコ ---
add('f_bowDmg0', '長弓：傷+1 をなくす（距離+1 だけ）', { tune: { bowDmg: 0 } });
add('f_bowRange0', '長弓：距離+1 をなくす（傷+1 だけ）', { tune: { bowRange: 0 } });
add('f_range4', '矢の届く距離：5→4', { range: { shoot: 4 } });
add('f_bow2Dmg0', '風切りの弓：傷+1 をなくす', { tune: { bow2Dmg: 0 } });
add('f_high2', '高所の矢：+1→+2', { tune: { high: 2 } });
add('f_frozen2', '凍った相手への矢・発破：+1→+2', { tune: { frozenArrow: 2, frozenBlast: 2 } });
// --- トビ ---
add('f_heavy1', '重い敵は、大玉の爆風でも1升', { tune: { heavyBigDist: 1 } });
add('f_heavy0', '重い敵は、爆風で動かない（大玉で1升）', { tune: { heavyBlastDist: 0, heavyBigDist: 1 } });
add('f_heavyNo', '重い敵は、爆風で動かない（大玉でも）', { tune: { heavyBlastDist: 0, heavyBigDist: 0 } });
add('f_bigDmg0', '大玉：爆心の傷+1 をなくす（2升だけ）', { tune: { bigDmg: 0 } });
add('f_bigDist1', '大玉：2升をなくす（傷+1 だけ）', { tune: { bigDist: 1, heavyBigDist: 1 } });
// --- 地形・仕掛け ---
add('f_fall3', '3段の落下：3→4', { tune: { fall3: 4 } });
add('f_fall2', '2段の落下：1→2', { tune: { fall2: 2 } });
add('f_rock4', '大岩：3→4', { tune: { rock: 4 } });
add('f_drop4', '上から落ちる物（つらら・木箱）：3→4', { tune: { drop: 4 } });
add('f_snow', '雪玉：2・3・4 → 3・4・5', { snow: [3, 4, 5] });
// --- そのほか ---
add('f_heal0', '戦いのあとの全回復をなくす', { tune: { heal: 0 } });

// ============ B：敵の脅威を強化（体力は変えない） ============
add('B2', 'B2 脅威：攻撃+1・移動+1・群れ+2・射手の距離5', { enemy: { snowgob: { atk: 3, mov: 4 }, wolf: { atk: 3, mov: 6, pack: 2 }, icegolem: { atk: 4 }, archer: { range: 5 } } });

// ============ C：敵の体力だけを調整 ============
add('C1', 'C1 体力：雪小鬼・雪狼・水霊 4（ほかは変えない）', { enemy: { snowgob: { hp: 4 }, wolf: { hp: 4 }, wisp: { hp: 4 } } });

// ============ D：冒険者の能力・装備を調整 ============
add('D2', 'D2 リコ：長弓は距離だけ。風切りの弓は、高所・凍った相手への+を 1→2（平らな所の傷は増えない）', { tune: { bowDmg: 0, bow2Dmg: 0, bow2High: 1, bow2Frozen: 1 } });
add('D5', 'D5 リコ＋トビ：D2 ＋ D3', { tune: { bowDmg: 0, bow2Dmg: 0, bow2High: 1, bow2Frozen: 1, heavyBigDist: 1 } });

// ============ E：地形・仕掛け活用重視（第二章の通常敵の体力 4 ＋ 仕掛けの傷 4） ============
// 「平らな所の矢（長弓 3）は二回。凍らせて・高所から・落として・転がして・上から当てて、一撃」
const E_ENEMY = { snowgob: { hp: 4 }, wolf: { hp: 4 }, wisp: { hp: 4 } };
add('E1', 'E1 仕掛け重視：体力4 ＋ 大岩・上から落ちる物・3段の落下 4 ＋ 雪玉 3・4・5', { enemy: E_ENEMY, tune: { rock: 4, drop: 4, fall3: 4 }, snow: [3, 4, 5] });
add('E2', 'E2 仕掛け重視：E1 ＋ 風切りの弓は、高所・凍った相手への+（平らな所の傷は増えない）', { enemy: E_ENEMY, tune: { rock: 4, drop: 4, fall3: 4, bow2Dmg: 0, bow2High: 1, bow2Frozen: 1 }, snow: [3, 4, 5] });

// ============ F：複合改善案（B〜E の比較のあとで組んだ） ============
const F_TUNE = { rock: 4, drop: 4, fall3: 4, bow2Dmg: 0, bow2High: 1, bow2Frozen: 1, heavyBigDist: 1 };
add('F1', 'F1 複合：E2（体力4・仕掛け4・風切りの弓は高所／凍結の+）＋ 重い敵は爆風で1升まで', { enemy: E_ENEMY, tune: F_TUNE, snow: [3, 4, 5] });
add('F1t', 'F1t：F1 で、トビは変えない（重い敵も大玉で2升）', { enemy: E_ENEMY, tune: Object.assign({}, F_TUNE, { heavyBigDist: 2 }), snow: [3, 4, 5] });
add('F1b', 'F1b：F1 で、風切りの弓は v0.6 のまま（傷+1）', { enemy: E_ENEMY, tune: Object.assign({}, F_TUNE, { bow2Dmg: 1, bow2High: 0, bow2Frozen: 0 }), snow: [3, 4, 5] });
// ナギ（S5）を切った場合（v0.5 までの決まり）。ナギの「運んだあとの一手」の値うちを測る
add('A_nagi0', 'A で、ナギが仲間を運ぶと行動を使う（v0.5 までの決まり）', { rules: { nagiCarry: false } });

// F2：風切りの弓を「かたい相手に効く弓」にする（重い敵への矢 +1。平らな所のふつうの敵には、長弓と同じ 3）
const F2_TUNE = { rock: 4, drop: 4, fall3: 4, bow2Dmg: 0, bow2Heavy: 1, heavyBigDist: 1 };
add('F2', 'F2 複合：体力4・仕掛け4 ＋ 風切りの弓は重い敵に+1 ＋ 重い敵は爆風で1升まで', { enemy: E_ENEMY, tune: F2_TUNE, snow: [3, 4, 5] });
add('F2t', 'F2t：F2 で、トビは変えない（重い敵も大玉で2升）', { enemy: E_ENEMY, tune: Object.assign({}, F2_TUNE, { heavyBigDist: 2 }), snow: [3, 4, 5] });
// 地図の下げ先（敵の数）。m13：足した雪狼2匹（lite の印）をはずして 12体／m10：最後の波の両はしの雪小鬼2体をはずして 14体
const m13lite = (m, orig) => Object.assign({}, orig, { enemies: orig.enemies.filter(e => !e.lite) });
const m10lite = (m, orig) => Object.assign({}, orig, { waves: orig.waves.map(w => Object.assign({}, w, { units: w.units.filter(e => !(e.k === 'snowgob' && (e.x === 1 || e.x === 13) && e.y === 13)) })) });
add('F2_lite', 'F2 で、m13 を 12体・m10 を 14体に下げる', { enemy: E_ENEMY, tune: F2_TUNE, snow: [3, 4, 5], maps: { m13: m13lite, m10: m10lite } });
add('F2_nagi0', 'F2 で、ナギが仲間を運ぶと行動を使う（v0.5 までの決まり）', { enemy: E_ENEMY, tune: F2_TUNE, snow: [3, 4, 5], rules: { nagiCarry: false } });

// 水霊は体力3 のまま（m9 だけに出る。高い土手からの矢・水ごと凍らせる、の手がそのまま残る）
const E_ENEMY3 = { snowgob: { hp: 4 }, wolf: { hp: 4 } };
add('F2w', 'F2w：F2 で、水霊は体力3 のまま（雪小鬼・雪狼だけ 4）', { enemy: E_ENEMY3, tune: F2_TUNE, snow: [3, 4, 5] });

// m14 の波：雪狼 2→1・雪小鬼 3→2（3体）にする形／波の敵だけ体力3 のままにする形（v0.6 と同じ強さ。推す案 R はこちら）
const m14three = (m, orig) => Object.assign({}, orig, { waves: orig.waves.map(w => Object.assign({}, w, { units: w.units.filter(e => !(e.k === 'snowgob' && e.x === 7 && e.y === 1) && !(e.k === 'wolf' && e.x === 13 && e.y === 1)) })) });
const m14hp3 = (m, orig) => Object.assign({}, orig, { waves: orig.waves.map(w => Object.assign({}, w, { units: w.units.map(e => Object.assign({}, e, { hp: 3 })) })) });

// F5：推す案の候補（R の一つ前の形）。F2w ＋ m14 の波を 3体に ＋ 敵の数を減らす（雪小鬼・雪狼の体力が 3→4 になるぶん、依頼ごとの「敵の体力の合計」を v0.6 とほぼ同じにする）
//   m10：16体 → 13体（一つめの波の雪小鬼 (9,13)・二つめの波の両はしの雪小鬼 (1,13)・(13,13) をはずす。体力の合計 51 → 52）
//   m12：13体 → 10体（ねぐらの雪狼 (5,10)・一つめの波の (1,4)・二つめの波の (12,8) をはずす。44 → 44）
//   m13：14体 → 12体（v0.6 で足した雪狼 2匹＝lite の印、をはずす。59 → 58）
const dropUnits = (list) => (mm, orig) => { const hit = (e) => list.some(([k, x, y]) => e.k === k && e.x === x && e.y === y);
  return Object.assign({}, orig, { enemies: (orig.enemies || []).filter(e => !hit(e)), waves: (orig.waves || []).map(w => Object.assign({}, w, { units: w.units.filter(e => !hit(e)) })) }); };
const F5_MAPS = { m10: dropUnits([['snowgob', 9, 13], ['snowgob', 1, 13], ['snowgob', 13, 13]]), m12: dropUnits([['wolf', 5, 10], ['wolf', 1, 4], ['wolf', 12, 8]]), m13: m13lite, m14: m14three };
add('F5', 'F5 推す案の候補：体力4（雪小鬼・雪狼）・仕掛け4・風切りの弓は重い敵に+1・重い敵は爆風で1升 ＋ 敵の数を減らす（m10 13体・m12 10体・m13 12体・m14 の波 3体）', { enemy: E_ENEMY3, tune: F2_TUNE, snow: [3, 4, 5], maps: F5_MAPS });
add('F6', 'F6：F5 ＋ ナギのあおぎに、着地の傷1', { enemy: E_ENEMY3, tune: Object.assign({}, F2_TUNE, { waftHit: 1 }), snow: [3, 4, 5], maps: F5_MAPS });
// 数だけ減らして、数値は v0.6 のまま（数を減らした効きと、体力4 の効きを分ける）
add('A_less', 'A で、敵の数だけ F5 と同じに減らす（数値は v0.6 のまま）', { maps: F5_MAPS });

// m14（大猪）の切り分け：仕掛けの傷だけ上げる／F5 で、波の敵をなくす／F5 で、波は v0.6 のまま5体・体力3
add('A_gim', 'A で、仕掛けの傷だけ 4（大岩・上から落ちる物・3段の落下）・雪玉 3・4・5', { tune: { rock: 4, drop: 4, fall3: 4 }, snow: [3, 4, 5] });
const m14none = (mm, orig) => Object.assign({}, orig, { waves: [] });
add('F5_m14none', 'F5 で、m14 の波をなくす', { enemy: E_ENEMY3, tune: F2_TUNE, snow: [3, 4, 5], maps: Object.assign({}, F5_MAPS, { m14: m14none }) });
add('F5_m14hp3', 'F5 で、m14 の波は v0.6 のまま（5体・体力3）', { enemy: E_ENEMY3, tune: F2_TUNE, snow: [3, 4, 5], maps: Object.assign({}, F5_MAPS, { m14: m14hp3 }) });
add('A_m14three', 'A で、m14 の波だけ 3体に（数値は v0.6 のまま）', { maps: { m14: m14three } });

// ============ R：推す案（v0.7 の改善仕様の提案。REVIEW_v0.6_BALANCE_SPEC.md） ============
//   V1 雪小鬼・雪狼の体力 3→4（水霊は 3 のまま）
//   V2 仕掛けの傷 3→4（大岩・上から落ちる物・3段の落下）。雪玉 2・3・4 → 3・4・5
//   V3 風切りの弓：「矢の傷 さらに+1」→「重い敵への矢の傷 +1」
//   V4 敵の数：m10 16→13・m12 13→10・m13 14→12。m14 は、波の敵（雪狼2・雪小鬼3）を体力3 のままにして、v0.6 と同じ戦いにする
//   トビ（重い敵と爆風）は、変えない
const R_TUNE = { rock: 4, drop: 4, fall3: 4, bow2Dmg: 0, bow2Heavy: 1 };
const R_MAPS = { m10: F5_MAPS.m10, m12: F5_MAPS.m12, m13: F5_MAPS.m13, m14: m14hp3 };
add('R', 'R 推す案：体力4（雪小鬼・雪狼）・仕掛け4・風切りの弓は重い敵に+1・敵の数を減らす（m10 13体・m12 10体・m13 12体）。m14 は v0.6 と同じ', { enemy: E_ENEMY3, tune: R_TUNE, snow: [3, 4, 5], maps: R_MAPS });
// R の切り分け：風切りの弓を v0.6 のままにする（変更量の少ない案）／敵の数を v0.6 のままにする（踏みこんだ案）
add('Rb', 'Rb 変更量の少ない案：R で、風切りの弓は v0.6 のまま（傷+1）', { enemy: E_ENEMY3, tune: { rock: 4, drop: 4, fall3: 4 }, snow: [3, 4, 5], maps: R_MAPS });
add('Rn', 'Rn 踏みこんだ案：R で、敵の数は v0.6 のまま（m10 16体・m12 13体・m13 14体）', { enemy: E_ENEMY3, tune: R_TUNE, snow: [3, 4, 5], maps: { m14: m14hp3 } });

// R7：R ＋ 仲間の一手を重くする（押す 1→2・熊の籠手 2→3／霜 1→2）。トビのいない組の手数を補えるか、を見る
add('R7', 'R7：R ＋ 押す 2（熊の籠手 3）・霜 2', { enemy: E_ENEMY3, tune: Object.assign({}, R_TUNE, { push: 2, push2: 3, frost: 2 }), snow: [3, 4, 5], maps: R_MAPS });

// Rn7：踏みこんだ案の候補。敵の数は v0.6 のまま（Rn）＋ 仲間の一手を重くする（押す 2・熊の籠手 3／霜 2）
add('Rn7', 'Rn7：Rn（敵の数は v0.6 のまま）＋ 押す 2（熊の籠手 3）・霜 2', { enemy: E_ENEMY3, tune: Object.assign({}, R_TUNE, { push: 2, push2: 3, frost: 2 }), snow: [3, 4, 5], maps: { m14: m14hp3 } });
// 現行の数値で、押す 2・霜 2 だけ（第一章・第二章の入口への影響を見る）
add('A_help', 'A で、押す 2（熊の籠手 3）・霜 2（ほかは v0.6 のまま）', { tune: { push: 2, push2: 3, frost: 2 } });

// 確かめ用：行き場のない敵が去らない（「去るのを待つ」手を使わずに、全滅させられるかを見る）
add('A_ns', 'A で、行き場のない敵が去らない（確かめ用）', { stuck: { normal: 99 } });
add('R_ns', 'R で、行き場のない敵が去らない（確かめ用）', { enemy: E_ENEMY3, tune: R_TUNE, snow: [3, 4, 5], maps: R_MAPS, stuck: { normal: 99 } });

module.exports = { MODELS: M, add, hpInCh2, CH2, E_ENEMY, F_TUNE, F2_TUNE, E_ENEMY3, F5_MAPS, R_TUNE, R_MAPS };
