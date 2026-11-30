// GUILDWARD 戦闘バランス研究：比較シミュレーションの入口（ネタバレ。解き方・敵の配置に触れる）
// ゲーム本体は読むだけ。変更は、メモリの中の写しにだけ当てる。
//
//   node design/data/balance_v07/balance_check.js list                      … 実験とモデルの一覧
//   node design/data/balance_v07/balance_check.js run <実験…> [--workers=N]  … 実験を回して results/<実験>.json・.csv に保存（同じ条件なら同じ結果）
//   node design/data/balance_v07/balance_check.js show <実験> [列…]          … 保存した結果を表で出す
//   node design/data/balance_v07/balance_check.js one <モデル> <依頼> <編成> <装備 G0〜G4> <方針> [-v]  … 一つだけ、その場で通す
//   node design/data/balance_v07/balance_check.js ttk [モデル]               … 撃破に必要な手数の表（ルールの写しで、実際に一手を当てて数える）
//   node design/data/balance_v07/balance_check.js tool <モデル> <tools/ の道具> [引数…] … 既存の道具（solve_check.js など）を、モデルを当てた写しで動かす
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const { fork } = require('child_process');
const { MODELS } = require('./balance_models.js');
const EXP = require('./experiments.js');
const OUT = path.join(__dirname, 'results');

function runJobs(jobs, nWorkers) {
  return new Promise((resolve) => {
    jobs.forEach((j, i) => { j.n = i; });
    const queues = {};
    for (const j of jobs) (queues[j.model] = queues[j.model] || []).push(j);
    const active = {};   // model -> 動いているワーカーの数
    const results = new Array(jobs.length);
    let done = 0, running = 0;
    const t0 = Date.now();
    const pickModel = () => { let best = null, bs = 0; for (const m of Object.keys(queues)) { if (!queues[m].length) continue; const s = queues[m].length / ((active[m] || 0) + 1); if (s > bs) { bs = s; best = m; } } return best; };
    const spawn = () => {
      while (running < nWorkers) {
        const m = pickModel();
        if (!m) break;
        running++; active[m] = (active[m] || 0) + 1;
        const w = fork(path.join(__dirname, 'worker.js'), [m], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
        const next = () => { const j = queues[m].shift(); if (!j) { w.send('bye'); return; } w.send(j); };
        w.on('message', (r) => {
          if (r.ready) { next(); return; }
          results[r.job] = r; done++;
          if (done % 20 === 0 || done === jobs.length) process.stderr.write('  ' + done + '/' + jobs.length + '（' + Math.round((Date.now() - t0) / 1000) + '秒）\n');
          next();
        });
        w.on('exit', () => { running--; active[m]--; if (done >= jobs.length && running === 0) resolve(results); else spawn(); });
      }
    };
    spawn();
  });
}

const COLS = ['model', 'id', 'pk', 'g', 'policy', 'tag', 'ok', 'fightsOk', 'result', 'turns', 'acts', 'takenPct', 'taken', 'pool', 'downs', 'nFoes', 'nKilled', 'nAttacked', 'nNoAtk', 'enemyAttacks', 'maxAttackers', 'lethalTurns',
  'kDirect', 'kTerrain', 'kGimmick', 'lightKilled', 'oneAct', 'oneDirect', 'multi', 'bestMulti', 'frozenKills', 'teamKills', 'frozenSkips', 'escortAtk', 'escortDmg', 'golems', 'left', 'ms'];
const HEROES = ['riko', 'gard', 'sena', 'tobi', 'nagi'];
const HCOLS = ['kills', 'dmg', 'prevented', 'preventedCtl', 'moved', 'carries', 'taken'];
function cell(v) { return Array.isArray(v) ? '"' + v.join(' ') + '"' : v === undefined ? '' : typeof v === 'string' && v.includes(',') ? '"' + v + '"' : v; }
function toCsv(rows) {
  const hcols = []; for (const h of HEROES) for (const c of HCOLS) hcols.push(h + '_' + c);
  const lines = [COLS.concat(hcols).join(',')];
  for (const r of rows) {
    const a = COLS.map(c => cell(r[c]));
    for (const h of HEROES) for (const c of HCOLS) a.push(r.heroes && r.heroes[h] ? r.heroes[h][c] : '');
    lines.push(a.join(','));
  }
  return lines.join('\n') + '\n';
}
function save(name, rows) {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const clean = rows.map(r => { const q = Object.assign({}, r); delete q.job; return q; });
  fs.writeFileSync(path.join(OUT, name + '.json'), '[\n' + clean.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
  fs.writeFileSync(path.join(OUT, name + '.csv'), toCsv(rows));
}
function loadRows(name) { return JSON.parse(fs.readFileSync(path.join(OUT, name + '.json'), 'utf8')); }
function show(rows, cols) {
  cols = cols && cols.length ? cols : ['model', 'id', 'pk', 'g', 'policy', 'ok', 'turns', 'takenPct', 'downs', 'nNoAtk', 'nFoes', 'enemyAttacks', 'maxAttackers', 'lethalTurns', 'kDirect', 'kTerrain', 'kGimmick', 'oneDirect', 'lightKilled', 'bestMulti'];
  const txt = (r, c) => String(Array.isArray(r[c]) ? r[c].join(' ') : r[c] === undefined ? '' : r[c]);
  const W = cols.map(c => Math.max(c.length, ...rows.map(r => txt(r, c).length)));
  console.log(cols.map((c, i) => c.padEnd(W[i])).join(' '));
  for (const r of rows) console.log(cols.map((c, i) => txt(r, c).padEnd(W[i])).join(' '));
}
const argv = (k) => { const a = process.argv.find(q => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : undefined; };

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  const args = rest.filter(a => !a.startsWith('--') && a !== '-v');
  const nW = +(argv('workers') || 0) || Math.max(1, Math.min(14, os.cpus().length - 2));
  if (mode === 'list') {
    console.log('■ 実験'); for (const k of Object.keys(EXP.EXPERIMENTS)) console.log('  ' + k.padEnd(14) + EXP.EXPERIMENTS[k].label + '（' + EXP.EXPERIMENTS[k].jobs().length + ' 通し）');
    console.log('■ モデル'); for (const k of Object.keys(MODELS)) console.log('  ' + k.padEnd(12) + MODELS[k].label);
    return;
  }
  if (mode === 'run') {
    for (const name of args) {
      const ex = EXP.EXPERIMENTS[name];
      if (!ex) { console.error('実験がない：' + name); process.exit(2); }
      const jobs = ex.jobs();
      process.stderr.write('■ ' + name + '：' + ex.label + '（' + jobs.length + ' 通し・ワーカー ' + nW + '）\n');
      const t0 = Date.now();
      const rows = await runJobs(jobs, nW);
      save(name, rows);
      const bad = rows.filter(r => r.error);
      process.stderr.write('  保存：results/' + name + '.json・.csv（' + Math.round((Date.now() - t0) / 1000) + '秒）' + (bad.length ? '  エラー ' + bad.length + '：' + bad[0].why : '') + '\n');
    }
    return;
  }
  if (mode === 'show') { show(loadRows(args[0]), args.slice(1)); return; }
  if (mode === 'one') {
    const [m, id, pk, g, policy] = args;
    const L = require('./lib.js');
    L.load(MODELS[m]);
    const t0 = Date.now();
    const num = (k) => argv(k) === undefined ? undefined : +argv(k);
    const r = L.runMission(id, pk, { g, policy, keepLog: process.argv.includes('-v'), beam: num('beam'), keep: num('keep'), terrW: num('terrW'), koPen: num('koPen'), turns: num('turns'), stopWhenDone: process.argv.includes('--stop'), hpb: num('hpb') });
    if (r.log) console.log(r.log.join('\n'));
    const h = r.heroes; delete r.log;
    console.log(JSON.stringify(Object.assign({}, r, { heroes: undefined })));
    for (const k of Object.keys(h)) console.log('  ' + k, JSON.stringify(h[k]));
    console.log('  ' + (Date.now() - t0) + 'ms');
    return;
  }
  if (mode === 'ttk') { require('./ttk.js').main(args[0] || 'A'); return; }
  if (mode === 'tool') {
    const [m, tool, ...targs] = rest;
    const L = require('./lib.js');
    L.load(MODELS[m]);
    process.argv = [process.argv[0], L.TOOL(tool)].concat(targs);
    require('module')._load(L.TOOL(tool), null, true);   // その道具を「入口」として動かす（require.main === module の分かれを通す）
    return;
  }
  console.log('使い方は、このファイルの先頭の注釈を見る');
}
module.exports = { runJobs, save, loadRows, show, COLS };
if (require.main === module) main();
