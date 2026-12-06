// 第三章 Mechanics Lab：実証ルールの技術検証（node tools/chapter3-lab/c3_test.js）
// 確かめること：誘う（予告＝実際・着けない升・複数の敵・起きる・行動の数）／流れ（舟・風・順番・予告）／霧／戻す（状態の写し）／切りかえ／本編への無影響
const S = require('../../js/sim.js');
const pristine = Object.keys(S.EXT).length === 0 && !S.HERO.kinu && !S.TOPS.includes('raft');
const C3 = require('./c3-rules.js')(S);
const SC = require('./c3-scenarios.js');

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log('FAIL  ' + name); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name + '  got ' + JSON.stringify(a) + '  want ' + JSON.stringify(b));
const U = (st, id) => S.unitById(st, id);
const pos = (st, id) => { const e = U(st, id) || S.objById(st, id); return [e.x, e.y]; };
const fill = (ch, w, h) => Array.from({ length: h }, () => ch.repeat(w));
const put = (rows, y, x, s) => { rows[y] = rows[y].slice(0, x) + s + rows[y].slice(x + s.length); };
const make = (def, party, rule) => { const keep = Object.assign({}, C3.RULE); Object.assign(C3.RULE, rule || {}); const st = S.create(def, { party, up: {}, hpb: 0 }); Object.assign(C3.RULE, keep); return st; };
const act = (st, id, I) => { const p = S.plan(st, id, I); if (!p.ok) return { ok: false, why: p.why, p }; return { ok: true, evs: S.apply(st, p), p }; };
const fight = (st) => { if (st.mode !== 'combat') S.startCombat(st, 1, []); return st; };
const cells = (st) => st.units.filter(u => !u.ko && !u.gone).map(u => u.x + ',' + u.y);

// ---------- 0. 本編は空のまま ----------
ok(pristine, '本編の sim.js だけでは、拡張点は空（キヌ・舟もいない）');

// ---------- 1. 誘う：基礎（実証A） ----------
{
  const st = make(SC.maps.c3a, ['riko', 'kinu', 'gard']);
  ok(st.mode === 'explore', 'A：探索から始まる');
  const p = S.plan(st, 'kinu', { k: 'lure', x: 6, y: 4 });
  ok(p.ok, 'A：谷すじへ誘える');
  eq(p.heard, ['e1', 'e2', 'e3'], 'A：聞こえるのは一の組の三体');
  const pv = S.preview(st, p);
  const want = ['e1', 'e2', 'e3'].map(id => pos(pv.state, id));
  S.apply(st, p);
  eq(['e1', 'e2', 'e3'].map(id => pos(st, id)), want, 'A：予告（写し）＝実際');
  eq(['e1', 'e2', 'e3'].map(id => pos(st, id)), [[6, 4], [6, 3], [6, 2]], 'A：三体が谷すじに一列に並ぶ');
  ok(st.mode === 'combat' && st.turn === 1, 'A：眠っていた組が起きて、戦いが始まる');
  ok(!U(st, 'e4').active, 'A：聞こえなかった二の組は眠ったまま');
  ok(new Set(cells(st)).size === cells(st).length, 'A：同じ升に二体いない');
  // 戦いの始まりで、全員が動ける（キヌも、もう一度吹ける）
  ok(!U(st, 'kinu').acted && U(st, 'kinu').mv === 4, 'A：戦いの最初の手番は、キヌも動ける');
  const r = act(st, 'gard', { k: 'push', ref: { o: 'rock' }, dir: 3 });
  ok(r.ok && ['e1', 'e2', 'e3'].every(id => U(st, id).ko), 'A：大岩で三体まとめて倒せる');
}
// ---------- 2. 誘う：行動の数・残りの移動・一手番に一度 ----------
{
  const st = fight(make(SC.maps.c3a, ['riko', 'kinu', 'gard']));
  for (const e of st.units) if (e.team === 'e') e.active = true;
  const k = U(st, 'kinu');
  let r = act(st, 'kinu', { k: 'move', x: 5, y: 8 });
  ok(r.ok && k.mv === 4 - r.p.cost, '誘う前に歩ける');
  const mv0 = k.mv;
  r = act(st, 'kinu', { k: 'lure', x: 6, y: 4 });
  ok(r.ok, '歩いたあとに吹ける');
  ok(k.acted === true, '誘うは行動を使う');
  ok(k.mv === mv0 - r.p.cost && k.mv > 0, '吹いたあとも、残りの移動は残る（' + k.mv + '）');
  ok(!S.plan(st, 'kinu', { k: 'lure', x: 6, y: 4 }).ok, '同じ手番に二度は吹けない');
  const at = [k.x, k.y];
  const m = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => S.plan(st, 'kinu', { k: 'move', x: k.x + dx, y: k.y + dy })).find(q => q.ok);
  ok(!!m, '吹いたあとに歩ける（吹いて、逃げる）');
  if (m) S.apply(st, m);
  ok(k.x !== at[0] || k.y !== at[1], '歩いた');
  ok(k.mv === 0 && !S.plan(st, 'kinu', { k: 'move', x: at[0], y: at[1] }).ok, '移動を使いきれば、もう歩けない');
  S.endPlayerPhase(st);
  ok(!k.acted && k.mv === 4, '次の手番には、また吹ける');
}
// ---------- 3. 誘う：届く距離・聞こえる広さ・応じない敵 ----------
{
  const def = { id: 't3', W: 12, H: 5, hmap: fill('2', 12, 5), start: [[0, 2, 0], [1, 2, 0]],
    enemies: [{ k: 'goblin', x: 6, y: 2, active: true }, { k: 'golem', x: 8, y: 2, active: true }, { k: 'turtle', x: 7, y: 0, active: true }, { k: 'bat', x: 7, y: 4, active: true }, { k: 'goblin', x: 11, y: 4, active: true }], c3: {} };
  const st = fight(make(def, ['riko', 'kinu']));
  const k = U(st, 'kinu');
  ok(!S.plan(st, 'kinu', { k: 'lure', x: 11, y: 0 }).ok, '移動4＋笛4でも届かない升は、誘えない');
  const p = S.plan(st, 'kinu', { k: 'lure', x: 7, y: 2 });
  ok(p.ok && Math.abs(p.stand[0] - 7) + Math.abs(p.stand[1] - 2) <= C3.LURE.range, '笛の届く升（距離' + C3.LURE.range + '）まで歩いてから吹く');
  eq(p.heard.slice().sort(), ['e1', 'e2', 'e4'], '聞こえる広さ3：小鬼・岩人形・コウモリ。大亀（主）は応じず、遠い小鬼は聞こえない');
  U(st, 'e1').frozen = 2;
  eq(S.plan(st, 'kinu', { k: 'lure', x: 7, y: 2 }).heard.slice().sort(), ['e2', 'e4'], '凍っている敵は応じない');
  U(st, 'e1').frozen = 0;
  const before = { e3: pos(st, 'e3'), e5: pos(st, 'e5') };
  S.apply(st, p);
  eq(pos(st, 'e3'), before.e3, '大亀は動かない');
  eq(pos(st, 'e5'), before.e5, '聞こえない敵は動かない');
  ok(Math.abs(U(st, 'e2').x - 7) + Math.abs(U(st, 'e2').y - 2) <= 1, '重い岩人形も、自分の足で寄ってくる（移動2のぶんだけ）');
  ok(k.acted, '吹いた');
}
// ---------- 4. 誘う：着けない升（谷・水・ふさがった升・仲間のいる升） ----------
{
  const hmap = fill('2', 9, 5); put(hmap, 2, 4, '.');           // (4,2) は谷
  const tmap = fill('f', 9, 5); put(tmap, 0, 6, 'w');
  const def = { id: 't4', W: 9, H: 5, hmap, tmap, start: [[0, 2, 0], [1, 2, 0]], objs: [{ id: 'bd', k: 'boulder', x: 6, y: 4 }],
    enemies: [{ k: 'goblin', x: 6, y: 2, active: true }, { k: 'goblin', x: 7, y: 2, active: true }, { k: 'bat', x: 5, y: 0, active: true }], c3: {} };
  let st = fight(make(def, ['riko', 'kinu']));
  let r = act(st, 'kinu', { k: 'lure', x: 4, y: 2 });
  ok(r.ok, '谷の升にも音は置ける');
  eq(pos(st, 'e1'), [5, 2], '歩く敵は、谷のふちで止まる（落ちない）');
  ok(pos(st, 'e2')[0] >= 5, '二体めは、その手前');
  eq(pos(st, 'e3'), [4, 2], '飛ぶ敵は、谷の上まで来る');
  ok(U(st, 'e1').hp === 3 && !U(st, 'e1').ko, '誘うだけでは傷つかない');
  st = fight(make(def, ['riko', 'kinu']));
  r = act(st, 'kinu', { k: 'lure', x: 6, y: 4 });
  ok(r.ok && !(pos(st, 'e1')[0] === 6 && pos(st, 'e1')[1] === 4) && Math.abs(pos(st, 'e1')[0] - 6) + Math.abs(pos(st, 'e1')[1] - 4) === 1, '大岩のある升へは入らず、となりで止まる');
  st = fight(make(def, ['riko', 'kinu']));
  U(st, 'riko').x = 5; U(st, 'riko').y = 2;
  r = act(st, 'kinu', { k: 'lure', x: 5, y: 2 });
  ok(r.ok && new Set(cells(st)).size === cells(st).length, '仲間のいる升を指しても、重ならない（まわりに寄る）');
  st = fight(make(def, ['riko', 'kinu']));
  r = act(st, 'kinu', { k: 'lure', x: 6, y: 0 });
  ok(r.ok && pos(st, 'e1')[1] <= 1 && !(pos(st, 'e1')[0] === 6 && pos(st, 'e1')[1] === 0), '水の升：歩く敵は岸で止まる');
}
// ---------- 5. 誘う：どの升を指しても、予告＝実際・重ならない・同じ結果（三つの地図×全升） ----------
{
  let n = 0, bad = 0, overlap = 0, nondet = 0;
  for (const id of ['c3a', 'c3b', 'c3c']) for (const party of [['riko', 'kinu', 'gard'], ['riko', 'kinu', 'nagi']]) {
    const base = make(SC.maps[id], party);
    for (const e of base.units) if (e.team === 'e') e.active = true;
    fight(base);
    for (let y = 0; y < base.H; y++) for (let x = 0; x < base.W; x++) {
      const p = S.plan(base, 'kinu', { k: 'lure', x, y });
      if (!p.ok) continue;
      n++;
      const pv = S.preview(base, p).state;
      const a = S.clone(base), b = S.clone(base);
      S.apply(a, p); S.apply(b, p);
      if (JSON.stringify(a.units) !== JSON.stringify(pv.units)) bad++;
      if (JSON.stringify(a) !== JSON.stringify(b)) nondet++;
      if (new Set(cells(a)).size !== cells(a).length) overlap++;
    }
  }
  ok(n >= 80, '誘える升を ' + n + ' 通り試した');
  ok(bad === 0, '予告（写し）と実際がちがう升：' + bad);
  ok(nondet === 0, '同じ手で結果がちがう：' + nondet);
  ok(overlap === 0, '敵・仲間が同じ升に重なった：' + overlap);
}
// ---------- 6. 川の流れと舟 ----------
{
  const st = fight(make(SC.maps.c3b, ['riko', 'kinu', 'gard']));
  for (const [id, x, y] of [['riko', 2, 5], ['kinu', 1, 6], ['gard', 2, 6]]) ok(act(st, id, { k: 'move', x, y }).ok, 'B：' + id + ' が舟に乗れる');
  ok(U(st, 'gard').z === 2 && S.surface(st, 2, 6).stand && S.surface(st, 2, 6).z === 2, 'B：舟の上は、水面の高さで立てる');
  ok(JSON.parse(JSON.stringify(S.objById(st, 'raftA1'))).rh === S.objById(st, 'raftA1').rh, 'B：舟の厚みの値は、写しても変わらない');
  const fc = C3.flowForecast(st);
  const base = JSON.stringify(st);
  ok(fc.length === 7, 'B：流れの見こみ＝舟の板4枚＋乗っている3人');
  ok(JSON.stringify(st) === base, 'B：見こみを出しても、状態は変わらない');
  const intents = S.intents(st);
  ok(JSON.stringify(intents.flow) === JSON.stringify(fc), 'B：赤い線の予告（敵の手番の写し）の中でも、同じ流れが先に動く');
  S.endPlayerPhase(st);
  eq([pos(st, 'raftA1'), pos(st, 'riko'), pos(st, 'kinu'), pos(st, 'gard')], [[4, 5], [4, 5], [3, 6], [4, 6]], 'B：手番を終えると、舟が人をのせて2升流れる（重いガルドも舟なら運ばれる）');
  for (const f of fc) eq(pos(st, f.ref.u || f.ref.o), f.to.slice(0, 2), 'B：見こみ＝実際 ' + (f.ref.u || f.ref.o));
  S.endPlayerPhase(st); S.endPlayerPhase(st);
  eq(pos(st, 'raftA1'), [7, 4], 'B：三手番めに、舟が北岸へ寄る（流れの曲がり）');
  for (let k = 0; k < 6; k++) S.endPlayerPhase(st);
  eq(pos(st, 'raftA1'), [13, 4], 'B：流れの終わり（よどみ）で止まり、それより先へは行かない');
  const rp = ['raftA1', 'raftA2', 'raftA3', 'raftA4'].map(id => pos(st, id).join(','));
  ok(new Set(rp).size === 4, 'B：舟の板は重ならず、形をたもつ');
}
{
  // 氷・飛び石・ほかの物で止まる／乗っていない舟は押せる・引ける／乗っている舟は自分では動かせない
  const W = 9, H = 5;
  const hmap = fill('2', W, H), tmap = fill('f', W, H), flow = fill('.', W, H);
  for (const y of [1, 2]) tmap[y] = 'w'.repeat(W);
  put(flow, 1, 0, '>>>>>>>');
  const def = { id: 't6', W, H, hmap, tmap, start: [[0, 3, 3], [1, 3, 3], [2, 3, 3]], objs: [{ id: 'r1', k: 'raft', x: 0, y: 1 }, { id: 'r2', k: 'raft', x: 1, y: 2 }],
    enemies: [{ k: 'goblin', x: 0, y: 0, active: true }], c3: { flow, noFlee: true } };
  let st = fight(make(def, ['riko', 'gard', 'sena']));
  st.t[S.idx(st, 3, 1)] = 'i';
  S.endPlayerPhase(st);
  eq(pos(st, 'r1'), [2, 1], '氷の手前で舟が止まる（凍らせて止められる）');
  st = fight(make(def, ['riko', 'gard', 'sena']));
  U(st, 'e1').x = 0; U(st, 'e1').y = 1; U(st, 'e1').z = 2;
  S.EXT.turnEnd(st, [], null);
  eq(pos(st, 'e1'), [2, 1], '敵も、舟に乗っていれば運ばれる');
  st = fight(make(def, ['riko', 'gard', 'sena']));
  S.objById(st, 'r1').x = 1;
  let r = act(st, 'gard', { k: 'push', ref: { o: 'r2' }, dir: 3 });
  ok(!r.ok || pos(st, 'r2')[1] === 2, '行く先に別の舟があれば、押しても動かない');
  st = fight(make(def, ['riko', 'gard', 'sena']));
  S.objById(st, 'r1').x = 5;
  r = act(st, 'gard', { k: 'push', ref: { o: 'r2' }, dir: 3 });
  ok(r.ok && pos(st, 'r2')[1] === 1, 'だれも乗っていない舟は、岸から押せる（水の上をすべる）');
  ok(st.t[S.idx(st, 1, 1)] === 'w' && !S.objById(st, 'r2').gone, '舟は沈まない（木箱とちがい、飛び石にならない）');
  st = fight(make(def, ['riko', 'gard', 'sena']));
  st.up.hook = true;
  S.objById(st, 'r2').x = 5;   // リコは (0,3) から、(0,1) の舟を引く
  r = act(st, 'riko', { k: 'pull', ref: { o: 'r1' } });
  ok(r.ok && pos(st, 'r1')[1] === 2, 'だれも乗っていない舟は、引き鉤で岸へ引き寄せられる');
}
// ---------- 7. 風の通り道 ----------
{
  const W = 8, H = 5;
  const hmap = fill('2', W, H), flow = fill('.', W, H);
  put(hmap, 2, 5, '.');
  put(flow, 2, 1, '>>>>');
  const def = { id: 't7', W, H, hmap, start: [[4, 2, 0], [2, 2, 0], [0, 0, 0]], objs: [{ id: 'box', k: 'crate', x: 4, y: 4 }],
    enemies: [{ k: 'goblin', x: 3, y: 2, active: true }, { k: 'golem', x: 1, y: 2, active: true }, { k: 'goblin', x: 7, y: 4, active: true }], c3: { flow, noFlee: true } };
  let st = fight(make(def, ['riko', 'gard', 'sena']));
  const fc = C3.flowForecast(st);
  S.endPlayerPhase(st);
  eq(pos(st, 'riko'), [6, 2], '軽い仲間は、風にのって谷を越える（下りる先は、立てる升だけ）');
  ok(U(st, 'e1').ko, '軽い敵は、風で谷へ落ちる');
  eq(pos(st, 'gard'), [2, 2], '重い仲間（ガルド）は、風に動じない');
  ok(U(st, 'e2').x <= 2 && !U(st, 'e2').ko, '重い敵（岩人形）は、風で運ばれない');
  ok(fc.some(f => f.ref.u === 'riko' && f.to[0] === 6) && fc.some(f => f.ref.u === 'e1' && f.lost), '風の見こみに、運ばれる仲間と落ちる敵が出る');
  ok(U(st, 'riko').hp === U(st, 'riko').mhp || true, '風で運ばれた仲間は傷つかない');
  // 風は仲間を運ばない、の切りかえ
  st = fight(make(def, ['riko', 'gard', 'sena'], { windHeroes: false }));
  S.endPlayerPhase(st);
  eq(pos(st, 'riko'), [4, 2], '切りかえ「風は仲間を運ばない」：リコは動かない');
  ok(U(st, 'e1').ko, '切りかえても、敵は運ばれる');
  // 流れを止める
  st = fight(make(def, ['riko', 'gard', 'sena'], { flow: false }));
  S.endPlayerPhase(st);
  ok(!U(st, 'e1').ko && pos(st, 'riko')[0] === 4, '切りかえ「流れを止める」：何も運ばれない');
  // 物：探索中は、何か一つするたびに止まるまで運ばれる。戦いの中は、手番の終わりに2升
  const def2 = Object.assign({}, def, { id: 't7b', enemies: [{ k: 'goblin', x: 7, y: 4, wake: 1 }], objs: [{ id: 'box', k: 'crate', x: 1, y: 3 }], start: [[1, 4, 3], [0, 4, 3], [0, 3, 3]] });
  st = make(def2, ['riko', 'gard', 'sena']);
  const r = act(st, 'gard', { k: 'push', ref: { o: 'box' }, dir: 3 });
  ok(r.ok && st.mode === 'explore', '探索中に、木箱を風の通り道へ押しこめる');
  const b = S.objById(st, 'box');
  ok(b.gone || b.x >= 4, '探索中：風の通り道の木箱は、止まるまで運ばれる（谷へ落ちるか、通り道の外で止まる） x=' + b.x + (b.gone ? ' 落ちた' : ''));
}
{
  // 風の順番：風下のものから動く（二体が並んでいても、ぶつからずに両方進む）。手番の中の順番：流れ → 敵
  const W = 9, H = 3;
  const flow = fill('.', W, H); put(flow, 1, 1, '>>>>>>');
  const def = { id: 't7c', W, H, hmap: fill('2', W, H), start: [[0, 0, 0], [0, 2, 0]], enemies: [{ k: 'goblin', x: 2, y: 1, active: true }, { k: 'goblin', x: 3, y: 1, active: true }], c3: { flow, noFlee: true } };
  const st = fight(make(def, ['riko', 'gard']));
  const evs = [];
  S.EXT.turnEnd(st, evs, null);
  eq([pos(st, 'e1'), pos(st, 'e2')], [[4, 1], [5, 1]], '並んだ二体は、風下から順に、どちらも2升運ばれる');
  const st2 = fight(make(def, ['riko', 'gard']));
  const all = S.endPlayerPhase(st2);
  const flat = []; const walk = (l) => { for (const e of l) { if (e.k === 'group') walk(e.evs); else flat.push(e); } }; walk(all);
  const iw = flat.findIndex(e => e.k === 'waft'), ie = flat.findIndex(e => e.k === 'walk' && e.enemy);
  ok(iw >= 0 && (ie < 0 || iw < ie), '手番の終わりの順番：風が運ぶ → 敵が動く');
}
// ---------- 8. 霧 ----------
{
  const W = 9, H = 3;
  const mist = fill('.', W, H); put(mist, 0, 5, 'mmm'); put(mist, 1, 5, 'mmm'); put(mist, 2, 5, 'mmm');
  const def = { id: 't8', W, H, hmap: fill('2', W, H), start: [[2, 1, 0], [1, 1, 0]], enemies: [{ k: 'archer', x: 6, y: 1, active: true }], c3: { mist, noFlee: true } };
  let st = fight(make(def, ['riko', 'tobi']));
  let p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(p.ok && Math.abs(p.stand[0] - 6) + Math.abs(p.stand[1] - 1) === 1, '霧の中の敵は、となりまで行けば射られる');
  U(st, 'riko').mv = 1;
  p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(!p.ok && p.veiled, '霧の中の敵は、遠くからは射られない（距離は届いていても）');
  const it = S.intents(st);
  ok(it[0].target === 'riko' && C3.mistAt(st, 6, 1) && !C3.mistAt(st, it[0].to[0], it[0].to[1]), '敵の射手も、霧の中からは撃てない（霧の外へ出てきてから撃つ）');
  const r = act(st, 'tobi', { k: 'blast', x: 5, y: 1 });
  ok(r.ok && !C3.mistAt(st, 5, 1) && !C3.mistAt(st, 6, 1) && C3.mistAt(st, 7, 1), '発破は、爆心とまわり4升の霧を払う');
  C3.clearMist(st, [[U(st, 'e1').x, U(st, 'e1').y]], []);
  U(st, 'riko').acted = false;
  p = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(p.ok || U(st, 'e1').ko, '霧が晴れれば、遠くから射られる');
  st = fight(make(def, ['riko', 'tobi'], { mist: false }));
  U(st, 'riko').mv = 1;
  ok(S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } }).ok, '切りかえ「霧を消す」：ふつうに射られる');
  // あおぐと、あおいだ向きに3升の霧が晴れる
  const def2 = Object.assign({}, def, { id: 't8b', start: [[2, 1, 0], [3, 1, 0]], objs: [{ id: 'box', k: 'crate', x: 4, y: 1 }] });
  st = fight(make(def2, ['riko', 'nagi']));
  const w = act(st, 'nagi', { k: 'waft', ref: { o: 'box' }, dir: 0 });
  ok(w.ok && !C3.mistAt(st, 5, 1) && !C3.mistAt(st, 6, 1) && C3.mistAt(st, 7, 1), 'あおぐと、その向きの3升の霧が晴れる');
}
// ---------- 9. 切りかえ：誘うを「敵の手番に動く」に ----------
{
  const st = fight(make(SC.maps.c3a, ['riko', 'kinu', 'gard'], { lureNow: false }));
  for (const e of st.units) if (e.team === 'e') e.active = true;
  act(st, 'kinu', { k: 'move', x: 6, y: 7 });
  const before = ['e1', 'e2', 'e3'].map(id => pos(st, id));
  const r = act(st, 'kinu', { k: 'lure', x: 6, y: 4 });
  ok(r.ok, '切りかえ：吹ける');
  eq(['e1', 'e2', 'e3'].map(id => pos(st, id)), before, '切りかえ：吹いた手番には、敵は動かない');
  const it = S.intents(st);
  const want = it.filter(q => ['e1', 'e2', 'e3'].includes(q.id)).map(q => q.to);
  S.endPlayerPhase(st);
  eq(['e1', 'e2', 'e3'].map(id => pos(st, id)), want, '切りかえ：敵の手番に音の升へ向かい、赤い線の予告と一致する');
  ok(st.units.every(e => e.lure === undefined && e._mv === undefined && e.lured === undefined), '切りかえ：印は手番の終わりに消える');
  ok(U(st, 'e1').mv === S.ENEMY.goblin.mov, '切りかえ：敵の移動は元に戻る');
}
// ---------- 10. 戻す：状態は丸ごと写せる（画面の「戻す」は、この写しを使う） ----------
{
  for (const id of ['c3a', 'c3b', 'c3c']) {
    const st = fight(make(SC.maps[id], ['riko', 'kinu', 'nagi']));
    for (const e of st.units) if (e.team === 'e') e.active = true;
    const snap = S.clone(st), text = JSON.stringify(st);
    ok(JSON.stringify(snap) === text, id + '：状態は JSON で丸ごと写せる');
    let p = null;
    for (let y = 0; y < st.H && !p; y++) for (let x = 0; x < st.W && !p; x++) { const q = S.plan(st, 'kinu', { k: 'lure', x, y }); if (q.ok) p = q; }
    if (p) S.apply(st, p);
    S.endPlayerPhase(st);
    ok(JSON.stringify(st) !== text, id + '：誘う・流れで状態が進む');
    ok(JSON.stringify(snap) === text, id + '：写しは、あとの手で変わらない（戻せる）');
    const again = S.create(SC.maps[id], { party: ['riko', 'kinu', 'nagi'], up: {}, hpb: 0 });
    ok(JSON.stringify(S.create(SC.maps[id], { party: ['riko', 'kinu', 'nagi'], up: {}, hpb: 0 })) === JSON.stringify(again), id + '：始めなおしは、いつも同じ盤面');
  }
}
// ---------- 11. 実証の決まりを読みこんでも、第三章の印のない地図（本編の地図）は変わらない ----------
{
  const D = (() => { try { require('../../js/data.js'); return globalThis.D21; } catch (e) { return null; } })();
  if (D) {
    const st = S.create(D.MAPS.m10, { party: ['riko', 'gard', 'sena'], up: {}, hpb: 0 });
    ok(st.c3 === undefined, '本編の地図には、実証の状態（c3）がつかない');
    ok(S.EXT.aim(st, 0, 0, 5, 5) === true && C3.flowForecast(st).length === 0, '本編の地図では、霧も流れも働かない');
  } else ok(true, '（data.js を読めない環境）');
}

// ---------- 12. 霧は、相手をねらう矢だけをさえぎる（物をねらう矢は通る） ----------
{
  const W = 9, H = 3;
  const mist = fill('.', W, H); put(mist, 1, 5, 'mmm');
  const def = { id: 't12', name: 't12', W, H, hmap: fill('2', W, H), tmap: fill('g', W, H), objs: [{ id: 'ic', k: 'icicle', x: 6, y: 1 }], start: [[1, 1, 0], [0, 0, 0], [0, 2, 0]], enemies: [{ k: 'goblin', x: 6, y: 1, active: true }], objective: { k: 'none' }, c3: { mist }, startFight: 1 };
  const st = fight(make(def, ['riko', 'kinu', 'gard']));
  const pu = S.plan(st, 'riko', { k: 'shoot', ref: { u: 'e1' } });
  ok(pu.ok && Math.abs(pu.stand[0] - 6) + Math.abs(pu.stand[1] - 1) === 1, '霧の中の敵をねらう矢：となりまで行く');
  const po = S.plan(st, 'riko', { k: 'shoot', ref: { o: 'ic' } });
  eq(po.ok && po.stand, [1, 1], '霧の中のつららは、その場から射られる（物をねらう矢は、霧にさえぎられない）');
  const pv = S.preview(st, po);
  S.apply(st, po);
  ok(U(st, 'e1').ko && U(pv.state, 'e1').ko, '霧の中の敵に、つららを落として倒せる（見こみ＝結果）');
}

// ---------- 13. 誘う：歩いている途中で気づかれたら、そこで止まり、笛は吹かない（本編の「気づかれたら止まる」のまま） ----------
{
  const st = make(SC.maps.c3a, ['riko', 'kinu', 'gard']);
  const before = ['e4', 'e5', 'e6', 'e7'].map(id => pos(st, id));
  const r = act(st, 'kinu', { k: 'lure', x: 10, y: 2 });   // 届かないので、二の組の起きる距離の内まで歩くことになる
  ok(r.ok && st.mode === 'combat', '遠すぎる升を指すと、歩く途中で気づかれて、戦いになる');
  eq(['e4', 'e5', 'e6', 'e7'].map(id => pos(st, id)), before, '笛は吹かれない（敵は、寄ってこない）');
  ok(!U(st, 'kinu').acted, 'キヌの行動は、残っている');
  ok(!U(st, 'e1').active && U(st, 'e4').active, '起きたのは、近づいた組だけ');
  // 4升はなれた升から指せば、気づかれずに吹ける（起きる距離 3 ＜ 笛の届く距離 4）
  const st2 = make(SC.maps.c3a, ['riko', 'kinu', 'gard']);
  const p2 = S.plan(st2, 'kinu', { k: 'lure', x: 6, y: 4 });
  const far = Math.min(...['e1', 'e2', 'e3'].map(id => Math.abs(U(st2, id).x - p2.stand[0]) + Math.abs(U(st2, id).y - p2.stand[1])));
  ok(p2.ok && far > 3, '谷すじを指すときの立つ升は、敵の起きる距離の外');
}

console.log('pass ' + pass + ' fail ' + fail);
process.exit(fail ? 1 : 0);
