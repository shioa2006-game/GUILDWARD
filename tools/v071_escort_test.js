// m12 の発見順。実地図で一手を確定し、発見・会話・出現・帰還を別々に数える。
'use strict';
module.exports = function (S, D, C, ok) {
  for (const model of [S.OFFICIAL_MODEL]) {   // v0.10：モデルは正式な一つ（v0.9.1 までは R・Rn・R7 の三つで確かめた）
    const prof = C.evaluationProfile('B', model, 'standard');
    const create = () => S.create(D.MAPS.m12, {...C.carry(prof, ['sena', 'tobi'], 'm12'), model});
    const initial = 5, wave = 3;
    function act(st, hero, intent) {
      const p = S.plan(st, hero, intent);
      if (!p.ok) throw Error(JSON.stringify(intent) + ' ' + p.why);
      return S.apply(st, p);
    }
    function checkStart(st, events, label) {
      const count = kind => events.filter(e => e.k === kind).length;
      const escorts = S.escorts(st);
      ok(st.mode === 'combat' && st.grp === 2 && st.turn === 1 && !st.flags.cleared, label + ' 組2の第1手番');
      ok(count('found') === 2 && new Set(events.filter(e=>e.k==='found').map(e=>e.id)).size === 2 &&
        escorts.every(u => u.found && !u.safe && u.hp === 8 && u.y === 1) && !count('safe'), label + ' 二人をその場で発見');
      const says = events.filter(e => e.k === 'say').map(e => e.who + '/' + e.text);
      for (const line of ['rou/…風見鶏の者か。遅いぞ', 'rou/腕をやられた。キヌは足だ。戦えん',
        'kinu/す、すみません…笛、聞こえましたか', 'narr/下の段のねぐらから、狼たちが一斉に起きあがった',
        'rou/群れは三つだ。下のねぐら、西の坂の上、荷馬車のそば。遠ぼえのたびに、一つずつ起きてくる']) {
        ok(says.filter(s => s === line).length === 1, label + ' 会話1回 ' + line);
      }
      ok(count('spawn') === 1 && count('combat') === 1 && !st.hidden &&
        S.liveEnemies(st).filter(e => e.active && e.grp === 2).length === initial &&
        st.waves.every(w => !w.done), label + ' 追っ手だけが一度出現');
      const repeated = [];
      S.rescueCheck(st, repeated);
      ok(repeated.length === 0, label + ' 再判定でイベントを繰り返さない');
    }
    for (const [label, positions, reverse] of [
      ['ロウだけ', [[11,1]]], ['キヌだけ・近道なし', [[13,2]]],
      ['同時・西と南', [[11,1], [13,2]]], ['同時・キヌを先に走査', [[13,2], [12,2]], true],
    ]) {
      const st = create();
      positions.forEach(([x,y], i) => Object.assign(S.heroes(st)[i], {x, y, z:S.surface(st,x,y).z}));
      if (reverse) st.units.reverse();
      const [x,y] = positions[0];
      checkStart(st, act(st, 'riko', {k:'move', x,y}), model + ' ' + label);
    }
    // 見張り戦の間に別方向から近づき、最後の見張りへの矢で二人同時に探索の発見条件が有効になる。
    const guard = create();
    S.startCombat(guard, 1, []);
    const [first, last] = S.enemies(guard);
    for (const e of [first, last]) e.frozen = 8;
    for (let turn = 2; turn <= 5; turn++) {
      const events = S.endPlayerPhase(guard);
      ok(guard.turn === turn && guard.grp === 1 && !events.some(e=>e.k==='spawn') &&
        guard.waves.every(w=>!w.done), model + ' 見張りの第' + turn + '手番に護衛の波は出ない');
    }
    first.ko = true;
    Object.assign(last, {x:11, y:2, z:7, hp:1});
    Object.assign(S.unitById(guard,'riko'), {x:11, y:1, z:7});
    Object.assign(S.unitById(guard,'sena'), {x:13, y:2, z:7});
    const events = act(guard, 'riko', {k:'shoot', ref:{u:last.id}});
    checkStart(guard, events, model + ' 見張り撃破と同時');
    const before = events.find(e => e.k === 'combat')?.beforeDiscovery;
    ok(before?.flags.won1 && before.mode === 'explore' && before.hidden.length === initial &&
      S.escorts(before).every(u => !u.found), model + ' 発見直前に見張りの撃破と近道を保つ');
    // 出発位置から滝B→Aを凍らせると、見張り2体が眠ったままキヌに近づける。
    const st = create();
    for (const id of ['fB','fA']) act(st, 'sena', {k:'freeze', ref:{o:id}});
    ok(st.stats.fights === 0 && st.shortcuts.every(sc=>S.shortcutOpen(st, sc)), model + ' 見張りを避けて両方開通');
    checkStart(st, act(st, 'riko', {k:'move', x:13, y:2}), model + ' キヌだけ・両方開通');
    if (st.mode !== 'combat') continue;
    ok(S.enemies(st).filter(e => e.grp === 1 && !e.active && !e.ko).length === 2, model + ' 見張りは眠ったまま');
    for (let turn = 2; turn <= 5; turn++) {
      const forecast = S.intents(st).escort;
      const ev = S.endPlayerPhase(st);
      for (const {id, path} of forecast) {
        const walk = ev.find(e => e.k === 'walk' && e.escort && e.id === id);
        const u = S.unitById(st, id);
        ok(JSON.stringify(path) === JSON.stringify(walk ? walk.path : [[u.x,u.y,u.z]]),
          model + ' ' + id + ' 第' + (turn-1) + '手番の白い点線と実際の歩み');
      }
      const n = ev.filter(e=>e.k==='spawn').reduce((sum,e)=>sum+e.units.length,0);
      ok(!st.lost && st.turn === turn && n === (turn === 3 || turn === 5 ? wave : 0),
        model + ' 護衛の第' + turn + '手番の増援 ' + n);
    }
  }
  // 旧版で二人を発見し、まだ荷馬車へ帰れていない場合も、未発見時と区別する。
  const prof = C.evaluationProfile('B', S.OFFICIAL_MODEL, 'standard');
  const st = S.create(D.MAPS.m12, {...C.carry(prof, ['sena', 'tobi'], 'm12'), model:S.OFFICIAL_MODEL});
  for (const u of S.escorts(st)) u.found = true;
  const raw = JSON.stringify(prof);
  const save = C.migrate({v:2, prof, play:{req:'m12', rev:D.MAPS.m12.rev, st}});
  ok(!save.play && save.migratedPlay && JSON.stringify(save.prof) === raw, '追っ手が隠れた発見済み・未到着の旧保存はギルドから');
};
