// UI-015。保存Cから敵を減らさずに第5敵手番まで進め、同じ岩人形・同じ升で比較する。
'use strict';
module.exports = function (S, D, C, ok) {
  const prof = C.evaluationProfile('C', S.OFFICIAL_MODEL, 'standard');
  const create = (id, party) => S.create(D.MAPS[id], { ...C.carry(prof, party, id), model: S.OFFICIAL_MODEL });
  const st = create('m13', ['gard', 'tobi']);
  const edge = st.edgeSay.say[0][1];
  const count = evs => evs.filter(e => e.k === 'say' && e.who === 'gard' && e.text === edge).length;
  function act(board, hero, intent) {
    const p = S.plan(board, hero, intent);
    if (!p.ok) throw Error(hero + ' ' + JSON.stringify(intent) + ' ' + p.why);
    return S.apply(board, p);
  }
  const move = (board, hero, x, y) => act(board, hero, { k: 'move', x, y });
  move(st, 'gard', 5, 10);
  S.endPlayerPhase(st);
  move(st, 'riko', 4, 12);
  move(st, 'gard', 5, 12);
  act(st, 'tobi', { k: 'blast', x: 10, y: 9 });
  S.endPlayerPhase(st);
  S.endPlayerPhase(st);
  move(st, 'riko', 3, 12);
  act(st, 'tobi', { k: 'blast', x: 9, y: 11 });
  S.endPlayerPhase(st);
  ok(st.turn === 5 && !S.unitById(st, 'gard').ko && !st.said.edgeSay, 'UI-015 共通の第5手番・ガルド生存・未発言');
  // v0.10：敵の数値と配置が変わり、成りゆきでは同じ升へ来なくなった。ほかの敵を凍らせて止め、同じ岩人形 e4 を同じふちの升 (7,12) に置いて、三つの状態を比べる。
  //   戦闘不能：ガルドの体力を1にして、となりの雪狼 e2 だけを動かす（同じ敵の手番の中で倒れる）
  for (const state of ['生存', '行動済み', '戦闘不能']) {
    const board = S.clone(st);
    if (state === '行動済み') {
      act(board, 'gard', { k: 'push', ref: { u: 'e2' }, dir: 3 });
      ok(S.unitById(board, 'gard').acted, 'UI-015 押した直後のガルドは行動済み');
    }
    for (const e of S.liveEnemies(board)) e.frozen = 3;
    Object.assign(S.unitById(board, 'e4'), { x: 7, y: 12, z: S.surface(board, 7, 12).z });
    if (state === '戦闘不能') { S.unitById(board, 'gard').hp = 1; S.unitById(board, 'e2').frozen = 0; }
    const before = JSON.stringify(board);
    S.intents(board);
    ok(before === JSON.stringify(board), 'UI-015 予告は未発言の盤面を保つ ' + state);
    const evs = S.endPlayerPhase(board);
    const g = S.unitById(board, 'gard'), e = S.unitById(board, 'e4');
    ok(e.x === 7 && e.y === 12 && g.ko === (state === '戦闘不能'), 'UI-015 岩人形e4が(7,12)・ガルド' + state);
    ok(count(evs) === (g.ko ? 0 : 1) && !!board.said.edgeSay === !g.ko, 'UI-015 発言数と発言済みフラグ ' + state);
    const next = S.endPlayerPhase(board);
    ok(count(next) === 0, 'UI-015 次の敵手番で繰り返さない ' + state);
  }

  // 実地図のふちに岩人形を置いて一手番凍結。話者の不在だけを切り分ける。
  const absent = create('m13', ['sena', 'tobi']);
  S.startCombat(absent, 1, []);
  const golem = S.unitById(absent, 'e4');
  Object.assign(golem, { x: 7, y: 12, z: S.surface(absent, 7, 12).z, frozen: 1 });
  ok(count(S.endPlayerPhase(absent)) === 0 && !absent.said.edgeSay, 'UI-015 ガルド未編成でも発言を消費しない');

  // 敵をその場に留め、発言直後の保存でも「ふちにいる」という条件を続けて満たす。
  const waiting = S.clone(st);
  for (const e of S.liveEnemies(waiting)) e.frozen = 3;
  Object.assign(S.unitById(waiting, 'e4'), { x: 7, y: 12, z: S.surface(waiting, 7, 12).z });
  ok(count(S.endPlayerPhase(waiting)) === 1, 'UI-015 ふちの岩人形を見て一度発言');
  const resumed = JSON.parse(JSON.stringify(waiting));
  ok(count(S.endPlayerPhase(resumed)) === 0 && !S.unitById(resumed, 'gard').ko &&
    S.unitById(resumed, 'e4').y === 12 && resumed.said.edgeSay === 1, 'UI-015 生存・同じ条件の再開でも二度目は出ない');

  // 出会いの会話と戦闘ヒントで同じ台詞処理を使っても、各行の種類を保つ。
  const ko = S.clone(st);
  Object.assign(S.unitById(ko, 'gard'), { hp: 0, ko: true });   // v0.10：ガルドが倒れている盤面を、じかに作る（敵の成りゆきに頼らない）
  const story = [];
  S.sayLines(ko, [['gard', '物語の会話'], ['narr', '状況説明']], story, true);
  ok(story.length === 2 && story.every(e => e.queued && !e.tactical), 'UI-015 必須会話・語りは順番どおり');
  const mixed = [];
  ko.fightSay[2] = [['gard', '助言'], ['gard|riko', { riko: 'リコの行' }], ['narr', '状況説明']];
  S.startCombat(ko, 2, mixed);
  ok(mixed.filter(e => e.k === 'say').map(e => e.who).join() === 'riko,narr', 'UI-015 複数話者の既定順と語りを維持');
  const guest = S.create(D.MAPS.m3, { party: ['riko','gard','sena'] });
  const tb = S.unitById(guest, 'tb');
  const guestLines = [];
  S.startCombat(guest, 2, guestLines);
  ok(guestLines.filter(e => e.k === 'say').map(e => e.who).join() === 'narr', 'UI-015 発見前のゲストは助言しない');
  Object.assign(tb, { team: 'h', found: true, frozen: 1 });
  S.startCombat(guest, 2, guestLines);
  ok(guestLines.at(-1).who === 'tb', 'UI-015 発見後のトビは凍結中でも助言できる');

  // m3の第1戦で最後の敵を倒すと、戦闘不能だったガルドが全回復して勝利の会話をする。
  const fight = S.create(D.MAPS.m3, { party: ['riko','gard','sena'] });
  S.startCombat(fight, 1, []);
  const gard = S.unitById(fight, 'gard');
  Object.assign(gard, { hp: 0, ko: true });
  const riko = S.unitById(fight, 'riko'), bat = S.unitById(fight, 'e1');
  Object.assign(bat, { x: riko.x - 1, y: riko.y, z: riko.z, hp: 1 });
  for (const e of S.liveEnemies(fight)) if (e.active && e !== bat) Object.assign(e, { ko: true, hp: 0 });
  const win = act(fight, 'riko', { k: 'shoot', ref: { u: bat.id } });
  ok(fight.mode === 'explore' && !gard.ko && gard.hp === gard.mhp &&
    win.some(e => e.k === 'say' && e.who === 'gard' && e.text === fight.winSay[1][0][1]), 'UI-015 全回復後のガルドが勝利の会話をする');
};
