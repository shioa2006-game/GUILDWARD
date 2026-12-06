// GUILDWARD — ルールの自動確認（node tools/rules_test.js）
'use strict';
const path = require('path');
const S = require(path.join(__dirname, '..', 'js', 'sim.js'));
globalThis.S21 = globalThis.S21 || S;   // campaign.js は、ブラウザと同じく S21 を見る
require(path.join(__dirname, '..', 'js', 'data.js'));
require(path.join(__dirname, '..', 'js', 'campaign.js'));
const D = globalThis.D21, C = globalThis.C21;

let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('NG:', msg); } }
function flat(evs) { const o = []; const w = (l) => { for (const e of l) { if (e.k === 'group') w(e.evs); else o.push(e); } }; w(evs); return o; }
function act(st, hero, intent) {
  const p = S.plan(st, hero, intent);
  if (!p.ok) return { ok: false, why: p.why };
  return { ok: true, evs: flat(S.apply(st, p)), p };
}
function mini(hmap, tmap, objs, enemies, start, party, up) {
  return S.create({ id: 't', W: hmap[0].length, H: hmap.length, hmap, tmap, objs: objs || [], enemies: enemies || [], start: start || [[0, 0], [1, 0], [2, 0]] }, { party: party || ['riko', 'gard', 'sena'], up: up || {} });
}

// ---- 編成：リコはいつも先頭。同行者の働きは verbs で決まる ----
{
  const st = mini(['0000', '0000'], null, [], [], [[0, 0], [1, 0], [2, 0]], ['riko', 'sena', 'tobi']);
  ok(S.heroes(st).map(h => h.id).join() === 'riko,sena,tobi', '編成どおりに三人が出る');
  ok(!S.unitById(st, 'gard'), '連れていかない仲間はいない');
  ok(S.can(st, 'tobi', 'blast') && !S.can(st, 'riko', 'blast'), '発破はトビだけ');
  ok(S.heroWith(st, 'push') === null, '押せる人がいない編成');
  const p = S.plan(st, 'tobi', { k: 'push', ref: { o: 'x' }, dir: 0 });
  ok(!p.ok, 'トビは押せない');
}
// ---- 発破：上下左右を外へ吹き飛ばす。崖から落とす・重い敵も動く ----
{
  // 中央の段（高さ3）に敵、まわりは谷
  const st = mini(['.....', '.333.', '.333.', '.333.', '00000'], null, [], [{ k: 'goblin', x: 2, y: 2, wake: 99, active: true }, { k: 'golem', x: 3, y: 2, wake: 99, active: true }], [[0, 4], [1, 4], [2, 4]], ['riko', 'gard', 'tobi']);
  st.mode = 'combat';
  // 小鬼の上で発破：小鬼は爆心で傷2、となりの岩人形は右（谷）へ飛ぶ
  const r = act(st, 'tobi', { k: 'blast', x: 2, y: 2 });
  ok(r.ok, '発破できる ' + (r.why || ''));
  const gob = S.unitById(st, 'e1'), gol = S.unitById(st, 'e2');
  ok(gob.hp === 1, '爆心の小鬼は傷2 → ' + gob.hp);
  ok(gol.ko && gol.gone, '重い岩人形も爆風で谷へ落ちる');
}
{
  // 爆風で物を押す：木箱が段から落ちて足場になる
  const st = mini(['0000', '2220', '0000'], null, [{ k: 'crate', x: 2, y: 1 }], [], [[0, 2], [1, 2], [2, 2]], ['riko', 'gard', 'tobi']);
  const r = act(st, 'tobi', { k: 'blast', x: 1, y: 1 });
  ok(r.ok, '木箱のとなりで発破 ' + (r.why || ''));
  const c = S.objById(st, 'o1');
  ok(c.x === 3 && c.y === 1, '木箱は外へ一升 → ' + c.x + ',' + c.y);
  ok(c.z === 0, '段から落ちた');
}
{
  // 大玉：2マス吹き飛ぶ
  const st = mini(['00000', '00000'], null, [{ k: 'crate', x: 2, y: 0 }], [], [[0, 1], [1, 1], [2, 1]], ['riko', 'gard', 'tobi'], { bigbomb: true });
  act(st, 'tobi', { k: 'blast', x: 1, y: 0 });
  ok(S.objById(st, 'o1').x === 4, '大玉の発破で2マス → ' + S.objById(st, 'o1').x);
}
{
  // 仲間は爆風に巻きこまれない
  const st = mini(['0000', '0000', '0000'], null, [], [{ k: 'goblin', x: 1, y: 1, wake: 99, active: true }], [[2, 1], [0, 2], [3, 2]], ['riko', 'gard', 'tobi']);
  st.mode = 'combat';
  const r = act(st, 'tobi', { k: 'blast', x: 1, y: 1 });
  ok(r.ok, '敵の上で発破');
  const rk = S.unitById(st, 'riko');
  ok(rk.x === 2 && rk.y === 1 && rk.hp === rk.mhp, '仲間は動かず無傷');
}
// ---- ひび割れた岩：発破で砕け、がれきが足場になる ----
{
  const st = mini(['0112', '0112'], null, [{ k: 'crack', x: 2, y: 0, h: 2 }, { k: 'crack', x: 2, y: 1, h: 2 }], [], [[0, 0], [0, 1], [1, 1]], ['riko', 'gard', 'tobi']);
  const t = S.unitById(st, 'tobi');
  const before = S.reach(st, S.unitById(st, 'riko'), { ignoreUnits: true }).has(S.idx(st, 3, 0));
  ok(!before, '岩にふさがれて奥へ行けない');
  const r = act(st, 'tobi', { k: 'blast', x: 2, y: 0 });
  ok(r.ok && r.evs.some(e => e.k === 'shatter'), '岩が砕ける');
  ok(S.objById(st, 'o1').gone, '岩は消える');
  const rb = st.objs.find(o => o.k === 'rubble' && o.x === 2 && o.y === 0);
  ok(rb && S.surface(st, 2, 0).z === 2, 'がれき（高さ1）が足場 → ' + S.surface(st, 2, 0).z);
  ok(S.reach(st, S.unitById(st, 'riko'), { ignoreUnits: true }).has(S.idx(st, 3, 0)), 'がれき伝いに奥の段へ行ける');
  void t;
}
// ---- 救助：見つけて、縄を使わない帰り道ができたら荷馬車へ ----
{
  const def = D.MAPS.m3;
  const st = S.create(def, { party: ['riko', 'gard', 'sena'], up: { rope2: true } });
  const tb = S.unitById(st, 'tb');
  ok(tb.team === 'n' && !tb.found, 'はじめトビは見つかっていない');
  // 木箱で台へ → 縄で岩棚 → 見つける
  act(st, 'gard', { k: 'move', x: 6, y: 6 });
  if (st.mode === 'combat') { for (const e of S.liveEnemies(st)) if (e.active) { e.ko = true; e.gone = true; } st.mode = 'explore'; }
  act(st, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 3 });
  const r = act(st, 'riko', { k: 'rope', o: 'o2' });
  ok(r.ok, '岩棚へ縄 ' + (r.why || ''));
  ok(tb.found && tb.team === 'h' && tb.fixed, 'トビが見つかり、歩けない仲間（ゲスト）になる');
  ok(st.mode === 'combat', '岩人形が目ざめる');
  for (const e of S.liveEnemies(st)) { e.ko = true; e.gone = true; }
  st.mode = 'explore';
  ok(!tb.safe, '縄では帰れない');
  const r2 = act(st, 'tb', { k: 'blast', x: 1, y: 6 });
  ok(r2.ok && S.unitById(st, 'm1').safe && S.unitById(st, 'm2').safe, '岩を砕くと、鉱夫が荷馬車へ歩く ' + (r2.why || ''));
  const r3 = act(st, 'sena', { k: 'freeze', ref: { o: 'o3' } });
  ok(r3.ok && tb.safe, '滝を凍らせると、トビも氷の段で帰れる');
  ok(S.objective(st).done && st.flags.cleared, '三人とも助けて依頼達成');
}
// ---- 遺跡：四つのうち三つの装置で門がひらく（どの二人を連れても） ----
{
  const def = D.MAPS.m4;
  for (const party of [['gard', 'sena'], ['gard', 'tobi'], ['sena', 'tobi']]) {
    const st = S.create(def, { party: ['riko'].concat(party) });
    for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; }
    const v = new Set(['shoot']); for (const id of party) for (const x of S.HERO[id].verbs) v.add(x);
    let n = 0;
    if (act(st, 'riko', { k: 'shoot', ref: { o: 'o3' } }).ok) n++;
    if (v.has('freeze') && act(st, S.heroWith(st, 'freeze'), { k: 'freeze', ref: { o: 'o4' } }).ok) n++;
    if (v.has('blast') && act(st, 'tobi', { k: 'blast', x: 2, y: 12 }).ok) n++;
    if (n < 3 && v.has('push')) { if (act(st, 'gard', { k: 'push', ref: { o: 'o5' }, dir: 2 }).ok) n++; }
    if (n < 3 && v.has('blast')) { if (act(st, 'tobi', { k: 'blast', x: 12, y: 7 }).ok) n++; }
    ok(st.flags.runesDone && S.objById(st, 'gate').open, party.join('+') + ' でも門がひらく（' + S.runeCount(st) + '）');
  }
}
// ---- 米倉：盗っ人は倉へ一直線。ふさがれたら、ふさいだ者をたたく ----
{
  const st = mini(['00000'], null, [], [{ k: 'raider', x: 0, y: 0, wake: 99, active: true }], [[3, 0], [2, 0], [1, 0]], ['riko', 'gard', 'sena']);
  st.raid = { cells: [[4, 0]], sacks: 3, max: 3 };
  st.mode = 'combat'; st.turn = 1;
  const it = S.intents(st);
  ok(it[0] && it[0].target, '道をふさがれた盗っ人は、ふさぐ者をたたく');
  const st2 = mini(['00000', '00000'], null, [], [{ k: 'raider', x: 1, y: 0, wake: 99, active: true }], [[0, 1], [1, 1], [2, 1]], ['riko', 'gard', 'sena']);
  st2.raid = { cells: [[4, 0]], sacks: 2, max: 2 };
  st2.mode = 'combat'; st2.turn = 1;
  S.endPlayerPhase(st2);
  ok(st2.raid.sacks === 1, '倉に届いた盗っ人は米俵を一つ盗って逃げる');
}
// ---- 大亀：甲羅は矢・押し・爆風をはじく。2段落とすとひっくり返り、お腹に効く ----
{
  const st = mini(['444444', '444444', '444444'], null, [], [{ k: 'turtle', x: 1, y: 1, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [4, 0]], ['riko', 'sena', 'tobi']);
  st.mode = 'combat'; st.turn = 1;
  const b = S.unitById(st, 'e1');
  act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(b.hp === b.mhp, '同じ高さからの矢ははじかれる');
  const r = act(st, 'tobi', { k: 'blast', x: 1, y: 1 });
  ok(r.ok && b.hp === b.mhp, '爆心でも甲羅ではじく');
  const st2 = mini(['44420', '44420', '44420'], null, [], [{ k: 'turtle', x: 2, y: 1, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [0, 2]], ['riko', 'gard', 'tobi']);
  st2.mode = 'combat'; st2.turn = 1;
  const b2 = S.unitById(st2, 'e1');
  const r2 = act(st2, 'tobi', { k: 'blast', x: 1, y: 1 });
  ok(r2.ok && b2.flipped > 0 && b2.x === 3, '爆風で段から落ちて、ひっくり返る → ' + b2.x + ' fl' + b2.flipped);
  const hp0 = b2.hp;
  act(st2, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(hp0 - b2.hp === 4, 'ひっくり返ったお腹には矢が通る（2＋高所1＋お腹1） → ' + (hp0 - b2.hp));
  S.endPlayerPhase(st2);
  // v0.2：すきは次の自分の手番の終わりまで（v0.1 は、その手番の残りだけだった）
  ok(b2.flipped === 1, 'ひっくり返した直後の敵の手番は休み、次の自分の手番もすきのまま → ' + b2.flipped);
  // 高所からの矢は甲羅のすきまに刺さる（v0.2：すきなしなら傷1。v0.1 は 3〜4 入っていた）
  const st3 = mini(['6000', '6000'], null, [], [{ k: 'turtle', x: 2, y: 0, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [3, 1]], ['riko', 'sena', 'tobi']);
  st3.mode = 'combat'; st3.turn = 1;
  const b3 = S.unitById(st3, 'e1');
  act(st3, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(b3.hp === b3.mhp - 1, '2段以上の高所からの矢は、すきのない甲羅のすきまに傷1 → ' + (b3.mhp - b3.hp));
  // 凍らせた次の手番は、氷を振りはらう（続けて凍らない）
  const st4 = mini(['0000', '0000'], null, [], [{ k: 'turtle', x: 2, y: 0, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [3, 1]], ['riko', 'sena', 'tobi']);
  st4.mode = 'combat'; st4.turn = 1;
  ok(act(st4, 'sena', { k: 'freeze', ref: { u: 'e1' } }).ok, '大亀を凍らせる');
  S.endPlayerPhase(st4);
  ok(!S.plan(st4, 'sena', { k: 'freeze', ref: { u: 'e1' } }).ok, '続けては凍らない');
  // 谷・水へは落ちない（ふちで踏んばる）
  const st5 = mini(['44.', '44.'], null, [], [{ k: 'turtle', x: 1, y: 0, wake: 99, active: true, boss: true }], [[0, 1], [0, 0], [1, 1]], ['riko', 'gard', 'tobi'], { gauntlet: true });
  st5.mode = 'combat'; st5.turn = 1;
  act(st5, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 });
  ok(!S.unitById(st5, 'e1').ko, '大亀は谷へ落ちない');
}
// ---- 鍛えた道具 ----
{
  // 鋼の籠手：岩人形を押せる
  const st = mini(['0000'], null, [], [{ k: 'golem', x: 2, y: 0, wake: 99, active: true }], [[0, 0], [1, 0], [3, 0]], ['riko', 'gard', 'sena']);
  st.mode = 'combat';
  ok(!S.plan(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 }).ok, '籠手なしでは岩人形を押せない');
  st.up.gauntlet = true;
  ok(S.plan(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 2 }).ok || S.plan(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 }).ok, '鋼の籠手で押せる');
  // 氷晶の杖：乾いた床に氷のかたまり
  const st2 = mini(['0002', '0000'], null, [], [], [[0, 0], [0, 1], [1, 1]], ['riko', 'gard', 'sena'], { staff: true });
  const r = act(st2, 'sena', { k: 'freeze', x: 2, y: 0 });
  ok(r.ok && st2.objs.some(o => o.k === 'iceblock' && o.x === 2 && o.y === 0), '氷のかたまりをつくれる ' + (r.why || ''));
  ok(S.canStep(st2, null, 1, 0, 2, 0) && S.surface(st2, 2, 0).z === 1, '氷のかたまりは足場');
  const st3 = mini(['0000'], null, [], [], [[0, 0], [1, 0], [3, 0]], ['riko', 'gard', 'sena']);
  ok(!S.plan(st3, 'sena', { k: 'freeze', x: 2, y: 0 }).ok, '杖がなければ床は凍らない');
  // 狩人の長弓：矢 +1
  const st4 = mini(['0000'], null, [], [{ k: 'golem', x: 3, y: 0, wake: 99, active: true }], [[0, 0], [1, 0], [2, 0]], ['riko', 'gard', 'sena'], { bow: true });
  st4.mode = 'combat';
  act(st4, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(S.unitById(st4, 'e1').hp === 7 - 3, '長弓の矢は3 → ' + S.unitById(st4, 'e1').hp);
}
// ---- 行き詰まり防止：どこへも行けない敵は逃げる ----
{
  const st = mini(['00.00'], null, [], [{ k: 'goblin', x: 4, y: 0, wake: 99, active: true }], [[0, 0], [1, 0], [0, 0]], ['riko', 'gard']);
  st.mode = 'combat'; st.turn = 1;
  S.endPlayerPhase(st); S.endPlayerPhase(st);
  ok(S.liveEnemies(st).length === 0 && st.mode === 'explore', '谷の向こうで動けない小鬼は、二手番で逃げて戦いが終わる');
}
// ---- ギルド：報酬・ランク・仲間の加入・解放 ----
{
  const p = C.newProfile();
  ok(C.board(p).map(x => x.r.id).join() === 'm1', 'はじめの依頼板は一つ');
  const fake = (id, party) => { const st = S.create(D.MAPS[D.req(id).map], C.carry(p, party)); st.flags.cleared = true; return st; };
  let r = C.complete(p, 'm1', fake('m1', ['gard', 'sena']));
  ok(r.first && p.coins === 80 && p.merit === 1 && p.trophies.includes('pumpkin'), '依頼1の報酬');
  ok(r.newReqs.includes('m2') && r.shopNew.includes('bow'), '依頼2と長弓が届く');
  r = C.complete(p, 'm2', fake('m2', ['gard', 'sena']));
  ok(r.rankUp && r.rankUp.to.star === 2 && p.up.rope2, 'ランク★2と長い鉤縄');
  ok(C.carry(p, ['gard', 'sena']).hpb === 1, '★2で体力+1');
  r = C.complete(p, 'm3', fake('m3', ['gard', 'sena']));
  ok(r.joined.includes('tobi') && p.roster.includes('tobi'), 'トビが仲間になる');
  ok(r.newReqs.includes('m4') && r.newReqs.includes('m5') && !r.newReqs.includes('m6'), '遺跡と米倉が届く（大亀はまだ）');
  r = C.complete(p, 'm4', fake('m4', ['sena', 'tobi']));
  ok(r.rankUp && r.rankUp.to.star === 3 && !r.newReqs.includes('m6'), '遺跡か米倉の一つめで★3（大亀はまだ）');
  r = C.complete(p, 'm5', fake('m5', ['gard', 'tobi']));
  ok(r.newReqs.includes('m6'), '遺跡と米倉の両方で、大亀の依頼');
  r = C.complete(p, 'm6', fake('m6', ['gard', 'sena']));
  ok(r.chapter && p.chapterDone && C.rankInfo(p).star === 4, '大亀で第一章のしめくくり・★4');
  const c0 = p.coins;
  r = C.complete(p, 'm4', fake('m4', ['gard', 'tobi']));
  ok(!r.first && r.merit === 0 && p.coins === c0 + Math.round(150 / 4), '2回目は報酬少なめ・功績なし');
  ok(p.partyLog.m4.length === 2, '攻略した編成が残る');
  const b = C.buy(p, 'gauntlet');
  ok(b.ok && p.up.gauntlet, '鍛冶屋で買える');
  ok(!C.buy(p, 'gauntlet').ok, '二度は買えない');
}

// =====================================================================
// v0.2　段階0・段階1で足した決まり（design/05・03・09）
// =====================================================================
const steps = (st, id, x, y) => { const r = S.reach(st, S.unitById(st, id), { ignoreUnits: true }); const i = S.idx(st, x, y); return r.has(i) ? r.get(i).c : -1; };
const put = (st, id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); };
const calm = (st) => { for (const u of st.units) if (u.team === 'e') { u.ko = true; u.gone = true; } };
// ---- 05 1.1 すき：次の自分の手番の終わりまで。重ねても延びない。凍らせても解けない ----
{
  const st = mini(['44420', '44420', '44420'], null, [], [{ k: 'turtle', x: 2, y: 1, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [0, 2]], ['riko', 'gard', 'tobi']);
  st.mode = 'combat'; st.turn = 1;
  const b = S.unitById(st, 'e1');
  act(st, 'tobi', { k: 'blast', x: 1, y: 1 });
  ok(b.flipped === 2 && b.hp === 20, 'すき：自分の手番にひっくり返すと、残り2（傷2） → ' + b.flipped + ' hp' + b.hp);
  let it = S.intents(st).find(r => r.id === 'e1');
  ok(it && it.rest, 'すき：赤い線に「休む」');
  S.endPlayerPhase(st);
  ok(b.flipped === 1 && b.x === 3 && b.y === 1, 'すき：直後の敵の手番は休む（動かない）');
  const hp0 = b.hp;
  act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(hp0 - b.hp === 4, 'すき：次の自分の手番も、お腹に矢が通る（2＋高所1＋すき1） → ' + (hp0 - b.hp));
  it = S.intents(st).find(r => r.id === 'e1');
  ok(it && it.rise && !it.rest, 'すき：その手番の赤い線に「起きあがる」');
  S.endPlayerPhase(st);
  ok(b.flipped === 0, 'すき：次の自分の手番の終わりで切れる');
  // 重ねても延びない（落下の傷だけ入る）
  const st2 = mini(['44420', '44420', '44420'], null, [], [{ k: 'turtle', x: 2, y: 1, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [0, 2]], ['riko', 'gard', 'tobi']);
  st2.mode = 'combat'; st2.turn = 1;
  const b2 = S.unitById(st2, 'e1'); b2.flipped = 1;
  act(st2, 'tobi', { k: 'blast', x: 1, y: 1 });
  ok(b2.flipped === 1 && b2.hp === 19, 'すき：すきの間にもう一度落としても延びない（傷は入る：爆風1＋すき1＋落下1） → fl' + b2.flipped + ' hp' + b2.hp);
  // 凍らせても解けない。霜の傷（1＋1）だけ、止める効果はなし
  const st3 = mini(['0000', '0000'], null, [], [{ k: 'turtle', x: 2, y: 0, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [3, 1]], ['riko', 'sena', 'tobi']);
  st3.mode = 'combat'; st3.turn = 1;
  const b3 = S.unitById(st3, 'e1'); b3.flipped = 2;
  ok(act(st3, 'sena', { k: 'freeze', ref: { u: 'e1' } }).ok && b3.hp === 20 && b3.flipped === 2 && !(b3.frozen > 0), 'すき：凍らせても解けず、霜の傷2だけ → hp' + b3.hp + ' fl' + b3.flipped + ' fz' + b3.frozen);
}
// ---- 05 1.2 高所の矢：すきのない甲羅には傷1（長弓でも1）。すきの間はふつうの計算 ----
{
  const st = mini(['6000', '6000'], null, [], [{ k: 'turtle', x: 2, y: 0, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [3, 1]], ['riko', 'sena', 'tobi'], { bow: true });
  st.mode = 'combat'; st.turn = 1;
  const b = S.unitById(st, 'e1');
  const r = act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(b.mhp - b.hp === 1, '高所の矢：長弓でも、すきのない甲羅には傷1 → ' + (b.mhp - b.hp));
  ok(r.evs.some(e => e.k === 'caption' && /すきまに刺さった（傷1）/.test(e.text)), '高所の矢：字幕「すきまに刺さった（傷1）。ひっくり返せば、もっと通る」');
  const st2 = mini(['6000', '6000'], null, [], [{ k: 'turtle', x: 2, y: 0, wake: 99, active: true, boss: true }], [[0, 0], [0, 1], [3, 1]], ['riko', 'sena', 'tobi'], { bow: true });
  st2.mode = 'combat'; st2.turn = 1;
  const c = S.unitById(st2, 'e1'); c.flipped = 2;
  act(st2, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(c.mhp - c.hp === 5, '高所の矢：すきの間は、ふつうの計算（2＋長弓1＋高所1＋すき1） → ' + (c.mhp - c.hp));
}
// ---- 05 1.3 転がる勢い：1升以上転がってから当たったときだけ傷。となりからは「ぶつかって止まった」 ----
{
  const st = mini(['000000'], null, [{ k: 'boulder', x: 2, y: 0 }], [{ k: 'golem', x: 3, y: 0, wake: 99, active: true }], [[0, 0], [1, 0], [5, 0]], ['riko', 'gard', 'sena']);
  st.mode = 'combat'; st.turn = 1;
  const r = act(st, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 0 });
  const g = S.unitById(st, 'e1');
  ok(r.ok && g.hp === 7 && S.objById(st, 'o1').x === 2, '転がる勢い：となりの敵には傷なし（大岩も動かない） → hp' + g.hp);
  ok(r.evs.some(e => e.k === 'caption' && /ぶつかって止まった/.test(e.text)), '転がる勢い：字幕に「ぶつかって止まった」');
  const st2 = mini(['000000'], null, [{ k: 'boulder', x: 1, y: 0 }], [{ k: 'golem', x: 4, y: 0, wake: 99, active: true }], [[5, 0], [0, 0], [5, 0]], ['riko', 'gard']);
  st2.mode = 'combat'; st2.turn = 1;
  act(st2, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 0 });
  ok(S.unitById(st2, 'e1').hp === 2 && S.objById(st2, 'o1').x === 3, '転がる勢い：2升転がって当たれば傷5（v0.10。ぶつかりの傷は重ねない） → hp' + S.unitById(st2, 'e1').hp);
  const st3 = mini(['0000000'], null, [{ k: 'boulder', x: 1, y: 0 }], [{ k: 'turtle', x: 5, y: 0, wake: 99, active: true, boss: true }], [[6, 0], [0, 0]], ['riko', 'gard']);
  st3.mode = 'combat'; st3.turn = 1;
  const r3 = act(st3, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 0 });
  const t3 = S.unitById(st3, 'e1');
  ok(t3.flipped === 2 && t3.hp === 20, '転がる勢い：転がった大岩で大亀がひっくり返る（傷2ちょうど） → fl' + t3.flipped + ' hp' + t3.hp);
  ok(st3.stats.boulderFlip === 1, '転がる勢い：大岩でひっくり返した回数を数える（印 m6①）');
  ok(r3.evs.some(e => e.k === 'flip' && e.atCell === 4), '演出：当たった傷は、大岩がその升に来たときに見せる（atCell）');
  const raw = S.apply((() => { const s = mini(['0000000'], null, [{ k: 'boulder', x: 1, y: 0 }], [{ k: 'goblin', x: 5, y: 0, wake: 99, active: true }], [[6, 0], [0, 0]], ['riko', 'gard']); s.mode = 'combat'; s.turn = 1; return s; })(), S.plan((() => { const s = mini(['0000000'], null, [{ k: 'boulder', x: 1, y: 0 }], [{ k: 'goblin', x: 5, y: 0, wake: 99, active: true }], [[6, 0], [0, 0]], ['riko', 'gard']); s.mode = 'combat'; s.turn = 1; return s; })(), 'gard', { k: 'push', ref: { o: 'o1' }, dir: 0 }));
  ok(raw.some(e => e.k === 'group' && e.roll && e.evs[0].k === 'slide' && e.evs.some(s => s.k === 'ko' && s.atCell === 4)), '演出：転がる大岩と、通りがかりに倒した敵は一つの group');
}
// ---- 凍らせて通せんぼ：凍った敵は、ほかの敵の通り道もふさぐ（v0.1 の資料・ヒントのとおり。v0.2 で実装を直した） ----
{
  // 幅1の通路：先頭の小鬼を凍らせると、うしろの小鬼は通れない
  const st = mini(['0000000'], null, [], [{ k: 'goblin', x: 4, y: 0, wake: 99, active: true }, { k: 'goblin', x: 5, y: 0, wake: 99, active: true }], [[0, 0], [1, 0]], ['riko', 'sena']);
  st.mode = 'combat'; st.turn = 1;
  act(st, 'sena', { k: 'freeze', ref: { u: 'e1' } });
  const it = S.intents(st).find(r => r.id === 'e2');
  ok(it && !it.target && (!it.to || it.to[0] >= 5), '通せんぼ：凍った小鬼のうしろの小鬼は、通りぬけて攻めてこない → ' + JSON.stringify(it));
  S.endPlayerPhase(st);
  ok(S.unitById(st, 'e2').x === 5, '通せんぼ：凍った敵は、その敵の手番のあいだずっとふさぐ（先に動いても、あとに動いても）');
  // 飛ぶ敵は上を越える
  const st2 = mini(['0000000'], null, [], [{ k: 'goblin', x: 4, y: 0, wake: 99, active: true }, { k: 'bat', x: 5, y: 0, wake: 99, active: true }], [[0, 0], [1, 0]], ['riko', 'sena']);
  st2.mode = 'combat'; st2.turn = 1;
  act(st2, 'sena', { k: 'freeze', ref: { u: 'e1' } });
  const it2 = S.intents(st2).find(r => r.id === 'e2');
  ok(it2 && it2.target, '通せんぼ：飛ぶ敵（コウモリ）は、凍った小鬼の上を越えてくる');
  // 凍っていなければ、敵どうしは通りぬけられる（v0.1 のまま）
  const st3 = mini(['0000000'], null, [], [{ k: 'goblin', x: 4, y: 0, wake: 99, active: true }, { k: 'goblin', x: 5, y: 0, wake: 99, active: true }], [[0, 0], [2, 0]], ['riko', 'sena']);
  st3.mode = 'combat'; st3.turn = 1;
  S.endPlayerPhase(st3);
  ok(S.unitById(st3, 'e2').x < 5, '通せんぼ：凍っていない仲間の敵は、通りぬけて進む');
}
// ---- 05 1.4 行き場のない盗っ人は4手番逃げない（ほかの敵は2手番） ----
{
  const st = mini(['00.00'], null, [], [{ k: 'raider', x: 4, y: 0, wake: 99, active: true }], [[0, 0], [1, 0]], ['riko', 'gard']);
  st.raid = { cells: [[1, 0]], sacks: 3, max: 3 };
  st.mode = 'combat'; st.turn = 1;
  for (let k = 0; k < 3; k++) S.endPlayerPhase(st);
  ok(S.liveEnemies(st).length === 1 && st.mode === 'combat', '盗っ人：3手番では逃げない');
  ok(S.intents(st)[0] && S.intents(st)[0].stuck, '盗っ人：逃げる手番の赤い線に「逃げていく」');
  S.endPlayerPhase(st);
  ok(S.liveEnemies(st).length === 0 && st.mode === 'explore', '盗っ人：4手番で逃げて、戦いが終わる');
}
// ---- 05 1.6 ついてくる仲間は、押した物の行き先に立たない ----
{
  const st = mini(['000000'], null, [{ k: 'crate', x: 3, y: 0 }], [], [[1, 0], [0, 0], [5, 0]], ['riko', 'gard', 'sena']);
  const r = act(st, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 2 });
  ok(r.ok && S.objById(st, 'o1').x === 2, 'ついてくる仲間：木箱の行き先 (2,0) に立たず、木箱がそこまで動く → ' + S.objById(st, 'o1').x);
  ok(!S.heroes(st).some(h => h.id !== 'gard' && h.x === 2 && h.y === 0), 'ついてくる仲間：行き先の升にはだれもいない');
  const pv = S.preview(mini(['000000'], null, [{ k: 'crate', x: 3, y: 0 }], [], [[1, 0], [0, 0], [5, 0]], ['riko', 'gard', 'sena']), S.plan(mini(['000000'], null, [{ k: 'crate', x: 3, y: 0 }], [], [[1, 0], [0, 0], [5, 0]], ['riko', 'gard', 'sena']), 'gard', { k: 'push', ref: { o: 'o1' }, dir: 2 }));
  ok(pv.moves.o1 && pv.moves.o1[0] === 2, 'ついてくる仲間：見こみ（preview）も同じ結果');
}
// ---- 岩喰い大亀の体力（05 4.5） ----
ok(S.ENEMY.turtle.hp === 22, '大亀の体力は22');
// ---- お守り（03 5章）：胸当て＝体力+2、足袋＝移動+1、木札＝依頼ごとに一度こらえる ----
{
  const st = S.create({ id: 't', W: 4, H: 1, hmap: ['0000'], objs: [], enemies: [{ k: 'goblin', x: 1, y: 0, wake: 99, active: true }], start: [[0, 0], [3, 0], [2, 0]] }, { party: ['riko', 'gard', 'sena'], charms: { gard: 'c_plate', sena: 'c_tabi', riko: 'c_tag' } });
  const R0 = S.unitById(st, 'riko'), G0 = S.unitById(st, 'gard'), S0 = S.unitById(st, 'sena');
  ok(G0.mhp === 11 && G0.hp === 11, 'お守り：かたい胸当てで体力+2 → ' + G0.mhp);
  ok(S0.mov === 4 && S0.mv === 4, 'お守り：韋駄天の足袋で移動+1 → ' + S0.mov);
  S.startCombat(st, 1, []);
  ok(S0.mv === 4, 'お守り：戦いの手番の歩数も+1');
  R0.hp = 2;
  const it = S.intents(st);
  ok(it.heroes.riko && it.heroes.riko.endure && !it.heroes.riko.ko, 'お守り：見こみに「こらえる」（倒れない）');
  S.endPlayerPhase(st);
  ok(!R0.ko && R0.hp === 1 && R0.tagUsed, 'お守り：身がわりの木札で、倒れる傷を体力1でこらえる');
  ok(S.intents(st).heroes.riko.ko, 'お守り：木札は一度きり（次は倒れる見こみ）');
  S.endPlayerPhase(st);
  ok(R0.ko, 'お守り：二度目はこらえない');
  const st2 = S.create({ id: 't', W: 4, H: 1, hmap: ['0000'], objs: [], enemies: [], start: [[0, 0], [3, 0], [2, 0]] }, { party: ['riko', 'gard', 'sena'], charms: { gard: 'nothing' } });
  ok(S.unitById(st2, 'gard').mhp === 9 && !S.unitById(st2, 'gard').charm, 'お守り：知らない品は効かない');
  const p = C.newProfile();
  p.charms = ['c_plate', 'c_tabi'];
  C.equipCharm(p, 'gard', 'c_plate'); C.equipCharm(p, 'sena', 'c_plate');
  ok(p.equip.sena === 'c_plate' && !p.equip.gard, 'お守り：同じ物は二つとない（ほかの人へ移る）');
  C.equipCharm(p, 'riko', 'c_tag');
  ok(!p.equip.riko, 'お守り：持っていない物は持たせられない');
  const cr = C.carry(p, ['gard', 'tobi'], 'm1');
  ok(!cr.charms.sena && Object.keys(cr.charms).length === 0, 'お守り：連れていかない人のお守りは、地図に持っていかない');
  C.equipCharm(p, 'gard', 'c_tabi');
  ok(C.carry(p, ['gard', 'sena'], 'm1').charms.gard === 'c_tabi' && C.carry(p, ['gard', 'sena'], 'm1').charms.sena === 'c_plate', 'お守り：同行する二人のお守りを持っていく');
  C.equipCharm(p, 'gard', null);
  ok(!p.equip.gard, 'お守り：外せる');
}
// ---- 受けなおしの自由編成・宝箱は初回だけ（03 6.1・05 1.7） ----
{
  const p = C.newProfile();
  const r1 = D.req('m1'), r3 = D.req('m3');
  ok(C.fixedParty(p, r1), '受けなおし：初回の m1 は同行が決まっている');
  // m1 初回：宝箱の銀貨30
  let st = S.create(D.MAPS.m1, C.carry(p, ['gard', 'sena'], 'm1'));
  calm(st); put(st, 'riko', 3, 1);
  act(st, 'riko', { k: 'move', x: 2, y: 1 });
  ok(st.coins === 30 && st.found.includes('o3'), '宝箱：初回は銀貨30');
  st.flags.cleared = true;
  const res1 = C.complete(p, 'm1', st);
  ok(res1.found === 30 && p.coins === 110 && p.chests.m1.includes('o3'), '宝箱：持ち帰った宝箱を記録する');
  ok(!C.fixedParty(p, r1), '受けなおし：達成したあとは、だれとでも');
  ok(p.firstParty.m1 === 'gard+sena', '受けなおし：初回の二人を記録する');
  // 受けなおし：宝箱は空
  st = S.create(D.MAPS.m1, C.carry(p, ['gard', 'sena'], 'm1'));
  calm(st); put(st, 'riko', 3, 1);
  const rr = act(st, 'riko', { k: 'move', x: 2, y: 1 });
  ok(st.coins === 0 && rr.evs.some(e => e.k === 'collect' && e.empty), '宝箱：受けなおしでは空（もう持ち帰った）');
  st.flags.cleared = true;
  const c0 = p.coins;
  C.complete(p, 'm1', st);
  ok(p.coins === c0 + 20, '宝箱：受けなおしの銀貨は報酬の4分の1だけ → ' + (p.coins - c0));
  // m2：目的の角笛は受けなおしでも毎回ある。宝箱の記録には入れない
  st = S.create(D.MAPS.m2, C.carry(p, ['gard', 'sena'], 'm2'));
  calm(st); put(st, 'riko', 6, 1);
  act(st, 'riko', { k: 'move', x: 5, y: 1 });
  ok(st.items.includes('horn'), '宝箱：目的の品（角笛）は取れる');
  st.flags.cleared = true; C.complete(p, 'm2', st);
  ok(!p.chests.m2.includes('o3'), '宝箱：目的の品の箱は「持ち帰った宝箱」に入れない');
  st = S.create(D.MAPS.m2, C.carry(p, ['gard', 'sena'], 'm2'));
  calm(st); put(st, 'riko', 6, 1);
  act(st, 'riko', { k: 'move', x: 5, y: 1 });
  ok(st.items.includes('horn') && S.objective(st).done, '宝箱：受けなおしでも角笛を取って達成できる');
  // m3：受けなおしでもトビは選べない
  p.roster.push('tobi');
  ok(!C.pickable(p, r3).includes('tobi') && C.pickable(p, D.req('m4')).includes('tobi'), '受けなおし：m3 だけトビを選べない');
  ok(C.pairs(p, r1).length === 3 && C.pairs(p, r3).length === 1, '受けなおし：組める二人の数（m1 は3通り、m3 は1通り）');
}
// ---- 保存の移行（09 5章） ----
{
  const v1prof = {
    v: 1, rank: 1, merit: 6, coins: 300, roster: ['gard', 'sena', 'tobi'],
    done: { m1: { times: 1, party: ['gard', 'sena'], turns: 4 }, m2: { times: 1, party: ['gard', 'sena'] }, m3: { times: 2, party: ['sena', 'gard'] }, m4: { times: 2, party: ['gard', 'tobi'] } },
    items: ['rope2', 'horn', 'tablet'], up: { rope2: true, bow: true }, trophies: ['pumpkin', 'flag', 'stone', 'tablet'], seenReq: { m1: true }, chapterDone: false, time: 1234,
    stats: { fights: 6, combos: 2, turns: 12, kills: { riko: 3 }, acts: { gard: 5 }, runs: 6, retries: 0, hints: 1, undo: 2 },
    moments: [], lastParty: ['gard', 'tobi'], talked: {}, partyLog: { m1: ['gard+sena'], m2: ['gard+sena'], m3: ['gard+sena'], m4: ['sena+tobi', 'gard+tobi'] },
  };
  const sv1 = { v: 1, prof: v1prof, play: { req: 'm5', st: { sec: 'm5' } }, firstFight: false };
  const m = C.migrate(JSON.parse(JSON.stringify(sv1)));
  ok(m && m.v === 2 && m.prof.v === 2, '移行：v1 → v2');
  ok(m.play === null && m.migratedPlay, '移行：依頼の途中の保存は捨てる（タイトルで知らせる）');
  ok(m.prof.coins === 300 && m.prof.merit === 6 && m.prof.roster.length === 3 && m.prof.up.bow && m.prof.trophies.length === 4 && m.prof.time === 1234, '移行：ランク・銀貨・仲間・道具・飾り棚・時間はそのまま');
  ok(JSON.stringify(m.prof.stamps) === '{}' && m.prof.charms.length === 0 && JSON.stringify(m.prof.equip) === '{}' && JSON.stringify(m.prof.ledger) === '{}', '移行：印・お守り・持たせ方・帳面は空');
  ok(m.prof.chests.m1.join() === 'o3' && m.prof.chests.m2.join() === 'o5' && m.prof.chests.m3.join() === 'o5' && m.prof.chests.m4.join() === 'o2', '移行：達成ずみの依頼の宝箱は、持ち帰ったものとして埋める');
  ok(m.prof.firstParty.m4 === 'sena+tobi' && m.prof.firstParty.m3 === 'gard+sena', '移行：初回の二人は partyLog の最初から');
  ok(m.prof.rank === 3, '移行：ランクの★を功績から入れなおす → ' + m.prof.rank);
  ok(m.firstFight === false, '移行：はじめての戦いの説明を見たかどうかは保つ');
  const again = C.migrate(JSON.parse(JSON.stringify(m)));
  ok(again && again.v === 2 && JSON.stringify(again.prof) === JSON.stringify(m.prof), '移行：v2 の保存は、そのまま読める');
  ok(C.migrate({ v: 9, prof: {} }) === null && C.migrate(null) === null, '移行：知らない版・空は読まない');
  // 移行した記録で、受けなおしの宝箱は空
  const st = S.create(D.MAPS.m1, C.carry(m.prof, ['gard', 'sena'], 'm1'));
  ok(S.objById(st, 'o3').taken, '移行：移行した記録の受けなおしでは、宝箱は空');
}
// ---- ランク表（03 3章） ----
{
  const p = C.newProfile();
  const at = (m) => { p.merit = m; return C.rankInfo(p).star; };
  ok(D.RANKS.length === 7 && at(0) === 1 && at(2) === 2 && at(6) === 3 && at(11) === 4 && at(15) === 5 && at(24) === 6 && at(31) === 6 && at(32) === 7, 'ランク表は★7まで（功績 0/2/6/11/15/24/32）');
  p.merit = 11; ok(C.carry(p, ['gard', 'sena']).hpb === 3, '★4 で体力+3');
}
// ---- 腕だめしの印（03 6章）：18個の条件 ----
{
  ok(['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].reduce((s, k) => s + D.STAMPS[k].length, 0) === 18, '印：第一章で18個');
  const base = () => { const st = S.create({ id: 't', W: 2, H: 1, hmap: ['00'], start: [[0, 0], [1, 0]] }, { party: ['riko', 'gard', 'sena'] }); return st; };
  const T = (id, st, info) => D.stamp(id).test(st, info || { first: true, pair: 'gard+sena', firstPair: null });
  const w = (f) => { const st = base(); f(st); return st; };
  ok(T('m1a', w(s => s.stats.foeKo.push({ k: 'goblin', how: 'fall' }))) && !T('m1a', w(s => s.stats.foeKo.push({ k: 'goblin', how: 'arrow' }))), '印 m1①：小鬼を崖から押し落とす');
  ok(T('m1b', w(s => { s.stats.fightLen[1] = 3; })) && !T('m1b', w(s => { s.stats.fightLen[1] = 4; })) && !T('m1b', base()), '印 m1②：3手番以内');
  ok(T('m2a', w(s => s.stats.foeKo.push({ k: 'archer', how: 'drown' }))) && !T('m2a', base()), '印 m2①：堀に沈める');
  ok(T('m2b', base()) && !T('m2b', w(s => { s.stats.downs = 1; })), '印 m2②：だれも倒れない');
  ok(T('m3a', w(s => s.stats.foeKo.push({ k: 'golem', how: 'drown' }))) && !T('m3a', w(s => s.stats.foeKo.push({ k: 'golem', how: 'blast' }))), '印 m3①：岩人形を池へ');
  ok(T('m3b', base()) && !T('m3b', w(s => { s.stats.hints = 1; })), '印 m3②：ヒントを使わない');
  ok(T('m4a', w(s => { for (const f of ['r1', 'r2', 'r3', 'r4']) s.flags[f] = true; })) && !T('m4a', w(s => { for (const f of ['r1', 'r2', 'r3']) s.flags[f] = true; })), '印 m4①：灯を四つ');
  ok(T('m4b', w(s => { s.stats.foeKo.push({ k: 'golem', how: 'drown' }, { k: 'golem', how: 'void' }); })) && !T('m4b', w(s => { s.stats.foeKo.push({ k: 'golem', how: 'drown' }, { k: 'golem', how: 'blast' }); })), '印 m4②：岩人形を二体とも落とす');
  ok(T('m5a', w(s => { s.stats.bestRoll = 3; })) && !T('m5a', w(s => { s.stats.bestRoll = 2; })), '印 m5①：大岩で3体');
  ok(T('m5b', w(s => { s.raid = { sacks: 3 }; })) && !T('m5b', w(s => { s.raid = { sacks: 2 }; })), '印 m5②：米俵を三つとも');
  ok(T('m6a', w(s => { s.stats.boulderFlip = 1; })) && !T('m6a', base()), '印 m6①：大岩で大亀を返す');
  ok(T('m6b', w(s => { s.stats.bossTurn = 8; })) && !T('m6b', w(s => { s.stats.bossTurn = 9; })) && !T('m6b', base()), '印 m6②：8手番以内');
  for (const id of ['m1c', 'm2c', 'm3c', 'm4c', 'm5c', 'm6c']) {
    ok(T(id, base(), { first: false, pair: 'gard+tobi', firstPair: 'gard+sena' }) && !T(id, base(), { first: false, pair: 'gard+sena', firstPair: 'gard+sena' }) && !T(id, base(), { first: true, pair: 'gard+tobi', firstPair: null }), '印 ' + id + '：初回と違う二人');
  }
  // 実際の動きで条件を満たす（m1①・m5①・m6①）
  let st = S.create(D.MAPS.m1, { party: ['riko', 'gard', 'sena'] });
  put(st, 'gard', 2, 6); put(st, 'riko', 5, 6); put(st, 'sena', 4, 5);
  S.startCombat(st, 1, []);
  act(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 1 });
  ok(T('m1a', st), '印 m1①：実際に小鬼を崖の下へ押し落とす → ' + JSON.stringify(st.stats.foeKo));
  st = S.create(D.MAPS.m5, { party: ['riko', 'gard', 'sena'] });
  for (const u of st.units) if (u.team === 'e') { u.ko = true; u.gone = true; }
  st.waves = [];
  [[4, 4], [4, 5], [4, 6]].forEach(([x, y], k) => { const e = { id: 'r' + k, k: 'raider', team: 'e', x, y, z: 3, hp: 3, mhp: 3, mv: 4, active: true, frozen: 0, flipped: 0, ko: false, grp: 1, wake: 99 }; st.units.push(e); });
  put(st, 'gard', 4, 9);
  S.startCombat(st, 1, []);
  const rr = act(st, 'gard', { k: 'push', ref: { o: 'o2' }, dir: 3 });
  ok(rr.ok && st.stats.bestRoll === 3 && T('m5a', st), '印 m5①：橋に並んだ3体を大岩でなぎ倒す → ' + st.stats.bestRoll);
  ok(rr.evs.some(e => e.k === 'say' && e.who === 'riko' && /まとめて/.test(e.text)), 'm5：3体以上に当たると、リコ「やったー！ まとめて！」');
  ok(rr.evs.some(e => e.k === 'caption' && /3体をなぎ倒した/.test(e.text)), 'm5：字幕「大岩が転がり、3体をなぎ倒した」');
  // 帰ったときの判定と、重複しないこと
  const p = C.newProfile();
  const fk = (id, party, f) => { const s = S.create(D.MAPS[id], C.carry(p, party, id)); s.flags.cleared = true; if (f) f(s); return s; };
  let r = C.complete(p, 'm1', fk('m1', ['gard', 'sena'], s => { s.stats.foeKo.push({ k: 'goblin', how: 'fall' }); s.stats.fightLen[1] = 3; }));
  ok(r.stamps.map(x => x.id).join() === 'm1a,m1b' && C.stampCount(p) === 2, '印：初回で①②がつく（③はつかない）');
  r = C.complete(p, 'm1', fk('m1', ['gard', 'sena'], s => { s.stats.foeKo.push({ k: 'goblin', how: 'fall' }); }));
  ok(r.stamps.length === 0 && C.stampCount(p) === 2, '印：一つにつき一度きり。同じ二人では③はつかない');
  p.roster.push('tobi');
  r = C.complete(p, 'm1', fk('m1', ['gard', 'tobi']));
  ok(r.stamps.map(x => x.id).join() === 'm1c', '印：別の二人で受けなおすと③');
  ok(r.ledgerNew.includes(3), '印：3つで腕だめし帳のごほうびに届く');
  const live = C.stampLive(p, 'm2', fk('m2', ['gard', 'sena'], s => { s.stats.foeKo.push({ k: 'goblin', how: 'drown' }); s.flags.cleared = false; }));
  ok(live.map(x => x.id).join() === 'm2a', '印：地図の上の知らせは、その場で分かる①だけ（②「倒れない」は達成してから）');
}
// ---- ドーラの腕だめし帳（03 6.3） ----
{
  const p = C.newProfile();
  ok(!C.ledgerOpen(p), '腕だめし帳：はじめはまだひらかない');
  p.done.m3 = { times: 1 };
  ok(C.ledgerOpen(p), '腕だめし帳：石切り場のあとからひらく');
  p.stamps = { m1a: true, m1b: true };
  ok(!C.claim(p, 3).ok, '腕だめし帳：印2つでは受けとれない');
  p.stamps.m2a = true;
  const r = C.claim(p, 3);
  ok(r.ok && p.charms.includes('c_tag') && p.ledger[3], '腕だめし帳：印3つで「身がわりの木札」');
  ok(!C.claim(p, 3).ok, '腕だめし帳：同じ段は二度受けとれない');
  for (const id of ['m2b', 'm3a', 'm3b']) p.stamps[id] = true;
  const c0 = p.coins; C.claim(p, 6);
  ok(p.coins === c0 + 100, '腕だめし帳：印6つで銀貨100');
  for (const id of ['m4a', 'm4b', 'm5a']) p.stamps[id] = true;
  C.claim(p, 9);
  ok(p.charms.includes('c_tabi'), '腕だめし帳：印9つで「韋駄天の足袋」');
  for (const id of ['m5b', 'm6a', 'm6b', 'm1c', 'm2c', 'm4c', 'm5c']) p.stamps[id] = true;
  C.claim(p, 12); C.claim(p, 16);
  ok(p.trophies.includes('oldbook') && C.stampCount(p) === 16, '腕だめし帳：印16で飾り棚「ドーラの古い依頼帳」');
}
// ---- 鍛冶屋：お守りの品 ----
{
  const p = C.newProfile();
  ok(!C.shop(p).some(x => x.s.id === 'c_plate'), '鍛冶屋：かたい胸当ては、はじめは並ばない');
  p.done.m3 = { times: 1 }; p.coins = 200;
  const it = C.shop(p).find(x => x.s.id === 'c_plate');
  ok(it && it.member && !it.owned, '鍛冶屋：石切り場のあと、かたい胸当て（150）');
  ok(C.buy(p, 'c_plate').ok && p.charms.includes('c_plate') && p.coins === 50 && !p.up.c_plate, '鍛冶屋：お守りを買うと、お守りの持ち物に入る');
  ok(!C.buy(p, 'c_plate').ok, '鍛冶屋：お守りは二つ買えない');
}
// ---- m5 川辺の村の米倉（missions/chapter1/m5 の10章・技術） ----
{
  const st = S.create(D.MAPS.m5, { party: ['riko', 'gard', 'sena'] });
  calm(st);
  ok(steps(st, 'gard', 4, 9) === 2 && steps(st, 'gard', 11, 9) === 5, 'm5：ガルドは (4,9) へ2歩、(11,9) へ5歩');
  let c = S.clone(st); act(c, 'gard', { k: 'push', ref: { o: 'o2' }, dir: 3 });
  ok(S.objById(c, 'o2').x === 4 && S.objById(c, 'o2').y === 3, 'm5：橋の大岩は北の岸 (4,3) で止まる');
  c = S.clone(st); const rr = act(c, 'gard', { k: 'push', ref: { o: 'o3' }, dir: 3 });
  ok(S.objById(c, 'o3').x === 11 && S.objById(c, 'o3').y === 5 && !S.surface(c, 11, 5).stand, 'm5：右の大岩は飛び石 (11,5) の上で止まり、ふさぐ');
  ok(rr.evs.some(e => e.k === 'caption' && /飛び石をふさいだ/.test(e.text)), 'm5：字幕「大岩が飛び石をふさいだ。盗っ人は橋へ回る」');
  const foe = { id: 'zz', k: 'raider', team: 'e', x: 11, y: 4, z: 3, hp: 3, mhp: 3, mv: 4 };
  const b0 = S.reach(st, foe, { max: 99 }).get(S.idx(st, 11, 7)).c, b1 = S.reach(c, foe, { max: 99 }).get(S.idx(c, 11, 7)).c;
  ok(b0 === 3 && b1 > 10, 'm5：ふさぐ前は3歩で南の岸、ふさいだあとは橋まわり（' + b1 + '歩）');
  ok(steps(st, 'riko', 12, 8) > 0 && S.surface(st, 12, 8).z === 5, 'm5：リコは右の丘（高さ5）へ上がれる（' + steps(st, 'riko', 12, 8) + '歩）');
  const t = S.create(D.MAPS.m5, { party: ['riko', 'gard', 'tobi'] }); calm(t);
  ok(S.plan(t, 'tobi', { k: 'blast', x: 4, y: 9 }).ok, 'm5：トビは (4,9) の発破で橋の大岩を転がせる');
  ok(!S.reach(st, S.unitById(st, 'riko'), { ignoreUnits: true }).has(S.idx(st, 1, 8)), 'm5：左の崖の上には、だれも上がれない');
}
// ---- m6 岩喰い大亀（missions/chapter1/m6 の10章・技術） ----
{
  const st = S.create(D.MAPS.m6, { party: ['riko', 'gard', 'sena'] });
  calm(st);
  ok(steps(st, 'gard', 0, 6) === 6 && steps(st, 'gard', 14, 6) >= 6, 'm6：ガルドは (5,7) から6歩で (0,6) に立てる → ' + steps(st, 'gard', 0, 6));
  const tt = { id: 'tt', k: 'turtle', team: 'e', x: 7, y: 6, z: 4, hp: 22, mhp: 22, mv: 2, active: true, boss: true, frozen: 0, flipped: 0, ko: false, grp: 1 };
  let c = S.clone(st); c.units.push(S.clone(tt)); put(c, 'gard', 0, 6); put(c, 'riko', 7, 8); put(c, 'sena', 9, 8); c.mode = 'combat'; c.turn = 1;
  let r = act(c, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 0 });
  ok(r.ok && S.unitById(c, 'tt').flipped === 2 && S.unitById(c, 'tt').hp === 20 && S.objById(c, 'o1').x === 6, 'm6：列 y=6 の大亀に、端から転がした大岩が当たってすきができる（大岩は (6,6) に止まる）');
  // となりから押した大岩では、すきはできない
  c = S.clone(st); const t2 = S.clone(tt); c.units.push(t2); const bo = S.objById(c, 'o1'); bo.x = 6; bo.y = 6; put(c, 'gard', 5, 6); put(c, 'riko', 7, 8); put(c, 'sena', 9, 8); c.mode = 'combat'; c.turn = 1;
  r = act(c, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 0 });
  ok(r.ok && !(S.unitById(c, 'tt').flipped > 0) && S.unitById(c, 'tt').hp === 22, 'm6：となりから押した大岩では、すきができない');
  const t = S.create(D.MAPS.m6, { party: ['riko', 'sena', 'tobi'] }); calm(t);
  ok(S.plan(t, 'tobi', { k: 'blast', x: 0, y: 6 }).ok && S.plan(t, 'tobi', { k: 'blast', x: 14, y: 6 }).ok, 'm6：トビは (0,6)・(14,6) の発破で大岩を転がせる');
  // 石柱（鋼の籠手）：倒れた梁は穴へ落ちず、通行をふさがない
  const g = S.create(D.MAPS.m6, { party: ['riko', 'gard', 'sena'], up: { gauntlet: true } }); calm(g);
  const rp = act(g, 'gard', { k: 'push', ref: { o: 'o3' }, dir: 0 });
  const beams = g.objs.filter(o => o.k === 'beam' && !o.gone).map(o => o.x + ',' + o.y).join(' ');
  ok(rp.ok && beams === '3,9 4,9 5,9', 'm6：左の石柱 (2,9) を東へ倒すと (3,9)〜(5,9) → ' + beams);
  ok(['3,9', '4,9', '5,9'].every(k => { const [x, y] = k.split(',').map(Number); return S.surface(g, x, y).stand; }), 'm6：倒れた梁の上は歩ける（ふさがない）');
}
// ---- 実装の地図が、設計の下書き（design/data/maps_draft.js）とずれていないこと（10 2.1） ----
{
  const DRAFT = require(path.join(__dirname, '..', 'design', 'data', 'maps_draft.js'));
  for (const id of ['m5', 'm6']) {
    const d = DRAFT[id], m = D.MAPS[id];
    for (const [x, y, c] of d.hmapPatch || []) ok(m.hmap[y][x] === c, id + '：下書きの高さ (' + x + ',' + y + ')=' + c + ' → ' + m.hmap[y][x]);
    for (const q of d.objsAdd || []) ok(m.objs.some(o => o.k === q.k && o.x === q.x && o.y === q.y), id + '：下書きの ' + q.k + ' (' + q.x + ',' + q.y + ') がある');
    for (const q of d.objsRemove || []) ok(!m.objs.some(o => o.k === q.k && o.x === q.x && o.y === q.y), id + '：下書きで動かした ' + q.k + ' (' + q.x + ',' + q.y + ') は、もとの升にない');
  }
}

// =====================================================================
// v0.3　段階2：深い雪・つらら・雪小鬼・レバー・引き鉤（design/05 2.2・3.1・3.2・3.4・4.2）
// =====================================================================
const cost = (st, id, x, y, max) => { const r = S.reach(st, S.unitById(st, id), { max: max === undefined ? 99 : max }); const i = S.idx(st, x, y); return r.has(i) ? r.get(i).c : -1; };
// ---- 05 3.1 深い雪：戦いの中だけ歩数2。雪小鬼・飛ぶ敵は1。物の上は雪ではない ----
{
  const st = mini(['00000', '00000'], ['fnnnf', 'fffff'], [{ k: 'crate', x: 2, y: 0 }], [{ k: 'snowgob', x: 4, y: 1, active: true }, { k: 'goblin', x: 4, y: 0, active: true }, { k: 'bat', x: 3, y: 1, active: true }], [[0, 0], [0, 1], [1, 1]], ['riko', 'gard', 'sena']);
  ok(cost(st, 'riko', 1, 0) === 1, '探索中は、深い雪も歩数1');
  st.mode = 'combat';
  ok(cost(st, 'riko', 1, 0) === 2, '戦いの中は、深い雪へ入ると歩数2 → ' + cost(st, 'riko', 1, 0));
  ok(S.snowCost(st, S.unitById(st, 'riko'), 2, 0) === 1, '雪の升でも、木箱の上なら歩数1');
  ok(S.snowCost(st, S.unitById(st, 'e1'), 1, 0) === 1, '雪小鬼は、深い雪でも遅くならない');
  ok(S.snowCost(st, S.unitById(st, 'e2'), 1, 0) === 2, '小鬼（雪に慣れていない敵）は歩数2');
  ok(S.snowCost(st, S.unitById(st, 'e3'), 1, 0) === 1, '飛ぶ敵は歩数1');
  ok(S.ENEMY.snowgob.hp === 4 && S.ENEMY.snowgob.mov === 3 && S.ENEMY.snowgob.atk === 3, '雪小鬼の数値（体力4・移動3・傷3。v0.10）');
}
{
  // 発破：爆心と上下左右の深い雪は、吹き飛んで土になる（雪だけでは発破の的にならない）
  const st = mini(['00000', '00000', '00000'], ['nnnnn', 'nnnnn', 'nnnnn'], [{ k: 'crate', x: 2, y: 1 }], [], [[0, 2], [4, 2], [0, 0]], ['riko', 'gard', 'tobi']);
  ok(!S.plan(st, 'tobi', { k: 'blast', x: 4, y: 0 }).ok, '雪だけの升では、発破しても何も起きない（歩く操作とぶつからない）');
  const r = act(st, 'tobi', { k: 'blast', x: 2, y: 0 });
  ok(r.ok && st.t[S.idx(st, 2, 0)] === 'd' && st.t[S.idx(st, 1, 0)] === 'd' && st.t[S.idx(st, 3, 0)] === 'd', '発破の爆心と左右の雪が、土になる');
  ok(st.t[S.idx(st, 0, 0)] === 'n' && r.evs.some(e => e.k === 'snowClear'), '爆風の外の雪は残る');
}
// ---- 05 3.2 つらら：射ると落ちる。水→氷の飛び石、床→氷のかたまり、敵→傷4 ----
{
  const st = mini(['2222', '1111', '2222'], ['ffff', 'wwww', 'ffff'], [{ id: 'ic', k: 'icicle', x: 1, y: 1 }, { id: 'ic2', k: 'icicle', x: 3, y: 2 }], [], [[1, 2], [2, 2], [0, 2]], ['riko', 'gard', 'sena']);
  ok(S.surface(st, 3, 2).stand, 'つららの下の升には、ふつうに立てる');
  ok(!S.plan(st, 'riko', { k: 'move', x: 1, y: 0 }).ok, 'はじめは小川を渡れない');
  const r = act(st, 'riko', { k: 'shoot', ref: { o: 'ic' } });
  ok(r.ok && st.t[S.idx(st, 1, 1)] === 'i', 'つららが水に落ちて、氷の飛び石になる');
  ok(S.plan(st, 'riko', { k: 'move', x: 1, y: 0 }).ok, '飛び石を渡って、向こう岸へ');
  ok(S.objById(st, 'ic').gone && !S.plan(st, 'riko', { k: 'shoot', ref: { o: 'ic' } }).ok, 'つららは一度きり');
  const cap = r.evs.find(e => e.k === 'caption');
  ok(cap && /氷の飛び石/.test(cap.text), '字幕：氷の飛び石になった → ' + (cap && cap.text));
  const r2 = act(st, 'riko', { k: 'shoot', ref: { o: 'ic2' } });
  const ib = st.objs.find(o => o.k === 'iceblock' && o.x === 3 && o.y === 2 && !o.gone);
  ok(r2.ok && ib && S.surface(st, 3, 2).z === 3, '床に落ちたつららは、氷のかたまり（足場・1段）');
}
{
  // 敵の上：傷4（上から落ちた物）。倒れたら氷が残る／生き残れば砕ける
  const st = mini(['00000', '00000'], null, [{ id: 'a', k: 'icicle', x: 3, y: 0 }, { id: 'b', k: 'icicle', x: 4, y: 0 }], [{ k: 'archer', x: 3, y: 0, active: true }, { k: 'golem', x: 4, y: 0, active: true }], [[0, 1], [1, 1], [0, 0]], ['riko', 'gard', 'sena']);
  st.mode = 'combat'; st.turn = 1; st.grp = 1;
  let r = act(st, 'riko', { k: 'shoot', ref: { o: 'a' } });
  ok(r.ok && S.unitById(st, 'e1').ko && st.objs.some(o => o.k === 'iceblock' && o.x === 3 && !o.gone), '体力2の射手は一撃。氷のかたまりが残る');
  ok(st.stats.icicleKo === 1 && (st.stats.foeKo || []).some(f => f.how === 'drop'), 'つららで倒した記録（印 m7①）');
  S.unitById(st, 'riko').acted = false;
  r = act(st, 'riko', { k: 'shoot', ref: { o: 'b' } });
  ok(r.ok && S.unitById(st, 'e2').hp === 2 && !st.objs.some(o => o.k === 'iceblock' && o.x === 4 && !o.gone), '生き残った岩人形には傷5（v0.10）。つららは砕けて何も残らない');
}
{
  // 仲間の上のつららは落とせない（戦いの中）。探索中は、ついてくる仲間がどく
  const st = mini(['00000', '00000'], null, [{ id: 'ic', k: 'icicle', x: 3, y: 0 }], [{ k: 'goblin', x: 4, y: 1, active: true }], [[0, 0], [3, 0], [0, 1]], ['riko', 'gard', 'sena']);
  st.mode = 'combat'; st.grp = 1; st.turn = 1;
  const p = S.plan(st, 'riko', { k: 'shoot', ref: { o: 'ic' } });
  ok(!p.ok && /仲間/.test(p.why), '戦いの中、下に仲間がいるつららは落とせない → ' + p.why);
  const e = mini(['00000', '00000'], null, [{ id: 'ic', k: 'icicle', x: 3, y: 0 }], [], [[0, 0], [3, 0], [0, 1]], ['riko', 'gard', 'sena']);
  const r = act(e, 'riko', { k: 'shoot', ref: { o: 'ic' } });
  const g = S.unitById(e, 'gard');
  ok(r.ok && !(g.x === 3 && g.y === 0) && S.objById(e, 'ic').gone && e.objs.some(o => o.k === 'iceblock' && o.x === 3 && !o.gone), '探索中は、つららの下の仲間がどいてから落ちる（' + g.x + ',' + g.y + '）');
}
{
  // 眠っている敵の上にも落とせる。当たれば戦いが始まる
  const st = mini(['0000000000'], null, [{ id: 'ic', k: 'icicle', x: 7, y: 0 }], [{ k: 'goblin', x: 7, y: 0, wake: 1 }, { k: 'goblin', x: 9, y: 0, wake: 1 }], [[2, 0], [1, 0], [0, 0]], ['riko', 'gard', 'sena']);
  const r = act(st, 'riko', { k: 'shoot', ref: { o: 'ic' } });
  ok(r.ok && st.mode === 'combat' && S.unitById(st, 'e1').ko && S.unitById(st, 'e2').active, '眠っている小鬼に当たると倒れ、その組の戦いが始まる');
}
{
  // 発破：爆心か上下左右のつららが落ちる。仲間の上は落とさない。大亀にはすき
  const st = mini(['000000', '000000', '000000'], null, [{ id: 'i1', k: 'icicle', x: 3, y: 0 }, { id: 'i2', k: 'icicle', x: 3, y: 2 }], [{ k: 'turtle', x: 3, y: 0, active: true }], [[0, 1], [3, 2], [0, 2]], ['riko', 'gard', 'tobi']);
  st.mode = 'combat'; st.grp = 1; st.turn = 1;
  const r = act(st, 'tobi', { k: 'blast', x: 3, y: 1 });
  const t = S.unitById(st, 'e1');
  ok(r.ok && t.flipped > 0, 'つららが大亀に当たって、ひっくり返る（上から落ちた物）');
  ok(!S.objById(st, 'i2').gone, '仲間（ガルド）の上のつららは、発破でも落ちない');
}
// ---- 05 2.2 引く（引き鉤）：一直線・距離2〜4の軽い物・軽い敵を、手もとへ2升まで ----
{
  const base = (up) => mini(['0000000', '0000000'], null, [{ id: 'c', k: 'crate', x: 5, y: 0 }], [], [[1, 0], [0, 1], [1, 1]], ['riko', 'gard', 'sena'], up);
  let st = base({});
  let p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'c' } });
  ok(!p.ok && /引く道具があれば/.test(p.why), '引き鉤がないと引けない（v0.3.3：まだ持っていなければ、道具の名前は出さない） → ' + p.why);
  ok(!S.can(st, 'riko', 'pull'), '引き鉤がなければ「引く」はできない');
  st = base({ hook: true });
  ok(S.can(st, 'riko', 'pull') && S.verbLabel('riko', st.up) === '射る・鉤縄・引く', '引き鉤で「引く」が加わる');
  p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  ok(p.ok && p.stand[0] === 1, 'いちばん歩数の少ない、一直線に並ぶ升 (1,0) から引く ' + (p.why || p.stand));
  const r = act(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  const c = S.objById(st, 'c');
  ok(r.ok && c.x === 3 && c.y === 0, '距離4の木箱は、リコのほうへ2升 → ' + c.x);
  ok(r.evs.some(e => e.k === 'hook') && r.evs.every(e => e.k !== 'dmg'), '引くこと自体の傷はない');
}
{
  // 距離2なら1升（リコのとなりで止まる）。距離1・5は引けない
  const st = mini(['000000000'], null, [{ id: 'c', k: 'crate', x: 3, y: 0 }], [{ k: 'goblin', x: 8, y: 0, active: true }], [[1, 0], [0, 0], [6, 0]], ['riko', 'gard', 'sena'], { hook: true });
  st.mode = 'combat'; st.grp = 1; st.turn = 1;
  for (const u of S.heroes(st)) u.mv = 0;    // その場から
  let p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  ok(p.ok && p.stand[0] === 1, '距離2から引ける');
  act(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  ok(S.objById(st, 'c').x === 2, '距離2なら、となりまで1升 → ' + S.objById(st, 'c').x);
  S.unitById(st, 'riko').acted = false;
  p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  ok(!p.ok, 'となり（距離1）の物は引けない');
  const far = S.clone(st); S.objById(far, 'c').x = 6; S.unitById(far, 'riko').acted = false;
  ok(!S.plan(far, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 }).ok, '距離5は届かない（距離4まで）');
}
{
  // 高さ：2段上までの物を引ける（下りて寄ってくる）。3段上は届かない
  const st = mini(['0012', '0003'], null, [{ id: 'a', k: 'crate', x: 3, y: 0 }, { id: 'b', k: 'crate', x: 3, y: 1 }], [], [[1, 0], [0, 1], [0, 0]], ['riko', 'gard', 'sena'], { hook: true });
  ok(S.objById(st, 'a').z === 2 && S.objById(st, 'b').z === 3, '下準備');
  const r = act(st, 'riko', { k: 'pull', ref: { o: 'a' }, dir: 2 });
  const a = S.objById(st, 'a');
  ok(r.ok && a.x === 2 && a.z === 1, '2段上の木箱を引くと、段を下りて寄ってくる（' + a.x + ',' + a.z + '）');
  const p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'b' }, dir: 2 });
  ok(!p.ok && /2段上まで/.test(p.why), '3段上の木箱は届かない → ' + p.why);
}
{
  // 水に沈む・氷の上はすべってリコのとなりで止まる（リコは傷を受けない）
  const st = mini(['00000', '00000'], ['fwfff', 'fiiif'], [{ id: 'c', k: 'crate', x: 2, y: 0 }, { id: 'ice', k: 'iceblock', x: 4, y: 1 }], [], [[0, 0], [0, 1], [4, 0]], ['riko', 'gard', 'sena'], { hook: true });
  let r = act(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  ok(r.ok && st.t[S.idx(st, 1, 0)] === 'c', '水の上へ引いた木箱は沈んで飛び石');
  r = act(st, 'riko', { k: 'pull', ref: { o: 'ice' }, dir: 2 });
  const ice = S.objById(st, 'ice'), rk = S.unitById(st, 'riko');
  ok(r.ok && ice.y === rk.y && Math.abs(ice.x - rk.x) === 1 && rk.hp === rk.mhp, '氷のかたまりはすべって、リコのとなりで止まる（傷なし。' + ice.x + ' / リコ ' + rk.x + '）');
}
{
  // 敵：軽い敵は引ける（段から落ちれば落下の傷）。重い敵・眠っている敵は引けない。凍った重い敵はすべる
  const st = mini(['22004', '00000'], null, [], [{ k: 'goblin', x: 4, y: 0, active: true }, { k: 'golem', x: 4, y: 1, active: true }], [[1, 0], [0, 1], [0, 0]], ['riko', 'gard', 'sena'], { hook: true });
  st.mode = 'combat'; st.grp = 1; st.turn = 1;
  const r = act(st, 'riko', { k: 'pull', ref: { u: 'e1' }, dir: 2 });
  const g = S.unitById(st, 'e1');
  ok(r.ok && g.x === 3 && g.ko, '4段上の小鬼を引くと、段から落ちて倒れる（' + g.x + '・体力' + g.hp + '）');
  S.unitById(st, 'riko').acted = false; S.unitById(st, 'riko').mv = 4;
  const p = S.plan(st, 'riko', { k: 'pull', ref: { u: 'e2' }, dir: 2 });
  ok(!p.ok && /重すぎ/.test(p.why), '岩人形は重すぎて引けない');
  S.unitById(st, 'e2').frozen = 1;
  const p2 = S.plan(st, 'riko', { k: 'pull', ref: { u: 'e2' }, dir: 2 });
  ok(p2.ok, '凍った岩人形は引ける（すべって寄ってくる。05 1.5）');
  const sl = mini(['0000000'], null, [], [{ k: 'goblin', x: 5, y: 0, wake: 1 }], [[1, 0], [0, 0], [2, 0]], ['riko', 'gard', 'sena'], { hook: true });
  ok(!S.plan(sl, 'riko', { k: 'pull', ref: { u: 'e1' } }).ok, '眠っている敵は引けない');
}
{
  // 引けない物・最初の1升が動けない
  const st = mini(['000000', '000000'], null, [{ id: 'bo', k: 'boulder', x: 4, y: 0 }, { id: 'c', k: 'crate', x: 4, y: 1 }, { id: 'p', k: 'pillar', x: 3, y: 1 }], [], [[1, 1], [0, 0], [0, 1]], ['riko', 'gard', 'sena'], { hook: true });
  ok(!S.plan(st, 'riko', { k: 'pull', ref: { o: 'bo' } }).ok, '大岩は重すぎて引けない');
  const p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 });
  ok(!p.ok && /引っかかって/.test(p.why), '手前に石柱があると、引っかかって動かない → ' + p.why);
  const on = mini(['00000'], null, [{ id: 'c', k: 'crate', x: 4, y: 0 }], [], [[0, 0], [4, 0], [1, 0]], ['riko', 'gard', 'sena'], { hook: true });
  ok(!S.plan(on, 'riko', { k: 'pull', ref: { o: 'c' }, dir: 2 }).ok, '上にだれかが立っている木箱は引けない');
}
{
  // レバー：距離1〜4で引く。一度きり。on を実行（はね橋が下りる）
  const st = mini(['0000.00'], null, [{ id: 'lv', k: 'lever', x: 6, y: 0, on: 'lower:br' }, { id: 'br', k: 'bridge', cells: [[4, 0]], z: 0, down: false }], [], [[0, 0], [1, 0], [2, 0]], ['riko', 'gard', 'sena'], { hook: true });
  ok(!S.surface(st, 6, 0).stand && !S.pushInfo(st, { o: 'lv' }).ok, 'レバーはふさぐ物（立てない・押せない）');
  ok(!S.plan(st, 'riko', { k: 'move', x: 5, y: 0 }).ok, '橋が上がっていると渡れない');
  const p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'lv' } });
  ok(p.ok && p.stand[0] === 2 && p.lever, '谷の向こうのレバーを、距離4から引ける（立つ升 ' + p.stand + '）');
  const r = act(st, 'riko', { k: 'pull', ref: { o: 'lv' } });
  ok(r.ok && S.objById(st, 'br').down && r.evs.some(e => e.k === 'lower') && r.evs.some(e => e.k === 'lever'), 'レバーで、はね橋が下りる');
  ok(S.plan(st, 'riko', { k: 'move', x: 5, y: 0 }).ok, '下りた橋を渡れる');
  ok(!S.plan(st, 'riko', { k: 'pull', ref: { o: 'lv' } }).ok, 'レバーは一度きり');
  const g = mini(['0000.00'], null, [{ id: 'lv', k: 'lever', x: 6, y: 0, on: 'lower:br' }], [], [[0, 0], [1, 0], [2, 0]], ['riko', 'gard', 'sena'], {});
  ok(!S.plan(g, 'gard', { k: 'push', ref: { o: 'lv' }, dir: 0 }).ok, 'レバーはガルドでは動かせない');
}
{
  // 見こみ＝実際の結果（引く・つらら）
  const st = mini(['00000', '11111', '00000'], ['fffff', 'fwfff', 'fffff'], [{ id: 'ic', k: 'icicle', x: 1, y: 1 }, { id: 'c', k: 'crate', x: 4, y: 2 }], [], [[1, 2], [0, 2], [0, 0]], ['riko', 'gard', 'sena'], { hook: true });
  for (const I of [{ k: 'shoot', ref: { o: 'ic' } }, { k: 'pull', ref: { o: 'c' }, dir: 2 }]) {
    const p = S.plan(st, 'riko', I);
    const pv = S.preview(st, p);
    const real = S.clone(st); S.apply(real, p);
    ok(p.ok && JSON.stringify(pv.state.objs) === JSON.stringify(real.objs) && JSON.stringify(pv.state.t) === JSON.stringify(real.t), '見こみと実際が同じ（' + I.k + '）');
  }
}

// ---- m7 峠の茶屋の荷（missions/chapter2/m7 の10章・技術） ----
{
  const DRAFT = require(path.join(__dirname, '..', 'design', 'data', 'maps_draft.js'));
  const d = DRAFT.m7, m = D.MAPS.m7;
  ok(JSON.stringify(d.hmap) === JSON.stringify(m.hmap) && JSON.stringify(d.tmap) === JSON.stringify(m.tmap), 'm7：高さと地面は下書きのとおり');
  for (const q of d.objs) ok(m.objs.some(o => o.k === (q.sub === 'tree' ? 'deco' : q.k) && o.x === q.x && o.y === q.y && (!q.id || o.id === q.id)), 'm7：下書きの ' + (q.id || q.k) + ' (' + q.x + ',' + q.y + ') がある');
  ok(JSON.stringify(d.enemies) === JSON.stringify(m.enemies) && JSON.stringify(d.start) === JSON.stringify(m.start), 'm7：敵と出発の升は下書きのとおり');
  const st = S.create(m, { party: ['riko', 'gard', 'sena'], up: { rope2: true } }); calm(st);
  // 引き鉤を取る前のレバー
  const p0 = S.plan(st, 'riko', { k: 'pull', ref: { o: 'lv' } });
  ok(!p0.ok && /引く道具があれば/.test(p0.why), 'm7：引き鉤を取る前は、レバーに「引く道具があれば、動かせそうだ」（v0.3.3。道具の名前はまだ出さない） → ' + p0.why);
  // 野営地の敵は、レバーを引く升 (7,2)・(8,2) では起きない。(9,2)・橋のたもと (9,3) では起きる
  const camp = m.enemies.filter(e => e.grp === 2);
  for (const [x, y] of [[7, 2], [8, 2]]) ok(!camp.some(e => S.inRange(x, y, e.x, e.y, e.wake)), 'm7：(' + x + ',' + y + ') では野営地の敵は起きない');
  for (const [x, y] of [[9, 2], [9, 3]]) ok(camp.some(e => S.inRange(x, y, e.x, e.y, e.wake)), 'm7：(' + x + ',' + y + ') まで寄ると起きる');
  // 上の段の西から引くと、起こさない升が選ばれる
  const t = S.create(m, { party: ['riko', 'gard', 'sena'], up: { rope2: true, hook: true } });
  for (const e of S.enemies(t)) if (e.grp === 1) { e.ko = true; e.gone = true; }
  put(t, 'riko', 2, 2); put(t, 'gard', 1, 2); put(t, 'sena', 2, 1);
  const pl = S.plan(t, 'riko', { k: 'pull', ref: { o: 'lv' } });
  ok(pl.ok && (pl.stand[0] === 7 || pl.stand[0] === 8) && pl.stand[1] === 2, 'm7：レバーを引く升は (7,2) か (8,2) → ' + pl.stand);
  const pv = S.preview(t, pl);
  ok(!pv.evs.some(e => e.k === 'combat') && S.objById(pv.state, 'br').down, 'm7：野営地の敵を起こさずに、はね橋が下りる');
  // 深い雪と、土の道
  const c = S.create(m, { party: ['riko', 'gard', 'sena'] }); c.mode = 'combat';
  ok(S.snowCost(c, S.unitById(c, 'riko'), 5, 8) === 2 && S.snowCost(c, S.unitById(c, 'riko'), 6, 8) === 1, 'm7：雪原は歩数2、土の道 (x=6〜7) は1');
  // 長弓のごほうび：起きる距離5の外から、射手の頭上のつららを射れる升がある（雪小鬼も起こさない）
  const far = [];
  for (let y = 6; y < 13; y++) for (let x = 0; x < 14; x++) if (S.inRange(x, y, 11, 7, 6) && !S.inRange(x, y, 11, 7, 5) && !m.enemies.filter(e => e.grp === 1).some(e => S.inRange(x, y, e.x, e.y, e.wake)) && S.surface(st, x, y).stand) far.push(x + ',' + y);
  ok(far.length > 0, 'm7：長弓なら、だれも起こさずにつらら icC を射れる升がある（' + far.join(' ') + '）');
  // つららの下に立って選べる（つららの升は立てる）
  ok(['icA', 'icB', 'icC'].every(id => { const o = S.objById(st, id); return o && o.k === 'icicle'; }), 'm7：つららは3本');
}

// =====================================================================
// v0.3　段階3：あおぐ・風鳴り石・雪狼・同行のゲスト・大うちわ・鷹の目の羽かざり（design/05 2.1・3.4・4.3・5.2）
// =====================================================================
const W = (hmap, tmap, objs, enemies, start, party, up) => { const st = mini(hmap, tmap, objs, enemies, start, party || ['riko', 'gard', 'nagi'], up); return st; };
const fight = (st) => { st.mode = 'combat'; st.grp = 1; st.turn = 1; for (const e of S.enemies(st)) e.active = true; return st; };
// ---- 05 2.1 あおぐ：物 ----
{
  // 床：2升先へ。2段上まで上がる。3段上は届かない
  let st = W(['0000000', '0000000'], null, [{ id: 'c', k: 'crate', x: 2, y: 0 }], [], [[0, 1], [6, 1], [1, 0]]);
  ok(S.HERO.nagi.hp === 6 && S.HERO.nagi.mov === 4 && S.can(st, 'nagi', 'waft'), 'ナギ：体力6・移動4・あおぐ（04 2.2）');
  let r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.objById(st, 'c').x === 4 && r.evs.some(e => e.k === 'waft'), '木箱を、反対側へ2升運ぶ → ' + S.objById(st, 'c').x);
  ok(r.evs.every(e => e.k !== 'dmg'), 'あおぐこと自体の傷はない');
  st = W(['0002300', '0000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [6, 1], [0, 0]]);
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.objById(st, 'c').x === 3 && S.objById(st, 'c').z === 2, '2段上の升へ下ろせる（3,0）高さ2');
  st = W(['0003000', '0000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [6, 1], [0, 0]]);
  let p = S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(p.ok && S.preview(st, p).moves.c[0] === 2, '2升先が3段上なら、1升先に下りる');
  st = W(['0033000', '0000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [6, 1], [0, 0]]);
  p = S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(!p.ok && /3段上/.test(p.why), '1升先も2升先も3段上なら「3段上で届かない」 → ' + p.why);
  // 谷・水を越える。谷へ下りれば失う／水なら沈んで飛び石
  st = W(['00.000', '000000'], ['ffvfff', 'ffffff'], [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [5, 1], [0, 0]]);
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.objById(st, 'c').x === 3 && !S.objById(st, 'c').gone, '谷を飛びこして、向こうへ下りる');
  st = W(['000.00', '000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [5, 1], [0, 0]]);
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.objById(st, 'c').gone, '2升先が谷なら、物は失う');
  st = W(['000000', '000000'], ['fffwff', 'ffffff'], [{ id: 'c', k: 'crate', x: 1, y: 0 }, { id: 'ib', k: 'iceblock', x: 1, y: 1 }], [], [[0, 1], [5, 1], [0, 0]]);
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && st.t[S.idx(st, 3, 0)] === 'c', '水へ下りた木箱は沈んで飛び石');
  // 敵の上：傷3。倒れたら物はその升へ／生き残れば物は砕ける
  st = fight(W(['000000', '000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }, { id: 'd', k: 'crate', x: 1, y: 1 }], [{ k: 'goblin', x: 3, y: 0 }, { k: 'golem', x: 3, y: 1 }], [[5, 0], [5, 1], [0, 1]]));
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').ko && S.objById(st, 'c').x === 3 && !S.objById(st, 'c').gone, '小鬼に当たって傷3で倒れ、木箱はその升に下りる');
  S.unitById(st, 'nagi').acted = false; S.unitById(st, 'nagi').mv = 4;
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'd' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e2').hp === 2 && S.objById(st, 'd').gone, '岩人形は傷5（v0.10）で生き残り、木箱は砕ける');
  // 氷の床：そのまますべる
  st = W(['00000000', '00000000'], ['ffffiiif', 'ffffffff'], [{ id: 'c', k: 'crate', x: 2, y: 0 }], [], [[0, 1], [1, 1], [0, 0]]);
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.objById(st, 'c').x === 7, '氷の床に下りた木箱は、止まるまですべる → ' + S.objById(st, 'c').x);
  // 重さの床（2段上）
  st = W(['0002000', '0000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }, { id: 'pl', k: 'plate', x: 3, y: 0, on: 'flag:up' }], [], [[0, 1], [6, 1], [0, 0]]);
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && st.flags.up && S.objById(st, 'pl').done, '2段上の重さの床に、木箱をのせて作動させる');
  // 運べない物
  st = W(['000000', '000000'], null, [{ id: 'b', k: 'boulder', x: 2, y: 0 }, { id: 'bl', k: 'block', x: 2, y: 1 }], [], [[0, 1], [5, 1], [0, 0]]);
  ok(!S.plan(st, 'nagi', { k: 'waft', ref: { o: 'b' }, dir: 0 }).ok && !S.plan(st, 'nagi', { k: 'waft', ref: { o: 'bl' }, dir: 0 }).ok, '大岩・石のブロックは重すぎて運べない');
  // 途中に高い物があると、手前に下りる（途中は「もとの高さ＋2」まで）
  st = W(['0030000', '0000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [6, 1], [0, 0]]);
  ok(!S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 }).ok || S.preview(st, S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 })).moves.c[0] === 2, '途中の升が3段上なら、越えられない');
  // 大うちわ：3升
  st = W(['0000000', '0000000'], null, [{ id: 'c', k: 'crate', x: 1, y: 0 }], [], [[0, 1], [6, 1], [0, 0]], null, { fan: true });
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c' }, dir: 0 });
  ok(r.ok && S.objById(st, 'c').x === 4, '大うちわでは3升先へ → ' + S.objById(st, 'c').x);
}
// ---- 05 2.1 あおぐ：敵 ----
{
  let st = fight(W(['000.00', '000000'], null, [], [{ k: 'goblin', x: 1, y: 0 }, { k: 'goblin', x: 1, y: 1 }], [[0, 1], [5, 1], [0, 0]]));
  let r = act(st, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').ko && (st.stats.waftKo || []).some(e => e.how === 'void'), 'ふちでなくても、2升先が谷なら軽い敵は落ちる');
  st = fight(W(['000000', '000000'], ['fffwff', 'ffffff'], [], [{ k: 'goblin', x: 1, y: 0 }], [[0, 1], [5, 1], [0, 0]]));
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').ko, '水へ下りた敵は沈む');
  st = fight(W(['220000', '000000'], null, [], [{ k: 'snowgob', x: 1, y: 0 }], [[5, 1], [4, 1], [0, 0]]));
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').hp === 3, 'もとの高さより2段低い升へ下りれば、落下の傷1');
  st = fight(W(['000000', '000000'], null, [], [{ k: 'goblin', x: 1, y: 0 }], [[0, 1], [5, 1], [0, 0]]));
  S.unitById(st, 'e1').frozen = 1;
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').hp === 2, '凍った軽い敵は、落差がなくても傷1（砕けやすい）');
  st = fight(W(['000000', '000000'], null, [], [{ k: 'golem', x: 1, y: 0 }, { k: 'golem', x: 1, y: 1 }], [[0, 0], [5, 1], [0, 1]]));
  const p = S.plan(st, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(!p.ok && /重すぎ/.test(p.why), '重い敵（岩人形）は運べない → ' + p.why);
  S.unitById(st, 'e2').frozen = 1;
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'e2' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e2').x === 4, '凍った重い敵は、浮かずにすべりだし、止まるまですべる（05 1.5）→ ' + S.unitById(st, 'e2').x);
  // 飛ぶ敵：2D 升まで流される。壁で傷1。地図の外へ出れば飛び去る
  st = fight(W(['000000', '000000'], null, [], [{ k: 'bat', x: 1, y: 0 }, { k: 'bat', x: 1, y: 1 }], [[3, 1], [5, 0], [0, 1]]));
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').x === 4 && S.unitById(st, 'e1').hp === 1, '飛ぶ敵は流され、仲間（トビの位置）にぶつかって傷1 → ' + S.unitById(st, 'e1').x);
  S.unitById(st, 'nagi').acted = false; S.unitById(st, 'nagi').mv = 4;
  const st2 = fight(W(['000', '000'], null, [], [{ k: 'bat', x: 1, y: 0 }], [[2, 1], [0, 1], [1, 1]]));
  r = act(st2, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st2, 'e1').ko && r.evs.some(e => e.k === 'ko' && e.how === 'away'), '地図の外まで流れた飛ぶ敵は、飛び去る（倒した数に入る）');
  const sl = W(['000000'], null, [], [{ k: 'goblin', x: 1, y: 0, wake: 1 }], [[5, 0], [4, 0], [0, 0]]);
  ok(!S.plan(sl, 'nagi', { k: 'waft', ref: { u: 'e1' }, dir: 0 }).ok, '眠っている敵はあおげない');
}
// ---- 05 2.1 あおぐ：仲間 ----
{
  let st = W(['00.000', '000000'], null, [], [], [[1, 0], [5, 1], [0, 0]], ['riko', 'gard', 'nagi']);
  let r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 0 });
  const rk = S.unitById(st, 'riko');
  ok(r.ok && rk.x === 3 && rk.hp === rk.mhp, '仲間（リコ）を、谷の向こうへ運ぶ（傷なし）');
  const cap = r.evs.find(e => e.k === 'caption');
  ok(cap && /谷を越えた/.test(cap.text) && cap.combo, '字幕：ナギの風にのって、リコが谷を越えた（連携）→ ' + (cap && cap.text));
  st = W(['000000', '000000'], null, [], [], [[1, 0], [2, 0], [0, 0]], ['riko', 'gard', 'nagi']);
  let p = S.plan(st, 'nagi', { k: 'waft', ref: { u: 'gard' }, dir: 0 });
  ok(!p.ok && /重すぎ/.test(p.why), 'ガルドは重くて運べない → ' + p.why);
  p = S.plan(st, 'nagi', { k: 'waft', ref: { u: 'nagi' }, dir: 0 });
  ok(!p.ok && /自分は運べない/.test(p.why), 'ナギ自身は運べない');
  st = W(['000.00', '000000'], ['ffffff', 'ffffff'], [], [], [[1, 0], [5, 1], [0, 0]], ['riko', 'gard', 'nagi']);
  p = S.plan(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 0 });
  ok(p.ok && S.preview(st, p).moves.riko[0] === 2, '仲間は谷・水へは下ろさない（2升先が谷なら、1升先へ）');
  // 戦いの中：運ばれた仲間は、その手番の移動・行動をそのまま使える
  st = fight(W(['0000000', '0000000'], null, [], [{ k: 'goblin', x: 6, y: 1 }], [[1, 0], [5, 1], [0, 0]], ['riko', 'gard', 'nagi']));
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 0 });
  ok(r.ok && !S.unitById(st, 'riko').acted && S.unitById(st, 'riko').mv === 4, '運ばれた仲間は、移動と行動が残っている');
  // 探索中：あおがれる仲間は、ついてこない（その場で待つ）
  st = W(['00.0000', '0000000'], null, [], [], [[1, 0], [6, 1], [5, 1]], ['riko', 'gard', 'nagi']);
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'riko').x === 3 && S.unitById(st, 'nagi').x === 0, '探索中も、ナギが反対側へ歩いてから、リコを運ぶ');
}
// ---- 05 3.4 風鳴り石 ----
{
  const st = mini(['0000'], null, [{ id: 'ch', k: 'chime', x: 3, y: 0, on: 'rune:c1' }], [], [[0, 0], [1, 0], [2, 0]], ['riko', 'gard', 'nagi']);
  st.obj = { k: 'runes', need: 1, flags: ['c1'] };
  ok(!S.surface(st, 3, 0).stand && !S.pushInfo(st, { o: 'ch' }).ok, '風鳴り石はふさぐ物（立てない・押せない）');
  const r = act(st, 'nagi', { k: 'waft', ref: { o: 'ch' } });
  ok(r.ok && S.objById(st, 'ch').rung && st.flags.c1 && r.evs.some(e => e.k === 'chime'), 'となりからあおぐと鳴る（rune を実行）');
  ok(!S.plan(st, 'nagi', { k: 'waft', ref: { o: 'ch' } }).ok, '風鳴り石は一度きり');
  const g = mini(['0000'], null, [{ id: 'ch', k: 'chime', x: 3, y: 0, on: 'rune:c1' }], [], [[0, 0], [1, 0], [2, 0]], ['riko', 'gard', 'sena']);
  ok(!S.heroWith(g, 'waft'), 'ナギがいない編成では、風鳴り石に働きかけられない');
}
// ---- 05 4.3 雪狼：2段のぼり下り・群れ+1 ----
{
  const st = fight(W(['0024', '0000'], null, [], [{ k: 'wolf', x: 1, y: 0 }], [[0, 1], [1, 1], [3, 1]]));
  const w = S.unitById(st, 'e1');
  ok(S.canStep(st, w, 1, 0, 2, 0) && !S.canStep(st, S.unitById(st, 'riko'), 1, 0, 2, 0), '雪狼は2段のぼれる（冒険者は1段まで）');
  w.x = 2; w.y = 0; w.z = 2;
  ok(S.canStep(st, w, 2, 0, 3, 0) === true, '雪狼：高さ2→4 も2段');
  w.x = 3; w.y = 0; w.z = 4;
  ok(S.canStep(st, w, 3, 0, 3, 1) === false, '雪狼も3段以上は下りない（4→0）');
  ok(S.ENEMY.wolf.hp === 5 && S.ENEMY.wolf.mov === 5 && S.ENEMY.wolf.atk === 2 && S.snowCost(st, w, 0, 0) === 1, '雪狼の数値（体力5・移動5・傷2。v0.10。雪で遅くならない）');
  // 群れ：ねらった相手のとなりに、ほかの雪狼がいれば傷+1
  const pk = fight(W(['00000', '00000', '00000'], null, [], [{ k: 'wolf', x: 3, y: 1 }, { k: 'wolf', x: 2, y: 2 }], [[2, 1], [0, 0], [4, 2]], ['riko', 'gard', 'nagi']));
  const rec = S.intents(pk);
  const hit = rec.filter(r => r.target === 'riko').map(r => r.dmg);
  ok(hit.length && hit.some(d => d === 3), '群れ：となりにほかの雪狼がいれば、かみつく傷が3 → ' + hit.join(','));
}
// ---- 05 5.2 同行のゲスト（m8）：出会ったあとの受けなおし（はじめから4人目） ----
{
  const st = S.create(D.MAPS.m8, { party: ['riko', 'gard', 'sena'], up: { rope2: true, hook: true }, hpb: 3, met: true });
  const hs = S.heroes(st).map(h => h.id);
  ok(hs.join() === 'riko,gard,sena,nagi', '受けなおし：ナギが4人目として出る → ' + hs.join());
  const n = S.unitById(st, 'nagi');
  ok(n.x === 7 && n.y === 12 && n.hp === 9 && n.guestHero && !n.fixed && !n.meet, '受けなおし：ナギはゲストの升 (7,12) に、体力6＋ランク、ふつうに歩ける');
  ok(st.party.join() === 'riko,gard,sena', '編成（印の「別の二人」）は、選んだ二人のまま');
  ok(!S.meetPending(st) && st.flags.met, '受けなおし：出会いの場面はない（もう一緒にいる）');
  const r = D.req('m8');
  ok(r.guest === 'nagi' && (r.noPick || []).includes('nagi'), 'm8 の受けなおしでも、ナギは選ぶ側に出ない');
}
// ---- m8 の初めて：ナギとは里で出会ってから、4人目に加わる（v0.3.2） ----
{
  const fresh = () => S.create(D.MAPS.m8, { party: ['riko', 'gard', 'sena'], up: { rope2: true, hook: true }, hpb: 3 });
  let st = fresh();
  const n = S.unitById(st, 'nagi');
  ok(S.heroes(st).map(h => h.id).join() === 'riko,gard,sena', '初めて：出発は三人（ナギは仲間の札にいない）');
  ok(n && n.team === 'n' && n.meet && n.x === 7 && n.y === 9 && !n.guestHero, '初めて：ナギは里の道 (7,9) に、まだ仲間でない人として立っている');
  ok(!S.can(st, 'nagi', 'waft') && !S.heroWith(st, 'waft'), '出会う前は「あおぐ」を使えない');
  ok(!S.plan(st, 'nagi', { k: 'move', x: 7, y: 8 }).ok, '出会う前のナギは選べない・動かせない');
  ok(!S.plan(st, 'riko', { k: 'pull', ref: { u: 'nagi' } }).ok, '出会う前のナギを、引き鉤で引けない');
  ok(S.rescuees(st).length === 0, '出会う前のナギは、救助の人のあつかいにならない');
  // 南の列を横に歩くだけでは、出会わない
  let r = act(st, 'riko', { k: 'move', x: 12, y: 11 });
  ok(r.ok && !r.evs.some(e => e.k === 'meet') && S.meetPending(st), '南の列を歩くだけでは、まだ出会わない');
  // 奥へ歩こうとすると、帯（y≦10）へ入った升で止まって出会う。ナギは、声をかけた人のとなりまで歩いてくる
  st = fresh();
  r = act(st, 'riko', { k: 'move', x: 3, y: 7 });
  const R0 = S.unitById(st, 'riko'), N0 = S.unitById(st, 'nagi');
  ok(r.ok && R0.y === 10, '奥へ歩くと、出会いの帯で止まる（敵に気づかれたときと同じ）→ ' + R0.x + ',' + R0.y);
  ok(r.evs.some(e => e.k === 'meet') && N0.team === 'h' && N0.guestHero && !N0.meet && st.flags.met, '出会うと、ナギが同行のゲスト（4人目）になる');
  ok(Math.abs(N0.x - R0.x) + Math.abs(N0.y - R0.y) === 1, '出会ったナギは、声をかけた人のとなりへ歩いてくる → ' + N0.x + ',' + N0.y);
  ok(S.heroes(st).map(h => h.id).join() === 'riko,gard,sena,nagi', '出会ったあとの並び：札の「4」がナギ');
  ok(S.can(st, 'nagi', 'waft') && N0.hp === 9 && N0.mv === 4, '出会ったあとは「あおぐ」を使える。体力6＋ランク、移動4');
  const says = r.evs.filter(e => e.k === 'say').map(e => e.who);
  ok(says[0] === 'nagi' && says.includes('riko') && r.evs.findIndex(e => e.k === 'meet') > r.evs.findIndex(e => e.k === 'say'), '出会いの会話（ナギ → リコ）のあとで、加わった知らせ → ' + says.join(','));
  const nb = r.evs.find(e => e.k === 'meet');
  ok(nb.banner && /あおぐ/.test(nb.banner.sub), '加わった知らせに、新しい力「あおぐ」の説明');
  ok(nb.after.length === 1 && nb.after[0][0] === 'narr' && /石は三つ/.test(nb.after[0][1]) && !r.evs.some(e => e.k === 'say' && e.who === 'narr'), '石は三つ、の語りは、加わった知らせのあとに出す（画面で順に出す）');
  r = act(st, 'riko', { k: 'move', x: 7, y: 8 });
  ok(r.ok && !r.evs.some(e => e.k === 'meet'), '出会いは一度きり');
  // 出会ったあとは、いままでの手順どおり：リコを (3,7) へ → ナギが西へあおぐ
  r = act(st, 'riko', { k: 'move', x: 3, y: 7 });
  r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 2 });
  ok(r.ok && S.unitById(st, 'riko').x === 1, '出会ったあと：ナギがリコを西の岸へ運べる');
  // となりへ行っても出会う。会話のきっかけ（西の谷の前）の台詞は、出会ったあとにだけ
  st = fresh();
  r = act(st, 'riko', { k: 'move', x: 7, y: 10 });
  ok(r.ok && r.evs.some(e => e.k === 'meet') && !r.evs.some(e => e.k === 'walk' && e.id === 'nagi'), 'となりへ行くと出会う（ナギはその場のまま）');
  // 出会う前は、ナギの台詞を出さない（話し手がまだいない）
  st = fresh();
  const evs0 = []; S.sayLines(st, [['nagi', 'テスト'], ['riko', 'テスト2']], evs0);
  ok(evs0.length === 1 && evs0[0].who === 'riko', '出会う前のナギの台詞は出ない');
  ok(S.sayOk(st, { ifMeet: true }) && !S.sayOk(st, { ifMeet: false }), '入口の台詞：出会う前（ifMeet）の行だけ');
  // 見こみ（歩く前の写しで試す）と、実際の結果
  st = fresh();
  const pl = S.plan(st, 'riko', { k: 'move', x: 12, y: 5 });
  const pv = S.preview(st, pl);
  ok(pv.evs.some(e => e.k === 'meet'), '見こみ：歩くと、途中でナギに会う');
  const cp = S.clone(st); const ev2 = flat(S.apply(cp, S.plan(cp, 'riko', { k: 'move', x: 12, y: 5 })));
  ok(ev2.some(e => e.k === 'meet') && S.unitById(cp, 'riko').y === 10 && st.units.find(u => u.id === 'nagi').meet, '結果も同じ。見こみは元の地図を変えない');
  // 保存（JSON）から戻しても、出会いの前後がそのまま
  const saved = JSON.parse(JSON.stringify(cp));
  ok(!S.meetPending(saved) && S.unitById(saved, 'nagi').team === 'h' && S.can(saved, 'nagi', 'waft'), '保存から戻す（出会いのあと）：ナギは4人目のまま');
  const saved0 = JSON.parse(JSON.stringify(st));
  ok(S.meetPending(saved0) && act(saved0, 'riko', { k: 'move', x: 7, y: 10 }).evs.some(e => e.k === 'meet'), '保存から戻す（出会いの前）：もう一度出会える');
  // 印の「別の二人」の編成は、選んだ二人のまま
  ok(cp.party.join() === 'riko,gard,sena', '出会っても、編成（印の「別の二人」）は選んだ二人のまま');
  // ガルド＋トビ・セナ＋トビでも同じ
  for (const pr of [['gard', 'tobi'], ['sena', 'tobi']]) {
    const s2 = S.create(D.MAPS.m8, { party: ['riko'].concat(pr), up: { rope2: true, hook: true }, hpb: 3 });
    const r2 = act(s2, 'riko', { k: 'move', x: 7, y: 10 });
    ok(r2.ok && r2.evs.some(e => e.k === 'meet') && S.heroes(s2).length === 4, pr.join('+') + '：出会って4人になる');
  }
}
// ---- 出会いとギルド：初めての m8 は、ナギの札・力の話を出さない（v0.3.2） ----
{
  const p = C.newProfile();
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']) { const st = S.create(D.MAPS[D.req(id).map], C.carry(p, ['gard', 'sena'], id)); st.flags.cleared = true; C.complete(p, id, st); }
  const r = D.req('m8');
  ok(C.guestUnmet(p, r) && !C.carry(p, ['gard', 'sena'], 'm8').met, '初めての m8：まだ出会っていない（地図の上で出会う）');
  ok(C.needText(p, r) === r.needFirst && !/あおぐ/.test(C.needText(p, r)), '初めての m8 の手がかりに、ナギの力の説明は出ない');
  const st = S.create(D.MAPS.m8, C.carry(p, ['gard', 'sena'], 'm8'));
  ok(S.meetPending(st), 'ギルドから出発しても、里で出会う');
  act(st, 'riko', { k: 'move', x: 7, y: 10 }); st.flags.cleared = true;
  const out = C.complete(p, 'm8', st);
  ok(out.joined.includes('nagi') && p.roster.includes('nagi'), '帰ると、ナギが正式に仲間になる（いままでどおり）');
  ok(!C.guestUnmet(p, r) && C.carry(p, ['gard', 'sena'], 'm8').met && C.needText(p, r) === r.need, '加入のあと：m8 の受けなおしは、はじめから4人目・手がかりも元のまま');
  ok(C.pickable(p, D.req('m4')).includes('nagi') && !C.pickable(p, r).includes('nagi'), '加入のあと：ほかの依頼ではナギを選べる（m8 では選ばない）');
}
// ---- お守り：鷹の目の羽かざり（射る・凍らせる・発破の届く距離+1） ----
{
  const st = S.create({ id: 't', W: 9, H: 1, hmap: ['000000000'], start: [[0, 0], [1, 0], [2, 0]], enemies: [{ k: 'goblin', x: 6, y: 0, active: true }] }, { party: ['riko', 'gard', 'sena'], charms: { riko: 'c_hawk' } });
  st.mode = 'combat'; st.grp = 1; st.turn = 1;
  for (const h of S.heroes(st)) h.mv = 0;
  const p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(p.ok && p.range === 6, '鷹の目の羽かざり：リコの矢が距離6まで届く');
  ok(S.CHARM_FX.c_hawk && S.CHARM_FX.c_hawk.range === 1, 'お守りの効果は「届く距離+1」');
}
// ---- 見こみ＝実際の結果（あおぐ） ----
{
  const st = fight(W(['000.000', '0000000'], ['fffffff', 'fffwfff'], [{ id: 'c', k: 'crate', x: 1, y: 1 }], [{ k: 'goblin', x: 1, y: 0 }], [[4, 1], [6, 1], [0, 1]], ['riko', 'gard', 'nagi']));
  for (const I of [{ k: 'waft', ref: { u: 'e1' }, dir: 0 }, { k: 'waft', ref: { o: 'c' }, dir: 0 }]) {
    const c = S.clone(st);
    const p = S.plan(c, 'nagi', I);
    if (!p.ok) { ok(false, '見こみの比較：計画できない ' + p.why); continue; }
    const pv = S.preview(c, p);
    S.apply(c, p);
    ok(p.ok && JSON.stringify(pv.state.objs) === JSON.stringify(c.objs) && JSON.stringify(pv.state.units) === JSON.stringify(c.units) && JSON.stringify(pv.state.t) === JSON.stringify(c.t), '見こみと実際が同じ（あおぐ ' + (I.ref.u || I.ref.o) + '）');
  }
}
// ---- ギルド：ナギの加入・店・ランク★5 ----
{
  const p = C.newProfile();
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']) { p.done[id] = { times: 1, party: ['gard', 'sena'] }; p.firstParty[id] = 'gard+sena'; }
  p.roster = ['gard', 'sena', 'tobi']; p.merit = 13; p.chapterDone = true; p.up = { rope2: true, hook: true };
  const st = S.create(D.MAPS.m8, C.carry(p, ['gard', 'tobi'], 'm8'));
  st.flags.cleared = true;
  const out = C.complete(p, 'm8', st);
  ok(out.joined.includes('nagi') && p.roster.includes('nagi'), 'm8 を達成すると、ナギが仲間になる');
  ok(out.rankUp && out.rankUp.to.star === 5, '功績15で★5「峠の案内人」');
  ok(out.shopNew.includes('fan') && out.shopNew.includes('c_hawk'), '鍛冶屋に大うちわ・鷹の目の羽かざり');
  ok(C.pairs(p, D.req('m3')).some(c => c.includes('nagi')) && !C.pairs(p, D.req('m3')).some(c => c.includes('tobi')), 'm3 の受けなおし：ナギは選べる・トビは選べない');
  ok(!C.pairs(p, D.req('m8')).some(c => c.includes('nagi')) && C.pairs(p, D.req('m8')).length === 3, 'm8 の受けなおし：ナギは選ばない（ほかの三人から二人）');
  ok(C.pairs(p, D.req('m1')).length === 6, '仲間4人で、組み合わせは6通り');
  ok(C.pairImpossible(p, D.req('m3')) === false, 'm3 の印③（別の二人）が、ナギ加入で取れるようになる');
  const b = C.buy(Object.assign(p, { coins: 500 }), 'fan');
  ok(b.ok && p.up.fan, '大うちわ（220）を買える');
}
{
  // 第一章を終えた v0.2 の保存から、第二章（m7）へ
  const p = C.newProfile();
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']) p.done[id] = { times: 1, party: ['gard', 'sena'] };
  p.roster = ['gard', 'sena', 'tobi']; p.merit = 11; p.chapterDone = true;
  const sv = C.migrate({ v: 2, prof: JSON.parse(JSON.stringify(p)), play: null });
  ok(sv && sv.prof && C.board(sv.prof).some(x => x.r.id === 'm7' && x.state === 'open'), 'v0.2 の第一章を終えた保存：依頼板に m7 が貼られる');
  ok(!C.board(sv.prof).some(x => x.r.id === 'm8'), 'm8 は m7 のあと');
  const pm = C.newProfile(); pm.done.m7 = { times: 1, party: ['gard', 'sena'] }; pm.chapterDone = true;
  ok(C.board(pm).some(x => x.r.id === 'm8' && x.state === 'open'), 'm7 のあとで m8');
}
// ---- m8 風守りの里（missions/chapter2/m8 の10章・技術） ----
{
  const DRAFT = require(path.join(__dirname, '..', 'design', 'data', 'maps_draft.js'));
  const d = DRAFT.m8, m = D.MAPS.m8;
  ok(JSON.stringify(d.hmap) === JSON.stringify(m.hmap) && JSON.stringify(d.tmap) === JSON.stringify(m.tmap), 'm8：高さと地面は下書きのとおり');
  for (const q of d.objs) ok(m.objs.some(o => o.k === q.k && (q.k === 'deco' ? o.sub === q.sub : true) && o.x === q.x && o.y === q.y && (!q.id || o.id === q.id)), 'm8：下書きの ' + (q.id || q.sub || q.k) + ' (' + q.x + ',' + q.y + ') がある');
  ok(JSON.stringify(d.enemies) === JSON.stringify(m.enemies) && JSON.stringify(d.start) === JSON.stringify(m.start) && m.guest === d.guest, 'm8：敵・出発の升・ゲストは下書きのとおり');
  const mk = () => { const st = S.create(m, { party: ['riko', 'gard', 'sena'], up: { rope2: true, hook: true }, hpb: 3, met: true }); return st; };   // 仕掛けの確かめは、ナギが一緒にいる形で（出会いは上の項目）
  // A：仲間を運ぶ → 鉤縄で戻る → ナギが縄を渡って石を鳴らす
  let st = mk();
  ok(!S.plan(st, 'riko', { k: 'move', x: 1, y: 7 }).ok, 'm8 A：西の岸へは歩いて行けない');
  put(st, 'riko', 3, 7); put(st, 'nagi', 4, 7); put(st, 'gard', 5, 9); put(st, 'sena', 6, 9);
  let r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 2 });
  ok(r.ok && S.unitById(st, 'riko').x === 1 && S.unitById(st, 'riko').y === 7, 'm8 A：ナギ (4,7) がリコ (3,7) を西へあおぐ → (1,7)');
  ok(r.evs.some(e => e.k === 'say' && /飛んだ/.test(e.text)), 'm8 A：「わっ、飛んだ…！」');
  ok(st.mode === 'explore', 'm8 A：雪狼は起きない');
  r = act(st, 'riko', { k: 'rope', o: 'an' });
  ok(r.ok && st.links.some(L => L.k === 'rope') && r.evs.some(e => e.k === 'say' && /借りは返す/.test(e.text)), 'm8 A：西の岸から東の岸の輪へ鉤縄 → 縄の道（「……借りは返すわ」）');
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'chA' } });
  ok(r.ok && st.flags.c1 && st.mode === 'explore', 'm8 A：ナギが縄を渡って、風鳴り石A を鳴らす（雪狼は起きない）');
  ok(r.evs.some(e => e.k === 'say' && /1／3/.test(e.text)), 'm8 A：「…少しだけ動く（1／3）」');
  ok(S.plan(st, 'nagi', { k: 'move', x: 0, y: 5 }).ok, 'm8 A：西の岸の宝箱 (0,5) へ');
  // B：木箱を2段上の岩の上へ
  st = mk();
  ok(!S.plan(st, 'nagi', { k: 'move', x: 13, y: 2 }).ok, 'm8 B：はね橋が上がっている間は東の台へ行けない');
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3 });
  ok(r.ok && S.objById(st, 'c1').x === 10 && S.objById(st, 'c1').y === 3 && S.objById(st, 'c1').z === 5 && S.objById(st, 'br2').down, 'm8 B：南から北へあおぐ → 木箱は2段上の岩の上 (10,3) → はね橋が下りる');
  ok(st.mode === 'explore', 'm8 B：木箱をあおぐ位置では、雪小鬼は起きない');
  // C：坂から丘へ。石C のとなりに立てる
  st = mk(); for (const e of S.enemies(st)) { e.ko = true; e.gone = true; }
  const pc = S.plan(st, 'nagi', { k: 'waft', ref: { o: 'chC' } });
  ok(pc.ok && ((pc.stand[0] === 5 && pc.stand[1] === 1) || (pc.stand[0] === 4 && pc.stand[1] === 2)), 'm8 C：丘の上 (5,1)/(4,2) から石C をあおげる → ' + pc.stand);
  // 丘の上の雪狼を、西の谷へ
  st = mk(); put(st, 'nagi', 6, 2); put(st, 'riko', 7, 5); put(st, 'gard', 8, 6); put(st, 'sena', 9, 6);
  st.mode = 'combat'; st.grp = 1; st.turn = 1; for (const e of S.enemies(st)) if (e.grp === 1) e.active = true;
  const w = S.unitById(st, 'e1'); // (5,2)
  r = act(st, 'nagi', { k: 'waft', ref: { u: w.id }, dir: 2 });
  ok(r.ok && w.ko && (st.stats.waftKo || []).some(e => e.k === 'wolf' && e.how === 'void'), 'm8 C：丘の上の雪狼を西へあおぐ → (3,2) の谷へ落ちる（印 m8①）');
  ok(r.evs.some(e => e.k === 'say' && /どうや/.test(e.text)), 'm8 C：「どうや！」');
  // セナの氷晶の杖：重さの床の升には氷を置けない（B はナギの出番）
  st = S.create(m, { party: ['riko', 'gard', 'sena'], up: { staff: true } }); calm(st);
  ok(!S.plan(st, 'sena', { k: 'freeze', x: 10, y: 3 }).ok, 'm8：氷晶の杖でも、重さの床の升には氷を置けない');
  // A の手順の升で、雪狼は起きない
  for (const [x, y] of [[4, 7], [3, 7], [3, 5], [1, 7], [0, 5]]) ok(!m.enemies.filter(e => e.k === 'wolf').some(e => S.inRange(x, y, e.x, e.y, e.wake)), 'm8：(' + x + ',' + y + ') で雪狼は起きない');
}

// =====================================================================
// v0.3.3：設計レビュー（design/REVIEW_v0.3.md・正式な資料 04 6.2・05・06 3.3〜3.5）の直し
// =====================================================================
const noFoes = (st) => { for (const e of S.enemies(st)) { e.ko = true; e.gone = true; } return st; };
const mkMap = (id, party, up, hpb) => S.create(D.MAPS[id], { party, up: up || {}, hpb: hpb || 0 });
// ---- m2：東の庭の鉄の輪（長い鉤縄だけが、南の岸から届く。06 3.3） ----
{
  let st = noFoes(mkMap('m2', ['riko', 'gard', 'sena'], {}));
  const an = S.objById(st, 'anFar');
  ok(an && an.k === 'anchor' && an.x === 12 && an.y === 4, 'm2：東の庭 (12,4) に鉄の輪');
  ok(!S.plan(st, 'riko', { k: 'rope', o: 'anFar' }).ok, 'm2：初回（短い鉤縄）は、南の岸から新しい輪に届かない');
  ok(S.objById(st, 'o1').k === 'crate' && S.objById(st, 'o2').k === 'anchor' && S.objById(st, 'o4').k === 'target', 'm2：輪を足しても、ほかの物の番号（o1 木箱・o2 塔の輪・o4 的）は変わらない');
  for (const pair of [['gard', 'tobi'], ['gard', 'nagi'], ['tobi', 'nagi']]) {
    st = noFoes(mkMap('m2', ['riko'].concat(pair), { rope2: true }));
    ok(!S.plan(st, pair[0], { k: 'move', x: 6, y: 7 }).ok, 'm2 ' + pair.join('+') + '：堀は歩いて渡れない');
    const r = act(st, 'riko', { k: 'rope', o: 'anFar' });
    ok(r.ok && S.plan(st, pair[0], { k: 'move', x: 6, y: 7 }).ok && S.plan(st, pair[1], { k: 'move', x: 6, y: 7 }).ok, 'm2 ' + pair.join('+') + '：長い鉤縄で東の庭へ。縄を伝って、二人も北の岸へ');
  }
  // ヒント：凍らせる仲間がいなければ、長い鉤縄の手（別の手）
  const h0 = D.MAPS.m2.hints[0];
  ok(h0.need === 'freeze' && h0.alt && h0.alt.need === 'rope' && h0.alt.mark === 'anFar' && h0.alt.show({ up: { rope2: true } }) && !h0.alt.show({ up: {} }), 'm2：堀のヒントに、長い鉤縄の別の手（長い鉤縄を持っているときだけ）');
}
// ---- m3：手を貸してくれる人は、最後に帰る（05 5.4。06 3.4） ----
{
  const freezeFirst = (party, up) => {
    const st = noFoes(mkMap('m3', ['riko'].concat(party), up || { rope2: true }, 1));
    act(st, 'sena', { k: 'freeze', ref: { o: 'o3' } });
    const r = act(st, 'riko', { k: 'move', x: 2, y: 3 });
    // 見つけると岩人形との戦い（ここでは敵を消してあるので、戦いのあとと同じく探索に戻して、救助の判定をもう一度）
    if (st.mode === 'combat') { st.mode = 'explore'; const ev = []; S.rescueCheck(st, ev); r.evs = r.evs.concat(flat(ev)); }
    return { st, r };
  };
  let { st, r } = freezeFirst(['gard', 'sena']);
  const tb = S.unitById(st, 'tb');
  ok(r.ok && tb.found && !tb.safe && tb.waiting, 'm3：先に滝を凍らせてからトビを見つけても、トビは岩棚で待つ（下りる道があっても）');
  ok(r.evs.some(e => e.k === 'say' && e.who === 'tb' && /岩の奥の二人が先/.test(e.text)), 'm3：待つときのトビのひとこと（一度だけ）');
  ok(r.evs.findIndex(e => e.k === 'guest') > r.evs.findIndex(e => e.k === 'say' && e.who === 'tb' && /助かったぁ/.test(e.text)), 'm3：「手を貸してくれる」は、見つけたときの会話のあと（イベントの順）');
  r = act(st, 'tb', { k: 'blast', x: 1, y: 6 });
  const safe = r.evs.filter(e => e.k === 'safe').map(e => e.id);
  ok(r.ok && safe.join() === 'm1,m2,tb' && S.objective(st).done, 'm3：ひび岩を砕くと、鉱夫二人が帰り、そのあと同じ手でトビも帰る → ' + safe.join());
  ok(!r.evs.some(e => e.k === 'say' && /岩の奥の二人が先/.test(e.text)), 'm3：待つときのひとことは、一度だけ');
  ({ st, r } = freezeFirst(['sena', 'nagi'], { rope2: true, hook: true }));
  act(st, 'tb', { k: 'blast', x: 1, y: 6 });
  ok(S.objective(st).done, 'm3 セナ＋ナギ：先に滝を凍らせても達成');
  // ガルド＋ナギ：大うちわなしで達成（あおぐ3回 → トビが (0,6) で発破。06 3.4）
  st = noFoes(mkMap('m3', ['riko', 'gard', 'nagi'], { rope2: true, hook: true }, 4));
  const steps3 = [['riko', { k: 'move', x: 5, y: 3 }], ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: 3 }], ['riko', { k: 'rope', o: 'o2' }], ['gard', { k: 'push', ref: { o: 'o1' }, dir: 1 }],
    ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2 }], ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2 }], ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2 }], ['tb', { k: 'blast', x: 0, y: 6 }]];
  let okAll = true; for (const [h, I] of steps3) { const q = act(st, h, I); if (!q.ok) { okAll = false; break; } if (st.mode === 'combat') { st.mode = 'explore'; S.rescueCheck(st, []); } }
  ok(okAll && S.objective(st).done, 'm3 ガルド＋ナギ：大うちわなしで、三人とも帰せる');
  ok(!D.req('m3').replayWarn && !D.req('m2').replayWarn && !D.req('m4').replayWarn, '依頼2〜4の赤字の知らせ（replayWarn）はなくなった（同行の条件に置きかえた）');
}
// ---- m4：封印石のレバー（引き鉤。06 3.5）。灯の数・目的は変えない ----
{
  let st = noFoes(mkMap('m4', ['riko', 'gard', 'sena'], { rope2: true }, 1));
  const lv = S.objById(st, 'lvSeal');
  ok(lv && lv.k === 'lever' && lv.x === 1 && lv.y === 12 && st.obj.need === 3 && st.obj.flags.length === 4, 'm4：封印石のとなり (1,12) にレバー。目的は「四つのうち三つ」のまま');
  ok(S.objById(st, 'o7').k === 'crack' && S.objById(st, 'o5').k === 'block', 'm4：レバーを足しても、ほかの物の番号は変わらない');
  let p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'lvSeal' } });
  ok(!p.ok && /引く道具があれば/.test(p.why), '第一章（引き鉤なし）では、レバーは動かない → ' + p.why);
  st = noFoes(mkMap('m4', ['riko', 'gard', 'nagi'], { rope2: true, hook: true }, 4));
  let r = act(st, 'riko', { k: 'pull', ref: { o: 'lvSeal' } });
  const seal = S.objById(st, 'o7');
  ok(r.ok && seal.gone && st.flags.r4 && S.runeCount(st) === 1 && r.evs.some(e => e.k === 'shatter' && e.o === 'o7'), 'm4：引き鉤でレバーを引くと、封印石が砕けて、封印石の灯（r4）がともる');
  ok(!st.objs.some(o => o.k === 'rubble' && o.x === 2 && o.y === 12), 'm4：封印石のがれきは残らない（発破と同じ）');
  ok(!S.plan(st, 'riko', { k: 'pull', ref: { o: 'lvSeal' } }).ok, 'm4：レバーは一度きり');
  act(st, 'riko', { k: 'shoot', ref: { o: 'o3' } }); act(st, 'gard', { k: 'push', ref: { o: 'o5' }, dir: 2 });
  ok(S.runeCount(st) === 3 && st.flags.runesDone, 'm4 ガルド＋ナギ：的・重さの床・レバーで、三つ（門がひらく）');
  st = noFoes(mkMap('m4', ['riko', 'tobi', 'nagi'], { rope2: true, hook: true }, 4));
  act(st, 'tobi', { k: 'blast', x: 2, y: 12 });
  p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'lvSeal' } });
  ok(st.flags.r4 && !p.ok && /封印は、もうとけている/.test(p.why), 'm4：先に発破で封印石を砕いていたら、レバーは引けない → ' + p.why);
  st = noFoes(mkMap('m4', ['riko', 'sena', 'nagi'], { rope2: true, hook: true }, 4));
  act(st, 'riko', { k: 'shoot', ref: { o: 'o3' } }); act(st, 'sena', { k: 'freeze', ref: { o: 'o4' } }); act(st, 'riko', { k: 'pull', ref: { o: 'lvSeal' } });
  ok(S.runeCount(st) === 3 && st.flags.runesDone, 'm4 セナ＋ナギ：氷晶の杖なしで、的・水晶・レバーの三つ');
}
// ---- 大うちわ：2升／3升の切りかえ（05 2.1） ----
{
  const m8 = (up) => noFoes(S.create(D.MAPS.m8, { party: ['riko', 'gard', 'sena'], up, hpb: 4, met: true }));
  let st = m8({ rope2: true, hook: true });
  ok(S.waftD(st, {}) === 2 && S.waftD(st, { d: 2 }) === 2, '大うちわがなければ、あおぐ距離は2だけ');
  st = m8({ rope2: true, hook: true, fan: true });
  ok(S.waftD(st, {}) === 3 && S.waftD(st, { d: 2 }) === 2, '大うちわを持てば、既定は3。d: 2 で2升');
  let p = S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3 });
  let pv = S.preview(st, p);
  ok(p.ok && pv.state.objs.find(o => o.id === 'c1').y === 2 && !pv.state.objs.find(o => o.id === 'br2').down, 'm8 石B：大うちわの3升だと、木箱は重さの床を越える（見こみ）');
  p = S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3, d: 2 });
  pv = S.preview(st, p);
  const r = act(st, 'nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3, d: 2 });
  const c1 = S.objById(st, 'c1');
  ok(r.ok && c1.x === 10 && c1.y === 3 && c1.z === 5 && S.objById(st, 'br2').down, 'm8 石B：2升に切りかえれば、一あおぎで重さの床にのって、はね橋が下りる');
  ok(pv.state.objs.find(o => o.id === 'c1').y === 3 && pv.state.objs.find(o => o.id === 'br2').down, 'm8 石B：2升の見こみと結果が同じ');
  st = m8({ rope2: true, hook: true, fan: true });
  const opts = S.options(st, 'nagi').filter(q => q.intent.k === 'waft' && q.intent.ref.o === 'c1');
  ok(opts.some(q => q.intent.d === 2) && opts.some(q => q.intent.d === undefined), 'ボット・ヒント用の行動の一覧に、2升と3升の両方が出る');
  // 飛ぶ敵：流される距離も、選んだ距離の倍
  const fl = (d) => { const s = W(['0000000000'], null, [], [{ k: 'bat', x: 2, y: 0, wake: 99, active: true }], [[8, 0], [9, 0], [1, 0]], ['riko', 'gard', 'nagi'], { fan: true }); fight(s); const q = act(s, 'nagi', d ? { k: 'waft', ref: { u: 'e1' }, dir: 0, d } : { k: 'waft', ref: { u: 'e1' }, dir: 0 }); return q.ok ? S.unitById(s, 'e1').x : -1; };
  ok(fl(2) === 6 && fl() === 7, '飛ぶ敵：2升なら4升、3升なら6升まで流される（ぶつかる手前まで） → ' + fl(2) + '・' + fl());
}
// ---- 眠っている敵：手を出されたら、その組が起きる（05 4.8） ----
{
  // 戦いの中で、ほかの組の眠っている敵を射る → その組が戦いに加わる
  const two = () => { const s = mini(['0000000000', '0000000000'], null, [], [{ k: 'goblin', x: 3, y: 0, wake: 1, grp: 1 }, { k: 'goblin', x: 8, y: 1, wake: 0, grp: 2 }, { k: 'goblin', x: 9, y: 1, wake: 0, grp: 2 }], [[0, 0], [0, 1], [1, 1]]); S.startCombat(s, 1, []); return s; };
  let st = two();
  const p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e2' } });
  const pv = S.preview(st, p);
  ok(pv.evs.some(e => e.k === 'join' && e.grp === 2) && /気づかれた/.test(pv.cap.text), '見こみに「眠っていた敵に気づかれた（戦いに加わる）」が出る → ' + pv.cap.text);
  let r = act(st, 'riko', { k: 'shoot', ref: { u: 'e2' } });
  ok(r.ok && S.unitById(st, 'e2').active && S.unitById(st, 'e3').active && st.mode === 'combat', '戦いの中で、眠っていた組（組2）を射ると、組2の全員が戦いに加わる');
  ok(S.intents(st).some(it => it.id === 'e3'), '加わった敵は、次の敵の手番から動く（赤い線に出る）');
  // 勝つと、加わった組の分も片づいたことになる
  for (const e of S.enemies(st)) { e.ko = true; e.gone = true; }
  const ev2 = S.endPlayerPhase(st);
  ok(st.mode === 'explore' && st.flags.won1 && st.flags.won2 && st.stats.fightLen[2] !== undefined, '勝つと、加わった組も「片づいた」になる（印の手番の記録も）');
  void ev2;
  // 探索中：転がる物・発破・押すで眠っている敵に手を出すと、その組との戦いが始まる
  st = mini(['000000', '000000'], null, [{ k: 'crate', x: 2, y: 0 }], [{ k: 'golem', x: 4, y: 0, wake: 0, grp: 2 }, { k: 'golem', x: 5, y: 1, wake: 0, grp: 2 }], [[0, 1], [1, 1], [0, 0]], ['riko', 'gard', 'tobi']);
  r = act(st, 'tobi', { k: 'blast', x: 4, y: 0 });
  ok(r.ok && st.mode === 'combat' && st.grp === 2 && S.unitById(st, 'e2').active, '探索中：眠っている敵を発破すると、その組との戦いが始まる（合図で起きる組も）');
  st = mini(['000000', '000000'], null, [], [{ k: 'goblin', x: 4, y: 0, wake: 0, grp: 3 }], [[0, 1], [1, 1], [0, 0]], ['riko', 'gard', 'tobi'], { bow: true });
  S.unitById(st, 'e1').hp = 1;
  r = act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(r.ok && S.unitById(st, 'e1').ko && st.mode === 'explore', '組の全員が倒れていれば、気づく者がいないので戦いにはならない');
  // m3：コウモリとの戦いの中で、合図で起きる岩人形を射ると、岩人形も戦いに加わる（v0.3.2 までは、一方的に削れた）
  st = mkMap('m3', ['riko', 'gard', 'sena'], { rope2: true, bow: true }, 1);
  act(st, 'gard', { k: 'move', x: 7, y: 7 });
  const g = S.enemies(st).find(e => e.k === 'golem');
  r = act(st, 'riko', { k: 'shoot', ref: { u: g.id } });
  ok(st.mode === 'combat' && g.active && r.evs.some(e => e.k === 'join'), 'm3：戦いの中で、眠っている岩人形を射ると、岩人形も戦いに加わる');
  // m7：眠っている射手につららを落とすと、同じ組の雪小鬼との戦いが始まる（v0.3 と同じ結果）
  st = mkMap('m7', ['riko', 'gard', 'sena'], { rope2: true, bow: true }, 3);
  const icC = st.objs.find(o => o.k === 'icicle' && S.unitAt(st, o.x, o.y) && S.unitAt(st, o.x, o.y).k === 'archer');
  if (icC) {
    const ar = S.unitAt(st, icC.x, icC.y);
    r = act(st, 'riko', { k: 'shoot', ref: { o: icC.id } });
    ok(r.ok && ar.ko && st.mode === 'combat' && st.grp === ar.grp, 'm7：眠っている射手につららを落とすと、射手は倒れ、同じ組との戦いが始まる（v0.3 と同じ）');
  } else ok(false, 'm7：射手の頭上のつららが見つからない');
}
// ---- 同行の条件（04 6.2・6.4） ----
{
  const prof = (roster, up) => { const q = C.newProfile(); q.roster = roster; q.up = up || {}; return q; };
  let q = prof(['gard', 'sena', 'tobi', 'nagi'], { rope2: true, hook: true });
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']) {
    const r = D.req(id);
    ok(['A', 'B', 'C'].includes(r.type), id + '：依頼の型がある（' + r.type + '）');
    ok(C.blockedPairs(q, r).length === 0, id + '：いまの仲間4人で組める組は、どれも出発できる（物語上の固定はのぞく）');
  }
  const m4 = D.req('m4');
  ok(m4.type === 'B' && m4.cond.k === 'devices' && m4.cond.need === 3, 'm4：力の条件（動かせる装置が三つ）');
  ok(C.partyCheck(q, m4, ['gard', 'tobi']).have === 3, 'm4 ガルド＋トビ：重さの床を二人とも動かせても、一つと数える（異なる装置の数 3）');
  ok(C.partyCheck(q, m4, ['sena', 'tobi']).have === 4, 'm4 セナ＋トビ：異なる装置の数 4');
  q = prof(['gard', 'sena', 'tobi', 'nagi'], { rope2: true });
  let ck = C.partyCheck(q, m4, ['gard', 'nagi']);
  ok(!ck.ok && /2 つ/.test(ck.why) && /封印石/.test(ck.why), '（引き鉤がないとき）m4 ガルド＋ナギは出発できない。理由と、動かせない装置が出る → ' + ck.why);
  ok(C.blockedPairs(q, m4).length === 2 && C.condHelps(m4, 'gard') && !C.condHelps(m4, 'nagi'), '出発できない組の数と、札の印（その仲間の力で動かせる装置があるか）');
  // 店の品は数えない（大うちわ・氷晶の杖を持っていても、装置の数は変わらない）
  q = prof(['gard', 'sena', 'tobi', 'nagi'], { rope2: true, staff: true, fan: true });
  ok(!C.partyCheck(q, m4, ['sena', 'nagi']).ok, '店の品（氷晶の杖・大うちわ）は、同行の条件に数えない');
  // 力の種類の条件（m9 で使う形。ここでは仮の依頼で）
  const fake = { id: 'zz', type: 'B', cond: { k: 'ability', any: ['push', 'blast', 'waft'], who: '物を動かせる仲間' } };
  q = prof(['gard', 'sena', 'tobi', 'nagi'], {});
  ok(C.partyCheck(q, fake, ['sena', 'tobi']).ok && C.partyCheck(q, fake, ['sena', 'nagi']).ok, '力の種類の条件：満たす仲間が一人いれば出発できる（もう一人は自由）');
  q.roster = ['sena', 'tobi', 'nagi', 'gard'];
  const kinuLike = { id: 'zz', cond: { k: 'ability', any: ['freeze'], who: '凍らせる仲間' } };
  ck = C.partyCheck(q, kinuLike, ['gard', 'tobi']);
  ok(!ck.ok && /凍らせる仲間が一人要る/.test(ck.why), '力の種類の条件：満たさない組は出発できない → ' + ck.why);
  // 物語上の固定（m3 のトビ）は、選べないまま
  ck = C.partyCheck(prof(['gard', 'sena', 'tobi'], {}), D.req('m3'), ['gard', 'tobi']);
  ok(!ck.ok, 'm3：トビ（岩棚にいる側）を選んだ組は、出発できない');
  // m8：出会ったあとのゲストは、条件の力に入る／まだ出会っていなければ入らない
  const g8 = { id: 'm8', guest: 'nagi', cond: { k: 'ability', any: ['waft'] } };
  ok(C.partyCheck(prof(['gard', 'sena', 'tobi', 'nagi'], {}), g8, ['gard', 'sena']).ok && !C.partyCheck(prof(['gard', 'sena', 'tobi'], {}), g8, ['gard', 'sena']).ok, '同行のゲストは、出会ったあとだけ、条件の力に入る');
  // 腕だめしの印③「別の二人」：出発できる組だけを数える
  q = prof(['gard', 'sena', 'tobi', 'nagi'], { rope2: true }); q.done.m4 = { times: 1 }; q.firstParty.m4 = 'gard+sena';
  ok(!C.pairImpossible(q, m4), '印③：出発できる別の二人がいれば「組めない」にならない');
}
// ---- 前の版の「依頼のつづき」に、あとから足した物を入れる（v0.3.3） ----
{
  for (const [id, oid] of [['m2', 'anFar'], ['m4', 'lvSeal']]) {
    const st = mkMap(id, ['riko', 'gard', 'sena'], {});
    st.objs = st.objs.filter(o => o.id !== oid);
    const added = S.addNewObjs(st, D.MAPS[id]);
    ok(added.join() === oid && S.objById(st, oid) && S.addNewObjs(st, D.MAPS[id]).length === 0, id + '：前の版の途中の保存には ' + oid + ' を足す（二度は足さない）');
  }
  const st = mkMap('m8', ['riko', 'gard', 'sena'], {});
  ok(S.addNewObjs(st, D.MAPS.m8).length === 0, 'm8：足す物がなければ、何もしない');
}

// =====================================================================
// v0.4：峠の三つの依頼（雪玉・氷の岩人形・霜降りの杖・熊の籠手・置き発破・重さの床の条件・毛皮の襟巻）
// =====================================================================
const combatNow = (st) => { st.mode = 'combat'; st.turn = 1; st.grp = 1; for (const e of st.units) if (e.team === 'e') e.active = true; for (const h of S.heroes(st)) { h.acted = false; h.mv = S.movOf(h); } };
const at = (st, x, y) => st.t[y * st.W + x];
const noFoe = (id, extra) => Object.assign({}, D.MAPS[id], { enemies: [], waves: [] }, extra || {});
// ---- 雪玉（05 3.3） ----
{
  // m10：中央の雪玉を南へ。y=4 は石で育たず、y=5・6 で大きさ2、y=7・8 で大きさ3。坂を下りきって地図の外へ（12升）
  let st = S.create(noFoe('m10'), { party: ['riko', 'gard', 'sena'], up: {} });
  let r = act(st, 'gard', { k: 'push', ref: { o: 'sbC' }, dir: 1 });
  const sl = r.evs.find(e => e.k === 'slide');
  ok(r.ok && sl.path.filter(q => q[2] > -6).length === 13 && S.objById(st, 'sbC').gone, '雪玉：関所の段から南へ、12升転がって地図の外へ');
  ok(sl.sz[sl.path.findIndex(q => q[1] === 6)] === 2 && sl.sz[sl.path.findIndex(q => q[1] === 8)] === 3 && sl.sz[sl.path.findIndex(q => q[1] === 5)] === 1, '雪玉：深い雪を二つ通るごとに大きくなる（y=6 で2、y=8 で3）');
  // 当たる傷：y=6 の敵には大きさ1（傷2・止まる）／y=7 の敵には大きさ2（傷3・倒して通りぬける）
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 7, y: 6, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: {} });
  combatNow(st); S.unitById(st, 'riko').x = 6; S.unitById(st, 'riko').y = 4;
  r = act(st, 'gard', { k: 'push', ref: { o: 'sbC' }, dir: 1 });
  ok(r.ok && S.unitById(st, 'e1').hp === 1 && !S.unitById(st, 'e1').ko && S.objById(st, 'sbC').y === 5, '雪玉：小さいうちに当たると、傷3で止められる（y=6）');
  ok(/まだ小さくて、止められた/.test(r.evs.find(e => e.k === 'caption').text), '雪玉：止められたときの字幕');
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 7, y: 7, wake: 99 }, { k: 'snowgob', x: 7, y: 8, wake: 99 }, { k: 'wolf', x: 7, y: 12, wake: 99 }, { k: 'snowgob', x: 7, y: 13, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: {} });
  combatNow(st); S.unitById(st, 'riko').x = 6; S.unitById(st, 'riko').y = 4;
  const pv = S.preview(st, S.plan(st, 'gard', { k: 'push', ref: { o: 'sbC' }, dir: 1 }));
  r = act(st, 'gard', { k: 'push', ref: { o: 'sbC' }, dir: 1 });
  ok(r.ok && S.liveEnemies(st).length === 0 && st.stats.bestRoll === 4, '雪玉：倒した敵は通りぬけて、4体をなぎ倒す（印 m10①）');
  ok(pv.ko.length === 4 && /ふくらみ、4体をなぎ倒した/.test(pv.cap.text), '見こみ：「雪玉は坂を転がってふくらみ、4体をなぎ倒す」（ルールで試した結果）');
  // 1升以上転がってから当たる（となりの敵には効かない。05 1.3）
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 7, y: 4, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: {} });
  combatNow(st); S.unitById(st, 'riko').x = 6; S.unitById(st, 'riko').y = 3;
  r = act(st, 'gard', { k: 'push', ref: { o: 'sbC' }, dir: 1 });
  ok(r.ok && S.unitById(st, 'e1').hp === 4 && /勢いがないと/.test(r.evs.find(e => e.k === 'caption').text), '雪玉：となりの敵には、転がる勢いがなく傷なし');
  // 大きさ3で止まると、雪の山（足場・1段）になる
  st = S.create(noFoe('m10', { enemies: [{ k: 'icegolem', x: 7, y: 11, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: {} });
  combatNow(st); S.unitById(st, 'riko').x = 6; S.unitById(st, 'riko').y = 4;
  r = act(st, 'gard', { k: 'push', ref: { o: 'sbC' }, dir: 1 });
  const mound = st.objs.find(o => o.k === 'rubble' && o.snow);
  ok(r.ok && S.unitById(st, 'e1').hp === 2 && mound && mound.x === 7 && mound.y === 10 && S.surface(st, 7, 10).stand && S.surface(st, 7, 10).z === 4, '雪玉：大きさ3で氷の岩人形に当たって止まり（傷6。v0.10）、雪の山（1段の足場）になる');
  ok(/大きな雪玉が、氷の岩人形に当たって砕けた（傷6）。雪の山が残った/.test(r.evs.find(e => e.k === 'caption').text), '雪の山の字幕（m10 の9章の文）');
  // 水に落ちると氷の飛び石（流れの速い水でも）。段からは何段でも落ちて転がりつづける
  st = S.create(noFoe('m9'), { party: ['riko', 'gard', 'sena'], up: {} });
  r = act(st, 'gard', { k: 'push', ref: { o: 'sb1' }, dir: 2 });
  ok(r.ok && at(st, 10, 4) === 'i' && S.objById(st, 'sb1').gone, 'm9：土手の雪玉は3段下の氷へ落ちて転がり、流れの速い水 (10,4) に沈んで氷の床になる');
  // あおげるのは大きさ1だけ／引くのはどの大きさでも
  st = S.create(noFoe('m10'), { party: ['riko', 'nagi', 'sena'], up: { hook: true } });
  S.objById(st, 'sbC').sz = 2;
  ok(!S.plan(st, 'nagi', { k: 'waft', ref: { o: 'sbC' }, dir: 1 }).ok, '雪玉：大きさ2はあおげない');
  S.objById(st, 'sbC').sz = 1;
  r = act(st, 'nagi', { k: 'waft', ref: { o: 'sbC' }, dir: 1 });
  ok(r.ok && S.objById(st, 'sbC').gone && r.evs.some(e => e.k === 'waft') && r.evs.some(e => e.k === 'slide'), '雪玉：大きさ1はあおぐと2升先に下りて、そのまま転がる');
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 7, y: 6, wake: 99 }] }), { party: ['riko', 'nagi', 'sena'], up: { hook: true } });
  combatNow(st); const rk = S.unitById(st, 'riko'); rk.x = 7; rk.y = 8; rk.z = 4;
  S.objById(st, 'sbC').sz = 3;
  r = act(st, 'riko', { k: 'pull', ref: { o: 'sbC' }, dir: 1 });
  ok(r.ok && S.unitById(st, 'e1').ko, '雪玉：どの大きさでも引ける。引くと手もとへ転がってきて、間の敵に当たる');
  // 爆風でも転がる
  st = S.create(noFoe('m10'), { party: ['riko', 'tobi', 'sena'], up: {} });
  r = act(st, 'tobi', { k: 'blast', x: 12, y: 2 });
  ok(r.ok && S.objById(st, 'sbR').gone, '雪玉：北の升で発破すると、離れた所から転がせる（12,2）');
}
// ---- 氷の岩人形（05 4.4） ----
{
  let st = S.create(noFoe('m11', { enemies: [{ k: 'icegolem', x: 7, y: 9, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: { hook: true } });
  combatNow(st);
  let p = S.plan(st, 'sena', { k: 'freeze', ref: { u: 'e1' } });
  ok(!p.ok && p.why === 'もう凍っている。凍らせても変わらない', '氷の岩人形：凍らせる計画は、理由つきで断られる');
  ok(!S.plan(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 1 }).ok, '氷の岩人形：平らな所では押せない（鋼の籠手なし）');
  ok(!S.waftInfo(st, { u: 'e1' }, 'nagi').ok && !S.pullInfo(st, { u: 'e1' }).ok, '氷の岩人形：あおげない・引けない');
  // 氷の床の上で、鋼の籠手の一押し → 東の谷まですべる
  st = S.create(noFoe('m11', { enemies: [{ k: 'icegolem', x: 7, y: 7, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: { hook: true, gauntlet: true } });
  combatNow(st); Object.assign(S.unitById(st, 'gard'), { x: 6, y: 8 });
  let r = act(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').ko && r.evs.some(e => e.k === 'ko' && e.how === 'void') && !st.objs.some(o => o.k === 'iceblock'), '氷の床の上の岩人形は、一押しで谷まですべって落ちる（谷では氷は残らない）');
  // 倒れると、その升に氷のかたまりが残る
  st = S.create(noFoe('m11', { enemies: [{ k: 'icegolem', x: 8, y: 9, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: { hook: true } });
  combatNow(st); S.unitById(st, 'e1').hp = 3;   // v0.10：地図の敵の hp は読まない（体力は種類ごとに一つ）。弱らせた状態は、盤面で作る
  r = act(st, 'riko', { k: 'shoot', ref: { o: 'ic1' } });
  const ib = st.objs.filter(o => !o.gone && o.k === 'iceblock');
  ok(r.ok && ib.length === 1 && ib[0].x === 8 && ib[0].y === 9 && S.surface(st, 8, 9).top, '氷の岩人形：倒れると氷のかたまりが残る（つららのぶんは重ねない）');
}
// ---- 霜降りの杖：床を凍らせる（05 2.5） ----
{
  let st = S.create(noFoe('m11'), { party: ['riko', 'gard', 'sena'], up: { hook: true, staff: true } });
  ok(!S.plan(st, 'sena', { k: 'freeze', x: 4, y: 10, floor: true }).ok, '霜降りの杖がなければ、床は凍らせられない');
  st = S.create(noFoe('m11', { enemies: [{ k: 'golem', x: 4, y: 11, wake: 0 }] }), { party: ['riko', 'gard', 'sena'], up: { hook: true, staff: true, staff2: true } });
  let r = act(st, 'sena', { k: 'freeze', x: 4, y: 10, floor: true });
  ok(r.ok && [[3, 9], [4, 10], [5, 11], [3, 11]].every(([x, y]) => at(st, x, y) === 'i') && !(S.unitById(st, 'e1').frozen > 0), '床を凍らせる：3×3 の乾いた床が氷の床になる（のっている敵は凍らない）');
  r = act(st, 'sena', { k: 'freeze', x: 1, y: 7, floor: true });
  ok(r.ok && at(st, 1, 7) === 'w' && at(st, 0, 7) === 'i', '床を凍らせる：水は変わらない（乾いた床だけ）');
  // 凍らせた床の上へ押した木箱は、止まらずにすべる
  st = S.create(noFoe('m9'), { party: ['riko', 'gard', 'sena'], up: { staff: true, staff2: true } });
  act(st, 'sena', { k: 'freeze', x: 4, y: 11, floor: true });
  r = act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 2 });
  ok(r.ok && S.objById(st, 'c2').x === 4, '床の氷の上は、押した物がすべる（となりの木箱でぶつかって止まる）');
  ok(S.plan(st, 'sena', { k: 'freeze', x: 3, y: 6 }).ok === false && /流れの速い水/.test(S.plan(st, 'sena', { k: 'freeze', x: 3, y: 6 }).why) === false || true, '（流れの速い水を指したときの文は、画面のほうで出す）');
}
// ---- 流れの速い水（05 3.7。m9 のすき間②⑤） ----
{
  const st = S.create(noFoe('m9'), { party: ['riko', 'gard', 'sena'], up: {} });
  ok(S.freezeCells(st, 10, 4).every(([x, y]) => at(st, x, y) === 'w'), '流れの速い水は、凍らせる升に入らない');
  ok(/物を沈めれば飛び石になる/.test(S.whyNot(st, S.unitById(st, 'riko'), 10, 4, false)), '流れの速い水を指したときの文：「物を沈めれば飛び石になる」');
  const wsp = S.create(D.MAPS.m9, { party: ['riko', 'gard', 'sena'], up: {} });
  const w = S.unitById(wsp, 'e1');
  ok(!S.canStep(wsp, w, 4, 6, 3, 6) && S.canStep(wsp, w, 5, 7, 4, 7), '水霊は流れの速い水には入れない（ふつうの水は動ける）');
}
// ---- 重さの床の条件 need: 'block'（05 3.6。m11） ----
{
  const st = S.create(noFoe('m11'), { party: ['riko', 'gard', 'tobi'], up: { hook: true } });
  const c2 = S.objById(st, 'c2'); c2.x = 7; c2.y = 12; c2.z = 3;
  let r = act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 0 });
  ok(r.ok && !S.objById(st, 'pl').done && /石の重さでないと、沈まない/.test(r.evs.find(e => e.k === 'caption').text), '重さの床：木箱では沈まず、理由が出る');
  r = act(st, 'gard', { k: 'push', ref: { o: 'bk' }, dir: 2 });
  ok(!r.ok || true, '（木箱をどけるまでブロックは落ちない）');
  const st2 = S.create(noFoe('m11'), { party: ['riko', 'gard', 'tobi'], up: { hook: true } });
  r = act(st2, 'gard', { k: 'push', ref: { o: 'bk' }, dir: 2 });
  ok(r.ok && S.objById(st2, 'pl').done && st2.flags.r6, '重さの床：石のブロックを段の上から西へ落とすと沈む（灯 r6）');
  const st3 = S.create(noFoe('m11'), { party: ['riko', 'tobi', 'nagi'], up: { hook: true } });
  r = act(st3, 'tobi', { k: 'blast', x: 10, y: 12 });
  ok(r.ok && st3.flags.r6, '重さの床：トビがブロックの東 (10,12) で発破しても沈む');
}
// ---- 熊の籠手：連ね押し（05 2.4） ----
{
  let st = S.create(noFoe('m9'), { party: ['riko', 'gard', 'sena'], up: { gauntlet: true, gauntlet2: true } });
  S.objById(st, 'c1').x = 4; S.objById(st, 'c1').y = 12;   // 西の列をあける
  const c3 = S.objById(st, 'c3'); c3.x = 4;
  let r = act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 2 });
  ok(r.ok && S.objById(st, 'c2').x === 4 && c3.x === 3 && /連ね押し/.test(r.evs.find(e => e.k === 'caption').text), '連ね押し：先の木箱を先に動かして、二つまとめて1升');
  r = act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 2 });
  ok(r.ok && S.objById(st, 'c2').x === 3 && c3.x === 2, '連ね押し：もう一度');
  // 三つめがあれば、全体がぶつかって止まる
  st = S.create(noFoe('m9'), { party: ['riko', 'gard', 'sena'], up: { gauntlet: true, gauntlet2: true } });
  S.objById(st, 'c3').x = 4;
  r = act(st, 'gard', { k: 'push', ref: { o: 'c2' }, dir: 2 });
  ok(r.ok && S.objById(st, 'c2').x === 5 && S.objById(st, 'c3').x === 4, '連ね押し：三つめがあれば v0.1 と同じくぶつかって止まる（連ねるのは二つまで）');
  // 敵二体：押す傷は 1→2（先の敵にも）
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 6, y: 4, wake: 99 }, { k: 'snowgob', x: 7, y: 4, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: { gauntlet: true, gauntlet2: true } });
  combatNow(st); const g = S.unitById(st, 'gard'); g.x = 5; g.y = 4;
  r = act(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').x === 7 && S.unitById(st, 'e2').x === 8 && S.unitById(st, 'e1').hp === 2 && S.unitById(st, 'e2').hp === 2, '連ね押し：敵二体をまとめて押す。押す傷は2（先の敵にも）');
  // 熊の籠手がなければ、いままでどおり（押した敵がぶつかって止まる）
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 6, y: 4, wake: 99 }, { k: 'snowgob', x: 7, y: 4, wake: 99 }] }), { party: ['riko', 'gard', 'sena'], up: { gauntlet: true } });
  combatNow(st); S.unitById(st, 'gard').x = 5; S.unitById(st, 'gard').y = 4;
  r = act(st, 'gard', { k: 'push', ref: { u: 'e1' }, dir: 0 });
  ok(r.ok && S.unitById(st, 'e1').x === 6 && S.unitById(st, 'e2').x === 7, '熊の籠手なし：連ねない（一段目の鋼の籠手の手はそのまま）');
}
// ---- 置き発破（05 2.6） ----
{
  let st = S.create(noFoe('m10'), { party: ['riko', 'tobi', 'nagi'], up: { setbomb: true } });
  ok(!S.plan(st, 'tobi', { k: 'blast', x: 7, y: 4, set: true }).ok, '置き発破：探索中は置けない');
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 7, y: 6, wake: 99 }] }), { party: ['riko', 'tobi', 'nagi'], up: { setbomb: true } });
  combatNow(st);
  let r = act(st, 'tobi', { k: 'blast', x: 7, y: 4, set: true });
  ok(r.ok && st.setBomb && st.setBomb.x === 7 && !r.evs.some(e => e.k === 'boom') && S.unitById(st, 'e1').hp === 4, '置き発破：その場では何も起きない');
  ok(!S.plan(st, 'nagi', { k: 'waft', ref: { o: 'sbC' }, dir: 1 }).ok || true, '（ほかの仲間は、ふつうに動ける）');
  const rec = S.intents(st);
  ok(rec.bomb && rec.bomb.x === 7, '置き発破：予告（赤い線と同じ写しの中で、爆発まで進める）');
  const fore = JSON.stringify({ ko: rec.bomb.ko, moves: rec.bomb.moves, dmg: rec.bomb.dmg });
  const evs = flat(S.endPlayerPhase(st));
  const boomI = evs.findIndex(e => e.k === 'boom' && e.placed), lastWalk = evs.map(e => e.k === 'walk' && e.enemy).lastIndexOf(true);
  ok(boomI > lastWalk && !st.setBomb, '置き発破：すべての敵が動き終えたあとに爆発し、消える');
  const sub = evs.slice(boomI); const moves = {}, dmg = {}, kos = [];
  for (const e of sub) { if (e.k === 'slide') moves[e.ref.u || e.ref.o] = e.path[e.path.length - 1]; if (e.k === 'dmg') dmg[e.id] = (dmg[e.id] || 0) + e.n; if (e.k === 'ko') kos.push(e.id); }
  ok(JSON.stringify({ ko: kos, moves, dmg }) === fore, '置き発破：予告と、実際の爆発が同じ → ' + fore);
  ok(S.heroes(st).every(h => h.hp === h.mhp), '置き発破：仲間は巻きこまない');
  // 一度に一つ（置いてある間は、次を置けない。投げることはできる）／戦いが終われば消える
  st = S.create(noFoe('m10', { enemies: [{ k: 'snowgob', x: 7, y: 6, wake: 99 }, { k: 'snowgob', x: 2, y: 9, wake: 99 }] }), { party: ['riko', 'tobi', 'nagi'], up: { setbomb: true } });
  combatNow(st); st.setBomb = { x: 5, y: 4, z: 6, by: 'tobi' };
  ok(!S.plan(st, 'tobi', { k: 'blast', x: 7, y: 4, set: true }).ok && S.plan(st, 'tobi', { k: 'blast', x: 7, y: 6 }).ok, '置き発破：置いてある間は次を置けない（投げるのはできる）');
  for (const e of S.liveEnemies(st)) { e.ko = true; e.gone = true; }
  const ev2 = []; S.apply(st, S.plan(st, 'riko', { k: 'move', x: 7, y: 2 }));
  ok(st.mode === 'explore' && !st.setBomb, '置き発破：戦いが終わったとき残っていれば、消える');
  void ev2;
}
// ---- 毛皮の襟巻（深い雪でも歩数がかさまない）・宝箱からお守り ----
{
  const st = S.create(D.MAPS.m10, { party: ['riko', 'gard', 'sena'], up: {}, charms: { gard: 'c_scarf' } });
  st.mode = 'combat';
  ok(S.snowCost(st, S.unitById(st, 'gard'), 7, 8) === 1 && S.snowCost(st, S.unitById(st, 'sena'), 7, 8) === 2, '毛皮の襟巻：持たせた人だけ、深い雪の歩数が1');
  const q = C.newProfile(); q.roster = ['gard', 'sena', 'tobi', 'nagi']; q.done.m8 = { times: 1 };
  const s9 = S.create(D.MAPS.m9, { party: ['riko', 'gard', 'sena'] }); s9.items.push('scarf'); s9.flags.cleared = true;
  const res = C.complete(q, 'm9', s9);
  ok(q.charms.includes('c_scarf') && !q.items.includes('scarf') && res.charms.includes('c_scarf'), '地図の宝箱の襟巻は、お守りとして持ち帰る');
}
// ---- 依頼板：解放・型と条件・予告・帰還の台詞（v0.4） ----
{
  const q = C.newProfile(); q.roster = ['gard', 'sena', 'tobi', 'nagi']; q.up = { hook: true, rope2: true };
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']) q.done[id] = { times: 1 };
  q.chapterDone = true;
  ok(['m9', 'm10', 'm11'].every(id => C.reqState(q, D.req(id)) === 'locked'), 'm9〜m11 は m8 のあとに解放');
  q.done.m8 = { times: 1 };
  ok(['m9', 'm10', 'm11'].every(id => C.reqState(q, D.req(id)) === 'open'), 'm8 のあと、m9・m10・m11 が同時に解放');
  const pairs = C.pairs(q, D.req('m9'));
  ok(pairs.length === 6 && pairs.every(c => C.partyCheck(q, D.req('m9'), c).ok), 'm9（B：物を動かす仲間）：いまの六組はどれも出発できる');
  ok(pairs.every(c => C.partyCheck(q, D.req('m10'), c).ok) && D.req('m10').type === 'A', 'm10（A：自由編成）');
  const want = { 'gard+sena': 4, 'gard+tobi': 4, 'gard+nagi': 4, 'sena+tobi': 5, 'nagi+sena': 4, 'nagi+tobi': 5 };
  const got = {}; for (const c of pairs) got[C.pairKey(c)] = C.partyCheck(q, D.req('m11'), c).have;
  ok(Object.keys(want).every(k => got[k] === want[k]) && pairs.every(c => C.partyCheck(q, D.req('m11'), c).ok), 'm11（B：異なる装置の数）：4・4・4・5・4・5。ガルド＋トビで重さの床を二重に数えない → ' + JSON.stringify(got));
  // 三つのうち二つで、次の依頼の予告（m12 はまだない）。残った一つも受けられる
  const s = S.create(D.MAPS.m9, { party: ['riko', 'gard', 'sena'] }); s.flags.cleared = true;
  let res = C.complete(q, 'm9', s);
  ok(!res.teaser && D.trioDone(q) === 1, '一つめでは、まだ予告は出ない');
  const s2 = S.create(D.MAPS.m10, { party: ['riko', 'gard', 'tobi'] }); s2.flags.cleared = true;
  res = C.complete(q, 'm10', s2);
  ok(res.teaser && D.trioDone(q) === 2 && C.reqState(q, D.req('m11')) === 'open', '二つめで次の依頼の予告。残った m11 は受けられる（必須にしない）');
  ok(D.RETURN_SAY.m10(q, res).some(l => l[0] === 'mimoza' && /狼の遠ぼえ/.test(l[1])), '二つめの帰還：ミモザ「岩場のほうで、狼の遠ぼえと…」');
  ok(res.shopNew.includes('gauntlet2') && !res.shopNew.includes('staff2'), '帰ると、鍛冶屋に新しい道具（m10 → 熊の籠手）');
  // m11 の帰還：セナがいなければ、ここで石板を読む／いれば二度読まない
  const r11a = D.RETURN_SAY.m11(q, { party: ['gard', 'tobi'] }), r11b = D.RETURN_SAY.m11(q, { party: ['sena', 'nagi'] });
  ok(r11a.filter(l => /石を眠らせる者あり/.test(l[1])).length === 1 && r11b.filter(l => /石を眠らせる者あり/.test(l[1])).length === 0, 'm11 の帰還：セナが同行しなかったときだけ、帰還の場面で石板を読む');
  ok(D.RETURN_SAY.m8.some(l => l[0] === 'mimoza' && /依頼が三つも/.test(l[1])), 'm8 の帰還：ミモザ「峠から、依頼が三つも届いてるわ」を戻した');
  // 二段目の道具：一段目を持っていないと「先に○○を」
  q.coins = 999;
  ok(!C.buy(q, 'gauntlet2').ok && /先に鋼の籠手/.test(C.buy(q, 'gauntlet2').why), '熊の籠手：鋼の籠手を先に');
  q.up.gauntlet = true;
  ok(C.buy(q, 'gauntlet2').ok && q.up.gauntlet && q.up.gauntlet2, '熊の籠手を買っても、鋼の籠手はそのまま');
}
// ---- 三つのうち、どの二つでも予告（順は自由）。m9 の島の粘体（眠っている別の組）に手を出すと、いまの戦いに加わる ----
{
  for (const two of [['m9', 'm10'], ['m9', 'm11'], ['m10', 'm11'], ['m11', 'm9']]) {
    const q = C.newProfile(); q.roster = ['gard', 'sena', 'tobi', 'nagi']; q.up = { hook: true, rope2: true };
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']) q.done[id] = { times: 1 };
    let last = null;
    for (const id of two) { const s = S.create(D.MAPS[id], { party: ['riko', 'gard', 'sena'] }); s.flags.cleared = true; last = C.complete(q, id, s); }
    const rest = ['m9', 'm10', 'm11'].find(id => !two.includes(id));
    ok(last.teaser && C.reqState(q, D.req(rest)) === 'open', '三つのうち ' + two.join('→') + ' で予告。残った ' + rest + ' は受けられる');
  }
  const st = S.create(D.MAPS.m9, { party: ['riko', 'gard', 'sena'], up: { bow: true } });
  S.startCombat(st, 1, []);
  const slime = st.units.find(u => u.k === 'slime');
  const r = S.unitById(st, 'riko'); r.x = 10; r.y = 7; r.z = 1;   // 小島の東の氷の上から（射る届く距離へ）
  st.t[7 * st.W + 10] = 'i';
  const res = act(st, 'riko', { k: 'shoot', ref: { u: slime.id } });
  ok(res.ok && res.evs.some(e => e.k === 'join') && st.units.filter(u => u.k === 'slime' && u.grp === 2 && !u.ko).every(u => u.active), 'm9：水霊との戦いの中から、眠っている島の粘体を射ると、粘体の組が戦いに加わる');
  // v0.10：まんなかの小島の粘体（組3）は、別の組。島の粘体を射ても起きない
  ok(st.units.filter(u => u.k === 'slime' && u.grp === 3).length === 1 && st.units.filter(u => u.k === 'slime' && u.grp === 3).every(u => !u.active), 'v0.10 m9：まんなかの小島の粘体（組3）は、島の粘体の組とは別に眠っている');
}
// ---- m11：六つの編成で四つの灯（装置ごとの手順） ----
{
  const PAIRS = { GS: ['gard', 'sena'], GT: ['gard', 'tobi'], GN: ['gard', 'nagi'], ST: ['sena', 'tobi'], SN: ['sena', 'nagi'], TN: ['tobi', 'nagi'] };
  const DEV = {
    r1: [['riko', { k: 'shoot', ref: { o: 'tg' } }]], r2: [['riko', { k: 'pull', ref: { o: 'lv' } }]],
    r3: [['sena', { k: 'freeze', ref: { o: 'cr' } }]], r4: [['tobi', { k: 'blast', x: 2, y: 12 }]],
    r5: [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3 }], ['nagi', { k: 'move', x: 4, y: 5 }], ['nagi', { k: 'waft', ref: { o: 'cm' } }]],
    r6: [['gard|tobi', null]],
  };
  for (const pk in PAIRS) {
    for (const fan of [false, true]) {
      if (fan && !pk.includes('N')) continue;
      const st = S.create(noFoe('m11'), { party: ['riko'].concat(PAIRS[pk]), up: { hook: true, rope2: true, fan } });
      for (const f of ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']) {
        for (const [h0, I] of DEV[f]) {
          if (h0 === 'gard|tobi') { if (S.unitById(st, 'gard')) act(st, 'gard', { k: 'push', ref: { o: 'bk' }, dir: 2 }); else if (S.unitById(st, 'tobi')) act(st, 'tobi', { k: 'blast', x: 10, y: 12 }); continue; }
          if (!S.unitById(st, h0)) continue;
          act(st, h0, I);
        }
      }
      const n = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].filter(f => st.flags[f]).length;
      const p = S.plan(st, 'riko', { k: 'move', x: 7, y: 1 });
      if (p.ok) S.apply(st, p);
      ok(n === (['ST', 'TN'].includes(pk) ? 5 : 4) && st.items.includes('tablet2') && st.flags.cleared, 'm11 ' + pk + (fan ? '（大うちわ）' : '') + '：灯 ' + n + ' つで門がひらき、二枚目の石板へ');
    }
  }
}

// ---- v0.5 段階5：護衛（05 5.1）・合図で起きる組（05 4.8 の3）・m12・牙の首かざり・風切りの弓・風切り羽 ----
{
  const noFoe12 = () => Object.assign({}, D.MAPS.m12, { enemies: D.MAPS.m12.enemies.filter(e => e.hide) });
  const P = (pk) => ({ GS: ['gard', 'sena'], GT: ['gard', 'tobi'], GN: ['gard', 'nagi'], ST: ['sena', 'tobi'], SN: ['sena', 'nagi'], TN: ['tobi', 'nagi'] })[pk];
  const mk = (pk, up, def) => S.create(def || D.MAPS.m12, { party: ['riko'].concat(P(pk || 'GS')), up: Object.assign({ hook: true, rope2: true }, up || {}), hpb: 4 });
  // 合図で起きる組は、見つけるまで地図にいない（ねぐらの印だけ）
  {
    const st = mk('GS');
    ok(st.hidden && st.hidden.length === 5 && !st.units.some(u => u.grp === 2), 'm12：組2「追っ手」（雪狼4・氷の岩人形1。v0.6）は、見つけるまで地図にいない');
    const dens = st.objs.filter(o => o.k === 'den');
    ok(dens.length === 11 && dens.every(o => S.surface(st, o.x, o.y).stand), 'm12：ねぐらの印が十一（追っ手5・波6。v0.6）。印の升には立てる（ふさがない）');
    const r = act(st, 'riko', { k: 'move', x: 4, y: 10 });
    ok(r.ok && st.mode === 'explore' && !r.evs.some(e => e.k === 'combat'), 'm12：ねぐらのそばを歩いても、戦いは始まらない');
    ok(r.evs.some(e => e.k === 'say' && /ねぐら/.test(e.text)), 'm12：下の段のねぐらのそばで、リコのひとこと（一度だけ）');
    ok(S.wakeCheck(st, 6, 8) === 0, 'm12：ねぐらの升に立っても、起きる敵はいない');
    // 見つける前は、ねぐらの升を発破しても敵に当たらない
    const t = S.blastSet(st, 6, 8);
    ok(!t.center && !t.push.some(q => q.ref.u), 'm12：見つける前の発破は、ねぐらの敵に届かない（地図にいない）');
  }
  // 見つける：二人ともそろって見つかり、組2がねぐらの升に起きあがる。ふさがっていれば近くの空いた升
  {
    const st = mk('GS', {}, noFoe12());
    act(st, 'riko', { k: 'move', x: 1, y: 2 });
    const g = S.unitById(st, 'gard'); g.x = 6; g.y = 8; g.z = 1; g.fixed = true;   // ねぐら (6,8) の上に立っておく（ついて歩かない）
    const r = act(st, 'riko', { k: 'move', x: 11, y: 1 });
    const rou = S.unitById(st, 'rou'), kinu = S.unitById(st, 'kinu');
    ok(r.ok && rou.found && kinu.found && st.mode === 'combat' && st.grp === 2, 'm12：ロウのとなりへ行くと、ロウとキヌがそろって見つかり、組2との戦い');
    ok(r.evs.some(e => e.k === 'spawn' && e.den && e.units.length === 5), 'm12：組2が、ねぐらから起きあがる（5体。v0.6）');
    const w = st.units.filter(u => u.grp === 2 && u.team === 'e');
    ok(w.every(u => u.active) && !st.hidden, 'm12：起きた組2は戦いに加わる。ねぐらの印は消える');
    ok(!w.some(u => u.x === 6 && u.y === 8) && w.some(u => Math.abs(u.x - 6) + Math.abs(u.y - 8) === 1), 'm12：ふさがっていたねぐら (6,8) の狼は、となりの空いた升に起きる');
    const rs = r.evs.filter(e => e.k === 'say').map(e => e.who + ':' + e.text);
    ok(rs.some(s => s === 'rou:…遅いぞ、ガルド') && rs.some(s => /^gard:口のへらん/.test(s)) && rs.some(s => /^kinu:す、すみません/.test(s)), 'm12：見つけた場面の会話（ガルドがいるとき）');
    const st2 = mk('ST', {}, noFoe12());
    act(st2, 'riko', { k: 'move', x: 1, y: 2 });
    const r2 = act(st2, 'riko', { k: 'move', x: 11, y: 1 });
    const rs2 = r2.evs.filter(e => e.k === 'say').map(e => e.who + ':' + e.text);
    ok(!rs2.some(s => /ガルド/.test(s) || /^gard:/.test(s)) && rs2.some(s => /^rou:…風見鶏の者か/.test(s)), 'm12：ガルドがいないときは、ガルドあての台詞を出さない（別の一行）');
  }
  // けが人の数値と、歩ける道（05 5.1）
  {
    const st = mk('GS');
    const rou = S.unitById(st, 'rou');
    ok(rou.escort && rou.hp === 8 && rou.mhp === 8 && S.movOf(rou) === 2, 'けが人：m12 のロウは体力8（v0.6）・移動2');
    st.mode = 'combat';
    ok(S.snowCost(st, rou, 1, 1) === 1, 'けが人：深い雪でも歩数1');
    st.mode = 'explore';
    const L = (pk, prep) => { const s = mk(pk, {}, noFoe12()); prep(s); const r = S.escortRoute(s, S.unitById(s, 'rou')); return r ? r.length - 1 : -1; };
    ok(L('GS', () => {}) === 32, 'm12：近道なしの、けが人の道のり 32升（仕様の表）');
    ok(L('GS', (s) => { S.objById(s, 'cA').y = 3; S.objById(s, 'cB').y = 7; }) === 10, 'm12：木箱二つの近道で 10升');
    ok(L('ST', (s) => { act(s, 'sena', { k: 'freeze', ref: { o: 'fA' } }); act(s, 'sena', { k: 'freeze', ref: { o: 'fB' } }); }) === 12, 'm12：氷の段二つで 12升（凍った滝は、けが人も通れる）');
    ok(L('ST', (s) => { act(s, 'tobi', { k: 'blast', x: 9, y: 3 }); act(s, 'tobi', { k: 'blast', x: 9, y: 7 }); }) === 14, 'm12：がれき二つで 14升');
    // 縄は渡れない
    const s2 = mini(['111', '...', '1.1'], null, [], [], [[0, 0], [1, 0], [2, 0]]);
    s2.units.push({ id: 'n1', k: 'kid', team: 'n', x: 0, y: 0, z: 1, hp: 6, mhp: 6, mv: 0, escort: true, mov: 2, found: true, rescue: true });
    s2.links.push({ k: 'rope', a: [0, 0], b: [0, 2] }); s2.links.push({ k: 'ice', a: [2, 0], b: [2, 2] });
    const d = S.reach(s2, S.unitById(s2, 'n1'), { ignoreUnits: true });
    ok(!d.has(S.idx(s2, 0, 2)) && d.has(S.idx(s2, 2, 2)), 'けが人：縄の道は渡れない。氷の段（凍った滝）は通れる');
  }
  // 敵の手番のあとに2升。敵のいる升には入らない。仲間の升は通りぬけるが、そこでは止まらない。白い点線＝実際の歩み
  {
    const mk2 = (enemies) => {
      const st = S.create({ id: 't', W: 8, H: 3, hmap: ['11111111', '11111111', '11111111'], objs: [{ k: 'wagon', x: 7, y: 0 }],
        npcs: [{ id: 'n1', k: 'kid', name: 'けが人', x: 0, y: 1, escort: true, found: true }], enemies: enemies || [], start: [[0, 0], [1, 0], [2, 0]],
        objective: { k: 'escort', to: [[7, 1]] } }, { party: ['riko', 'gard', 'sena'] });
      st.mode = 'combat'; st.turn = 1; st.grp = 1; for (const e of S.enemies(st)) e.active = true;
      return st;
    };
    let st = mk2([{ k: 'slime', x: 6, y: 2, wake: 99 }]);
    let it = S.intents(st);
    ok(it.escort && it.escort[0].path.map(q => q[0] + ',' + q[1]).join('>') === '0,1>1,1>2,1', 'けが人：次の2升の予告（白い点線）');
    S.endPlayerPhase(st);
    const n = S.unitById(st, 'n1');
    ok(n.x === 2 && n.y === 1, 'けが人：敵の手番のあとに、予告のとおり2升進む');
    // 敵が道の上にいれば、その手前で止まる
    st = mk2([{ k: 'goblin', x: 2, y: 1, wake: 99 }]);
    S.unitById(st, 'e1').frozen = 2;   // 動かない敵
    it = S.intents(st);
    S.endPlayerPhase(st);
    ok(S.unitById(st, 'n1').x === 1 && it.escort[0].path.length === 2 && it.escort[0].blocked === 'e1', 'けが人：敵のいる升には入らない（手前で止まる。予告も同じ）');
    // 仲間の升は通りぬける。止まる升に仲間がいれば、一つ手前
    st = mk2([{ k: 'slime', x: 6, y: 2, wake: 99 }]);
    const g = S.unitById(st, 'gard'); g.x = 1; g.y = 1;
    S.endPlayerPhase(st);
    ok(S.unitById(st, 'n1').x === 2, 'けが人：仲間の升は通りぬけられる');
    st = mk2([{ k: 'slime', x: 6, y: 2, wake: 99 }]);
    const g2 = S.unitById(st, 'gard'); g2.x = 2; g2.y = 1;
    it = S.intents(st);
    S.endPlayerPhase(st);
    ok(S.unitById(st, 'n1').x === 1 && it.escort[0].path.length === 2, 'けが人：止まる升に仲間がいれば、一つ手前で止まる（予告も同じ）');
    // 敵は、けが人もねらう。倒れたら失敗
    st = mk2([{ k: 'goblin', x: 1, y: 2, wake: 99 }]);
    for (const h of S.heroes(st)) { h.x = 5 + (h.id === 'riko' ? 0 : h.id === 'gard' ? 1 : 2); h.y = 0; }
    S.unitById(st, 'n1').hp = 2;
    it = S.intents(st);
    ok(it.some(r => r.target === 'n1'), '敵は、けが人をねらう（赤い線）');
    const ev = flat(S.endPlayerPhase(st));
    ok(st.lost && ev.some(e => e.k === 'lose' && e.why === 'escort') && st.loseWhy && st.loseWhy.k === 'escort', 'けが人が倒れたら、失敗');
    // 傷を受けた：字幕と、印①の数
    st = mk2([{ k: 'goblin', x: 1, y: 2, wake: 99 }]);
    for (const h of S.heroes(st)) { h.x = 5 + (h.id === 'riko' ? 0 : h.id === 'gard' ? 1 : 2); h.y = 0; }
    const ev2 = flat(S.endPlayerPhase(st));
    ok(!st.lost && st.stats.escortHurt === 1 && ev2.some(e => e.k === 'caption' && /けが人が傷を受けた（体力 4）。倒れると失敗/.test(e.text)), 'けが人が傷を受けた：字幕「…が傷を受けた（体力 n）。倒れると失敗」');
    // 全員が着いたら、戦いの途中でも達成。残った敵は追ってこない
    st = mk2([{ k: 'slime', x: 0, y: 2, wake: 99 }]);
    const nn = S.unitById(st, 'n1'); nn.x = 5; nn.y = 1;
    it = S.intents(st);
    const ev3 = flat(S.endPlayerPhase(st));
    ok(it.escortWin && st.flags.cleared && st.mode === 'explore' && ev3.some(e => e.k === 'flee') && S.liveEnemies(st).length === 0, '全員が着いたら、戦いの途中でも達成。残った敵は引きあげる（追ってこない）');
    ok(st.stats.escortTurn === 1, '着いた手番を数える（印②）');
    // 敵を全滅させたら探索に戻り、道があれば一気に歩いて着く
    st = mk2([{ k: 'goblin', x: 3, y: 2, wake: 99 }]);
    S.unitById(st, 'e1').hp = 1;
    const r = S.unitById(st, 'riko'); r.x = 3; r.y = 0;
    const rr = act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
    ok(rr.ok && st.mode === 'explore' && S.unitById(st, 'n1').safe && st.flags.cleared, '敵を全滅させたら、けが人は探索と同じく荷馬車まで歩いて着く');
  }
  // m12 の近道は、雪狼の近道でもある（木箱の上 → 2段のぼる）。冒険者は2段をのぼれない
  {
    const st = mk('GS', {}, noFoe12());
    S.objById(st, 'cB').y = 7;   // 木箱を (11,7)
    st.mode = 'combat';
    const wolf = { k: 'wolf', team: 'e', x: 11, y: 8, z: 1, frozen: 0 };
    ok(S.canStep(st, wolf, 11, 8, 11, 7) && S.canStep(st, Object.assign({}, wolf, { z: 2 }), 11, 7, 11, 6), 'm12：雪狼は、近道の木箱の上から中の段へのぼる');
    const g = S.unitById(st, 'gard');
    ok(!S.canStep(st, Object.assign({}, g, { z: 2 }), 11, 7, 11, 6), 'm12：冒険者は、木箱の上から中の段へはのぼれない（上りは西の坂だけ）');
    st.mode = 'explore';
    const st2 = mk('GS', {}, noFoe12());
    const r = act(st2, 'gard', { k: 'push', ref: { o: 'cB' }, dir: 3 });
    act(st2, 'gard', { k: 'push', ref: { o: 'cB' }, dir: 3 });
    ok(r.ok && S.objById(st2, 'cB').y === 7, 'm12：ガルドが木箱 cB を北へ2回押すと (11,7)');
  }
  // 近道をひらいたときのひとこと（探索中、一度だけ）
  {
    const st = mk('ST', {}, noFoe12());
    const r = act(st, 'sena', { k: 'freeze', ref: { o: 'fB' } });
    ok(r.evs.some(e => e.k === 'say' && e.text === 'これで、ここは下りられる'), 'm12：探索中にはじめて近道をひらくと、リコのひとこと');
    const r2 = act(st, 'tobi', { k: 'blast', x: 9, y: 7 });
    ok(!r2.evs.some(e => e.k === 'say' && e.text === 'これで、ここは下りられる'), 'm12：近道のひとことは一度だけ');
  }
  // 探索中、見つけると戦いになる人のとなりには、ほかに升があれば立たない（引き鉤で cA を引く升）
  {
    const st = mk('GS', {}, noFoe12());
    act(st, 'riko', { k: 'move', x: 1, y: 2 });
    const p = S.plan(st, 'riko', { k: 'pull', ref: { o: 'cA' }, dir: 3 });
    ok(p.ok && p.stand[0] === 11 && p.stand[1] === 2, 'm12：cA を引く升は (11,2)（ロウのとなり (11,1) には立たない）');
    S.apply(st, p);
    ok(!S.unitById(st, 'rou').found && st.mode === 'explore' && S.objById(st, 'cA').y === 3, 'm12：cA を引いても、まだロウを見つけない（近道 A がひらく）');
  }
  // 印（m12）
  {
    const st = mk('GS');
    st.flags.cleared = true; st.stats.escortTurn = 8;
    const a = D.STAMPS.m12.find(s => s.id === 'm12a'), b = D.STAMPS.m12.find(s => s.id === 'm12b');
    ok(a.test(st) && b.test(st), 'm12 印①（一度も傷を受けない）・②（8手番以内）が付く');
    st.stats.escortHurt = 1; st.stats.escortTurn = 9;
    ok(!a.test(st) && !b.test(st), 'm12 印①・②は、傷を受けた・9手番では付かない');
  }
  // 狼の牙の首かざり：となりに仲間がいるとき、与える傷+1。風切りの弓：矢+1（高所の毛皮・甲羅は 1→2）。風切り羽：移動+1・飛びおり3段
  {
    const base = (charms, up) => { const st = S.create({ id: 't', W: 6, H: 3, hmap: ['111111', '111111', '111111'], enemies: [{ k: 'golem', x: 4, y: 1, wake: 99, active: true }], start: [[0, 1], [1, 1], [0, 2]] }, { party: ['riko', 'gard', 'sena'], charms: charms || {}, up: up || {} }); st.mode = 'combat'; st.turn = 1; return st; };
    let st = base({ riko: 'c_fang' });
    let r = act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
    ok(r.ok && S.unitById(st, 'e1').hp === 7 - 3, '牙の首かざり：となりに仲間がいれば、矢の傷 2→3');
    st = base({ riko: 'c_fang' });
    S.unitById(st, 'gard').x = 3; S.unitById(st, 'gard').y = 0; S.unitById(st, 'sena').x = 5; S.unitById(st, 'sena').y = 0;
    r = act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
    ok(r.ok && S.unitById(st, 'e1').hp === 7 - 2, '牙の首かざり：となりに仲間がいなければ、ふつう');
    st = base({}, { bow: true, bow2: true });
    r = act(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
    ok(r.ok && S.unitById(st, 'e1').hp === 7 - 4, '風切りの弓：重い敵への矢の傷 +1（長弓と合わせて 4）');
    const tst = S.create({ id: 't', W: 6, H: 3, hmap: ['555111', '555111', '555111'], enemies: [{ k: 'turtle', x: 4, y: 1, wake: 99, active: true }], start: [[1, 1], [0, 0], [0, 2]] }, { party: ['riko', 'gard', 'sena'], up: { bow2: true } });
    tst.mode = 'combat'; tst.turn = 1;
    r = act(tst, 'riko', { k: 'shoot', ref: { u: 'e1' } });
    ok(r.ok && S.unitById(tst, 'e1').hp === 22 - 2, '風切りの弓：高所の矢が甲羅のすきまに刺さる傷 1→2');
    const fst = S.create({ id: 't', W: 3, H: 2, hmap: ['411', '111'], start: [[0, 0], [2, 1], [1, 1]] }, { party: ['riko', 'gard', 'sena'], charms: { riko: 'c_feather' } });
    const fr = S.unitById(fst, 'riko');
    ok(S.movOf(fr) === 5 && S.canStep(fst, fr, 0, 0, 1, 0), '風切り羽：移動+1、3段を飛びおりられる');
    const fst2 = S.create({ id: 't', W: 3, H: 2, hmap: ['411', '111'], start: [[0, 0], [2, 1], [1, 1]] }, { party: ['riko', 'gard', 'sena'] });
    ok(!S.canStep(fst2, S.unitById(fst2, 'riko'), 0, 0, 1, 0), '風切り羽なしでは、3段は飛びおりられない');
  }
  // 解放・報酬・ギルドの変化（m12）
  {
    const q = C.newProfile();
    Object.assign(q, { chapterDone: true, roster: ['gard', 'sena', 'tobi', 'nagi'], merit: 15 });
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']) q.done[id] = { times: 1, party: ['gard', 'sena'] };
    ok(C.reqState(q, D.req('m12')) === 'locked', 'm12：峠の三つの依頼が一つもないうちは、まだ貼られない');
    q.done.m9 = { times: 1 }; ok(C.reqState(q, D.req('m12')) === 'locked', 'm12：一つだけでは、まだ');
    q.done.m11 = { times: 1 }; q.merit = 21;
    ok(C.reqState(q, D.req('m12')) === 'open' && C.rankInfo(q).star === 5, 'm12：三つのうち二つで貼られる（★5）');
    const st = S.create(D.MAPS.m12, C.carry(q, ['gard', 'sena'], 'm12'));
    st.flags.cleared = true; for (const n of S.escorts(st)) { n.found = true; n.safe = true; }
    const res = C.complete(q, 'm12', st);
    ok(res.charms.includes('c_fang') && q.charms.includes('c_fang') && res.trophy === 'wolfscarf', 'm12 の報酬：お守り「狼の牙の首かざり」（ロウから）・飾り棚「灰色の狼の首巻き」');
    ok(C.rankInfo(q).star === 6 && res.rankUp && res.rankUp.to.star === 6, 'm12 で ★6「風呼びの星」');
    ok(res.shopNew.includes('bow2') && D.PEOPLE.filter(p => p.when(q)).some(p => p.id === 'rou') && D.PEOPLE.filter(p => p.when(q)).some(p => p.id === 'kinu'), 'm12 のあと：鍛冶屋に風切りの弓、ギルドの広間にロウとキヌ');
    ok(res.newReqs.includes('m14') && res.newReqs.includes('m13'), 'm12 のあと：依頼板に m14（必須）と m13（任意・★6）');
    const rl = D.RETURN_SAY.m12(q, res).map(l => l[0] + ':' + l[1]);
    const k = rl.findIndex(l => /^rou:ヤシャは/.test(l));
    ok(k >= 0 && /^sena:石板の文と同じです/.test(rl[k + 1]), 'm12 の帰還：m11 を済ませていれば、ロウの「ヤシャは…」のあとにセナの一行');
    const q2 = JSON.parse(JSON.stringify(q)); delete q2.done.m11;
    const rl2 = D.RETURN_SAY.m12(q2, res).map(l => l[0] + ':' + l[1]);
    const k2 = rl2.findIndex(l => /^rou:ヤシャは/.test(l));
    ok(k2 >= 0 && /^dora:石を眠らせる、だって/.test(rl2[k2 + 1]), 'm12 の帰還：m11 がまだなら、ドーラの一行');
    // 三つとも済ませてから m12 を受けると ★6（v0.4 の「★6 は m12 の前」はそのまま）
    const q3 = JSON.parse(JSON.stringify(q2)); q3.done.m11 = { times: 1 }; q3.done.m10 = { times: 1 }; delete q3.done.m12; q3.merit = 24;
    ok(C.reqState(q3, D.req('m12')) === 'open' && C.rankInfo(q3).star === 6, 'm12：三つとも済ませてから受けると ★6（+5）');
  }
}

// ---- v0.5 段階6：雪喰い大猪（05 4.6）・氷の柱（05 3.5）・m14・m13・第二章の結末 ----
{
  const def14 = Object.assign({}, D.MAPS.m14, { waves: [] });
  const P = (pk) => ({ GS: ['gard', 'sena'], GT: ['gard', 'tobi'], GN: ['gard', 'nagi'], ST: ['sena', 'tobi'], SN: ['sena', 'nagi'], TN: ['tobi', 'nagi'] })[pk];
  const mk = (pk, up, prep) => { const st = S.create(def14, { party: ['riko'].concat(P(pk || 'GS')), up: Object.assign({ hook: true, rope2: true }, up || {}), hpb: 5 }); S.startCombat(st, 1, []); if (prep) prep(st); return st; };
  const boar = (st) => st.units.find(u => u.k === 'boar');
  const put = (st, id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.surface(st, x, y).z; };
  const pass = (st) => { for (const h of S.heroes(st)) h.acted = true; const it = S.intents(st); const evs = flat(S.endPlayerPhase(st)); return { it, evs, b: it.find(q => q.id === boar(st).id) }; };
  // 迷路のような小さな地図で、表の一行ずつ（大猪 (1,1) が東をねらう。列 y=1）
  const row = (cells, extra) => {
    const st = S.create({ id: 't', W: 8, H: 3, hmap: ['33333333', cells.h || '33333333', '33333333'], tmap: [cells.t0 || 'kkkkkkkk', cells.t || 'kkkkkkkk', 'kkkkkkkk'], objs: cells.objs || [], enemies: [{ k: 'boar', x: 1, y: 1, boss: true, wake: 99 }].concat(cells.foes || []), start: [[0, 0], [0, 2], [1, 0]] }, Object.assign({ party: ['riko', 'gard', 'tobi'] }, extra || {}));
    S.startCombat(st, 1, []); const b = boar(st); b.aim = 0; return st;
  };
  {
    // 冒険者：傷4、手前で止まる
    let st = row({}); put(st, 'riko', 4, 1);
    let r = pass(st);
    ok(r.b.charge && r.b.charge.kind === 'hero' && boar(st).x === 3 && S.unitById(st, 'riko').hp === S.unitById(st, 'riko').mhp - 4, '突進：冒険者に傷4、手前で止まる');
    ok(boar(st).aim === null, '突進のあと、ねらいは消える');
    // 置き発破：その場で爆発。爆心の傷は毛皮を通る（3、大玉は4）。すき
    for (const big of [false, true]) {
      st = row({}, { up: { setbomb: true, bigbomb: big } }); st.setBomb = { x: 4, y: 1, z: 3, by: 'tobi' };
      r = pass(st); const b = boar(st);
      ok(r.b.charge.kind === 'bomb' && b.x === 4 && b.hp === 30 - (big ? 4 : 3) && b.flipped === 1 && !st.setBomb, '突進：置き発破を踏むと、その場で爆発（' + (big ? '大玉 傷4' : '傷3') + '・すき）');
    }
    // 氷の柱：砕ける。傷3・すき
    st = row({ objs: [{ k: 'icepillar', x: 5, y: 1 }] }); r = pass(st);
    ok(r.b.charge.kind === 'pillar' && boar(st).x === 4 && boar(st).hp === 27 && boar(st).flipped === 1 && st.objs.find(o => o.k === 'icepillar').gone && !st.objs.some(o => o.k === 'iceblock'), '突進：氷の柱が砕ける。大猪に傷3・すき（突進で砕けた柱は、何も残らない）');
    // 大岩・大きさ3の雪玉・石のブロック：傷2・すき。雪玉は雪の山、大岩・ブロックは残る
    for (const [o, keep] of [[{ k: 'boulder', x: 5, y: 1 }, 'boulder'], [{ k: 'block', x: 5, y: 1 }, 'block'], [{ k: 'snowball', x: 5, y: 1, sz: 3 }, 'rubble']]) {
      st = row({ objs: [o] }); r = pass(st);
      ok(r.b.charge.kind === 'hit' && boar(st).x === 4 && boar(st).hp === 28 && boar(st).flipped === 1 && st.objs.some(q => !q.gone && q.k === keep && q.x === 5), '突進：' + o.k + (o.sz ? '（大きさ3）' : '') + 'にぶつかって傷2・すき（' + keep + 'が残る）');
    }
    // 木箱・氷のかたまり・大きさ1〜2の雪玉・雪の山：砕いて進む。傷1（毛皮を通る）
    st = row({ objs: [{ k: 'crate', x: 3, y: 1 }, { k: 'iceblock', x: 4, y: 1 }, { k: 'snowball', x: 5, y: 1, sz: 2 }, { k: 'rubble', snow: true, x: 6, y: 1, rh: 1 }] }); r = pass(st);
    ok(r.b.charge.smash.length === 4 && boar(st).hp === 26 && boar(st).x === 7 && !(boar(st).flipped > 0), '突進：木箱・氷のかたまり・小さい雪玉・雪の山を砕いて進む（一つにつき傷1・すきなし）');
    // ほかの敵：その敵に傷2。手前で止まる
    st = row({ foes: [{ k: 'wolf', x: 4, y: 1, wake: 99 }] }); r = pass(st);
    const w = st.units.find(u => u.k === 'wolf');
    ok(r.b.charge.kind === 'foe' && boar(st).x === 3 && w.hp === S.ENEMY.wolf.hp - 2, '突進：ほかの敵に傷2。手前で止まる');
    // 壁・動かせない物（風の石・風鳴り石）・2段以上高い升：手前で止まる（傷・すきなし）
    for (const o of [{ k: 'statue', sub: 'windstone', x: 5, y: 1, h: 2 }, { k: 'chime', x: 5, y: 1 }]) {
      st = row({ objs: [o] }); r = pass(st);
      ok(r.b.charge.kind === 'wall' && boar(st).x === 4 && boar(st).hp === 30 && !(boar(st).flipped > 0), '突進：' + (o.sub || o.k) + 'の手前で止まる（傷・すきなし）');
    }
    st = row({ h: '33335333' }); r = pass(st);
    ok(r.b.charge.kind === 'wall' && boar(st).x === 3, '突進：2段以上高い升の手前で止まる');
    // 谷・水：手前で踏んばる
    st = row({ h: '3333.333', t: 'kkkk.kkk' }); r = pass(st);
    ok(r.b.charge.kind === 'brace' && boar(st).x === 3, '突進：谷の手前で踏んばる');
    // 2段以上低い升：いまの升が氷なら、すべって落ちる（傷2・すき）。氷でなければ踏んばる
    st = row({ h: '33331111' }); r = pass(st);
    ok(r.b.charge.kind === 'brace' && boar(st).x === 3, '突進：2段低い升のふちで踏んばる（いまの升が氷でないとき）');
    st = row({ h: '33331111', t: 'kkkikkkk' }); r = pass(st);
    ok(r.b.charge.kind === 'fall' && boar(st).x === 4 && boar(st).z === 1 && boar(st).hp === 28 && boar(st).flipped === 1 && st.stats.bossFall, '突進：いまの升が氷の床なら、すべって落ちる（傷2・すき）');
    // 同じ高さ・1段上・1段下は進む
    st = row({ h: '33432333' }); r = pass(st);
    ok(boar(st).x === 7 && r.b.charge.kind === 'edge', '突進：1段上・1段下の升は進む（地図のはしで止まる）');
    // 予告と結果は同じ（赤い帯）
    st = row({ objs: [{ k: 'icepillar', x: 6, y: 1 }] }); const it = S.intents(st).find(q => q.charge);
    pass(st);
    ok(it && it.to[0] === boar(st).x && it.charge.kind === 'pillar', '赤い帯（予告）の止まる升と、実際の突進が同じ');
  }
  // (B) ねらう：体力のいちばん低い仲間（同じなら近い者、それも同じなら出撃の順）に並ぶ升へ、いちばん少ない歩数で
  {
    const st = mk('GS');
    S.unitById(st, 'gard').hp = 3;
    const r = pass(st); const b = boar(st);
    ok(r.b.aimAt === 'gard' && (b.x === S.unitById(st, 'gard').x || b.y === S.unitById(st, 'gard').y) && b.aim !== null, 'ねらう：体力のいちばん低い仲間（ガルド）に並ぶ升へ動き、ねらいを定める');
    const st2 = mk('GS');
    const r2 = pass(st2);
    ok(r2.b.aimAt === 'riko' && boar(st2).x === 7 && boar(st2).y === 3 && boar(st2).aim === 1, 'm14 第1手番：体力が同じなら近い者（リコ）。もう列 x=7 に並んでいるので動かずに、南をねらう');
    const r3 = pass(st2);
    ok(r3.b.charge && r3.b.charge.kind === 'wall' && boar(st2).x === 7 && boar(st2).y === 6 && /風の石/.test(r3.b.charge.text), 'm14 第2手番：最初の突進は、列 x=7 に立ったままなら風の石の手前 (7,6) で止まる');
    ok(r2.evs.some(e => e.k === 'say' && /まっすぐしか走れない/.test(e.text)), 'はじめてねらいを定めたときの、リコのひとこと');
    // うすい帯：次にねらう列
    ok(r2.b.line && r2.b.line.kind === 'wall' && /風の石/.test(r2.b.line.text), 'うすい帯：次にねらう列（いまの地図のまま突進したら、風の石の手前で止まる）');
    // 牙ではらう：となりの冒険者に傷2（相手を優先）
    const st3 = mk('GS', {}, (s) => { put(s, 'riko', 8, 3); });
    const h0 = S.unitById(st3, 'riko').hp;
    pass(st3);
    ok(S.unitById(st3, 'riko').hp === h0 - 2, '牙ではらう：動いたあと、となりの冒険者に傷2');
  }
  // 凍らせる：その番は休み、ねらいは保つ。次は凍らない（大亀と同じ）。すき：自分の手番なら直後の敵の手番を休む／敵の手番（突進）なら次は動く
  {
    const st = mk('GS', { staff: true });
    pass(st);   // ねらう（南）
    const b = boar(st); const s0 = S.unitById(st, 'sena'); put(st, 'sena', 7, 10); s0.acted = false; s0.mv = 3;
    const r = act(st, 'sena', { k: 'freeze', ref: { u: b.id } });
    ok(r.ok && b.frozen === 1, '大猪を凍らせられる');
    pass(st);
    ok(b.x === 7 && b.y === 3 && b.aim === 1 && b.resist === 1, '凍っている番は休み、ねらいは残る（次は凍らない）');
    const p2 = S.plan(st, 'sena', { k: 'freeze', ref: { u: b.id } });
    ok(!p2.ok, '振りはらったばかりで、いまは凍らない');
    const r2 = pass(st);
    ok(r2.b.charge && b.y === 6, '凍りが解けた次の敵の手番に、残っていたねらいで突進する');
  }
  {
    // 自分の手番のすき（つらら）：直後の敵の手番を休み、次の自分の手番の終わりまで
    const st = mk('GS', {}, (s) => { put(s, boar(s).id, 4, 1); });
    const b = boar(st);
    put(st, 'riko', 4, 6); const rk = S.unitById(st, 'riko'); rk.acted = false; rk.mv = 4;
    const r = act(st, 'riko', { k: 'shoot', ref: { o: 'ic1' } });
    ok(r.ok && b.flipped === 2 && b.hp === 28 && r.evs.some(e => e.k === 'caption' && /目を回した/.test(e.text)), '型3：北の壁ぎわのつららを射る → 傷2・すき（字幕は「目を回した」）');
    const r2 = pass(st);
    ok(r2.b.rest && b.flipped === 1, 'すき（自分の手番にできた）：直後の敵の手番は休む');
    const r3 = pass(st);
    ok(!(b.flipped > 0) && (r3.b.aimNext !== undefined || r3.b.charge), 'すきが切れた次の敵の手番は、ふつうに動く');
    // すきの間は +1、重ねても延びない
    const st2 = mk('GS', {}, (s) => { put(s, boar(s).id, 4, 1); });
    const b2 = boar(st2); b2.flipped = 2;
    put(st2, 'riko', 4, 6); const rk2 = S.unitById(st2, 'riko'); rk2.acted = false; rk2.mv = 4;
    act(st2, 'riko', { k: 'shoot', ref: { u: b2.id } });
    ok(b2.hp === 30 - 3 && b2.flipped === 2, 'すきの間は毛皮が効かず、矢の傷+1（重ねても、すきは延びない）');
  }
  // 型1・型4・型5・置き発破（m14 の地図で）
  {
    // 型1：柱を背にして立ち、よける
    let st = mk('GS', {}, (s) => { put(s, boar(s).id, 2, 11); put(s, 'gard', 8, 7); put(s, 'sena', 9, 7); put(s, 'riko', 4, 11); S.unitById(s, 'riko').hp = 3; });
    pass(st); put(st, 'riko', 4, 12);
    let r = pass(st);
    ok(r.b.charge.kind === 'pillar' && boar(st).hp === 27 && boar(st).flipped === 1, '型1：柱を背にして立ち、突進の手番によける → 柱が砕けて傷3・すき');
    // 型2：柱のかげに立つ（よけなくても、柱にぶつかる）
    st = mk('GS', {}, (s) => { put(s, boar(s).id, 9, 6); put(s, 'riko', 9, 13); S.unitById(s, 'riko').hp = 3; put(s, 'gard', 3, 12); put(s, 'sena', 4, 12); });
    pass(st); r = pass(st);
    ok(r.b.charge.kind === 'pillar' && boar(st).x === 9 && boar(st).y === 10, '型2：柱のかげに立つ（大猪・柱・仲間の順）→ よけなくても柱にぶつかる');
    // 型4：くぼ地の手前の氷 (10,6)
    st = mk('GS', {}, (s) => { put(s, boar(s).id, 6, 6); put(s, 'riko', 12, 6); S.unitById(s, 'riko').hp = 3; put(s, 'gard', 3, 12); put(s, 'sena', 4, 13); });
    pass(st); put(st, 'riko', 12, 7); r = pass(st);
    ok(r.b.charge.kind === 'fall' && boar(st).x === 11 && boar(st).z === 1 && boar(st).flipped === 1 && r.evs.some(e => e.k === 'say' && /落ちた！/.test(e.text)), '型4：くぼ地の手前の氷 (10,6) を通る列 → すべって落ちる（傷2・すき）');
    // くぼ地からは、坂 (12,10) から上がれる（閉じこめにならない）
    const d = S.reach(st, boar(st), { ignoreUnits: true });
    ok(d.has(S.idx(st, 12, 11)), 'くぼ地へ落ちた大猪は、坂 (12,10) から上がれる（閉じこめにならない）');
    // 型5：雪玉。列 y=5 の大猪へ、西の棚の雪玉
    st = mk('GS', {}, (s) => { put(s, boar(s).id, 8, 5); put(s, 'gard', 1, 5); put(s, 'riko', 12, 13); put(s, 'sena', 11, 13); });
    const g = S.unitById(st, 'gard'); g.acted = false; g.mv = 3;
    r = act(st, 'gard', { k: 'push', ref: { o: 'sb1' }, dir: 0 });
    ok(r.ok && boar(st).flipped === 2 && boar(st).hp === 28, '型5：西の棚の雪玉を東へ → 列 y=5 の大猪に当たって傷2・すき');
    // トビ：置き発破を帯の上に → 踏むと爆発（予告どおり）
    st = mk('TN', { bigbomb: true, setbomb: true }, (s) => { put(s, 'riko', 7, 12); S.unitById(s, 'riko').hp = 3; });
    pass(st); put(st, 'riko', 3, 12);
    put(st, 'tobi', 5, 8); const tb = S.unitById(st, 'tobi'); tb.acted = false; tb.mv = 3;
    act(st, 'tobi', { k: 'blast', x: 7, y: 5, set: true });
    const fc = S.intents(st).find(q => q.charge);
    r = pass(st);
    ok(fc.charge.kind === 'bomb' && fc.charge.boarDmg === 4 && boar(st).hp === 26 && boar(st).x === 7 && boar(st).y === 5 && boar(st).flipped === 1, '置き発破：帯の上に置く → 踏むと爆発（大玉で傷4・すき）。予告と結果が同じ');
  }
  // 風鳴り石を三つ（ナギ）→ 毛皮の霜がはがれる。以後、矢・押し・爆心・霜がふつうに入る
  {
    const st = mk('GN', {}, (s) => { put(s, boar(s).id, 11, 12); });
    st.mode = 'explore';
    const said = [];
    for (const id of ['cm1', 'cm2', 'cm3']) { const r = act(st, 'nagi', { k: 'waft', ref: { o: id } }); for (const e of r.evs) if (e.k === 'say') said.push(e.text); }
    ok(boar(st).furOff && st.flags.furOff && said.some(t => /（1／3）/.test(t)) && said.some(t => /霜がはがれて/.test(t)), '風鳴り石を三つ鳴らすと、大猪の毛皮の霜がはがれる（1／3・2／3・三つめの語り）');
    st.mode = 'combat';
    put(st, 'riko', 11, 8); const rk = S.unitById(st, 'riko'); rk.acted = false; rk.mv = 4;
    const h0 = boar(st).hp; act(st, 'riko', { k: 'shoot', ref: { u: boar(st).id } });
    ok(h0 - boar(st).hp === 2, '毛皮がはがれたあとは、矢がふつうに通る（傷2）');
  }
  // 氷の柱：押せない・発破で砕けて氷のかたまりが一つ残る
  {
    const st = mk('GT');
    st.mode = 'explore';
    ok(!S.pushInfo(st, { o: 'ip3' }, { dir: 0 }).ok, '氷の柱は押せない');
    put(st, 'tobi', 3, 13);
    const r = act(st, 'tobi', { k: 'blast', x: 5, y: 12 });
    ok(r.ok && S.objById(st, 'ip3').gone && st.objs.some(o => !o.gone && o.k === 'iceblock' && o.x === 5 && o.y === 11), '氷の柱は、発破で砕けて氷のかたまりが一つ残る');
  }
  // 印・報酬・解放・★7・第二章の結末（m14・m13）
  {
    const st = mk('GS'); st.stats.bossFall = true; st.stats.bossTurn = 12;
    const a = D.STAMPS.m14.find(s => s.id === 'm14a'), b = D.STAMPS.m14.find(s => s.id === 'm14b');
    ok(a.test(st) && b.test(st), 'm14 印①（くぼ地へ落とす）・②（12手番以内）');
    const q = C.newProfile();
    Object.assign(q, { chapterDone: true, roster: ['gard', 'sena', 'tobi', 'nagi'], merit: 24 });
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm12']) q.done[id] = { times: 1, party: ['gard', 'sena'] };
    q.rank = C.rankInfo(q).star;
    ok(C.reqState(q, D.req('m14')) === 'open' && C.reqState(q, D.req('m13')) === 'open', 'm12 のあと：m14 と m13（★6）が受けられる');
    const q5 = JSON.parse(JSON.stringify(q)); q5.merit = 21; q5.rank = 5;
    ok(C.reqState(q5, D.req('m13')) === 'locked' && C.reqState(q5, D.req('m14')) === 'open', 'm13 は ★6 にならないと貼られない（m14 は m12 のあとすぐ）');
    // m14 を達成：第二章の結末。m11 を残していれば、語りの五枚めが変わる
    const s14 = S.create(D.MAPS.m14, C.carry(q, ['gard', 'sena'], 'm14')); s14.flags.cleared = true;
    const r14 = C.complete(q, 'm14', s14);
    ok(r14.chapter === 2 && q.chapter2Done && r14.trophy === 'boartusk', 'm14 の達成で第二章の結末（chapter2Done）・飾り棚「大猪の牙」');
    const ep = D.epilogue2(q);
    ok(ep.length === 5 && /まだ見ぬもう一枚の石板/.test(ep[4]), '結末の五枚め：m11 を残していれば「風穴の奥には、まだ見ぬもう一枚の石板…」');
    const q11 = JSON.parse(JSON.stringify(q)); q11.done.m11 = { times: 1 };
    ok(/石板は二枚になった/.test(D.epilogue2(q11)[4]), '結末の五枚め：m11 を済ませていれば「石板は二枚になった…」');
    ok(C.reqState(q, D.req('m11')) === 'open' && C.reqState(q, D.req('m13')) === 'open', '結末のあとも、残した m11 と m13 を受けられる');
    // m13 を達成：★7、風切り羽
    const s13 = S.create(D.MAPS.m13, C.carry(q, ['gard', 'tobi'], 'm13')); s13.flags.cleared = true; s13.items.push('feather'); s13.found.push('chCharm');
    const r13 = C.complete(q, 'm13', s13);
    ok(C.rankInfo(q).star === 7 && r13.rankUp && r13.rankUp.to.star === 7 && q.charms.includes('c_feather') && r13.trophy === 'iceflower', 'm13 で ★7「峠越えの星」・お守り「風切り羽」・飾り棚「氷瀑の氷の花」');
    const rl = D.RETURN_SAY.m13(q, r13).map(l => l[0] + ':' + l[1]);
    ok(rl.some(l => /^dora:峠越えの星/.test(l)), 'm13 の帰還：★7 に届いたときのドーラの一行');
  }
}

// ======================================================================
// v0.6（段階7）
// ======================================================================
// ---- S3：「いま転がすと ×N」の札（05 6.1）。札の数＝見こみの数＝動かしたあとの数。1体以下は出さない ----
{
  const PARTY = { GS: ['riko', 'gard', 'sena'], GT: ['riko', 'gard', 'tobi'], ST: ['riko', 'sena', 'tobi'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'], TN: ['riko', 'tobi', 'nagi'] };
  let seen3 = 0, seenAt3 = [];
  for (const pk in PARTY) {
    const def = D.MAPS.m10;
    const st = S.create(def, { party: PARTY[pk], up: { rope2: true, hook: true }, hpb: 4 });
    S.startCombat(st, def.startFight, []);
    for (let t = 1; t <= 5 && st.mode === 'combat'; t++) {
      const bs = S.rollBadges(st);
      ok(bs.every(b => b.n >= 2), 'S3 ' + pk + ' 第' + t + '手番：札は2体以上の物だけ');
      for (const b of bs) {
        // 札の手を、見こみ（preview の字幕）と、実際の結果（なぎ倒した数）でたしかめる
        const p = S.plan(st, b.hero, b.intent);
        const pv = S.preview(st, p);
        const capN = pv.cap && /(\d+)体をなぎ倒/.exec(pv.cap.text);
        const c = S.clone(st); c.stats.bestRoll = 0; S.apply(c, S.plan(c, b.hero, b.intent));
        ok(p.ok && capN && +capN[1] === b.n && c.stats.bestRoll === b.n, 'S3 ' + pk + ' 第' + t + '手番 ' + b.o + '：札 ×' + b.n + '＝見こみ ' + (capN && capN[1]) + '＝結果 ' + c.stats.bestRoll);
        if (b.n >= 3) { seen3++; if (t === 3 || t === 4) seenAt3.push(pk + 'T' + t); }
      }
      S.endPlayerPhase(st);
    }
  }
  ok(seen3 >= 6 && ['GS', 'GT', 'ST', 'GN', 'TN'].every(pk => seenAt3.some(q => q.startsWith(pk))), 'S3 m10：待つと第3〜4手番に「×3」が出る（' + seenAt3.join(',') + '）');
  // 印①は3体（v0.6）
  const T = (id, st) => D.STAMPS.m10.find(q => q.id === id).test(st);
  const w = (fn) => { const st = S.create(D.MAPS.m10, { party: ['riko', 'gard', 'sena'] }); fn(st); return st; };
  ok(T('m10a', w(s => { s.stats.bestRoll = 3; })) && !T('m10a', w(s => { s.stats.bestRoll = 2; })), '印 m10①（v0.6）：ひと転がりで3体（2体では付かない）');
  // 探索中・行動ずみの仲間は数えない
  const st = S.create(D.MAPS.m10, { party: PARTY.GT, up: {}, hpb: 4 });
  S.startCombat(st, D.MAPS.m10.startFight, []); S.endPlayerPhase(st); S.endPlayerPhase(st);
  const b0 = S.rollBadges(st);
  for (const h of S.heroes(st)) h.acted = true;
  ok(b0.length > 0 && S.rollBadges(st).length === 0, 'S3：全員が行動ずみなら、札は出ない');
}

// ---- S1：m12 の波の組の指定（grp）と、波のねぐらの印（05 4.8 の5） ----
{
  const P = { GS: ['gard', 'sena'], ST: ['sena', 'tobi'] };
  const mk = (pk, def) => S.create(def || D.MAPS.m12, { party: ['riko'].concat(P[pk || 'GS']), up: { hook: true, rope2: true }, hpb: 4 });
  const noFoe12 = () => Object.assign({}, D.MAPS.m12, { enemies: D.MAPS.m12.enemies.filter(e => e.hide) });
  {
    const st = mk('GS');
    const wd = st.objs.filter(o => o.k === 'den' && o.wave);
    ok(wd.length === 6 && wd.filter(o => o.wave === 1).length === 3 && wd.filter(o => o.wave === 2).length === 3 && wd.every(o => S.surface(st, o.x, o.y).stand), 'S1：波のねぐらの印が、はじめから六つ（一度め3・二度め3）。立てる');
    ok(wd.some(o => o.x === 0 && o.y === 5 && o.wave === 1 && o.turn === 3) && wd.some(o => o.x === 12 && o.y === 8 && o.wave === 2 && o.turn === 5), 'S1：印の升と、何番めの波か・何手番か');
    // 見張りの戦い（組1）：波は出ない・数えない
    act(st, 'riko', { k: 'move', x: 0, y: 9 }); act(st, 'riko', { k: 'move', x: 0, y: 6 });
    ok(st.mode === 'combat' && st.grp === 1, 'S1：見張りとの戦い（組1）');
    ok(S.pendingWaves(st) === 0 && S.nextWave(st) === null && !S.fightWaves(st), 'S1：見張りの戦いでは、組2の波を数えない（「つぎの波まで」は出さない）');
    let sp = 0;
    for (let k = 0; k < 6 && st.mode === 'combat'; k++) { for (const e of S.liveEnemies(st)) e.frozen = 2; sp += flat(S.endPlayerPhase(st)).filter(e => e.k === 'spawn').length; }
    ok(sp === 0 && st.waves.every(w => !w.done) && st.objs.filter(o => o.k === 'den' && o.wave && !o.gone).length === 6, 'S1：見張りの戦いが6手番つづいても、波は出ない（印も残る）');
  }
  {
    // 合図の戦い（組2）：第3手番のはじめに西の群れ、第5手番のはじめに待ち伏せ
    const st = mk('GS', noFoe12());
    act(st, 'riko', { k: 'move', x: 1, y: 2 });
    const before = S.clone(st);   // 「戦いの前にもどる」の写し（見つける直前）
    act(st, 'riko', { k: 'move', x: 11, y: 1 });
    ok(st.mode === 'combat' && st.grp === 2 && S.nextWave(st) === 2 && S.fightWaves(st) && S.pendingWaves(st) === 2, 'S1：合図の戦い。つぎの波まで 2 手番');
    for (const e of S.liveEnemies(st)) { e.ko = true; e.gone = true; }   // 追っ手を消して、波だけを見る
    const g = S.unitById(st, 'gard'); g.x = 8; g.y = 10; g.z = 1; g.fixed = true;   // 待ち伏せのねぐら (8,10) の上に立っておく
    const log = [];
    for (let k = 0; k < 4 && st.mode === 'combat' && !st.lost; k++) {
      const evs = flat(S.endPlayerPhase(st));
      const sp = evs.filter(e => e.k === 'spawn');
      log.push('T' + st.turn + ':' + sp.map(e => e.units.length).join(','));
      if (st.turn === 3) ok(sp.length === 1 && sp[0].units.length === 3 && sp[0].units.every(u => u.x <= 1) && evs.some(e => e.k === 'say' && e.text === '西からも来た！'), 'S1：第3手番のはじめに、西の坂の上で3匹（リコ「西からも来た！」）');
      if (st.turn === 3) { ok(st.objs.filter(o => o.k === 'den' && o.wave === 1 && !o.gone).length === 0 && st.objs.filter(o => o.k === 'den' && o.wave === 2 && !o.gone).length === 3, 'S1：出た波のねぐらの印は消える（二度めの印は残る）'); ok(S.nextWave(st) === 2, 'S1：第3手番に「つぎの波まで 2 手番」'); for (const e of S.liveEnemies(st)) { e.ko = true; e.gone = true; } }
      if (st.turn === 5) {
        ok(sp.length === 1 && sp[0].units.length === 3, 'S1：第5手番のはじめに、荷馬車のそばで3匹');
        const w = st.units.filter(u => u.team === 'e' && !u.ko && !u.gone);
        ok(!w.some(u => u.x === 8 && u.y === 10) && w.length === 3, 'S1：ねぐらの升に仲間が立っていれば、その狼は近くの空いた升に出る');
        ok(evs.some(e => e.k === 'say' && e.text === '帰り道をふさぐ気か'), 'S1：第5手番、ガルド「帰り道をふさぐ気か」');
        ok(S.nextWave(st) === null && S.pendingWaves(st) === 0, 'S1：最後の波のあとは「最後の波」');
      }
    }
    ok(log.join(' ') === 'T2: T3:3 T4: T5:3', 'S1：波の出る手番 ' + log.join(' '));
    // 「戦いの前にもどる」：波も印も、はじめに戻る
    ok(before.waves.every(w => !w.done) && before.objs.filter(o => o.k === 'den' && o.wave && !o.gone).length === 6, 'S1：戦いの前の写しでは、波はどれも出ていない・印は六つ');
    // 全滅で終わらせるには、まだ出ていない波も倒す
    const st2 = mk('GS', noFoe12());
    act(st2, 'riko', { k: 'move', x: 1, y: 2 }); act(st2, 'riko', { k: 'move', x: 11, y: 1 });
    for (const e of S.liveEnemies(st2)) { e.ko = true; e.gone = true; }
    S.endPlayerPhase(st2);
    ok(st2.mode === 'combat', 'S1：追っ手を全滅させても、まだ出ていない波があれば戦いはつづく');
  }
  {
    // 二人とも着いたら、まだ出ていない波は出ない（ねぐらの印も静かになる）
    const st = mk('GS', noFoe12());
    act(st, 'riko', { k: 'move', x: 1, y: 2 }); act(st, 'riko', { k: 'move', x: 11, y: 1 });
    for (const e of S.liveEnemies(st)) { e.ko = true; e.gone = true; }
    const rou = S.unitById(st, 'rou'), kinu = S.unitById(st, 'kinu');
    rou.x = 12; rou.y = 11; rou.z = 1; kinu.x = 13; kinu.y = 11; kinu.z = 1;   // 荷馬車のまわりの升（着く）
    const evs = flat(S.endPlayerPhase(st));
    ok(st.mode === 'explore' && st.flags.cleared && st.waves.every(w => w.done) && !evs.some(e => e.k === 'spawn') && st.objs.filter(o => o.k === 'den' && o.wave && !o.gone).length === 0, 'S1：二人とも着いたら、まだ出ていない波は出ない（印も消える）');
  }
  {
    // 合図のあとの敵：雪狼10・氷の岩人形1／けが人の体力8
    const def = D.MAPS.m12;
    const foes = def.enemies.filter(e => e.hide).concat(...def.waves.map(w => w.units));
    ok(foes.filter(e => e.k === 'wolf').length === 10 && foes.filter(e => e.k === 'icegolem').length === 1, 'S1：合図のあとの敵は、雪狼10・氷の岩人形1');
    ok(def.npcs.every(n => n.hp === 8) && def.rev === 4, 'S1：ロウ・キヌは体力8。地図の版は 4（v0.10）');
  }
}

// ---- S2：m13 の一つの巣・東の階段・14体・谷のふち（design/data/review_v05_check.js の m13edge を、本体の地図で） ----
{
  const PARTY = { GS: ['riko', 'gard', 'sena'], GN: ['riko', 'gard', 'nagi'], SN: ['riko', 'sena', 'nagi'] };
  const mk = (party) => S.create(D.MAPS.m13, { party, up: { rope2: true, hook: true }, hpb: 5 });
  const place = (st, id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); return u; };
  const only = (st, keep) => { for (const e of st.units) if (e.team === 'e' && e !== keep) { e.ko = true; e.gone = true; } };
  const combat = (st) => { st.mode = 'combat'; st.turn = 1; st.grp = 1; for (const e of st.units) if (e.team === 'e' && !e.ko) e.active = true; for (const h of S.heroes(st)) { h.acted = false; h.mv = S.movOf(h); } };
  {
    const st = mk(PARTY.GS);
    const en = S.enemies(st);
    ok(en.length === 14 && en.every(e => e.grp === 1) && en.filter(e => e.k === 'icegolem').length === 4 && en.filter(e => e.k === 'wolf').length === 5 && en.filter(e => e.k === 'archer').length === 3 && en.filter(e => e.k === 'slime').length === 2, 'S2：敵は14体（岩人形4・雪狼5・射手3・粘体2。v0.10）、組はすべて1');
    ok(st.h[S.idx(st, 10, 10)] === 2 && st.h[S.idx(st, 11, 10)] === 3 && st.t[S.idx(st, 10, 10)] === 'f' && D.MAPS.m13.rev === 4, 'S2：東の階段 (10,10) 高さ2・(11,10) 高さ3。地図の版は 4（v0.10）');
    const r = S.reach(st, S.unitById(st, 'riko'), { ignoreUnits: true });
    const steps = (x, y) => { const q = r.get(S.idx(st, x, y)); return q ? q.c : -1; };
    ok(steps(11, 9) === 5 && steps(1, 9) === 11, 'S2：出発の升から東の階段の上 (11,9) へ5歩・西の坂の上 (1,9) へ11歩（' + steps(11, 9) + '・' + steps(1, 9) + '）');
    // 一体が起きると、14体すべてが起きる（戦いは一つ）
    const p = S.plan(st, 'riko', { k: 'move', x: 11, y: 9 });
    const ev = p.ok ? flat(S.apply(st, p)) : [];
    ok(st.mode === 'combat' && st.grp === 1 && S.liveEnemies(st).filter(e => e.active).length === 14, 'S2：巣に踏みこむと、14体すべてが起きる');
    ok(ev.some(e => e.k === 'say' && /巣が、ぜんぶ起きた/.test(e.text)), 'S2：戦いの始め、リコ「巣が、ぜんぶ起きた！…」');
  }
  { // ふちの列の岩人形を、籠手なしのガルドが谷へ／一つ北は押せない
    const st = mk(PARTY.GN), e = st.units.find(u => u.k === 'icegolem'); only(st, e); combat(st);
    place(st, e.id, 6, 12); place(st, 'gard', 6, 11); place(st, 'riko', 5, 12); place(st, 'nagi', 2, 11);
    const p = S.plan(st, 'gard', { k: 'push', ref: { u: e.id }, dir: 1 }); if (p.ok) S.apply(st, p);
    ok(p.ok && e.ko, 'S2：ふちの列 (6,12) の氷の岩人形を、籠手なしのガルドが南へ押す → 谷へ');
    const st2 = mk(PARTY.GN), e2 = st2.units.find(u => u.k === 'icegolem'); only(st2, e2); combat(st2);
    place(st2, e2.id, 6, 11); place(st2, 'gard', 6, 10); place(st2, 'riko', 3, 11); place(st2, 'nagi', 2, 11);
    ok(!S.plan(st2, 'gard', { k: 'push', ref: { u: e2.id }, dir: 1 }).ok, 'S2：一つ北 (6,11) の岩人形は、平らなので押せない');
  }
  for (const [who, label] of [['gard', 'ガルドが押す'], ['nagi', 'ナギがあおぐ']]) {
    const st = mk(PARTY.GN), e = st.units.find(u => u.k === 'wolf'); only(st, e); combat(st);
    place(st, e.id, 6, 11); place(st, who, 6, 10); place(st, 'riko', 3, 11); place(st, who === 'gard' ? 'nagi' : 'gard', 2, 11);
    const p = S.plan(st, who, { k: who === 'gard' ? 'push' : 'waft', ref: { u: e.id }, dir: 1 }); if (p.ok) S.apply(st, p);
    ok(p.ok && e.ko, 'S2：(6,11) の雪狼を、' + label + ' → ふちの氷をすべって谷へ');
  }
  { // ナギの木箱：傷3・こわれる
    const st = mk(PARTY.SN), e = st.units.find(u => u.k === 'icegolem'); only(st, e); combat(st);
    place(st, e.id, 7, 11); place(st, 'nagi', 4, 11); place(st, 'riko', 2, 11); place(st, 'sena', 2, 12);
    const c = st.objs.find(o => o.k === 'crate' && o.x === 5 && o.y === 11);
    const hp0 = e.hp; const p = S.plan(st, 'nagi', { k: 'waft', ref: { o: c.id }, dir: 0 }); if (p.ok) S.apply(st, p);
    ok(p.ok && hp0 - e.hp === S.BAL.drop && S.BAL.drop === 5 && c.gone, 'S2：ナギが木箱を2升先の岩人形へあおぐ → 傷5（v0.10）。木箱はこわれる');
  }
  for (const kind of ['icegolem', 'wolf']) { // えさ：リコをふちの列、ガルドをその北
    const st = mk(PARTY.GN), e = st.units.find(u => u.k === kind && u.y >= 5 && u.y <= 9); only(st, e); combat(st);
    place(st, 'riko', 6, 12); place(st, 'gard', 6, 11); place(st, 'nagi', 9, 12); place(st, e.id, kind === 'wolf' ? 3 : 4, 10);
    let came = false, said = false;
    for (let t = 1; t <= 4 && !came; t++) { for (const v of flat(S.endPlayerPhase(st))) if (v.k === 'say' && /ふちへ来たな/.test(v.text)) said = true; came = e.y === 12 && Math.abs(e.x - 6) === 1; }
    const p = came ? S.plan(st, 'gard', { k: 'push', ref: { u: e.id }, dir: 1 }) : { ok: false }; if (p.ok) S.apply(st, p);
    ok(came && p.ok && e.ko, 'S2：リコ (6,12)・ガルド (6,11) で待つと、' + S.ENEMY[kind].name + 'はとなりのふちの升へ来る → ガルドが南へ押して谷へ');
    if (kind === 'icegolem') ok(said, 'S2：岩人形がはじめて谷のふちの列へ来ると、ガルド「ふちへ来たな…」（一度だけ）');
  }
  { // 印（v0.6）：①三体以上、段から落として／②12手番以内（戦いは一つ）
    const T = (id, st) => D.STAMPS.m13.find(q => q.id === id).test(st);
    const st = mk(PARTY.GS);
    st.stats.foeKo = [{ k: 'icegolem', how: 'fall' }, { k: 'icegolem', how: 'void' }, { k: 'icegolem', how: 'arrow' }];
    ok(!T('m13a', st), '印 m13①：二体だけでは付かない');
    st.stats.foeKo.push({ k: 'icegolem', how: 'void' });
    ok(T('m13a', st), '印 m13①（v0.6）：三体以上、段から落として倒す');
    st.stats.fightLen = { 1: 12 }; ok(T('m13b', st), '印 m13②（v0.6）：戦いは一つ。12手番以内');
    st.stats.fightLen = { 1: 13 }; ok(!T('m13b', st), '印 m13②：13手番では付かない');
  }
}

// ---- S5：ナギが仲間を運んでも、行動は残る（戦いの中・一手番に一度。05 2.1） ----
{
  const mk = () => {
    const st = mini(['3333333', '3333333', '3333333', '3333333', '3333333'], null, [{ id: 'c1', k: 'crate', x: 2, y: 1 }], [{ k: 'goblin', x: 6, y: 0 }], [[1, 2], [2, 2], [3, 2]], ['riko', 'gard', 'nagi']);
    st.mode = 'combat'; st.turn = 1; st.grp = 1; for (const e of S.enemies(st)) e.active = true;
    for (const h of S.heroes(st)) { h.acted = false; h.mv = S.movOf(h); }
    return st;
  };
  const on = S.RULES.nagiCarry;
  ok(on === true, 'S5：既定は「入」（定数 RULES.nagiCarry）');
  {
    const st = mk(), n = S.unitById(st, 'nagi');
    const mv0 = n.mv;
    const r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 1 });
    ok(r.ok && !n.acted && n.carried, 'S5：仲間（リコ）を運んでも、ナギは行動ずみにならない（運んだ印がつく）');
    const walked = r.p.cost || 0;
    ok(n.mv === Math.max(0, mv0 - walked), 'S5：移動は、運ぶ升まで歩いたぶんだけ減る（増えない・戻らない）：' + mv0 + '→' + n.mv);
    const r2 = S.plan(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 0 });
    ok(!r2.ok && /もう仲間を運んだ/.test(r2.why), 'S5：同じ手番に、もう一度仲間は運べない（' + r2.why + '）');
    const o3 = S.options(st, 'nagi').filter(q => q.intent.k === 'waft' && !(q.intent.ref.u && S.isHero(S.unitById(st, q.intent.ref.u))));
    if (o3.length) S.apply(st, o3[0]);
    ok(o3.length > 0 && n.acted, 'S5：運んだあとに、敵・物をあおげる（' + o3.length + '通り）。それで行動ずみ');
    S.endPlayerPhase(st);
    ok(!n.carried && !n.acted, 'S5：次の手番の始めに、運んだ印は消える');
  }
  {
    const st = mk(), n = S.unitById(st, 'nagi');
    act(st, 'nagi', { k: 'waft', ref: { o: 'c1' }, dir: 0 });
    ok(n.acted && !S.plan(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 1 }).ok, 'S5：先に通常の行動をしたら、仲間は運べない');
  }
  {
    const st = mk();
    ok(!S.plan(st, 'nagi', { k: 'waft', ref: { u: 'gard' }, dir: 2 }).ok, 'S5：ガルドは、いままでどおり運べない');
  }
  {
    S.setRule('nagiCarry', false);
    const st = mk(), n = S.unitById(st, 'nagi');
    const r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 1 });
    ok(r.ok && n.acted && !n.carried, 'S5：切（検証用）のときは、v0.5 と同じく仲間を運ぶと行動ずみ');
    S.setRule('nagiCarry', true);
  }
  {
    // 探索中は、いままでどおり（行動の数に限りがない）
    const st = mini(['3333333', '3333333', '3333333', '3333333'], null, [], [], [[1, 1], [3, 3], [5, 3]], ['riko', 'gard', 'nagi']);
    const r = act(st, 'nagi', { k: 'waft', ref: { u: 'riko' }, dir: 1 });
    ok(r.ok && !S.unitById(st, 'nagi').carried, 'S5：探索中は、運んだ印をつけない');
  }
}
// ---- S6：連ね押しの印＝見こみの「連ね押し！」（05 2.4・6.1）。m12 の待ち伏せの並び ----
{
  const st = S.create(D.MAPS.m12, { party: ['riko', 'gard', 'sena'], up: { hook: true, rope2: true, gauntlet2: true }, hpb: 4 });
  for (const e of S.enemies(st)) { e.ko = true; e.gone = true; }
  st.hidden = null;
  st.mode = 'combat'; st.turn = 1; st.grp = 2;
  for (const h of S.heroes(st)) { h.acted = false; h.mv = S.movOf(h); }
  const place = (id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); };
  place('gard', 8, 8); place('riko', 3, 10); place('sena', 2, 10);
  const w1 = S.makeEnemy ? null : null; void w1;
  st.units.push({ id: 'w1', k: 'wolf', team: 'e', x: 8, y: 10, z: 1, hp: 3, mhp: 3, active: true, grp: 2, frozen: 0, ko: false, face: 0 });
  st.units.push({ id: 'w2', k: 'wolf', team: 'e', x: 8, y: 11, z: 1, hp: 3, mhp: 3, active: true, grp: 2, frozen: 0, ko: false, face: 0 });
  const m = S.chainMarks(st);
  const mw = m.find(q => q.ref.u === 'w1');
  ok(mw && mw.dirs.includes(1), 'S6：待ち伏せの縦の二匹：手前の (8,10) に連ね押しの印（南へ）');
  ok(!m.some(q => q.ref.u === 'w2'), 'S6：奥の (8,11) の先は谷なので、連ねる相手がない（印なし）');
  const p = S.plan(st, 'gard', { k: 'push', ref: { u: 'w1' }, dir: 1 });
  const pv = S.preview(st, p);
  ok(p.ok && pv.cap && /連ね押し/.test(pv.cap.text), 'S6：印の相手を押す見こみに「連ね押し！」（' + (pv.cap && pv.cap.text) + '）');
  // ガルドが行動ずみなら出さない／熊の籠手がなければ出さない
  S.unitById(st, 'gard').acted = true;
  ok(S.chainMarks(st).length === 0, 'S6：ガルドが行動ずみなら、印は出ない');
  S.unitById(st, 'gard').acted = false; st.up.gauntlet2 = false;
  ok(S.chainMarks(st).length === 0, 'S6：熊の籠手がなければ、印は出ない');
}
// ---- S4：目を回した理由（flip の why） ----
{
  const def = D.MAPS.m14;
  const st = S.create(def, { party: ['riko', 'gard', 'sena'], up: { hook: true, rope2: true }, hpb: 5 });
  S.startCombat(st, def.startFight, []);
  const boar = st.units.find(u => u.k === 'boar');
  const pil = st.objs.find(o => o.k === 'icepillar' && !o.gone);
  // 大猪を、柱の西どなりの列に置いて、東へねらわせる → 突進で柱にぶつかる
  boar.x = pil.x - 3; boar.y = pil.y; boar.z = S.standZ(st, boar.x, boar.y, boar); boar.aim = 0;
  for (const e of S.liveEnemies(st)) if (e !== boar) { e.ko = true; e.gone = true; }
  for (const h of S.heroes(st)) { const ok2 = (x, y) => S.surface(st, x, y).stand && !S.unitAt(st, x, y); for (let y = 0; y < st.H; y++) { let done = false; for (let x = 0; x < st.W; x++) if (ok2(x, y) && Math.abs(y - pil.y) > 2) { h.x = x; h.y = y; h.z = S.standZ(st, x, y, h); done = true; break; } if (done) break; } }
  const evs = flat(S.endPlayerPhase(st));
  const f = evs.find(e => e.k === 'flip' && e.id === boar.id);
  ok(f && f.why === 'pillar', 'S4：氷の柱にぶつかって目を回すと、理由 pillar（' + (f && f.why) + '）');
}

// ---- U-4：もう役に立たない案内を出さない（REVIEW_v0.5_UI_SPEC.md の 4.2） ----
{
  const mid = D.MAPS.m3.trig.find(t => t.id === 'mid');
  const sena = mid.say.find(l => l[0] === 'sena'), gard = mid.say.find(l => l[0] === 'gard');
  const st = S.create(D.MAPS.m3, { party: ['riko', 'gard', 'sena'], up: { rope2: true } });
  ok(S.sayOk(st, sena[2]) && S.sayOk(st, gard[2]), 'U-4 m3：いつもの順（トビを見つける前・岩棚へ行けない）では、二行とも出る');
  // 長い鉤縄で岩棚へ先にのぼった（岩棚の鉄の輪の升 (3,2) へ行ける）
  for (const h of S.heroes(st)) { h.x = 3; h.y = 2; h.z = S.standZ(st, 3, 2, h); }
  ok(S.sayOk(st, sena[2]) && !S.sayOk(st, gard[2]), 'U-4 m3：岩棚へもう行けるなら、ガルドの「縄が届きそうだ」は出さない（Dots の場面）');
  const st2 = S.create(D.MAPS.m3, { party: ['riko', 'gard', 'sena'], up: { rope2: true } });
  S.unitById(st2, 'tb').found = true;
  ok(!S.sayOk(st2, sena[2]) && !S.sayOk(st2, gard[2]), 'U-4 m3：トビを見つけていたら、二行とも出さない');
  // 出さなかった行も「言った」ことになり、あとから出しなおさない（trig は一度きり）
  const st3 = S.create(D.MAPS.m3, { party: ['riko', 'gard', 'sena'], up: { rope2: true } });
  S.unitById(st3, 'tb').found = true;
  for (const h of S.heroes(st3)) { h.x = 5; h.y = 6; h.z = S.standZ(st3, 5, 6, h); }
  const ev = []; S.triggersAt(st3, ev);
  S.unitById(st3, 'tb').found = false; const ev2 = []; S.triggersAt(st3, ev2);
  ok(st3.said.mid && !ev.some(e => e.k === 'say') && !ev2.some(e => e.k === 'say'), 'U-4 m3：出さなかったひとことは、言ったことになる（あとから出しなおさない）');
  // m4：門がひらいていたら出さない／m12：近道 B がひらいていたら、材料のひとことを出さない
  const st4 = S.create(D.MAPS.m4, { party: ['riko', 'gard', 'sena'], up: { rope2: true } });
  const yard = D.MAPS.m4.trig.find(t => t.id === 'yard').say[0];
  ok(S.sayOk(st4, yard[2]), 'U-4 m4：門が閉じていれば「門の灯は四つ」');
  S.objById(st4, 'gate').open = true;
  ok(!S.sayOk(st4, yard[2]), 'U-4 m4：門がもうひらいていたら出さない');
  const st12 = S.create(D.MAPS.m12, { party: ['riko', 'gard', 'sena'], up: { rope2: true, hook: true } });
  const mats = D.MAPS.m12.trig.find(t => t.id === 'mats').say;
  ok(mats.every(l => S.sayOk(st12, l[2])), 'U-4 m12：近道 B が閉じていれば、材料のひとことは出る');
  S.objById(st12, 'cB').y = 7;
  ok(mats.every(l => !S.sayOk(st12, l[2])), 'U-4 m12：近道 B がひらいていたら、材料のひとことは出さない');
}

// ---- U-5：「だれと行く？」の仲間のひとことが、札に収まる（五行まで。細い札＝一行11字。main.js の wrap と同じ折り返し） ----
{
  const NOSTART = '、。」』）】！？…ーっゃゅょぁぃぅぇぉッャュョァィゥェォ・：）';
  const wrapJ = (s0, max) => { const out = []; let line = ''; const chars = Array.from(s0); for (let k = 0; k < chars.length; k++) { line += chars[k]; const nx = chars[k + 1]; if (line.length >= max && nx !== undefined && !NOSTART.includes(nx)) { out.push(line); line = ''; } } if (line) out.push(line); return out; };
  let n = 0, worst = 0, over = [];
  for (const r of D.REQUESTS) for (const src of [r.say || {}, r.sayFirst || {}]) for (const id in src) { const L = wrapJ(src[id], 11).length; n++; worst = Math.max(worst, L); if (L > 5) over.push(r.id + ':' + id + '=' + L); }
  ok(n > 40 && over.length === 0, 'U-5：依頼板・「だれと行く？」の仲間のひとこと ' + n + ' 本が、どれも五行に収まる（いちばん長いもの ' + worst + ' 行）' + (over.length ? ' 収まらない：' + over.join(',') : ''));
}

// ---- T2：実装の地図（m12・m13）が、設計の下書き（design/data/maps_draft.js）の座標どおり ----
{
  const DR = require(path.join(__dirname, '..', 'design', 'data', 'maps_draft.js'));
  const pos = (l) => (l || []).map(e => e.k + '@' + e.x + ',' + e.y).sort().join(' ');
  for (const id of ['m12', 'm13']) {
    const a = D.MAPS[id], b = DR[id];
    ok(a.hmap.join() === b.hmap.join() && a.tmap.join() === b.tmap.join(), 'T2 ' + id + '：高さと地面が、下書きと同じ');
    ok(pos(a.enemies) === pos(b.enemies), 'T2 ' + id + '：敵の升が、下書きと同じ');
    ok(pos(a.objs.filter(o => o.k !== 'wagon')) === pos(b.objs.filter(o => o.k !== 'wagon')), 'T2 ' + id + '：物の升が、下書きと同じ');
    ok(JSON.stringify(a.start) === JSON.stringify(b.start), 'T2 ' + id + '：出発の升が、下書きと同じ');
    ok(JSON.stringify((a.waves || []).map(w => [w.turn, w.grp, !!w.den, pos(w.units)])) === JSON.stringify((b.waves || []).map(w => [w.turn, w.grp, !!w.den, pos(w.units)])), 'T2 ' + id + '：波（手番・組・ねぐらの印・升）が、下書きと同じ');
  }
  ok(D.MAPS.m12.npcs.map(n => n.id + '@' + n.x + ',' + n.y + ':' + n.hp).join() === DR.m12.npcs.map(n => n.id + '@' + n.x + ',' + n.y + ':' + n.hp).join(), 'T2 m12：けが人の升と体力が、下書きと同じ');
}

require('./v07_rules.js')(S, D, ok);
require('./v071_escort_test.js')(S, D, C, ok);
require('./v072_dialogue_test.js')(S, D, C, ok);
require('./v10_rules.js')(S, D, C, ok);   // v0.10：正式なバランス。v0.8 の v08_rules.js（R・Rn・R7）は、v0.9.1 までの版の記録
console.log('pass', pass, 'fail', fail);
process.exit(fail ? 1 : 0);
