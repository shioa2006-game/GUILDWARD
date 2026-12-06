// v0.10：モンスターバランス刷新（design/REVIEW_v0.10_MONSTER_BALANCE.md）の決まりを、本体のルールで確かめる。
//   ・戦闘のモデルは正式な一つ（V10）。v0.8 までの R・Rn・R7 と lite は持たない
//   ・同じ種類の敵は、どの依頼でも同じ数値（地図の敵に hp・lite を書かない。書いても読まない）
//   ・種類ごとの数値・粘体の「矢がのまれる」・仕掛けの傷
//   ・依頼ごとの敵の数と内訳
'use strict';
module.exports = function (S, D, C, ok) {
  // ---------- モデル ----------
  ok(S.OFFICIAL_MODEL === 'V10' && Object.keys(S.MODELS).join() === 'V10' && S.MODELS.V10 === S.BAL, 'v0.10 戦闘のモデルは V10 の一つだけ');
  ok(S.FULL_COUNT === undefined, 'v0.10 lite（モデルごとの敵の数）の表は持たない');
  ok(S.create(D.MAPS.m10, {}).model === 'V10' && S.create(D.MAPS.m10, { model: 'Rn' }).model === 'V10' && S.create(D.MAPS.m10, { model: 'R7' }).model === 'V10',
    'v0.10 モデルの指定がない・昔の名前（Rn・R7）でも、盤面は V10');
  let threw = false; try { C.evaluationProfile('A', 'Rn', 'standard'); } catch (e) { threw = true; }
  ok(threw && C.evaluationProfile('A', 'V10', 'standard').evaluation.model === 'V10', 'v0.10 評価用の保存は V10 だけ（昔のモデル名では作れない）');

  // ---------- 共通の数値 ----------
  const B = S.BAL;
  ok(B.arrow === 2 && B.bow === 1 && B.high === 1 && B.frozenArrow === 1 && B.bow2Heavy === 1 && B.bowRange === 1, 'v0.10 リコの矢は変えない（矢2・長弓+1・高所+1・凍結+1・風切りの弓は重い敵に+1）');
  ok(B.push === 1 && B.bearPush === 2 && B.frost === 1 && B.blast === 2 && B.bigBlast === 1 && B.side === 1, 'v0.10 仲間の傷は変えない（押す1・熊の籠手2・霜1・発破2・大玉+1・爆風1）');
  ok(B.fall2 === 1 && B.fall3 === 5 && B.rock === 5 && B.drop === 5 && B.snow.join() === '0,3,5,6', 'v0.10 仕掛けの傷：3段の落下5・大岩5・落ちる物5・雪玉3/5/6');
  ok(B.softArrow === 1 && B.snowgobHp === undefined && B.wolfHp === undefined, 'v0.10 粘体への矢は1。敵の体力は共通の表に持たない');

  // ---------- 種類ごとの数値（同じ種類は、どの依頼でも同じ） ----------
  const SPEC = {
    goblin: [3, 3, 2, 1], raider: [3, 4, 1, 1], archer: [2, 2, 1, 4], slime: [4, 2, 2, 1], bat: [2, 4, 1, 1], golem: [7, 2, 3, 1],
    wisp: [3, 3, 2, 3], turtle: [22, 2, 3, 1], snowgob: [4, 3, 3, 1], wolf: [5, 5, 2, 1], icegolem: [8, 2, 4, 1], boar: [30, 2, 2, 1],
  };
  ok(Object.keys(S.ENEMY).sort().join() === Object.keys(SPEC).sort().join(), 'v0.10 敵は、いままでの12種類（新しい敵を足さない）');
  for (const k of Object.keys(SPEC)) {
    const E = S.ENEMY[k];
    ok([E.hp, E.mov, E.atk, E.range].join() === SPEC[k].join(), 'v0.10 ' + E.name + '：体力' + E.hp + '・移動' + E.mov + '・攻撃' + E.atk + '・射程' + E.range);
  }
  ok(S.ENEMY.slime.soft && S.ENEMY.wolf.pack === 1 && S.ENEMY.wolf.climb === 2 && S.ENEMY.icegolem.iceBody && S.ENEMY.wisp.swim && S.ENEMY.bat.fly && S.ENEMY.boar.charge === 4,
    'v0.10 固有の力：粘体は矢がのまれる。雪狼の群れ+1・段2、氷の岩人形は凍らない、水霊は水の中、コウモリは飛ぶ、大猪の突進4 は変えない');
  const ALLOWED = ['k', 'x', 'y', 'z', 'wake', 'grp', 'hide', 'boss', 'face', 'active'];
  const COUNT = {
    m1: { goblin: 3 }, m2: { archer: 2, goblin: 3 }, m3: { bat: 3, slime: 1, golem: 1 }, m4: { golem: 2, archer: 2, wisp: 1 },
    m5: { raider: 11, archer: 1, goblin: 1 }, m6: { turtle: 1, goblin: 3, bat: 2 }, m7: { snowgob: 5, archer: 2, wisp: 1 }, m8: { wolf: 3, snowgob: 2 },
    m9: { wisp: 3, slime: 3 }, m10: { snowgob: 10, wolf: 3, icegolem: 1, archer: 2 }, m11: { icegolem: 2, bat: 3, archer: 1, slime: 2, wisp: 1 },
    m12: { wolf: 12, icegolem: 1 }, m13: { wolf: 5, icegolem: 4, archer: 3, slime: 2 }, m14: { boar: 1, wolf: 2, snowgob: 2 },
  };
  const total = {}, where = {};
  for (const id of Object.keys(COUNT)) {
    const def = D.MAPS[id];
    const all = (def.enemies || []).concat(...(def.waves || []).map(w => w.units));
    ok(all.every(e => Object.keys(e).every(key => ALLOWED.includes(key))), 'v0.10 ' + id + '：地図の敵に、数値の例外（hp・lite など）を書かない');
    const c = {};
    for (const e of all) { c[e.k] = (c[e.k] || 0) + 1; total[e.k] = (total[e.k] || 0) + 1; }
    for (const k of Object.keys(c)) where[k] = (where[k] || 0) + 1;
    ok(JSON.stringify(Object.entries(c).sort()) === JSON.stringify(Object.entries(COUNT[id]).sort()), 'v0.10 ' + id + ' の敵：' + Object.entries(c).map(([k, n]) => S.ENEMY[k].name + n).join('・'));
    // 盤面にしたときも、どの敵も種類の数値そのまま
    const st = S.create(def, { party: ['riko', 'gard', 'sena'] });
    const units = S.enemies(st).concat(st.hidden || [], ...st.waves.map(w => w.units.map((u, i) => S.makeEnemy ? S.makeEnemy(st, u, 'w' + i) : null).filter(Boolean)));
    ok(units.every(u => u.hp === S.ENEMY[u.k].hp && u.mhp === S.ENEMY[u.k].hp && u.mv === S.ENEMY[u.k].mov), 'v0.10 ' + id + '：盤面の敵の体力・移動が、種類の数値と同じ');
    ok((def.rev || 1) >= 2, 'v0.10 ' + id + '：地図の版を上げた（前の版の途中の盤面は受けなおし）');
  }
  ok(total.slime === 8 && where.slime === 4 && total.wisp === 6 && where.wisp === 4, 'v0.10 粘体は4依頼に8体、水霊は4依頼に6体（v0.9.1 は m9 だけ：粘体2・水霊3）');
  ok(Object.values(total).reduce((a, b) => a + b, 0) === 113 && total.snowgob + total.wolf === 44, 'v0.10 敵は合わせて113体。雪小鬼＋雪狼は44体');
  // 地図の敵に hp を書いても、読まない
  {
    const st = S.create({ id: 'probe', W: 5, H: 3, hmap: ['22222', '22222', '22222'], start: [[0, 1], [0, 0], [0, 2]], enemies: [{ k: 'wolf', x: 3, y: 1, hp: 1 }], objective: { k: 'kill' } }, { party: ['riko', 'gard', 'sena'] });
    ok(S.enemies(st)[0].hp === 5 && S.enemies(st)[0].mhp === 5, 'v0.10 地図の敵に hp を書いても読まない（雪狼は5のまま）');
  }
  // 波で出る敵も、種類の数値
  {
    const st = S.create(D.MAPS.m14, { party: ['riko', 'gard', 'sena'], hpb: 5 });
    S.startCombat(st, 1, []);
    for (let i = 0; i < 7 && !st.lost; i++) S.endPlayerPhase(st);
    const adds = S.enemies(st).filter(e => !e.boss);
    ok(adds.length >= 2 && adds.every(e => e.mhp === S.ENEMY[e.k].hp), 'v0.10 m14：波で出た取りまきの体力は、種類の数値（雪狼5・雪小鬼4。体力3 の例外をやめた）');
  }

  // ---------- 粘体：矢がのまれる ----------
  // ガルドはリコのとなり（狼の牙の首かざりは、となりに仲間がいるときだけ効く）
  const field = (kind, up, charms, high) => {
    const st = S.create({ id: 'probe', W: 7, H: 3, hmap: ['2222222', (high ? '44' : '22') + '22222', '2222222'], start: [[0, 1], [1, 1], [1, 2]],
      enemies: [{ k: kind, x: 3, y: 1 }], objective: { k: 'kill' } }, { party: ['riko', 'gard', 'sena'], up: up || {}, charms: charms || {} });
    S.startCombat(st, 1, []);
    return st;
  };
  const shot = (st) => { const p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } }); const pv = S.preview(st, p); const raw = JSON.stringify(st); return { p, pv, same: JSON.stringify(st) === raw }; };
  for (const [label, up, charms, high] of [['基本の弓', {}, {}, false], ['長弓', { bow: true }, {}, false], ['長弓＋高所', { bow: true }, {}, true],
    ['風切りの弓＋高所＋狼の牙', { bow: true, bow2: true }, { riko: 'c_fang' }, true]]) {
    const st = field('slime', up, charms, high);
    if (high) S.unitById(st, 'riko').fixed = true;
    const { p, pv } = shot(st);
    ok(p.ok && pv.dmg.e1 === 1, 'v0.10 粘体：' + label + ' でも、矢の傷は1（予告 ' + pv.dmg.e1 + '）');
    S.apply(st, p);
    ok(S.unitById(st, 'e1').hp === 3 && JSON.stringify(st) === JSON.stringify(pv.state), 'v0.10 粘体：' + label + ' の矢は、予告どおり体力3が残る');
  }
  {
    const st = field('slime', { bow: true }, {}, false);
    const p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } }); const evs = S.apply(st, p);
    const flat = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else flat.push(e); } }; w(evs);
    ok(flat.some(e => e.k === 'say' && /粘体に、矢はほとんど効かない/.test(e.text)) && st.said.softArrow === 1, 'v0.10 粘体：はじめて射たとき、リコのひとこと（依頼ごとに一度）');
    const st2 = field('slime', {}, {}, false);
    const f = S.plan(st2, 'sena', { k: 'freeze', ref: { u: 'e1' } }); S.apply(st2, f);
    ok(f.ok && S.unitById(st2, 'e1').ko && st2.objs.some(o => !o.gone && o.k === 'iceblock' && o.x === 3 && o.y === 1), 'v0.10 粘体：凍らせると氷のかたまりになる（変えない）');
    const st3 = field('slime', {}, {}, false);
    const g = S.plan(st3, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 }); const pv = S.preview(st3, g);
    ok(g.ok && pv.dmg.e1 === 1, 'v0.10 粘体：押す傷は、ほかの敵と同じ1');
  }

  // ---------- 一撃の線引き：雪小鬼4・雪狼5 ----------
  for (const [kind, up, charms, high, dmg, dies, label] of [
    ['goblin', { bow: true }, {}, false, 3, true, '小鬼：長弓の一矢で倒れる（変えない）'],
    ['snowgob', { bow: true }, {}, false, 3, false, '雪小鬼：長弓の平地の矢では1残る'],
    ['snowgob', { bow: true }, {}, true, 4, true, '雪小鬼：長弓＋高所の一矢で倒れる（変えない）'],
    ['wolf', { bow: true }, {}, true, 4, false, '雪狼：長弓＋高所でも1残る（v0.9.1 は一矢）'],
    ['wolf', { bow: true }, { riko: 'c_fang' }, false, 4, false, '雪狼：長弓＋狼の牙でも1残る（v0.9.1 は一矢）'],
    ['wolf', { bow: true }, { riko: 'c_fang' }, true, 5, true, '雪狼：長弓＋高所＋狼の牙なら一矢'],
  ]) {
    const st = field(kind, up, charms, high);
    if (high) S.unitById(st, 'riko').fixed = true;
    const { p, pv } = shot(st);
    S.apply(st, p);
    ok(p.ok && pv.dmg.e1 === dmg && S.unitById(st, 'e1').ko === dies && JSON.stringify(st) === JSON.stringify(pv.state), 'v0.10 ' + label + '（傷' + pv.dmg.e1 + '）');
  }
  { // 凍らせてから、高所の長弓：霜1＋（矢2＋長弓1＋高所1＋凍結1）＝ 6 ≧ 雪狼5
    const st = field('wolf', { bow: true }, {}, true);
    S.unitById(st, 'riko').fixed = true;
    S.apply(st, S.plan(st, 'sena', { k: 'freeze', ref: { u: 'e1' } }));
    const { p, pv } = shot(st); S.apply(st, p);
    ok(pv.dmg.e1 >= 4 && S.unitById(st, 'e1').ko, 'v0.10 雪狼：セナが凍らせれば、長弓＋高所の矢で倒れる（連携の一撃。予告の傷 ' + pv.dmg.e1 + '）');
  }

  // ---------- 敵の一撃 ----------
  for (const [kind, dmg] of [['goblin', 2], ['slime', 2], ['golem', 3], ['snowgob', 3], ['wolf', 2], ['icegolem', 4]]) {
    const st = S.create({ id: 'probe', W: 5, H: 3, hmap: ['22222', '22222', '22222'], start: [[1, 1], [0, 0], [0, 2]], enemies: [{ k: kind, x: 2, y: 1 }], objective: { k: 'kill' } },
      { party: ['riko', 'gard', 'sena'], hpb: 4 });
    S.startCombat(st, 1, []);
    const want = S.intents(st).find(v => v.id === 'e1');
    S.endPlayerPhase(st);
    ok(st.stats.damageTaken === dmg && want && want.dmg === dmg, 'v0.10 ' + S.ENEMY[kind].name + 'の一撃は' + dmg + '（予告 ' + (want && want.dmg) + '）');
  }
  { // 雪狼の群れ：ねらった相手のとなりに、もう一匹いれば +1
    const st = S.create({ id: 'probe', W: 5, H: 3, hmap: ['22222', '22222', '22222'], start: [[1, 1], [4, 0], [4, 2]], enemies: [{ k: 'wolf', x: 2, y: 1 }, { k: 'wolf', x: 1, y: 2 }], objective: { k: 'kill' } },
      { party: ['riko', 'gard', 'sena'], hpb: 4 });
    S.startCombat(st, 1, []);
    const hp0 = S.unitById(st, 'riko').hp; S.endPlayerPhase(st);
    ok(hp0 - S.unitById(st, 'riko').hp === 6, 'v0.10 雪狼の群れ：二匹に囲まれると 3＋3（変えない）');
  }

  // ---------- 足した敵の組（別の戦い） ----------
  const grpOf = (id, k) => D.MAPS[id].enemies.filter(e => e.k === k).map(e => e.grp || 1).join();
  ok(grpOf('m3', 'slime') === '1' && grpOf('m4', 'wisp') === '2' && grpOf('m7', 'wisp') === '3' && grpOf('m9', 'slime') === '2,2,3' && grpOf('m11', 'slime') === '1,1' && grpOf('m11', 'wisp') === '2' && grpOf('m13', 'slime') === '1,1',
    'v0.10 足した敵の組：m3 粘体1／m4 水霊2／m7 水霊3／m9 粘体 2・2・3／m11 粘体1・水霊2／m13 粘体1');
  for (const [id, k] of [['m4', 'wisp'], ['m7', 'wisp'], ['m9', 'wisp'], ['m11', 'wisp']]) {
    const def = D.MAPS[id];
    ok(def.enemies.filter(e => e.k === k).every(e => def.tmap[e.y][e.x] === 'w'), 'v0.10 ' + id + '：水霊は水の升にいる');
  }
  for (const id of ['m3', 'm9', 'm11', 'm13']) {
    const def = D.MAPS[id], st = S.create(def, { party: ['riko', 'gard', 'sena'] });
    ok(S.enemies(st).filter(e => e.k === 'slime').every(e => S.surface(st, e.x, e.y).stand && !st.objs.some(o => !o.gone && o.x === e.x && o.y === e.y && o.k !== 'icicle')), 'v0.10 ' + id + '：粘体は、立てる空いた升にいる');
  }
  // 足した水霊（m4・m7・m11）：水から離れていれば、だれも傷を受けず、水霊は去って、戦いが終わる（相手をしなくてもよい）
  for (const id of ['m4', 'm7', 'm11']) {
    const def = D.MAPS[id], st = S.create(def, { party: ['riko', 'gard', 'nagi'], hpb: 3 });
    const wisp = S.enemies(st).find(e => e.k === 'wisp');
    for (const e of S.enemies(st)) if (e !== wisp) { e.ko = true; e.gone = true; }
    const water = []; for (let y = 0; y < st.H; y++) for (let x = 0; x < st.W; x++) if (st.t[S.idx(st, x, y)] === 'w') water.push([x, y]);
    const far = (x, y) => Math.min(...water.map(([wx, wy]) => Math.abs(wx - x) + Math.abs(wy - y)));
    const cells = []; for (let y = 0; y < st.H; y++) for (let x = 0; x < st.W; x++) { const sf = S.surface(st, x, y); if (sf.stand && !st.objs.some(o => !o.gone && o.x === x && o.y === y)) cells.push([x, y, sf.z, far(x, y)]); }
    cells.sort((p, q) => q[3] - p[3]);
    S.heroes(st).forEach((h, i) => Object.assign(h, { x: cells[i][0], y: cells[i][1], z: cells[i][2] }));
    S.startCombat(st, wisp.grp, []);
    const hp0 = S.heroes(st).reduce((a, h) => a + h.hp, 0);
    let fled = false, turns = 0;
    for (; turns < 6 && st.mode === 'combat'; turns++) { const w = []; const walk = (l) => { for (const e of l) { if (e.k === 'group') walk(e.evs); else w.push(e); } }; walk(S.endPlayerPhase(st)); if (w.some(e => e.k === 'flee' && e.id === wisp.id)) fled = true; }
    ok(cells[2][3] >= 5 && fled && wisp.gone && st.mode !== 'combat' && !st.lost && S.heroes(st).reduce((a, h) => a + h.hp, 0) === hp0,
      'v0.10 ' + id + '：水から離れていれば、水霊は' + turns + '手番で去る（だれも傷を受けない。ガルド＋ナギでも相手をしなくてよい）');
  }
};
