// 依頼を一本、本体のルールで通す道具（run）。方針名を渡すと、新しい手順を試す。v0.10 の固定手順の探索・再生（tools/v10_routes.js）も、この run を使う。
// v0.7 の固定手順（v07_plans.json・v07_stamp.json。モデル R）は、v0.9.1 までの版の記録。再生は、当時のコミットを取り出して行う（README）。
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('../js/sim.js');
globalThis.S21 = S;
require('../js/data.js');
const D = globalThis.D21;
const BOT = require('./bot.js');
const V = require('./v06_sim.js');
const routes = require('./routes.js');
const skip = require('./skip.js');
const policies = require('../design/data/balance_v07/battle_policies.js');
const study = require('../design/data/balance_v07/lib.js');
const defaults = path.join(__dirname, 'v07_plans.json');

// 既定のモデルは、正式なもの（v0.10：S.OFFICIAL_MODEL）
function run(id, pair, options = {}) {
  const model = options.model || S.OFFICIAL_MODEL;
  if (!Object.hasOwn(S.MODELS, model)) throw new Error('モデルが不明 ' + model + '（v0.10 のモデルは ' + S.OFFICIAL_MODEL + ' だけ）');
  for (const [key,value] of Object.entries(options.tuning || {})) {
    const valid=value=>Number.isFinite(value)&&value>=0;
    if (!Object.hasOwn(S.BAL,key) || (key==='snow' ? !Array.isArray(value)||value.length!==4||!value.every(valid) : !valid(value)))
      throw Error('比較用の数値が不正 '+key);
  }
  const def = D.MAPS[id];
  if (!def || !V.PARTY[pair]) throw Error('依頼または編成が不明 '+id+' '+pair);
  const gear = options.gear || 'G0';
  if (!['G0','G1','G2','G3','G4'].includes(gear)) throw Error('装備条件が不明 '+gear);
  const equipment = options.up ? {up:options.up,charms:options.charms || {}} : study.gear(id,gear,pair);
  const st = S.create(def, {party:V.PARTY[pair], ...equipment,
    hpb:options.hpb ?? study.HPB[id], model, tuning:options.tuning});
  if (def.startFight) S.startCombat(st, def.startFight, []);
  const steps = [], details = [];
  const apply = S.apply;
  const take = (board, p) => {
    if (board !== st) return apply(board, p);
    const ref = p.intent.ref;
    const target = ref && (ref.u ? S.unitById(st, ref.u) : S.objById(st, ref.o));
    const position = target && [target.x, target.y, target.k];
    const hp = target && target.hp;
    const phase = st.mode === "combat" ? "戦い"+st.grp+" 第"+st.turn+"手番" : "探索";
    steps.push([p.hero, p.intent]);
    const evs = apply(board, p);
    details.push({ phase, hero:p.hero, action:p.intent, position, hp, stand:p.stand, events:V.flat(evs)
      .filter(e => ['ko','dmg','flee','caption','fall','slide','drop','waft'].includes(e.k)).map(e=>[e.k,e.id,e.how||e.n||e.text]) });
    return evs;
  };
  const retreats = [];
  const end = () => {
    steps.push('end'); details.push('end');
    for (const e of V.flat(S.endPlayerPhase(st))) if (e.k === 'flee') retreats.push(S.unitById(st,e.id).k);
  };
  const act = (h, intent) => {
    const p = S.plan(st,h,intent);
    if (!p.ok) throw new Error(id+' '+pair+' '+JSON.stringify(intent)+' '+p.why);
    take(st,p);
  };
  if (options.steps) {
    for (const step of options.steps) {
      if (step === 'end') { if (st.mode !== 'combat') throw new Error('戦いの外の手番終了'); end(); }
      else act(...step);
    }
  } else {
    S.apply = take;
    try {
      const policy = policies.get(options.policy || 'greedy',{S,D,BOT,id,pk:pair,opts:options});
      const battle = () => {
        if (st.mode !== 'combat' || st.lost) return;
        const scripted = options.turns && st.grp === (id === 'm12' ? 2 : 1);
        if (!scripted && policy.begin) policy.begin(st);
        for (let i=0; i<50 && st.mode==='combat' && !st.lost; i++) {
          if (scripted && options.turns[i]) {
            for (const [h,intent] of options.turns[i]) {
              if (st.mode !== 'combat' || st.lost) break;
              act(h,intent);
            }
          } else policy.phase(st);
          if (st.mode==='combat' && !st.lost) end();
        }
      };
      for (const [h, intent, cond] of (options.pre || routes[id][pair+(options.variant || '')])) {
        battle();
        if (st.lost || st.flags.cleared) break;
        if (cond && skip.skipped(S,st,cond)) continue;
        act(h,skip.resolveRef(S,st,intent));
      }
      battle();
    } finally { S.apply = apply; }
  }
  return { ok: !!st.flags.cleared && !st.lost, turns: st.stats.battleTurns, damage: st.stats.damageTaken || 0,
    escort: st.stats.escortDamage || 0, downs: st.stats.downs, golems: st.stats.foeKo.filter(f=>f.k==='icegolem').map(f=>f.how),
    roll:st.stats.bestRoll, retreats, stamps:D.STAMPS[id].filter(s=>s.test(st,{first:true})).map(s=>s.id), steps, details };
}
// 通し検証では、実際の購入品・体力・編成の盤面から候補を選ぶ。
function battlePlan(input) {
  let last;
  for (const name of ['greedy', 'combo', 'plan']) {
    const board = S.clone(input), turns = [], original = S.apply;
    const policy = policies.get(name, {S, D, BOT, id: board.sec, opts: {}});
    S.apply = (s, p) => {
      if (s === board) turns[turns.length-1].push({hero: p.hero, intent: p.intent});
      return original(s,p);
    };
    try {
      if (policy.begin) policy.begin(board);
      while (board.mode === 'combat' && !board.lost && turns.length < 40) {
        turns.push([]); policy.phase(board);
        if (board.mode === 'combat' && !board.lost) S.endPlayerPhase(board);
      }
    } finally { S.apply = original; }
    last = turns;
    if (!board.lost && board.mode !== 'combat') return turns;
  }
  return last;
}
module.exports = { run, battlePlan };
if (require.main === module) {
  const args = process.argv.slice(2);
  const [id,pair,policy] = args.filter(a=>!a.startsWith('--') || a==='--battle');
  const flag = name => args.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
  const model = flag('model') || S.OFFICIAL_MODEL;
  const tuning=flag('tuning-file') ? fs.readFileSync(flag('tuning-file'),'utf8').replace(/^\uFEFF/,'') : flag('tuning');
  const options = {model, gear:flag('gear'), tuning:tuning ? JSON.parse(tuning) : undefined};
  const explain = args.includes('--explain');
  const how = { shoot:'射る',move:'歩く',push:'押す',pull:'引く',waft:'あおぐ',blast:'発破',freeze:'凍らせる',rope:'鉤縄' };
  function describe(d) {
    if(d==='end') return '  手番を終える';
    const i=d.action, at=d.position;
    const dest=at ? (S.ENEMY[at[2]]?.name || S.HERO[at[2]]?.name || S.objName({k:at[2]}))+'('+at.slice(0,2)+')' : i.x!==undefined?'('+i.x+','+i.y+')':'';
    return d.phase+'　'+S.HERO[d.hero].name+'　'+dest+' '+how[i.k]+(i.dir===undefined?'':' '+['東','南','西','北'][i.dir])+
      (d.stand?'　立ち位置('+d.stand+')':'')+'　'+d.events.filter(e=>e[0]==='caption').map(e=>e[2]).join(' ');
  }
  if (!Object.hasOwn(S.MODELS,model)) throw Error('モデルが不明 '+model);
  if (args.includes('--boss')) {
    if (options.tuning || options.gear) throw Error('--boss は指定の18条件。個別の数値・装備を試すには依頼と方針を指定する');
    const gear = study.gear;
    const boar = require('./boar_plan.js');
    for (const [pair,party] of Object.entries(V.PARTY)) for (const equipment of ['G0','G2','G3']) {
      // v0.10：手づまりの盤面では、えさの升の選び方をずらして組みなおす（boar_plan.js の solve）
      const result = boar.solve(() => { const st = S.create(D.MAPS.m14, {party,hpb:5,model,...gear('m14',equipment,pair)}); S.startCombat(st,1,[]); return st; }, {seeds:12});
      console.log(pair,equipment,result.win,result.bossTurn,result.taken,'倒れた'+(result.st.stats.downs||0),result.seed?'ずらし'+result.seed:'');
      if (!result.win) process.exitCode = 1;
    }
  } else if (id === '--battle') {
    console.log(JSON.stringify(battlePlan(JSON.parse(fs.readFileSync(0, 'utf8')))));
  } else if(args.includes('--stamp') || !policy) {
    // v0.7 の固定手順・印の手順は、モデル R（v0.9.1 までの版）のもの。v0.10 の数値・配置では再生できない
    console.log('v0.7 の固定手順（tools/v07_plans.json・v07_stamp.json）は、v0.9.1 までの版の記録です。');
    console.log('再生するには、当時のコミットを取り出して実行します（README の「過去の研究の再現」）。');
    console.log('v0.10 の固定手順は： node tools/v10_routes.js');
  } else if(args.includes('--stamp-legacy')) {
    const r=run('m13','ST',{...options,...require('./v07_stamp.json'),up:V.ALL_UP});
    if(explain) r.details.forEach(d=>console.log(describe(d)));
    console.log(r.stamps,r.turns,r.golems);
    if(!r.ok || !r.stamps.includes('m13a')) process.exitCode=1;
  } else if (policy) {
    const r = run(id,pair,{...options,policy});
    console.log(JSON.stringify(r));
    if (!r.ok) process.exitCode = 1;
  } else {
    const plans = JSON.parse(fs.readFileSync(defaults,'utf8'));
    if ((id && !plans[id]) || (pair && !plans[id]?.[pair])) throw Error('その依頼・編成の固定手順はない');
    for (const [mid, group] of Object.entries(plans)) for (const [pk, steps] of Object.entries(group)) {
      if ((id && id !== mid) || (pair && pair !== pk)) continue;
      const {steps: used, details, ...result}=run(mid,pk,{...options,steps});
      if (explain) details.forEach(d=>console.log(describe(d)));
      console.log(mid, pk, result);
      if (!result.ok) process.exitCode = 1;
      if (mid === 'm12' && model === 'R' && (!options.gear || options.gear === 'G0') && !options.tuning &&
          (result.escort !== 0 || !result.stamps.includes('m12a'))) {
        console.error('購入装備なしの固定手順で無傷護衛の印を取得できなかった', pk);
        process.exitCode = 1;
      }
    }
  }
}
