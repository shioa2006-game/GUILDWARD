// GUILDWARD v0.6 — m12・m13 の手応えの確かめ（ルールだけ。ゲーム本体の sim.js・data.js をそのまま読む。ネタバレ）
// design/data/review_v05_check.js（設計担当の、写しに案を当てる道具）と同じ数え方を、実装した地図で行う。
// 使い方:
//   node tools/v06_sim.js m12time            … m12：見つけたあと、冒険者が何もしないとき、けが人が最初にかまれる手番（近道 両方／A だけ／なし）
//   node tools/v06_sim.js m12bot [full]      … m12：六組 ×（その組らしい近道を両方・:A・:pull・:none）をボットで通す（物語の持ち物。full で全部買った持ち物も）
//   node tools/v06_sim.js m13bot [full]      … m13：六組をボットで通す（受ける場所を決めない／下の段で受ける）
//   --nagi=0|1                               … S5（ナギ：仲間を運んでも行動が残る）を切る／入れる（既定はゲームの定数のまま）
// 注意：ボットは一手番先しか読まない。待って並ばせる・ふちへさそう・けが人の前に立つ、といった段取りは組めない。
//       ボットの勝ち負け・手番数は、難しさそのものではない（「まっすぐ戦うと、どうなるか」の目安）。
'use strict';
const path = require('path');
const S = require(path.join(__dirname, '..', 'js', 'sim.js'));
globalThis.S21 = globalThis.S21 || S;
require(path.join(__dirname, '..', 'js', 'data.js'));
const D = globalThis.D21;
// m13 の下げ先（10章）を写しで試す：--m13var=g2w（足した岩人形 (2,8) を雪狼に）／lite（軽い案 12体）／crates（中の段に木箱 (4,8)・(8,6)）。組み合わせは + でつなぐ
{ const mv = (process.argv.find(a => a.startsWith('--m13var=')) || '').slice(9);
  if (mv) { const m = Object.assign({}, D.MAPS.m13); let en = m.enemies.map(e => Object.assign({}, e));
    if (mv.includes('g2w')) en = en.map(e => e.k === 'icegolem' && e.x === 2 && e.y === 8 ? { k: 'wolf', x: 2, y: 8, wake: 4 } : e);
    if (mv.includes('lite')) en = en.filter(e => !e.lite);
    m.enemies = en;
    if (mv.includes('crates')) m.objs = m.objs.concat([{ id: 'c5', k: 'crate', x: 4, y: 8 }, { id: 'c6', k: 'crate', x: 8, y: 6 }]);
    D.MAPS.m13 = m; } }
const BOT = require('./bot.js');
const ROUTES = require('./routes.js');
const SKIP = require('./skip.js');

const PARTY = { GS: ['riko', 'gard', 'sena'], GT: ['riko', 'gard', 'tobi'], ST: ['riko', 'sena', 'tobi'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'], TN: ['riko', 'tobi', 'nagi'] };
const PAIRS = Object.keys(PARTY);
const HPB = { m12: 4, m13: 5, m14: 5 };
const STORY = { rope2: true, hook: true };
const ALL_UP = { bow: true, rope2: true, staff: true, gauntlet: true, bigbomb: true, hook: true, fan: true, staff2: true, gauntlet2: true, setbomb: true, bow2: true };
const flat = (evs) => { const out = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else out.push(e); } }; w(evs); return out; };
{ const nv = process.argv.find(a => a.startsWith('--nagi=')); if (nv && S.setRule) S.setRule('nagiCarry', nv.slice(7) === '1'); }

// 一つの戦い。policy：greedy／evade／patient（tools/bot.js）・pass（何もしない）
function fight(st, policy, maxTurns, o) {
  o = o || {};
  const r = { policy, result: '', turns: 0, taken: 0, downs: 0, escortHurt: 0, escortHit: 0, firstEscortHit: null, pool: S.heroes(st).reduce((s, h) => s + h.mhp, 0), foes: {}, bit: {} };
  const ids = S.heroes(st).map(h => h.id);
  let t = 0;
  while (st.mode === 'combat' && !st.lost && t < (maxTurns || 40)) {
    for (const e of S.liveEnemies(st)) if (e.active) r.foes[e.id] = 1;
    if (policy !== 'pass') BOT.playerPhase(st, policy, o.botOpt);
    if (st.mode !== 'combat' || st.lost) break;
    for (const e of flat(S.endPlayerPhase(st))) {
      if (e.k === 'dmg' && ids.includes(e.id)) r.taken += e.n;
      const u = e.id && S.unitById(st, e.id);
      if (e.k === 'dmg' && u && u.escort) { r.escortHurt += e.n; r.escortHit++; if (r.firstEscortHit === null) r.firstEscortHit = t + 1; }
      if (e.k === 'ko' && ids.includes(e.id)) r.downs++;
      if (e.k === 'eatk') r.bit[e.id] = 1;
      if (e.k === 'spawn') for (const q of e.units) r.foes[q.id] = 1;
    }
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
  const st = S.create(def, { party: PARTY[pk.split(':')[0]], up: Object.assign({}, o.up || STORY), hpb: o.hpb === undefined ? HPB[id] : o.hpb });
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
const total = (fights) => { const t = { turns: 0, taken: 0, downs: 0, nF: 0, nB: 0, eh: 0, ed: 0, pool: fights.length ? fights[0].pool : 0 }; for (const q of fights) { t.turns += q.turns; t.taken += q.taken; t.downs += q.downs; t.nF += q.nFoes; t.nB += q.nBit; t.eh += q.escortHit; t.ed += q.escortHurt; } return t; };
const line = (r) => { const t = total(r.fights); const last = r.fights[r.fights.length - 1]; return (r.ok ? 'OK ' : 'NG ') + '手番' + t.turns + '（最後の戦い' + (last ? last.turns : '-') + '） 受けた傷' + t.taken + '/' + t.pool + '（' + (t.pool ? Math.round(100 * t.taken / t.pool) : 0) + '%） 倒れた' + t.downs + ' 一度も攻撃せずに倒れた敵' + (t.nF - t.nB) + '/' + t.nF + (t.eh ? ' けが人' + t.eh + '回・傷' + t.ed : ' けが人は無傷') + ' 方針' + r.fights.map(q => q.policy[0]).join(''); };

function m12time() {
  console.log('■ m12：見つけたあと、冒険者が何もしないとき（設計の見こみ：A・B ひらく＝第3手番／A だけ＝第4手番／なし＝第9手番）');
  for (const pk of ['GS', 'GS:A', 'GS:none']) {
    const r = run('m12', pk, { policyFor: (i) => i === 0 ? ['greedy'] : ['pass'], maxTurns: 12 });
    const f = r.fights[r.fights.length - 1];
    console.log('  近道 ' + (pk === 'GS' ? 'A・B ともひらく' : pk === 'GS:A' ? 'A だけ' : 'なし') + '：けが人が最初にかまれる ＝ 第' + f.firstEscortHit + '手番');
  }
}
function m12bot(full) {
  console.log('■ m12 をボットで（手順：その組らしい近道を両方／:A 上だけ／:pull 引き鉤だけ／:none なし）');
  for (const gear of full ? ['物語の持ち物', '全部買った'] : ['物語の持ち物']) for (const pair of PAIRS) for (const rt of ['', ':A', ':pull', ':none']) {
    const pk = pair + rt;
    let r; try { r = run('m12', pk, { up: gear === '全部買った' ? ALL_UP : undefined }); } catch (e) { console.log('  ' + gear + ' ' + pk + ' エラー ' + e.message); continue; }
    console.log('  ' + gear + ' ' + pk.padEnd(8) + line(r));
  }
}
function m13bot(full) {
  console.log('■ m13 をボットで（受ける場所を決めない）');
  for (const gear of full ? ['物語の持ち物', '全部買った'] : ['物語の持ち物']) for (const pair of PAIRS) {
    let r; try { r = run('m13', pair, { up: gear === '全部買った' ? ALL_UP : undefined, stopWhenDone: true, softRoute: true, policies: ['greedy', 'evade', 'patient'] }); } catch (e) { console.log('  ' + gear + ' ' + pair + ' エラー ' + e.message); continue; }
    const left = S.liveEnemies(r.st).length;
    console.log('  ' + gear + ' ' + pair + ' ' + line(r) + (left ? ' 残り' + left : ''));
  }
}

module.exports = { fight, run, total, line, PARTY, PAIRS, HPB, STORY, ALL_UP, flat };
if (require.main === module) {
  const mode = process.argv[2];
  const full = process.argv.includes('full');
  if (mode === 'm12time') m12time();
  else if (mode === 'm12bot') m12bot(full);
  else if (mode === 'm13bot') m13bot(full);
  else console.log('使い方は、このファイルの先頭の注釈を見る');
}
