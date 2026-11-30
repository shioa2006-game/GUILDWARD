// GUILDWARD 戦闘バランス研究：実験（どのモデル・依頼・編成・装備・方針を通すか）。結果は results/<名前>.json・.csv
'use strict';
const PAIRS = ['GS', 'GT', 'ST', 'GN', 'SN', 'TN'];
const E = {};
const add = (name, label, jobs) => { E[name] = { label, jobs }; };
const J = (model, id, pk, g, policy, extra) => ({ model, id, pk, o: Object.assign({ g, policy }, extra || {}) });
const cross = (models, ids, pairs, gs, pols, extra) => { const out = []; for (const m of models) for (const id of ids) for (const pk of (typeof pairs === 'function' ? pairs(id) : pairs)) for (const g of gs) for (const p of pols) out.push(J(m, id, pk, g, p, typeof extra === 'function' ? extra(id) : extra)); return out; };
// 依頼ごとに、通せる編成（探索の道がひらけない組は外す。tools/routes.js にある組）
const pairsOf = (id) => id === 'm2' ? ['GS'] : ['m5', 'm6'].includes(id) ? ['GS', 'GT', 'ST'] : PAIRS;   // m2 の初回はガルド＋セナだけ（物語で決まっている）
// 依頼ごとの通し方：m13 は全滅したら止める（宝箱までの道すじは見ない）
const X = (id) => id === 'm13' ? { stopWhenDone: true } : {};

// 0. つまみの既定値が v0.6 と同じ結果になるか（tools/v06_sim.js m13bot と同じ条件：ボット greedy・物語の持ち物）
add('sanity', '既存の記録（tools/v06_sim.js m13bot）と同じ数字が出るか', () => cross(['A'], ['m13'], PAIRS, ['G0'], ['greedy'], X));

// 1. 第1段階：基準の測定（現行 v0.6）。代表の依頼 × 編成 × 装備 G0〜G4 × 方針 P1・P3・P4
const REP = ['m2', 'm5', 'm9', 'm10', 'm11', 'm12', 'm13'];
const GS5 = ['G0', 'G1', 'G2', 'G3', 'G4'];
add('base', '第1段階：現行 v0.6 の基準（代表の依頼・六組・装備 G0〜G4・方針 P1 direct／P3 terrain／P4 combo）', () => cross(['A'], REP, pairsOf, GS5, ['direct', 'terrain', 'combo'], X));

// 2. 第2段階：単独要因の切り分け（一つだけ変える）。m10・m12・m13 × 六組 × 装備 G2（ふつうに買う人）× 方針 P1・P4。m13 は G3（全部買った）も
const { MODELS } = require('./balance_models.js');
const FACTORS = () => ['A'].concat(Object.keys(MODELS).filter(k => k.startsWith('f_')));
add('factors', '第2段階：単独要因（m10・m12・m13。G2。m13 は G3 も）', () => cross(FACTORS(), ['m10', 'm12', 'm13'], PAIRS, ['G2'], ['direct', 'combo'], X).concat(cross(FACTORS(), ['m13'], PAIRS, ['G3'], ['direct', 'combo'], X)));

// 2b. お守りを一つずつ（G3＝全部買った・お守りなし、に、一つだけ持たせる）と、ランクの体力（なし／あり）
const CHARM_SETS = { none: {}, 'riko:fang': { riko: 'c_fang' }, 'riko:hawk': { riko: 'c_hawk' }, 'riko:plate': { riko: 'c_plate' }, 'riko:tag': { riko: 'c_tag' }, 'riko:tabi': { riko: 'c_tabi' },
  'tobi:hawk': { tobi: 'c_hawk' }, 'sena:hawk': { sena: 'c_hawk' }, 'gard:tabi': { gard: 'c_tabi' }, 'nagi:tabi': { nagi: 'c_tabi' } };
const charmJobs = (models, ids, pols) => { const out = []; for (const m of models) for (const id of ids) for (const pk of PAIRS) for (const tag of Object.keys(CHARM_SETS)) {
  const who = tag.split(':')[0]; if (who !== 'none' && who !== 'riko' && !({ tobi: 'T', sena: 'S', gard: 'G', nagi: 'N' }[who] && pk.includes({ tobi: 'T', sena: 'S', gard: 'G', nagi: 'N' }[who]))) continue;
  for (const p of pols) out.push(J(m, id, pk, 'G3', p, Object.assign({ charms: CHARM_SETS[tag], tag }, X(id)))); } return out; };

// 3. 第3段階：バランスモデルの比較（B〜E と、複合案の候補）。m10・m12・m13 × 六組 × 装備 G0・G2・G3 × 方針 P1・P3・P4
//    現行（A）は、実験 base の同じ条件の通しを使う（compare.js に base,models と渡す）
const STAGE3 = ['B2', 'C1', 'D2', 'D5', 'E1', 'E2', 'F1', 'F1t', 'F1b'];
const P134 = ['direct', 'terrain', 'combo'];
// （計算の都合：一手番先の P1 と、組でさがす P4 の二つ。m10・m12 の G3 は、G2 と道具が同じなので回さない。風切りの弓を持つのは m13 の G3 だけ）
const P14 = ['direct', 'combo'];
const stage3 = (models) => cross(models, ['m10', 'm12'], PAIRS, ['G0', 'G2'], P14, X).concat(cross(models, ['m13'], PAIRS, ['G0', 'G2', 'G3'], P14, X));
add('models', '第3段階：バランスモデルの比較（m10・m12：G0・G2／m13：G0・G2・G3。P1・P4）', () => stage3(STAGE3));
add('modelsA', '第3段階：同じ条件の現行（A）', () => stage3(['A']));

add('models2', '第3段階（つづき）：風切りの弓を「重い敵に+1」にした複合案 F2 と、その切り分け', () => stage3(['F2', 'F2t', 'F2_lite']));

// 4. 第4段階：有力案の詳細検証
// 4a. 計画型（P5。何手番も先までさがす）。現行と有力案を、同じ条件で
add('planA', '第4段階：計画型 P5（現行 A。m10・m12：G0・G2／m13：G0・G2・G3）', () => cross(['A'], ['m10', 'm12'], PAIRS, ['G0', 'G2'], ['plan'], X).concat(cross(['A'], ['m13'], PAIRS, ['G0', 'G2', 'G3'], ['plan'], X)));
add('planF', '第4段階：計画型 P5（有力案 F2）', () => cross(['F2'], ['m10', 'm12'], PAIRS, ['G0', 'G2'], ['plan'], X).concat(cross(['F2'], ['m13'], PAIRS, ['G0', 'G2', 'G3'], ['plan'], X)));
// 地形で倒すほど良い、という重み（terrW）を入れた計画型（P5t）。m13 だけ
// 4b. ほかの依頼への影響（第一章の代表 m2・m5、第二章の入口 m7・m8、広がり m9・m11）
const OTHER = ['m2', 'm5', 'm7', 'm8', 'm9', 'm11'];
const pairsOther = (id) => id === 'm2' ? ['GS'] : ['m5', 'm7', 'm8'].includes(id) ? ['GS', 'GT', 'ST'] : PAIRS;
add('others', '第4段階：ほかの依頼への影響（A・F2。m2・m5・m7・m8・m9・m11。G0・G2。P1・P4）', () => cross(['A', 'F2'], OTHER, pairsOther, ['G0', 'G2'], P14, X).concat(cross(['F2w'], ['m9'], PAIRS, ['G0', 'G2'], P14, X)));
// 4c. 強敵（m6 大亀・m14 大猪）：想定攻略手順（tools/plan_route.js・tools/boar_plan.js）が、そのまま通るか
add('boss', '第4段階：強敵の想定攻略手順（A・F2。m6：GS・GT・ST／m14：六組。G0・G2・G3）', () => cross(['A', 'F2'], ['m6'], ['GS', 'GT', 'ST'], ['G0', 'G2'], ['script'], X).concat(cross(['A', 'F2'], ['m14'], PAIRS, ['G0', 'G2', 'G3'], ['script'], X)));
// 4d. ナギ（S5：運んでも行動が残る）の入／切。ナギ入りの三組。組でさがす P4 と、計画型 P5
const NP = ['GN', 'SN', 'TN'];
add('nagi', '第4段階：ナギの「運んだあとの一手」の入／切（A・F2。m10・m12・m13。G2。P4）', () => cross(['A', 'A_nagi0', 'F2', 'F2_nagi0'], ['m10', 'm12', 'm13'], NP, ['G2'], ['combo'], X));

// 4e. 計画型で、直接攻撃だけ（物にさわらない）。P5 の「何でも使う」との差が、その依頼の「地形・仕掛けの値うち」

// 5. 推す案の候補（F3c）と、ナギの着地の傷（F4）

// 5b. 敵の数を減らした候補（F5・F6）。計画型 P5 と、一手番先 P1・組でさがす P4
const planJobs = (models) => cross(models, ['m10', 'm12'], PAIRS, ['G0', 'G2'], ['plan'], X).concat(cross(models, ['m13'], PAIRS, ['G0', 'G2', 'G3'], ['plan'], X));
add('planF5', '第5段階：計画型 P5（F5：敵の数を減らした候補）', () => planJobs(['F5']));
add('planF6', '第5段階：計画型 P5（F6：F5 ＋ ナギの着地の傷1）', () => planJobs(['F6']));
add('others5', '第5段階：ほかの依頼への影響（F5。m2・m5・m7・m8・m9・m11。G0・G2。P1・P4）', () => cross(['F5'], OTHER, pairsOther, ['G0', 'G2'], P14, X));
add('boss5', '第5段階：強敵の想定攻略手順（F5。m6：三組／m14：六組。G0・G2・G3）', () => cross(['F5'], ['m6'], ['GS', 'GT', 'ST'], ['G0', 'G2'], ['script'], X).concat(cross(['F5'], ['m14'], PAIRS, ['G0', 'G2', 'G3'], ['script'], X)));

// 5c. 仲間の一手を重くする案（F7・F8）

// 6. 推す案 R の検証（R は、F5 から「重い敵は爆風で1升」を外し、m14 を v0.6 と同じにした物。トビのいない組・G0 は、F5 と同じ結果になる）
add('planR', '第6段階：計画型 P5（推す案 R。六組。m10・m12：G0・G2／m13：G0・G2・G3）', () => planJobs(['R']));
add('planRb', '第6段階：計画型 P5（Rb：風切りの弓は v0.6 のまま。m13 の G3）', () => cross(['Rb'], ['m13'], PAIRS, ['G3'], ['plan'], X));
add('modelsR', '第6段階：推す案 R と、その切り分け（R・Rb・Rn・A_less。P1・P4）', () => stage3(['R', 'Rb', 'Rn', 'A_less']));
add('othersR', '第6段階：回帰。ほかの依頼への影響（R。m2・m5・m7・m8・m9・m11。G0・G2。P1・P4）', () => cross(['R'], OTHER, pairsOther, ['G0', 'G2'], P14, X));
add('bossR', '第6段階：回帰。強敵の想定攻略手順（R。m6：三組／m14：六組。G0・G2・G3）', () => cross(['R'], ['m6'], ['GS', 'GT', 'ST'], ['G0', 'G2'], ['script'], X).concat(cross(['R'], ['m14'], PAIRS, ['G0', 'G2', 'G3'], ['script'], X)));
add('planDR', '第6段階：計画型 P5 で、直接攻撃だけ（推す案 R。m10・m12：G2／m13：G2・G3）', () => cross(['R'], ['m10', 'm12'], PAIRS, ['G2'], ['plan'], { only: 'direct', tag: 'direct' }).concat(cross(['R'], ['m13'], PAIRS, ['G2', 'G3'], ['plan'], { stopWhenDone: true, only: 'direct', tag: 'direct' })));

add('planDA', '第6段階：計画型 P5 で、直接攻撃だけ（現行 A。m10・m12：G2／m13：G2・G3）', () => cross(['A'], ['m10', 'm12'], PAIRS, ['G2'], ['plan'], { only: 'direct', tag: 'direct' }).concat(cross(['A'], ['m13'], PAIRS, ['G2', 'G3'], ['plan'], { stopWhenDone: true, only: 'direct', tag: 'direct' })));
const NT = ['GS', 'GN', 'SN'];
add('planR7', '第6段階：計画型 P5（R7：R ＋ 押す2・霜2。トビのいない三組）', () => cross(['R7'], ['m10', 'm12'], NT, ['G0', 'G2'], ['plan'], X).concat(cross(['R7'], ['m13'], NT, ['G0', 'G2', 'G3'], ['plan'], X)));
add('rankR', '第6段階：ランクの体力（A・R。m12・m13。G2。+0／いまの値。P4）', () => { const out = []; for (const mm of ['A', 'R']) for (const id of ['m12', 'm13']) for (const pk of PAIRS) for (const [tag, hpb] of [['hp+0', 0], ['hp今', undefined]]) out.push(J(mm, id, pk, 'G2', 'combo', Object.assign({ tag }, hpb === undefined ? {} : { hpb }, X(id)))); return out; });
add('charmsR', '第6段階：お守りを一つずつ（A・R。m13。G3 に一つだけ持たせる。P4）', () => charmJobs(['A', 'R'], ['m13'], ['combo']));

// 7. 転がす物の出番：手番の始めに「いま転がすと ×2 以上」の札が出ている手番の数（直接攻撃の方針で戦っているあいだ、列が残っているか）
add('rolls', '第7段階：転がす物の出番（A・R・Rn・A_less。m10・m12・m13。G2。P1 直接攻撃・P4）', () => cross(['A', 'R', 'Rn', 'A_less'], ['m10', 'm12', 'm13'], PAIRS, ['G2'], P14, X));

add('planRn7', '第7段階：計画型 P5（Rn7：敵の数は v0.6 のまま＋押す2・霜2。六組）', () => planJobs(['Rn7']));
add('helpCh1', '第7段階：押す2・霜2 の、第一章・第二章の入口への影響（A_help。m2・m5・m7・m8。G0・G2。P1・P4）', () => cross(['A_help'], ['m2', 'm5', 'm7', 'm8'], pairsOther, ['G0', 'G2'], P14, X));

// 8. m13：「行き場のない敵が去る」を使わずに、全滅させられるか（計画型 P5。現行と R）
add('planNS', '第8段階：計画型 P5（m13。敵が去らない場合。A_ns・R_ns。G0・G2・G3）', () => cross(['A_ns', 'R_ns'], ['m13'], PAIRS, ['G0', 'G2', 'G3'], ['plan'], X));

// 9. 戦い方（方針）の比較：P1 直接攻撃・P2 安全重視・P3 地形活用・P4 連携（P5 計画は planA・planR）。現行と R。G2
add('policies', '第9段階：戦い方の比較（A・R。m10・m12・m13。G2。P1・P2・P3・P4）', () => cross(['A', 'R'], ['m10', 'm12', 'm13'], PAIRS, ['G2'], ['direct', 'safe', 'terrain', 'combo'], X));
// 10. m14 の波の切り分け（想定攻略手順が長引く理由）：数値は v0.6 のままで波だけ 3体／仕掛けの傷だけ 4／R の数値で波は v0.6 のまま（体力3）／波なし
add('m14waves', '第10段階：m14 の波の切り分け（想定攻略手順。四つの条件）', () => { const out = []; for (const m of ['A_m14three', 'A_gim', 'F5_m14hp3', 'F5_m14none']) for (const [pk, g] of [['GS', 'G0'], ['SN', 'G2'], ['TN', 'G0'], ['GN', 'G0']]) out.push(J(m, 'm14', pk, g, 'script')); return out; });

module.exports = { EXPERIMENTS: E, add, J, cross, PAIRS, pairsOf, X, REP, GS5, charmJobs, CHARM_SETS, STAGE3, P134 };
