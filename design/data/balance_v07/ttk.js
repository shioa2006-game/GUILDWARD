// GUILDWARD 戦闘バランス研究：撃破に必要な手数（その敵を倒すのに、冒険者の行動が何回いるか）
//   node design/data/balance_v07/balance_check.js ttk [モデル]
// 表の数は、モデルを当てたルールの写しの数値（TUNE・ENEMY）から計算する。
// そのうえで、矢・発破・凍らせてから矢、の三つは、小さな試しの地図で実際に手を当てて、計算と合うことを確かめる（合わなければ ✗ を出す）。
'use strict';
const L = require('./lib.js');
const { MODELS } = require('./balance_models.js');

function main(modelId) {
  const { S, TUNE } = L.load(MODELS[modelId]);
  const T = TUNE, EN = S.ENEMY;
  const kinds = ['goblin', 'raider', 'archer', 'bat', 'slime', 'golem', 'snowgob', 'wolf', 'wisp', 'icegolem'];
  const n = (hp, d) => d <= 0 ? '―' : Math.ceil(hp / d);
  const once = (hp, d) => d >= hp ? '1' : '1（残り' + (hp - d) + '）';
  const arrow = (up, k) => T.arrow + (up >= 1 ? T.bowDmg : 0) + (up >= 2 ? T.bow2Dmg + (k && EN[k].heavy ? T.bow2Heavy : 0) : 0);
  const high = (up, k) => arrow(up, k) + T.high + (up >= 1 ? T.bowHigh : 0) + (up >= 2 ? T.bow2High : 0);
  const froz = (up, k) => arrow(up, k) + T.frozenArrow + (up >= 1 ? T.bowFrozen : 0) + (up >= 2 ? T.bow2Frozen : 0);
  const rock = (k) => T.rockLight && !EN[k].heavy ? T.rockLight : T.rock;
  const drop = (k) => T.dropLight && !EN[k].heavy ? T.dropLight : T.drop;
  const fall3 = (k) => T.fallLight3 && !EN[k].heavy ? T.fallLight3 : T.fall3;
  // 凍らせてから矢：セナの一手（霜の傷）＋矢の回数。凍らない敵（氷の岩人形）・粘体（凍ると氷のかたまり）は別
  const freezeThen = (k, up) => { const E = EN[k]; if (E.iceBody) return '凍らない'; if (k === 'slime') return '1（凍って氷のかたまり）'; const left = E.hp - T.frost; return left <= 0 ? '1' : String(1 + Math.ceil(left / froz(up, k))); };
  const cols = [
    ['体力', (k) => EN[k].hp],
    ['矢・基本弓(' + arrow(0) + ')', (k) => n(EN[k].hp, arrow(0, k))],
    ['長弓(' + arrow(1) + ')', (k) => n(EN[k].hp, arrow(1, k))],
    ['風切り(' + arrow(2) + ')', (k) => n(EN[k].hp, arrow(2, k))],
    ['高所・長弓(' + high(1) + ')', (k) => n(EN[k].hp, high(1, k))],
    ['高所・風切り(' + high(2) + ')', (k) => n(EN[k].hp, high(2, k))],
    ['凍結→矢・基本', (k) => freezeThen(k, 0)],
    ['凍結→矢・長弓', (k) => freezeThen(k, 1)],
    ['凍結→矢・風切り', (k) => freezeThen(k, 2)],
    ['発破の爆心(' + T.blast + ')', (k) => n(EN[k].hp, T.blast)],
    ['大玉(' + (T.blast + T.bigDmg) + ')', (k) => n(EN[k].hp, T.blast + T.bigDmg)],
    ['押す(' + T.push + '/' + T.push2 + ')', (k) => n(EN[k].hp, T.push) + '/' + n(EN[k].hp, T.push2) + (EN[k].heavy ? '※' : '')],
    ['3段から押し落とす(' + T.push + '+' + T.fall3 + ')', (k) => once(EN[k].hp, T.push + fall3(k))],
    ['3段へあおぎ落とす(' + T.fall3 + ')', (k) => EN[k].heavy ? '凍っていれば' : EN[k].swim ? '―' : once(EN[k].hp, fall3(k))],
    ['爆風で3段落とす(' + T.blastSide + '+' + T.fall3 + ')', (k) => EN[k].swim ? '―' : once(EN[k].hp, T.blastSide + fall3(k))],
    ['2段の落下(' + T.fall2 + ')', (k) => once(EN[k].hp, T.fall2)],
    ['大岩(' + T.rock + ')', (k) => once(EN[k].hp, rock(k))],
    ['雪玉 小/中/大(' + S.SNOW_DMG.slice(1).join('/') + ')', (k) => S.SNOW_DMG.slice(1).map(d => d >= EN[k].hp ? '1' : '×').join('/')],
    ['つらら・木箱を上から(' + T.drop + ')', (k) => once(EN[k].hp, drop(k))],
    ['谷・水へ落とす', (k) => EN[k].swim ? '水ごと凍らせて1' : EN[k].fly ? '凍らせて1' : '1'],
  ];
  console.log('■ 撃破に必要な手数（モデル ' + modelId + '：' + MODELS[modelId].label + '）');
  console.log('| 敵 | ' + cols.map(c => c[0]).join(' | ') + ' |');
  console.log('|' + ' --- |'.repeat(cols.length + 1));
  for (const k of kinds) console.log('| ' + EN[k].name + ' | ' + cols.map(c => c[1](k)).join(' | ') + ' |');
  console.log('※ 重い敵を平らな所で押すには鋼の籠手が要る。「残り」は、その一手のあとに残る体力。');

  // ---- 試しの地図で、実際に手を当てる ----
  const probe = (k, party, up, seq, hz) => {
    const row = (c) => c.repeat(9);
    const hm = [row('2'), (hz ? String(2 + hz) : '2') + row('2').slice(1), row('2')];
    const def = { id: 'probe', W: 9, H: 3, hmap: hm, tmap: [row('f'), row('f'), row('f')], objs: [], start: [[0, 1], [1, 0], [1, 2]], enemies: [{ k, x: 5, y: 1, wake: 99 }], objective: { k: 'kill' } };
    const st = S.create(def, { party, up });
    S.startCombat(st, 1, []);
    const e = S.liveEnemies(st)[0];
    if (hz) S.unitById(st, 'riko').fixed = true;
    let acts = 0;
    for (const [h, I0] of seq) {
      for (let rep = 0; rep < 20 && !e.ko; rep++) {
        const I = typeof I0 === 'function' ? I0(e) : I0;
        const u = S.unitById(st, h); u.acted = false; u.mv = S.movOf(u);
        const p = S.plan(st, h, I);
        if (!p.ok) return 'NG:' + p.why;
        S.apply(st, p); acts++;
        if (I.k === 'freeze') break;   // 凍らせるのは一度だけ
      }
    }
    return e.ko ? acts : 'NG';
  };
  console.log('\n■ 試しの地図での確かめ（計算＝実際）');
  let bad = 0;
  const check = (label, want, got) => { const ok = String(want) === String(got); if (!ok) bad++; console.log('  ' + (ok ? '○' : '✗') + ' ' + label + '：計算 ' + want + '／実際 ' + got); };
  const shoot = (e) => ({ k: 'shoot', ref: { u: e.id } });
  for (const k of ['goblin', 'archer', 'snowgob', 'wolf', 'golem', 'icegolem']) {
    const UPS = [{}, { bow: true }, { bow: true, bow2: true }];
    UPS.forEach((up, i) => check(EN[k].name + ' 矢（' + ['基本弓', '長弓', '風切り'][i] + '）', n(EN[k].hp, arrow(i, k)), probe(k, ['riko', 'gard', 'sena'], up, [['riko', shoot]])));
    check(EN[k].name + ' 高所・長弓', n(EN[k].hp, high(1, k)), probe(k, ['riko', 'gard', 'sena'], { bow: true }, [['riko', shoot]], 2));
    if (!EN[k].iceBody) check(EN[k].name + ' 凍結→矢（長弓）', freezeThen(k, 1), probe(k, ['riko', 'gard', 'sena'], { bow: true }, [['sena', (e) => ({ k: 'freeze', ref: { u: e.id } })], ['riko', shoot]]));
    check(EN[k].name + ' 大玉の爆心', n(EN[k].hp, T.blast + T.bigDmg), probe(k, ['riko', 'gard', 'tobi'], { bigbomb: true }, [['tobi', (e) => ({ k: 'blast', x: e.x, y: e.y })]]));
  }
  console.log(bad ? '  ✗ 合わないものが ' + bad + ' 件' : '  すべて合った');
}
module.exports = { main };
