// GUILDWARD v0.10：正式バランス（S.OFFICIAL_MODEL＝V10。モンスターバランス刷新）での攻略手順。
// v0.8 の tools/v08_routes.js（Rn の 36 本）と同じしくみ。手順は v0.10 の数値・配置で探しなおした（tools/v10_plans.json）。
// 重点の三依頼（m10・m12・m13）は、二つの装備条件 × 六編成 ＝ 36 本。ほかは、ボットで通せない組だけを固定する（EXTRA。v10_extra.json の [依頼, 編成, 装備条件]）。
// 本体のルール（js/sim.js）で探し・固定し・再生する。手順が見つかったことは「攻略できる」ことまでで、面白さは示さない。
//
//   node tools/v10_routes.js                      … 固定手順（tools/v10_plans.json）を全部再生して表にする
//   node tools/v10_routes.js m13 GN G0 --explain  … 一本を一手ずつ日本語で読む
//   node tools/v10_routes.js search m13 GN G0     … 一本を探す（方針を順に試す）。結果は verification/v10/search/ に書く
//   node tools/v10_routes.js searchall [--jobs=12] … 並列に探す（固定手順がない物・--redo で全部）
//   node tools/v10_routes.js merge                … 探した結果を tools/v10_plans.json にまとめる
//
// 装備条件：
//   G0  … 購入装備なし・物語の道具（長い鉤縄・引き鉤）だけ。ランクは、その依頼を受けられる最も低い★（研究の HPB と同じ）
//   STD … 評価用の保存（A：m10／B：m12／C：m13）の「標準装備」。ランクも、その保存のもの。お守りは装着しない
//   ALL … 店の品を全部（solve_check.js --full と同じ持ち物）。ランクは G0 と同じ。ボットで通せなかった組だけ（EXTRA）
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../js/sim.js');
globalThis.S21 = S;
require('../js/data.js');
const D = globalThis.D21;
require('../js/campaign.js');
const C = globalThis.C21;
const V = require('./v06_sim.js');
const study = require('../design/data/balance_v07/lib.js');
const { run } = require('./v07_routes.js');

const CORE = ['m10', 'm12', 'm13'];
// ボットで通せなかった組。[依頼, 編成, 装備条件（省くと G0）]。solve_check.js は、ここに手順があればそれを再生する
const EXTRA = require('./v10_extra.json').map(e => [e[0], e[1], e[2] || 'G0']);
// 店の品を全部（tools/solve_check.js の ALL_UP と同じ）
const ALL_UP = { bow: true, rope2: true, staff: true, gauntlet: true, bigbomb: true, hook: true, fan: true, staff2: true, gauntlet2: true, setbomb: true };
const MISSIONS = [...new Set(CORE.concat(EXTRA.map(e => e[0])))].sort((a, b) => +a.slice(1) - +b.slice(1));
const PAIRS = Object.keys(V.PARTY);
const CONDS = ['G0', 'STD', 'ALL'];
const SLOT = { m10: 'A', m12: 'B', m13: 'C' };
// その条件・依頼・編成が、固定手順の対象か
const wanted = (cond, id, pair) => (cond !== 'ALL' && CORE.includes(id)) || EXTRA.some(e => e[0] === id && e[1] === pair && e[2] === cond);
const PLANS = path.join(__dirname, 'v10_plans.json');
const OUT = path.join(__dirname, '..', 'verification', 'v10', 'search');
// 方針を、軽い順に試す。plan の幅（beam）・残す数（keep）を広げるほど重い
const LADDER = [
  { policy: 'greedy' }, { policy: 'combo' },
  { policy: 'plan', beam: 4, keep: 3 }, { policy: 'plan', beam: 6, keep: 5 }, { policy: 'plan', beam: 8, keep: 8 },
  { policy: 'plan', beam: 10, keep: 10 },   // m12 ガルド＋ナギの標準装備は、ここで無傷護衛が見つかった（一本 10分ほど）
];

// 装備条件ごとの出発の状態（編成・持ち物・ランクの体力）
function equipment(id, pair, cond) {
  if (cond === 'G0') { const g = study.gear(id, 'G0', pair); return { up: g.up, charms: {}, hpb: study.HPB[id] }; }
  if (cond === 'ALL') return { up: { ...ALL_UP }, charms: {}, hpb: study.HPB[id] };
  if (cond !== 'STD') throw Error('装備条件が不明 ' + cond);
  const p = C.evaluationProfile(SLOT[id], S.OFFICIAL_MODEL, 'standard');
  const c = C.carry(p, V.PARTY[pair].slice(1), id);
  return { up: c.up, charms: c.charms, hpb: c.hpb };
}
function options(id, pair, cond, extra) { return { model: S.OFFICIAL_MODEL, ...equipment(id, pair, cond), ...(extra || {}) }; }
// 合格の条件：達成・負けていない。m12 は護衛の被害 0（無傷護衛）。m13 は敵が去っていない
function accept(id, r) { return r.ok && (id !== 'm12' || r.escort === 0) && (id !== 'm13' || !r.retreats.length); }
function summary(r) { const { steps, details, ...rest } = r; return rest; }

function search(id, pair, cond) {
  const tried = [];
  for (const step of LADDER) {
    const t0 = Date.now();
    let r;
    try { r = run(id, pair, options(id, pair, cond, step)); } catch (e) { tried.push({ ...step, error: e.message }); continue; }
    tried.push({ ...step, ms: Date.now() - t0, ...summary(r) });
    if (accept(id, r)) return { id, pair, cond, found: step, result: summary(r), steps: r.steps, tried };
  }
  return { id, pair, cond, found: null, tried };
}

function replayAll(filter, explain) {
  const plans = fs.existsSync(PLANS) ? JSON.parse(fs.readFileSync(PLANS, 'utf8')) : {};
  const rows = [];
  for (const cond of CONDS) for (const id of MISSIONS) for (const pair of PAIRS) {
    if (filter.id && filter.id !== id) continue;
    if (filter.pair && filter.pair !== pair) continue;
    if (filter.cond && filter.cond !== cond) continue;
    if (!wanted(cond, id, pair)) continue;
    const steps = plans[cond]?.[id]?.[pair];
    if (!steps) { rows.push({ cond, id, pair, ok: false, missing: true }); continue; }
    const r = run(id, pair, options(id, pair, cond, { steps }));
    if (explain) for (const d of r.details) console.log(describe(d));
    rows.push({ cond, id, pair, pass: accept(id, r), ...summary(r) });
  }
  return rows;
}
const HOW = { shoot: '射る', move: '歩く', push: '押す', pull: '引く', waft: 'あおぐ', blast: '発破', freeze: '凍らせる', rope: '鉤縄' };
function describe(d) {
  if (d === 'end') return '  手番を終える';
  const i = d.action, at = d.position;
  const dest = at ? (S.ENEMY[at[2]]?.name || S.HERO[at[2]]?.name || S.objName({ k: at[2] })) + '(' + at.slice(0, 2) + ')' : i.x !== undefined ? '(' + i.x + ',' + i.y + ')' : '';
  return d.phase + '　' + S.HERO[d.hero].name + '　' + dest + ' ' + HOW[i.k] + (i.dir === undefined ? '' : ' ' + ['東', '南', '西', '北'][i.dir]) +
    (d.stand ? '　立ち位置(' + d.stand + ')' : '') + '　' + d.events.filter(e => e[0] === 'caption').map(e => e[2]).join(' ');
}

module.exports = { CORE, EXTRA, MISSIONS, PAIRS, CONDS, wanted, equipment, options, accept, search, replayAll, describe };

if (require.main === module) {
  const args = process.argv.slice(2);
  const pos = args.filter(a => !a.startsWith('--'));
  const flag = (n) => args.find(a => a.startsWith('--' + n + '='))?.split('=')[1];
  if (pos[0] === 'search') {
    const [, id, pair, cond] = pos;
    const res = search(id, pair, cond);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, id + '_' + pair + '_' + cond + '.json'), JSON.stringify(res));
    console.log(id, pair, cond, res.found ? 'OK ' + JSON.stringify(res.found) + ' ' + JSON.stringify(res.result) : 'NG', res.tried.map(t => t.policy + (t.beam || '') + ':' + (t.ok ? t.turns : 'x')).join(' '));
  } else if (pos[0] === 'searchall') {
    const jobs = +(flag('jobs') || 12);
    const plans = fs.existsSync(PLANS) ? JSON.parse(fs.readFileSync(PLANS, 'utf8')) : {};
    const queue = [];
    for (const cond of CONDS) for (const id of MISSIONS) for (const pair of PAIRS) {
      if (flag('cond') && flag('cond') !== cond) continue;
      if (flag('id') && flag('id') !== id) continue;
      if (flag('pair') && flag('pair') !== pair) continue;
      if (!wanted(cond, id, pair)) continue;
      if (!args.includes('--redo') && plans[cond]?.[id]?.[pair]) continue;
      queue.push([id, pair, cond]);
    }
    // 重い依頼（m13）から先に始める
    queue.sort((a, b) => (b[0] === 'm13') - (a[0] === 'm13'));
    let running = 0;
    const next = () => {
      while (running < jobs && queue.length) {
        const [id, pair, cond] = queue.shift();
        running++;
        const ch = spawn(process.execPath, [__filename, 'search', id, pair, cond], { stdio: ['ignore', 'inherit', 'inherit'] });
        ch.on('exit', () => { running--; next(); });
      }
    };
    next();
  } else if (pos[0] === 'markdown') {
    // 固定手順を、日本語の表で書き出す（verification/v10/routes.md）
    const plans = JSON.parse(fs.readFileSync(PLANS, 'utf8'));
    const NAME = { GS: 'ガルド・セナ', GT: 'ガルド・トビ', ST: 'セナ・トビ', GN: 'ガルド・ナギ', SN: 'セナ・ナギ', TN: 'トビ・ナギ' };
    const CN = { G0: '購入装備なし', STD: '標準装備', ALL: '店の品を全部' };
    const L = ['# 正式バランス（v0.10）の攻略手順', '',
      '`node tools/v10_routes.js markdown` で `tools/v10_plans.json` から作った。座標は地図データの (x,y)。表の各行を左から順に実行し、戦闘の行を終えたら次の手番に進む。位置の指定がない働きかけは、本体が歩いてから実行できる場所を選ぶ。',
      '一本ずつの字幕と立ち位置は `node tools/v10_routes.js m13 GN G0 --explain`。**手順が見つかったことは「攻略できる」ことまでで、その編成が人にとって面白いかは示さない。**', '',
      '装備条件：**購入装備なし**＝物語の道具（長い鉤縄・引き鉤）だけ、ランクはその依頼を受けられる最も低い★（m10・m12 は★5、m13 は★6）。**標準装備**＝評価用の保存（A：m10／B：m12／C：m13）の標準装備とランク。**店の品を全部**＝店の品をすべて買った持ち物（ランクは購入装備なしと同じ。ボットで通せなかった組だけ）。お守りは装着しない。', ''];
    for (const cond of CONDS) for (const id of MISSIONS) for (const pair of PAIRS) {
      const steps = plans[cond]?.[id]?.[pair];
      if (!steps || !wanted(cond, id, pair)) continue;
      const r = run(id, pair, options(id, pair, cond, { steps }));
      L.push('## ' + id + '　' + NAME[pair] + '（' + CN[cond] + '）', '');
      L.push('戦闘 ' + r.turns + '手番、仲間の被害 ' + r.damage + '、戦闘不能 ' + r.downs + (id === 'm12' ? '、護衛の被害 ' + r.escort : '') +
        (id === 'm13' ? '、氷の岩人形の最後の一撃 ' + r.golems.join('・') : '') + '、印 ' + (r.stamps.join('・') || 'なし') + '。', '');
      L.push('| 局面 | 行動順 |', '|---|---|');
      let phase = null, row = [];
      const flush = () => { if (phase) L.push('| ' + phase + ' | ' + row.join(' → ') + ' |'); row = []; };
      for (const d of r.details) {
        if (d === 'end') { flush(); phase = null; continue; }
        if (d.phase !== phase) { flush(); phase = d.phase; }
        const i = d.action, at = d.position;
        const dest = at ? (S.ENEMY[at[2]]?.name || S.HERO[at[2]]?.name || S.objName({ k: at[2] })) + '(' + at.slice(0, 2) + ')' : i.x !== undefined ? '(' + i.x + ',' + i.y + ')' : '';
        row.push(S.HERO[d.hero].name + ' ' + dest + (i.dir === undefined ? '' : ['東', '南', '西', '北'][i.dir] + 'へ') + HOW[i.k]);
      }
      flush();
      L.push('');
    }
    const out = path.join(__dirname, '..', 'verification', 'v10', 'routes.md');
    fs.writeFileSync(out, L.join('\n'));
    console.log('書いた ' + out);
  } else if (pos[0] === 'merge') {
    const plans = fs.existsSync(PLANS) ? JSON.parse(fs.readFileSync(PLANS, 'utf8')) : {};
    let n = 0;
    for (const f of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) {
      const r = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
      if (!r.found) continue;
      ((plans[r.cond] ||= {})[r.id] ||= {})[r.pair] = r.steps; n++;
    }
    const order = {};
    for (const cond of CONDS) for (const id of MISSIONS) for (const pair of PAIRS) if (plans[cond]?.[id]?.[pair]) ((order[cond] ||= {})[id] ||= {})[pair] = plans[cond][id][pair];
    fs.writeFileSync(PLANS, '{\n' + Object.entries(order).map(([c, g]) => '  ' + JSON.stringify(c) + ': {\n' + Object.entries(g).map(([id, pp]) =>
      '    ' + JSON.stringify(id) + ': {\n' + Object.entries(pp).map(([pk, st]) => '      ' + JSON.stringify(pk) + ': ' + JSON.stringify(st)).join(',\n') + '\n    }').join(',\n') + '\n  }').join(',\n') + '\n}\n');
    console.log('まとめた手順 ' + n);
  } else {
    const [id, pair, cond] = pos;
    const rows = replayAll({ id, pair, cond }, args.includes('--explain'));
    for (const r of rows) {
      if (r.missing) { console.log(r.cond, r.id, r.pair, '固定手順なし'); process.exitCode = 1; continue; }
      console.log((r.pass ? 'OK ' : 'NG ') + r.cond + ' ' + r.id + ' ' + r.pair + '　戦闘' + r.turns + '手番・被害' + r.damage + '・戦闘不能' + r.downs +
        (r.id === 'm12' ? '・護衛被害' + r.escort : '') + (r.id === 'm13' ? '・岩人形 ' + r.golems.join(',') + '・去った敵 ' + r.retreats.length : '') + '・印 ' + (r.stamps.join(',') || 'なし'));
      if (!r.pass) process.exitCode = 1;
    }
  }
}
