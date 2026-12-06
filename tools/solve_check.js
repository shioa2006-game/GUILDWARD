// GUILDWARD — 依頼ごと・編成ごとに「解き方の一例」をルールだけで通す（node tools/solve_check.js [依頼] [方針]）
// 探索は tools/routes.js の手順、戦いはボット（tools/bot.js）が戦う。
'use strict';
const path = require('path');
const fs = require('fs');
const S = require(path.join(__dirname, '..', 'js', 'sim.js'));
require(path.join(__dirname, '..', 'js', 'data.js'));
const D = globalThis.D21;
const BOT = require(path.join(__dirname, 'bot.js'));
const ROUTES = require(path.join(__dirname, 'routes.js'));
const PR = require(path.join(__dirname, 'plan_route.js'));
const BP = require(path.join(__dirname, 'boar_plan.js'));   // m14 の想定攻略手順（v0.5）   // m6 はボットが段取りを組めないので、想定攻略手順で戦う（v0.2）
const PARTY = { GS: ['riko', 'gard', 'sena'], GT: ['riko', 'gard', 'tobi'], ST: ['riko', 'sena', 'tobi'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'], TN: ['riko', 'tobi', 'nagi'] };

const args = process.argv.slice(2).filter(a => !a.startsWith('--') && a !== '-v');
// 戦闘のモデルは、正式な一つだけ（v0.10：S.OFFICIAL_MODEL）。v0.8 までの --model=R・R7 は、v0.9.1 までのコミットで再現する
const model = process.argv.find(a => a.startsWith('--model='))?.slice(8) || S.OFFICIAL_MODEL;
if (!Object.hasOwn(S.MODELS,model)) throw Error('モデルが不明 ' + model + '（v0.10 のモデルは ' + S.OFFICIAL_MODEL + ' だけ。R・Rn・R7 は v0.9.1 までのコミットで）');
const only = args[0];
const policy = args[1] || 'greedy';
const verbose = process.argv.includes('-v');
let allOk = true;
// 依頼ごとの持ち物（その依頼を受けるころに必ず持っている物だけ）
const UP = { m1: {}, m2: {}, m3: { rope2: true }, m4: { rope2: true }, m5: { rope2: true }, m6: { rope2: true }, m7: { rope2: true }, m8: { rope2: true, hook: true },
  m9: { rope2: true, hook: true }, m10: { rope2: true, hook: true }, m11: { rope2: true, hook: true },   // v0.4：峠の三つの依頼（m8 のあと。★5）
  m12: { rope2: true, hook: true }, m13: { rope2: true, hook: true }, m14: { rope2: true, hook: true } };   // v0.5：灰色の狼（★5 か ★6）・氷瀑・大猪（★6）
// m12 は、峠の三つのうち二つで受ければ ★5（+4）、三つとも済ませてからなら ★6（+5）。--hpb=5 で ★6 を見る
const HPB = { m1: 0, m2: 0, m3: 1, m4: 1, m5: 1, m6: 2, m7: 3, m8: 3, m9: 4, m10: 4, m11: 4, m12: 4, m13: 5, m14: 5 };
{ const hb = process.argv.find(a => a.startsWith('--hpb=')); if (hb) for (const k of Object.keys(HPB)) if (['m12', 'm13', 'm14'].includes(k)) HPB[k] = +hb.slice(6); }
const extra = process.argv.find(a => a.startsWith('--up='));
// 受ける場所（v0.4）：ボットがその範囲の外へ出ない方針。m10 は関所の段の上（y≦4。石なので足が重くならず、敵は幅1の出口から上がってくる）
const HOLD = { m10: Object.assign((x, y) => y <= 4, { label: '関所の段の上' }) };
// --full：店の品を全部買って、第二章まで進めた持ち物で通す（買った道具で、前の手が使えなくならないか。v0.3.3）
const FULL = process.argv.includes('--full');
// --nagi=0|1（v0.6）：S5（ナギが仲間を運んでも行動が残る）を切る／入れる。既定はゲームの定数のまま
{ const nv = process.argv.find(a => a.startsWith('--nagi=')); if (nv && S.setRule) S.setRule('nagiCarry', nv.slice(7) === '1'); }
// --calm：敵を消して、探索の道すじだけを見る（ボットの戦いで物の位置がずれるのを、道すじの確かめから切りはなす。v0.3.3）
const CALM = process.argv.includes('--calm');
// v0.4：二段目の道具（霜降りの杖・熊の籠手・置き発破）も。買っても、前の手が使えなくならないか（03 4.1）
const ALL_UP = { bow: true, rope2: true, staff: true, gauntlet: true, bigbomb: true, hook: true, fan: true, staff2: true, gauntlet2: true, setbomb: true };
// 手順をとばす条件：フラグの名前か、'ice:x,y'（その升がもう凍っている）
// 手順をとばす条件（tools/skip.js。compare.js と共通）
const SKIP = require(path.join(__dirname, 'skip.js'));
const skipped = (st, c) => SKIP.skipped(S, st, c);
for (const id of Object.keys(ROUTES)) {
  if (only && only !== id) continue;
  const def = D.MAPS[id];
  const onlyPk = (process.argv.find(a => a.startsWith('--pk=')) || '').slice(5);   // --pk=GS:none（その手順だけ。v0.5）
  for (const pk of Object.keys(ROUTES[id])) {
    if (onlyPk && pk !== onlyPk) continue;
    const up = Object.assign({}, UP[id]);
    if (extra) for (const k of extra.slice(5).split(',')) up[k] = true;
    // 持ち物は「物語で必ず持っている物だけ」（v0.3.3：店の品は前提にしない。04 6.2）。
    // 依頼1〜3のガルド＋セナ以外は受けなおし（長い鉤縄を持っている）。ナギ入りの編成は、第二章のあとの受けなおし（長い鉤縄・引き鉤）
    const pair = pk.split(':')[0], replay = ['m1', 'm2', 'm3'].includes(id) && pair !== 'GS';
    if (replay) up.rope2 = true;
    const nagi = pair.includes('N') && !['m7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14'].includes(id);
    if (nagi) Object.assign(up, { rope2: true, hook: true });
    if (pk.includes(':fan')) up.fan = true;                       // 大うちわがあるときの別の手
    if (FULL) Object.assign(up, ALL_UP);                           // --full：店の品を全部買った持ち物（v0.3 の人に近い）
    const party = PARTY[pair];   // 'GS:alt' のような別の手も、頭の二文字で編成を決める
    // ':none'（v0.4。m10）：転がす物（雪玉・大岩・木箱）をのぞいた地図で、仕掛けなしでも勝てるかを見る。
    // m12 の ':none' は「近道を一つも作らない」手順なので、木箱・大岩・雪玉は外さない（v0.6。v0.5 の「近道なしで負け」は、三つを外した地図での結果だった）
    const def1 = pk.endsWith(':none') && id !== 'm12' ? Object.assign({}, def, { objs: def.objs.filter(o => !['snowball', 'boulder', 'crate'].includes(o.k)) }) : def;
    // 標準の重点18編成は検証済みの固定手順。購入品・近道・旧来のボットの比較も従来どおり実行できる。
    // 固定手順（v0.10）：tools/v10_plans.json の「購入装備なし G0」。v0.7・v0.8 の手順（v07_plans.json・v08_plans.json）は、当時の版の記録
    // --full（店の品を全部）は、ボットで通せなかった組だけ固定手順（v10_plans.json の ALL。tools/v10_extra.json）。ほかは、いままでどおりボットで
    const plans10 = fs.existsSync(path.join(__dirname, 'v10_plans.json')) ? require('./v10_plans.json') : null;
    const fixed = plans10 ? ((FULL ? plans10.ALL : plans10.G0) || {}) : null;
    if (!CALM && !extra && fixed && fixed[id]?.[pair] && !pk.includes(':') &&
        !process.argv.includes('--bot') && !process.argv.some(a=>a.startsWith('--hpb=')) && (FULL || ['m10','m12','m13'].includes(id))) {
      const {run} = require('./v07_routes.js');
      const r=run(id,pair,FULL ? {steps:fixed[id][pair],up:Object.assign({},ALL_UP),charms:{},hpb:HPB[id],model} : {steps:fixed[id][pair],hpb:HPB[id],model});
      console.log((r.ok?'OK ':'NG ')+id+' '+def.name+' '+pk+' 固定手順'+(FULL?'（店の品を全部）':'')+' '+r.turns+'手番・被害'+r.damage+'・護衛'+r.escort+'・印 '+r.stamps.join(','));
      if(!r.ok) allOk=false;
      continue;
    }
    // m13（v0.6）：一つの巣になったので、ボット（一手番先しか読まない）では倒しきれない組がある。想定攻略手順（tools/v06_plans.js）で通し、
    // 通らないとき（店の品で敵の倒れる順が変わるなど）は、いままでどおりボットで（m14 の boar_plan と同じ考え）
    if (id === 'm13' && model === 'R' && !CALM && !pk.includes(':')) {   // v0.10 では通らない枝（R は v0.9.1 までのモデル）
      const V6 = require('./v06_plans.js');
      const pl = V6.PLANS.m13[pair];
      if (pl) {
        const r = V6.runPlan('m13', pair, pl, { up, hpb: HPB[id] });
        const g = (r.st.stats.foeKo || []).filter(e => e.k === 'icegolem').map(e => e.how);
        if (r.ok) { console.log('OK ' + id + ' ' + def.name + ' ' + pk + '\n   想定攻略手順（tools/v06_plans.js）: 戦いの手番 ' + r.turns + ' 受けた傷 ' + r.taken + ' 倒れた ' + r.downs + ' 岩人形 ' + g.join(',')); continue; }
        console.log('   （' + pk + '：想定攻略手順は、この持ち物では通らなかった → ボットで）');
      }
    }
    const st = S.create(def1, { party, up, model, hpb: nagi ? 4 : HPB[id] });
    if (CALM) { if (!ROUTES[id][pk].length) { console.log('―  ' + id + ' ' + def.name + ' ' + pk + '（戦いだけの依頼。--calm では見ない）'); continue; } for (const e of S.enemies(st)) { e.ko = true; e.gone = true; } st.waves = []; st.hidden = []; }
    else if (def.startFight) S.startCombat(st, def.startFight, []);
    const log = [];
    let ok = true;
    const fightNow = () => {
      if (st.mode !== 'combat') return true;
      if (CALM) {
        // 戦闘を直接取り消すと、護衛が目的地に着いても通常の達成判定を通らない。
        // 敵を置かない比較でも本体の戦闘終了・救助・達成処理を使う。
        S.endPlayerPhase(st);
        return !st.lost && st.mode !== 'combat';
      }
      if (id === 'm6' && !process.argv.includes('--bot') && ['GS', 'GT', 'ST', 'GN'].includes(pk)) {
        // 参考：ボットだけで戦った結果（ボットは段取りを組めない。手番数を難しさとみなさない）
        const ref = BOT.fight(S.clone(st), policy, 40, false);
        log.push('（参考：ボットだけ）' + ref.result + ' 手番' + ref.turns + ' 受けた' + ref.taken + ' 倒れた' + ref.downs);
        const st0 = S.clone(st);
        const r = PR.fight(st, pk, verbose);
        log.push('戦い（想定攻略手順）:' + (r.win ? 'win' : r.lost ? 'lose' : 'timeout') + ' 大亀を倒した手番' + r.bossTurn + ' 受けた' + r.taken + ' 倒れた' + r.downs + ' ひっくり返し' + r.flips.length + ' [' + S.heroes(st).map(h => h.id + ':' + h.hp).join(' ') + ']');
        if (r.win && r.ok) return true;
        // 想定手順は、持ち物（長弓など）を前提に組んだものがある。通らないときは、ボットだけで勝てるかで「勝ち筋がある」を確かめる（v0.3.3）
        const st1 = S.clone(st0), rb = BOT.fight(st1, policy, 40, false);
        log.push('（想定手順では倒しきれない。ボットだけで）' + rb.result + ' 手番' + rb.turns + ' 受けた' + rb.taken + ' 倒れた' + rb.downs);
        if (rb.result !== 'win') return false;
        for (const k of Object.keys(st)) delete st[k];
        Object.assign(st, st1);
        return true;
      }
      // m14（v0.5）：大猪は「ねらう→突進」の二拍子をボットが読めないので、想定攻略手順（tools/boar_plan.js）で戦う。参考にボットだけの結果も出す
      if (id === 'm14') {
        const ref = BOT.fight(S.clone(st), policy, 40, false);
        log.push('（参考：ボットだけ）' + ref.result + ' 手番' + ref.turns + ' 受けた' + ref.taken + ' 倒れた' + ref.downs);
        // v0.10：手順が手づまりになる盤面では、えさの升の選び方をずらして組みなおす（tools/boar_plan.js の solve。ずらし 0 は、v0.9.1 までと同じ手順）
        const st0 = S.clone(st);
        const r = BP.solve(() => S.clone(st0), { seeds: 12, verbose });
        for (const k of Object.keys(st)) delete st[k];
        Object.assign(st, r.st);
        log.push('戦い（想定攻略手順' + (r.seed ? '・ずらし ' + r.seed : '') + '）:' + (r.win ? 'win' : r.lost ? 'lose' : 'timeout') + ' 大猪を倒した手番' + r.bossTurn + ' 目を回した' + r.flips.length + '回（' + r.flips.join(' ') + '） 突進' + r.charges + '回 受けた' + r.taken + (r.furOff ? ' 毛皮がはがれた' : '') + (r.bossFall ? ' くぼ地へ落ちた' : ''));
        return r.win;
      }
      if (id === 'm5' && ['GS', 'GT', 'ST'].includes(pk)) {
        // 大岩の想定手順（右を止め、橋の出口をふさいで並ばせ、まとめて転がす）も、同じ地図の写しで試す
        const r5 = PR.fight(S.clone(st), pk, false);
        log.push('（大岩の想定手順）' + (r5.win ? 'win' : 'NG') + ' 大岩ひとつで最多' + r5.bestRoll + '体 米俵' + r5.sacks + ' 手番' + r5.turns + ' 受けた' + r5.taken);
        if (!(r5.win && r5.bestRoll >= 3)) ok = false;
      }
      const st0 = S.clone(st);
      const r = BOT.fight(st, policy, 40, verbose);
      log.push('戦い:' + r.result + ' 手番' + r.turns + ' 受けた' + r.taken + ' 倒れた' + r.downs + (r.sacks !== null ? ' 米俵' + r.sacks : '') + ' [' + r.hp + ']');
      if (r.result === 'win') return true;
      // 勝てなかったら、敵へ近づかずに下がる方針（evade）で、同じ戦いの写しをもう一度（v0.4。m9 の水霊は、届かない所へ下がれば去る）
      const st1 = S.clone(st0), re = BOT.fight(st1, 'evade', 40, verbose);
      log.push('（下がる方針 evade で）戦い:' + re.result + ' 手番' + re.turns + ' 受けた' + re.taken + ' 倒れた' + re.downs + ' [' + re.hp + ']');
      if (re.result === 'win') { for (const k of Object.keys(st)) delete st[k]; Object.assign(st, st1); return true; }
      // 依頼ごとの「受ける場所」（m10：関所の段の上。仕様 6章・7章の「関所の段の上で受けて勝てる」）から出ない方針で、もう一度
      if (!HOLD[id]) return false;
      const st2 = S.clone(st0), rh = BOT.fight(st2, policy, 40, verbose, { zone: HOLD[id] });
      log.push('（' + HOLD[id].label + 'で受ける方針で）戦い:' + rh.result + ' 手番' + rh.turns + ' 受けた' + rh.taken + ' 倒れた' + rh.downs + ' [' + rh.hp + ']');
      if (rh.result !== 'win') return false;
      for (const k of Object.keys(st)) delete st[k];
      Object.assign(st, st2);
      return true;
    };
    for (const step of ROUTES[id][pk]) {
      if (!fightNow()) { ok = false; break; }
      const [hero, intent0, skipIf] = step;
      let intent = intent0;
      if (skipIf && skipped(st, skipIf)) { log.push('（' + skipIf + ' は済んでいる）'); continue; }
      intent = SKIP.resolveRef(S, st, intent);   // 物の番号 '@x,y'（v0.4）
      let p = S.plan(st, hero, intent);
      // 戦いのあとで、仲間が動かす物の上に立っていたら、となりへどかしてからもう一度（ボットの戦いのあとの位置のずれ。v0.3.3）
      if (!p.ok && /上にだれかが立っている/.test(p.why) && intent.ref && intent.ref.o) {
        const o = S.objById(st, intent.ref.o), u = o && S.unitAt(st, o.x, o.y);
        if (u && S.isHero(u)) for (const [dx, dy] of S.DIRS) { const q = S.plan(st, u.id, { k: 'move', x: o.x + dx, y: o.y + dy }); if (q.ok) { S.apply(st, q); log.push('（' + u.id + ' を物の上からどかした）'); break; } }
        p = S.plan(st, hero, intent);
      }
      if (!p.ok) { log.push('NG ' + hero + ' ' + JSON.stringify(intent) + ' → ' + p.why); ok = false; break; }
      let evs = S.apply(st, p);
      const flat = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else flat.push(e); } }; w(evs);
      // v0.10：歩く途中で眠っていた敵に気づかれると、その升で止まって戦いになり、働きかけ（凍らせる・引く・歩く先）が済まないことがある
      // （m4・m11 の池の水霊など）。人は戦いのあとで同じ手をやりなおすので、ここでも、戦って、同じ手順をもう一度
      const u0 = S.unitById(st, hero);
      const reached = intent.k === 'move' ? (u0 && u0.x === intent.x && u0.y === intent.y) : flat.some(e => e.k === 'act' && e.id === hero);
      if (flat.some(e => e.k === 'combat') && !reached) {
        log.push(hero + ':' + intent.k + '（途中で気づかれて、戦いに。戦いのあとで、もう一度）');
        if (!fightNow()) { ok = false; break; }
        // 戦いの中で、その手の目的が済んでいることもある（木箱が沈んで飛び石になった、など）。とばす条件を、もう一度見る
        if (skipIf && skipped(st, skipIf)) { log.push('（' + skipIf + ' は、戦いの中で済んだ）'); continue; }
        const again = S.plan(st, hero, SKIP.resolveRef(S, st, intent0));
        if (again.ok) { evs = S.apply(st, again); w(evs); }
        else if (intent.k !== 'move' && !skipIf) { log.push('NG ' + hero + ' ' + JSON.stringify(intent) + ' → ' + again.why); ok = false; break; }
      }
      const b = flat.find(e => e.k === 'bloom');
      const cap = flat.find(e => e.k === 'caption');
      const extraEv = flat.filter(e => ['safe', 'rune', 'runesDone', 'cleared', 'collect', 'found', 'combat', 'flip', 'shatter'].includes(e.k)).map(e => e.k + (e.id ? ':' + e.id : '') + (e.item ? ':' + e.item : '') + (e.coins ? ':' + e.coins : ''));
      log.push(hero + ':' + intent.k + (cap ? ' 「' + cap.text + '」' : '') + (b ? ' 道+' + b.cells.length : '') + (extraEv.length ? ' ' + extraEv.join(' ') : ''));
    }
    if (ok && !fightNow()) ok = false;
    const o = S.objective(st);
    if (!st.flags.cleared) ok = false;
    // この通しで満たした腕だめしの印（初回として判定。③は初回ではつかない）
    const got = (D.STAMPS[id] || []).filter(s => { try { return s.test(st, { first: true, pair: party.slice(1).sort().join('+'), firstPair: null }); } catch (e) { return false; } }).map(s => s.id + '「' + s.name + '」');
    console.log((ok ? 'OK ' : 'NG ') + id + ' ' + def.name + ' ' + pk + (st.coins ? ' 銀貨' + st.coins : '') + '\n   ' + log.join('\n   ') + '\n   目的: ' + JSON.stringify(o) + '\n   印: ' + (got.join(' ') || 'なし'));
    if (!ok) allOk = false;
  }
}
console.log(allOk ? 'すべて通せた' : '通せないものがある');
process.exit(allOk ? 0 : 1);
