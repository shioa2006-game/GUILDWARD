// GUILDWARD v0.6 — 段取りを組む探索（ルールだけ。ネタバレ）。m12 の「よい作戦なら、けが人は無傷」・m13 の想定攻略手順を、手で書く前にさがす道具
// ボット（tools/bot.js）は一手番先しか読まない。ここでは、一手番ぶんの手の並びを幅をもってさがし、敵の手番まで進めた結果で選ぶ（ビーム探索）。
// 見つかった手の並びは、そのまま「想定攻略手順」として tools/v06_plans.js に書き写す（探索の結果を、手順として固定する）。
// 使い方:
//   node tools/v06_beam.js m12 GS [setup] [--beam=6] [--keep=4] [--turns=12] [--full] [--nagi=0|1]
//     setup：A（上の近道だけ先に・B の木箱は一回だけ押しておく。仕様6章の例）／none（何も作らない）／both（両方）／Aonly（上だけ）
//   node tools/v06_beam.js m13 GN [hold] … m13（hold：受ける所の重み。low＝下の段・edge＝谷のふち）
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
const V = require('./v06_sim.js');
const flat = V.flat;
const arg = (k, d) => { const a = process.argv.find(q => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BEAM = +arg('beam', 6), KEEP = +arg('keep', 4), TURNS = +arg('turns', 14);
{ const nv = arg('nagi', null); if (nv !== null && S.setRule) S.setRule('nagiCarry', nv === '1'); }

function label(h, p) { const I = p.intent; return h + ':' + I.k + (I.ref ? '>' + (I.ref.u || I.ref.o) : '') + (I.x !== undefined ? '@' + I.x + ',' + I.y : '') + (I.dir !== undefined ? '/d' + I.dir : '') + (I.d ? '/' + I.d : '') + (I.set ? '/set' : '') + (I.floor ? '/floor' : ''); }

// 一手番ぶんの手の並びの候補（仲間の順を二通り。一人ずつ、上位 BEAM 個を残す）
function phasePlans(st, score) {
  const ids = S.heroes(st).filter(h => !h.ko && !h.acted && !(h.fixed && h.mv === 0 && false)).map(h => h.id);
  const orders = ids.length <= 1 ? [ids] : [ids, ids.slice().reverse(), ids.slice(1).concat(ids[0])];
  const out = [];
  for (const ord0 of orders) {
    // S5（ナギが仲間を運んでも行動が残る）が入っていれば、ナギにもう一度、手を選ばせる（運んだあとの通常の行動）
    const ord = ord0.concat(S.RULES && S.RULES.nagiCarry && ord0.includes('nagi') ? ['nagi'] : []);
    let beam = [{ st, acts: [] }];
    for (const h of ord) {
      const next = [];
      for (const b of beam) {
        next.push(b);   // 何もしない
        if (b.st.mode !== 'combat') continue;
        for (const p of BOT.candidates(b.st, h)) {
          const c = S.clone(b.st);
          try { S.apply(c, p); } catch (e) { continue; }
          next.push({ st: c, acts: b.acts.concat([[h, p.intent]]), lab: (b.lab || []).concat([label(h, p)]) });
        }
      }
      next.forEach(n => { n.sc = score(n.st, true); });
      next.sort((a, b) => b.sc - a.sc);
      beam = next.slice(0, BEAM);
    }
    out.push(...beam);
  }
  return out;
}

// m12：けが人が傷を受けない手番の並びをさがす
function escortScore(st, pre) {
  if (st.lost) return -1e9;
  if (st.mode !== 'combat') return 1e8 + S.heroes(st).reduce((s, h) => s + h.hp, 0);
  let sc = BOT.evalState(st, 'greedy');
  // けが人の受ける見こみ（赤い線）を、とても重く
  const it = S.intents(st);
  for (const r of it) { const ids = [r.target].concat((r.also || []).map(a => a.id)); for (const id of ids) { const u = id && S.unitById(st, id); if (u && u.escort) sc -= 20000; } }
  for (const n of S.escorts(st)) if (n.found && !n.safe) sc -= (n.mhp - n.hp) * 50000;
  // 仲間が倒れる手は、よい作戦ではない（人がまねできる手順にする）
  for (const h of S.heroes(st)) if (h.ko) sc -= +(process.env.KO_PEN || 8000);
  return sc;
}

function searchM12(pk, setup, up) {
  const st = S.create(D.MAPS.m12, { party: V.PARTY[pk], up: Object.assign({}, up || V.STORY), hpb: V.HPB.m12 });
  const L = (x, y) => ({ k: 'move', x, y });
  const fightBot = () => { let g = 0; while (st.mode === 'combat' && st.grp !== 2 && g++ < 20) { BOT.playerPhase(st, 'greedy'); if (st.mode === 'combat') S.endPlayerPhase(st); } };
  const A = (h, i) => { const p = S.plan(st, h, i); if (!p.ok) throw new Error(h + ' ' + JSON.stringify(i) + ' ' + p.why); S.apply(st, p); fightBot(); };
  const pre = [];
  const P = (h, i) => { A(h, i); pre.push([h, i]); };
  P('riko', L(0, 9)); P('riko', L(0, 6)); P('riko', L(1, 2));
  const opener = { gard: 'push', sena: 'freeze', tobi: 'blast', nagi: 'waft' };
  const pa = V.PARTY[pk].slice(1);
  const openA = () => { if (pa.includes('sena')) P('sena', { k: 'freeze', ref: { o: 'fA' } }); else if (pa.includes('tobi')) P('tobi', { k: 'blast', x: 9, y: 3 }); else P('riko', { k: 'pull', ref: { o: 'cA' }, dir: 3 }); };
  void opener;
  if (setup === 'A' || setup === 'Aonly' || setup === 'both') openA();
  if (setup === 'A' && pa.includes('gard')) P('gard', { k: 'push', ref: { o: 'cB' }, dir: 3 });
  if (setup === 'both') { if (pa.includes('sena')) P('sena', { k: 'freeze', ref: { o: 'fB' } }); else P('riko', { k: 'pull', ref: { o: 'cB' }, dir: 3 }); }
  P('riko', L(1, 1)); P('riko', L(11, 1));
  if (st.grp !== 2) throw new Error('見つけられなかった');
  let states = [{ st, acts: [], hits: 0 }];
  const turns = [];
  for (let t = 0; t < TURNS; t++) {
    const next = [];
    for (const s of states) {
      if (s.st.mode !== 'combat' || s.st.lost) { next.push(s); continue; }
      for (const b of phasePlans(s.st, escortScore)) {
        const c = S.clone(b.st);
        let hit = 0;
        if (c.mode === 'combat') for (const e of flat(S.endPlayerPhase(c))) { const u = e.k === 'dmg' && S.unitById(c, e.id); if (u && u.escort) hit += e.n; }
        next.push({ st: c, acts: s.acts.concat([b.acts]), labs: (s.labs || []).concat([(b.lab || []).join(' ')]), hits: s.hits + hit });
      }
    }
    next.forEach(n => { n.sc = escortScore(n.st) - n.hits * 1e6; });
    next.sort((a, b) => b.sc - a.sc);
    // 同じ盤面をまとめる
    const seen = new Set(); states = [];
    for (const n of next) { const k = JSON.stringify(n.st.units.map(u => [u.id, u.x, u.y, u.hp, u.ko])); if (seen.has(k)) continue; seen.add(k); states.push(n); if (states.length >= KEEP) break; }
    const b = states[0];
    turns.push('T' + (t + 1) + ' けが人の傷' + b.hits + ' ' + (b.labs[b.labs.length - 1] || '（何もしない）'));
    console.log(turns[turns.length - 1] + '  | ' + S.escorts(b.st).map(n => n.id + '@' + n.x + ',' + n.y + ' hp' + n.hp + (n.safe ? ' 着' : '')).join(' ') + ' 敵' + S.liveEnemies(b.st).filter(e => e.active).length);
    if (b.st.mode !== 'combat') break;
  }
  const b = states[0];
  return { ok: !!b.st.flags.cleared && !b.st.lost, hits: b.hits, pre, acts: b.acts, labs: b.labs, st: b.st };
}

// m13：全滅をめざす。地形・物で岩人形を倒すほど良い（完成条件②の考え方）。仲間が倒れる手は重く悪い
const TERRAIN = ['fall', 'void', 'drop', 'crush', 'rock', 'icicle', 'drown'];
function killScore(st) {
  if (st.lost) return -1e9;
  const live = S.liveEnemies(st).length + (st.waves || []).filter(w => !w.done).reduce((a, w) => a + w.units.length, 0);
  if (st.mode !== 'combat' && live === 0) return 1e8 + S.heroes(st).reduce((a, h) => a + h.hp, 0);
  let sc = BOT.evalState(st, 'greedy');
  const gk = (st.stats.foeKo || []).filter(e => e.k === 'icegolem' && TERRAIN.includes(e.how)).length;
  sc += gk * +(process.env.TERR_W || 400);
  // ARROW_PEN：岩人形を矢・霜で削り倒した数を悪くする（地形・物で倒す手をさがすため）
  if (process.env.ARROW_PEN) sc -= (st.stats.foeKo || []).filter(e => e.k === 'icegolem' && !TERRAIN.includes(e.how)).length * +process.env.ARROW_PEN;
  for (const h of S.heroes(st)) if (h.ko) sc -= +(process.env.KO_PEN || 3000);
  return sc;
}
function searchKill(id, pk, pre, up) {
  const def = D.MAPS[id];
  const st = S.create(def, { party: V.PARTY[pk], up: Object.assign({}, up || V.STORY), hpb: V.HPB[id] });
  if (def.startFight) S.startCombat(st, def.startFight, []);
  for (const [h, I] of pre || []) { const p = S.plan(st, h, I); if (!p.ok) throw new Error('pre ' + h + ' ' + JSON.stringify(I) + ' ' + p.why); S.apply(st, p); }
  if (st.mode !== 'combat') throw new Error('戦いが始まっていない');
  let states = [{ st, acts: [], labs: [] }];
  for (let t = 0; t < TURNS; t++) {
    const next = [];
    for (const s0 of states) {
      if (s0.st.mode !== 'combat' || s0.st.lost) { next.push(s0); continue; }
      for (const b of phasePlans(s0.st, killScore)) {
        const c = S.clone(b.st);
        if (c.mode === 'combat') S.endPlayerPhase(c);
        next.push({ st: c, acts: s0.acts.concat([b.acts]), labs: s0.labs.concat([(b.lab || []).join(' ')]) });
      }
    }
    next.forEach(n => { n.sc = killScore(n.st); });
    next.sort((a, b) => b.sc - a.sc);
    const seen = new Set(); states = [];
    for (const n of next) { const k = JSON.stringify(n.st.units.map(u => [u.id, u.x, u.y, u.hp, u.ko])); if (seen.has(k)) continue; seen.add(k); states.push(n); if (states.length >= KEEP) break; }
    const b = states[0];
    const gk = (b.st.stats.foeKo || []).filter(e => e.k === 'icegolem').map(e => e.how).join(',');
    console.log('T' + (t + 1) + ' ' + (b.labs[b.labs.length - 1] || '（何もしない）') + '  | 敵' + S.liveEnemies(b.st).length + ' 仲間 ' + S.heroes(b.st).map(h => h.id[0] + h.hp + (h.ko ? 'KO' : '')).join(' ') + ' 岩人形:' + gk);
    if (b.st.mode !== 'combat' || b.st.lost) break;
  }
  const b = states[0];
  return { ok: !!b.st.flags.cleared && !b.st.lost, pre, acts: b.acts, st: b.st };
}

module.exports = { phasePlans, escortScore, searchM12, searchKill, killScore, label };
if (require.main === module) {
  const [mode, pk, setup] = process.argv.slice(2);
  if (mode === 'm12') {
    const r = searchM12(pk || 'GS', setup || 'A', process.argv.includes('--full') ? V.ALL_UP : undefined);
    console.log('結果', r.ok ? '達成' : '未達', 'けが人の傷', r.hits, '戦いの手番', r.acts.length);
    console.log(JSON.stringify({ pre: r.pre, turns: r.acts }));
  }
  if (mode === 'm14') {
    // 入るとすぐ戦い（大猪）。運んで列から出した回数（S5 の確かめ）も数える
    const r = searchKill('m14', pk || 'GN', [], process.argv.includes('--full') ? V.ALL_UP : undefined);
    const carries = r.acts.reduce((a, t) => a + t.filter(([h, I]) => h === 'nagi' && I.k === 'waft' && I.ref && I.ref.u && ['riko', 'gard', 'sena', 'tobi'].includes(I.ref.u)).length, 0);
    console.log('結果', r.ok ? '達成' : '未達', '戦いの手番', r.acts.length, '仲間を運んだ', carries, '回', '倒れた仲間', S.heroes(r.st).filter(h => h.ko).length, '目を回した', (r.st.stats.boarFlips || []).join(','));
    console.log(JSON.stringify({ pre: [], turns: r.acts }));
  }
  if (mode === 'm13') {
    // 出発の升から、リコを谷のふちの列 (6,12) へ（起きる距離の外）→ (7,12) へ一歩（中の段の雪狼が気づく。巣がぜんぶ起きる）
    const L = (x, y) => ({ k: 'move', x, y });
    const pres = { edge: [['riko', L(6, 12)], ['riko', L(6, 11)]], east: [['riko', L(11, 9)]], west: [['riko', L(2, 11)], ['riko', L(1, 9)]], stay: [['riko', L(9, 11)]] };
    const r = searchKill('m13', pk || 'GN', pres[setup || 'edge'], process.argv.includes('--full') ? V.ALL_UP : undefined);
    const gk = (r.st.stats.foeKo || []).filter(e => e.k === 'icegolem').map(e => e.how);
    console.log('結果', r.ok ? '達成' : '未達', '戦いの手番', r.st.stats.fightLen ? r.st.stats.fightLen[1] : r.acts.length, '岩人形', gk.join(','), '倒れた仲間', S.heroes(r.st).filter(h => h.ko).length);
    console.log(JSON.stringify({ pre: r.pre, turns: r.acts }));
  }
}
