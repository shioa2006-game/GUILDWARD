/* 第三章（m15〜m22）の地図の下書き（Phase 1 の設計案）。
   - 正式な地図データではない。js/data.js にも、第二章までの下書き（maps_draft.js）にも入れていない。
   - Mechanics Lab の地図（tools/chapter3-lab/c3-scenarios.js）とも別物。Lab は「決まりを試す箱庭」、こちらは「依頼の間取りの案」。
   - 確かめたのは、寸法と、物・敵・出発の升が置ける升にあること（node design/data/ch3_render_maps.js）。
     道すじ・手順・戦いの成立は、確かめていない（正式制作で、check_maps.js と同じ形の確認を足す）。
   - 座標は (x, y)。x は左から 0、y は上から 0。高さは数字、`.` は谷。
   - flow：`> v < ^`。水の升なら川の流れ、陸の升なら風の通り道。`off` に書いた風の通り道は、はじめは止まっている（風の門のレバーで通る）。
   - mist：`m` の升に霧。
   - 新しい種類（本体にまだ無い）：敵 kappa＝川小鬼／mistling＝霧ぼうず／hanzaki＝はんざき／nushi＝霧喰いの主。
     物 raft＝舟／hang＝吊り荷／log＝流木／weir＝堰／wlever＝風の門のレバー／step＝踏み石／dock＝荷揚げ場の板／mark＝ヤシャの結び目／windstone＝風の石。 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.CH3_DRAFT = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const fill = (ch, w, h) => Array.from({ length: h }, () => ch.repeat(w));
  const put = (rows, y, x, s) => { rows[y] = rows[y].slice(0, x) + s + rows[y].slice(x + s.length); };
  const col = (rows, x, y0, y1, ch) => { for (let y = y0; y <= y1; y++) put(rows, y, x, ch); };
  const box = (rows, x0, y0, x1, y1, ch) => { for (let y = y0; y <= y1; y++) put(rows, y, x0, ch.repeat(x1 - x0 + 1)); };
  const raft = (g, x, y, w, h) => { const o = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.push({ id: 'raft' + g + (o.length + 1), k: 'raft', g, x: x + w - 1 - i, y: y + j }); return o; };

  // ---------------------------------------------------------------- m15　渡し場の呼び子
  const m15 = (() => {
    const W = 16, H = 12;
    const hmap = fill('3', W, H), tmap = fill('g', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    put(hmap, 0, 0, '2'.repeat(W)); put(tmap, 0, 0, 'w'.repeat(W)); put(flow, 0, 0, '>'.repeat(W - 1));   // 白瀬川（渡らない。景色）
    col(hmap, 0, 2, 6, '.'); col(tmap, 0, 2, 6, '.');                 // 西：谷
    col(hmap, 15, 2, 6, '0'); col(tmap, 15, 2, 6, 's');               // 東：3段下の川原
    for (const y of [6, 7]) { put(hmap, y, 7, '6'); put(hmap, y, 9, '6'); put(tmap, y, 7, 'f'); put(tmap, y, 9, 'f'); put(tmap, y, 8, 'd'); }   // 谷すじ（幅1）
    box(hmap, 0, 8, 15, 11, '5'); put(hmap, 8, 8, '4'); put(tmap, 8, 8, 'd');   // 南の高台。谷すじの上り口だけ1段ずつ
    box(mist, 1, 2, 5, 6, 'm');                                       // 西の林の霧
    put(tmap, 1, 12, 'ppp');
    return {
      id: 'm15', name: '渡し場の呼び子', W, H, hmap, tmap, flow, mist,
      objs: [
        { id: 'rock', k: 'boulder', x: 8, y: 9 },
        { id: 'hangA', k: 'hang', x: 8, y: 6 }, { id: 'hangB', k: 'hang', x: 6, y: 4 }, { id: 'hangC', k: 'hang', x: 13, y: 5 },
        { id: 'boxA', k: 'crate', x: 11, y: 9 }, { id: 'boxB', k: 'crate', x: 4, y: 7 },
        { id: 'chMist', k: 'chest', x: 1, y: 4, coins: 60 },
        { id: 'hut', k: 'scenery', x: 14, y: 1, name: '渡し小屋（カジカ）' },
        { id: 'goal', k: 'goal', x: 13, y: 1 },
      ],
      start: [[8, 11], [7, 11], [9, 11]], guest: { id: 'kinu', x: 6, y: 10 },
      enemies: [
        { k: 'goblin', x: 7, y: 4, grp: 1, wake: 3 }, { k: 'goblin', x: 8, y: 3, grp: 1, wake: 3 }, { k: 'goblin', x: 9, y: 4, grp: 1, wake: 3 },
        { k: 'archer', x: 2, y: 3, grp: 2, wake: 3 }, { k: 'archer', x: 4, y: 2, grp: 2, wake: 3 }, { k: 'slime', x: 3, y: 5, grp: 2, wake: 3 },
        { k: 'golem', x: 13, y: 3, grp: 3, wake: 3 }, { k: 'goblin', x: 12, y: 4, grp: 3, wake: 3 }, { k: 'goblin', x: 14, y: 4, grp: 3, wake: 3 },
      ],
    };
  })();

  // ---------------------------------------------------------------- m16　筏流しの荷
  const m16 = (() => {
    const W = 20, H = 11;
    const hmap = fill('2', W, H), tmap = fill('g', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    box(tmap, 0, 2, 19, 7, 'w');
    col(hmap, 19, 2, 7, '.'); col(tmap, 19, 2, 7, '.');               // 東の端：滝
    box(hmap, 6, 8, 7, 10, '.'); box(tmap, 6, 8, 7, 10, '.');         // 南岸の切れ目（出発の岸から東へは、舟でしか行けない）
    put(tmap, 6, 9, 'ff');                                            // 川のまん中の岩（南の瀬をふさぐ。荷B がのっている。岸とは、つながっていない）
    box(tmap, 15, 8, 17, 9, 'p');                                     // 荷揚げ場（板 2列）
    put(flow, 2, 1, '>'.repeat(18)); put(flow, 3, 1, '>'.repeat(18));  // 北の瀬：滝へ
    put(flow, 4, 1, '>>>>>>>>>>>>v>>>>>');                            // 岩の北を回って、x=13 で南へ
    put(flow, 5, 1, '>>>>>>^>>>>>v>>>>>');
    put(flow, 6, 1, '>>>>>>^'); put(flow, 6, 13, '>>>');
    put(flow, 7, 1, '>>>>>>>'); put(flow, 7, 13, '>>>');
    box(mist, 11, 0, 16, 1, 'm');                                     // 北岸の霧（射手がいる）
    return {
      id: 'm16', name: '筏流しの荷', W, H, hmap, tmap, flow, mist,
      // 舟は 3×2（三人と、荷を三つまで）。先頭 (3,6)。矢じるしのとおりに流れると、(14〜16,6〜7) で止まり、荷揚げ場の前に着く
      objs: raft('A', 1, 6, 3, 2).concat([
        { id: 'cargoA', k: 'crate', x: 3, y: 9, cargo: true }, { id: 'cargoB', k: 'crate', x: 10, y: 6, cargo: true }, { id: 'cargoC', k: 'crate', x: 12, y: 9, cargo: true },
        { id: 'dock1', k: 'dock', x: 15, y: 8 }, { id: 'dock2', k: 'dock', x: 16, y: 8 }, { id: 'dock3', k: 'dock', x: 17, y: 8 }, { id: 'dock4', k: 'dock', x: 15, y: 9 }, { id: 'dock5', k: 'dock', x: 16, y: 9 }, { id: 'dock6', k: 'dock', x: 17, y: 9 },
        { id: 'chRope', k: 'chest', x: 0, y: 9, item: 'moor' },
        { id: 'mark1', k: 'mark', x: 11, y: 8 },
      ]),
      start: [[2, 9], [1, 9], [1, 8]],
      enemies: [
        { k: 'kappa', x: 11, y: 3, grp: 1, wake: 4 }, { k: 'kappa', x: 14, y: 5, grp: 1, wake: 4 },
        { k: 'kappa', x: 11, y: 9, grp: 2, wake: 3 }, { k: 'kappa', x: 13, y: 9, grp: 2, wake: 3 },
        { k: 'wisp', x: 5, y: 2, grp: 1, wake: 4 }, { k: 'wisp', x: 16, y: 3, grp: 1, wake: 4 },
        { k: 'archer', x: 12, y: 1, grp: 1, wake: 4 }, { k: 'archer', x: 15, y: 1, grp: 1, wake: 4 },
      ],
    };
  })();

  // ---------------------------------------------------------------- m17　吹き流しの丘
  const m17 = (() => {
    const W = 16, H = 12;
    const hmap = fill('2', W, H), tmap = fill('g', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    box(hmap, 0, 6, 15, 8, '3'); box(hmap, 0, 3, 15, 5, '4'); box(hmap, 0, 0, 15, 2, '5');   // 三段の茶畑
    box(hmap, 14, 6, 15, 8, '.'); box(tmap, 14, 6, 15, 8, '.');       // 一の段の東：谷
    box(hmap, 0, 3, 1, 5, '.'); box(tmap, 0, 3, 1, 5, '.');           // 二の段の西：谷
    put(flow, 7, 2, '>'.repeat(10)); put(tmap, 7, 2, 's'.repeat(10)); // 一の通り道：東へ。重さの床 (12,7) の手前で終わる（運ばれた木箱が、床の上で止まる）
    put(flow, 4, 2, '<'.repeat(12)); put(tmap, 4, 2, 's'.repeat(12)); // 二の通り道：西の谷へ
    col(flow, 8, 0, 3, 'v'); col(tmap, 8, 0, 3, 's');                 // 三の通り道：丘の上から二の段へ吹きおろす
    box(mist, 2, 6, 13, 8, 'm'); box(mist, 2, 3, 13, 5, 'm'); box(mist, 3, 0, 13, 2, 'm');
    for (const [x, y] of [[14, 9], [15, 9], [14, 11], [15, 11]]) { put(hmap, y, x, '9'); put(tmap, y, x, 'x'); }   // 茶の倉（南東のすみ。戸 (14,10) の奥に宝箱）
    return {
      id: 'm17', name: '吹き流しの丘', W, H, hmap, tmap, flow, mist,
      off: ['一の通り道 y=7', '二の通り道 y=4', '三の通り道 x=8'],
      objs: [
        { id: 'lev1', k: 'wlever', x: 1, y: 6, lane: 1 }, { id: 'lev2', k: 'wlever', x: 15, y: 3, lane: 2 }, { id: 'lev3', k: 'wlever', x: 12, y: 0, lane: 3 },
        { id: 'boxW', k: 'crate', x: 6, y: 7 }, { id: 'pl1', k: 'plate', x: 12, y: 7, need: 'crate', opens: 'storeDoor' },
        { id: 'boxT', k: 'crate', x: 8, y: 2 }, { id: 'boxM', k: 'crate', x: 5, y: 5 },
        { id: 'storeDoor', k: 'door', x: 14, y: 10, note: '重さの床に木箱がのると開く' }, { id: 'chStore', k: 'chest', x: 15, y: 10, charm: 'c_sachet' }, { id: 'chHill', k: 'chest', x: 2, y: 1, coins: 70 },
        { id: 'pole', k: 'goal', x: 8, y: 0, name: '大吹き流しの柱' },
        { id: 'hangT', k: 'hang', x: 5, y: 4 },
      ],
      start: [[7, 11], [6, 11], [8, 11]],
      enemies: [
        { k: 'mistling', x: 5, y: 7, grp: 1, wake: 3 }, { k: 'mistling', x: 10, y: 6, grp: 1, wake: 3 }, { k: 'goblin', x: 8, y: 8, grp: 1, wake: 3 },
        { k: 'mistling', x: 4, y: 4, grp: 2, wake: 3 }, { k: 'mistling', x: 11, y: 4, grp: 2, wake: 3 }, { k: 'archer', x: 7, y: 3, grp: 2, wake: 3 }, { k: 'archer', x: 12, y: 5, grp: 2, wake: 3 },
        { k: 'golem', x: 9, y: 1, grp: 3, wake: 3 }, { k: 'goblin', x: 6, y: 1, grp: 3, wake: 3 }, { k: 'goblin', x: 11, y: 2, grp: 3, wake: 3 },
      ],
    };
  })();

  // ---------------------------------------------------------------- m18　中洲の茶摘み舟
  const m18 = (() => {
    const W = 18, H = 12;
    const hmap = fill('2', W, H), tmap = fill('w', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    put(tmap, 0, 0, 'g'.repeat(W)); put(tmap, 11, 0, 'g'.repeat(W));          // 北岸・南岸
    put(hmap, 0, 0, '3'.repeat(W)); put(hmap, 11, 0, '3'.repeat(W));
    box(tmap, 5, 4, 12, 7, 's'); box(hmap, 5, 4, 12, 7, '2');                  // 中洲
    box(tmap, 7, 5, 9, 6, 'g'); box(hmap, 7, 5, 9, 6, '3');                    // 中洲のまん中の小高い畑
    for (const y of [1, 2, 3, 8, 9, 10]) put(flow, y, 0, '>'.repeat(17));      // 北の瀬・南の瀬
    for (const [x, y, f] of [[2, 0, 'v'], [2, 11, '^']]) { put(tmap, y, x, 'w'); put(hmap, y, x, '2'); put(flow, y, x, f); }   // 岸の入り江（堰の内に流木）
    col(flow, 11, 4, 7, 'v'); col(tmap, 11, 4, 7, 'd');                        // 中洲を横切る風の通り道：南の瀬へ
    return {
      id: 'm18', name: '中洲の茶摘み舟', W, H, hmap, tmap, flow, mist,
      objs: [
        { id: 'tea1', k: 'crate', x: 8, y: 5, guard: true }, { id: 'tea2', k: 'crate', x: 8, y: 6, guard: true }, { id: 'tea3', k: 'crate', x: 9, y: 6, guard: true },
        { id: 'logN', k: 'log', x: 2, y: 0, note: '堰の内。的で放つ' }, { id: 'tgtN', k: 'target', x: 5, y: 0, opens: 'logN' },
        { id: 'logS', k: 'log', x: 2, y: 11, note: '堰の内。的で放つ' }, { id: 'tgtS', k: 'target', x: 5, y: 11, opens: 'logS' },
        { id: 'eraftN1', k: 'raft', g: 'N', x: 0, y: 2 }, { id: 'eraftN2', k: 'raft', g: 'N', x: 0, y: 1 }, { id: 'eraftN3', k: 'raft', g: 'N', x: 0, y: 3 },
        { id: 'eraftS1', k: 'raft', g: 'S', x: 0, y: 9 }, { id: 'eraftS2', k: 'raft', g: 'S', x: 0, y: 10 },
        { id: 'boxI1', k: 'crate', x: 6, y: 4 }, { id: 'boxI2', k: 'crate', x: 12, y: 7 }, { id: 'rockI', k: 'boulder', x: 7, y: 5 },
        { id: 'boat1', k: 'raft', g: 'T', x: 13, y: 5 }, { id: 'boat2', k: 'raft', g: 'T', x: 13, y: 6 },
      ],
      start: [[9, 5], [10, 5], [10, 6]],
      enemies: [
        { k: 'kappa', x: 4, y: 1, wave: 1 }, { k: 'kappa', x: 4, y: 9, wave: 1 }, { k: 'kappa', x: 3, y: 3, wave: 1 },
        { k: 'goblin', x: 0, y: 2, wave: 2, note: '舟で北の瀬を' }, { k: 'goblin', x: 0, y: 3, wave: 2 }, { k: 'archer', x: 0, y: 1, wave: 2 },
        { k: 'kappa', x: 3, y: 8, wave: 3 }, { k: 'kappa', x: 4, y: 10, wave: 3 }, { k: 'goblin', x: 0, y: 9, wave: 3, note: '舟で南の瀬を' }, { k: 'goblin', x: 0, y: 10, wave: 3 },
        { k: 'hanzaki', x: 1, y: 10, wave: 4, note: '南の流木の筋 (y=10) を上ってくる' }, { k: 'kappa', x: 4, y: 2, wave: 4 }, { k: 'kappa', x: 4, y: 3, wave: 4 }, { k: 'wisp', x: 16, y: 2, wave: 4 },
      ],
    };
  })();

  // ---------------------------------------------------------------- m19　淵の石窟
  const m19 = (() => {
    const W = 18, H = 12;
    const hmap = fill('3', W, H), tmap = fill('k', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    box(hmap, 0, 5, 17, 6, '2'); box(tmap, 0, 5, 17, 6, 'w');                  // 石窟をつらぬく水路
    put(flow, 5, 1, '>'.repeat(15)); put(flow, 6, 1, '>'.repeat(15));
    put(hmap, 0, 0, '9'.repeat(W)); put(tmap, 0, 0, 'x'.repeat(W)); put(hmap, 11, 0, '9'.repeat(W)); put(tmap, 11, 0, 'x'.repeat(W));
    for (const x of [5, 11]) { col(hmap, x, 1, 4, '9'); col(tmap, x, 1, 4, 'x'); col(hmap, x, 7, 10, '9'); col(tmap, x, 7, 10, 'x'); }   // 間の仕切り（通じているのは水路だけ。そこを水門がふさぐ）
    box(hmap, 16, 1, 17, 4, '9'); box(tmap, 16, 1, 17, 4, 'x'); box(hmap, 16, 7, 17, 10, '9'); box(tmap, 16, 7, 17, 10, 'x');
    col(hmap, 17, 5, 6, '3'); col(tmap, 17, 5, 6, 'k');                        // 奥の間（碑文）
    box(mist, 12, 7, 15, 10, 'm');
    return {
      id: 'm19', name: '淵の石窟', W, H, hmap, tmap, flow, mist,
      // 一の間（x=0〜4）：的・レバー（どの組でも二つ）→ 一の水門
      // 二の間（x=6〜10）：霜の水晶・重さの床（石のブロック）・封印石・風鳴り石（どの組も、一つ以上）→ 二の水門
      // 三の間（x=12〜15）：踏み石（番の岩人形を乗せる）→ 三の水門 → 奥の間
      objs: raft('R', 1, 5, 2, 2).concat([
        { id: 'g1', k: 'gate', x: 5, y: 5, note: '灯二つで開く' }, { id: 'g1b', k: 'gate', x: 5, y: 6 }, { id: 'g2', k: 'gate', x: 11, y: 5, note: '灯三つで開く' }, { id: 'g2b', k: 'gate', x: 11, y: 6 }, { id: 'g3', k: 'gate', x: 16, y: 5, note: '灯四つで開く' }, { id: 'g3b', k: 'gate', x: 16, y: 6 },
        { id: 'tgt1', k: 'target', x: 3, y: 1 }, { id: 'lev1', k: 'lever', x: 2, y: 9 },
        { id: 'ice1', k: 'crystal', x: 6, y: 1 }, { id: 'pl1', k: 'plate', x: 9, y: 3, need: 'block' }, { id: 'blk', k: 'block', x: 7, y: 3 },
        { id: 'seal1', k: 'seal', x: 9, y: 10 }, { id: 'chime1', k: 'chime', x: 7, y: 9 },
        { id: 'step1', k: 'step', x: 14, y: 9 },
        { id: 'chIn', k: 'chest', x: 17, y: 5, item: 'rubbing', note: '淵の碑文の写し（主目的）' }, { id: 'chSide', k: 'chest', x: 4, y: 10, coins: 70 }, { id: 'chNorth', k: 'chest', x: 13, y: 2, coins: 80 },
      ]),
      start: [[1, 3], [2, 3], [1, 2]],
      enemies: [
        { k: 'wisp', x: 4, y: 6, grp: 1, wake: 3 }, { k: 'bat', x: 3, y: 8, grp: 1, wake: 3 },
        { k: 'slime', x: 8, y: 1, grp: 2, wake: 3 }, { k: 'bat', x: 9, y: 8, grp: 2, wake: 3 }, { k: 'wisp', x: 10, y: 5, grp: 2, wake: 3 },
        { k: 'golem', x: 12, y: 9, grp: 3, wake: 2, note: '南の番。踏み石へ動かす相手' }, { k: 'mistling', x: 13, y: 8, grp: 3, wake: 2 }, { k: 'golem', x: 14, y: 1, grp: 4, wake: 2, note: '北の番。宝箱のそば' },
      ],
    };
  })();

  // ---------------------------------------------------------------- m20　ヤシャの足あと
  const m20 = (() => {
    const W = 20, H = 12;
    const hmap = fill('2', W, H), tmap = fill('g', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    box(tmap, 12, 0, 13, 8, 'w'); box(tmap, 12, 8, 19, 9, 'w');                // 北の端から来て、東の端へ曲がる川（岩屋の側は、舟でしか行き来できない）
    col(flow, 12, 0, 7, 'v'); col(flow, 13, 0, 7, 'v');
    put(flow, 8, 12, '>>>>>>'); put(flow, 9, 12, '>>>>>>');
    box(hmap, 15, 0, 19, 3, '4'); box(tmap, 15, 0, 19, 3, 'f');                // 北東の岩屋（ヤシャ）
    box(hmap, 14, 0, 14, 3, '3');
    put(tmap, 10, 17, 'pp');                                                   // 渡しの桟橋
    put(flow, 5, 3, '>'.repeat(9)); put(tmap, 5, 3, 's'.repeat(9));            // 霧の野を横切る風の通り道：川へ
    box(mist, 2, 1, 11, 4, 'm'); box(mist, 2, 6, 11, 8, 'm'); box(mist, 14, 4, 18, 7, 'm');
    return {
      id: 'm20', name: 'ヤシャの足あと', W, H, hmap, tmap, flow, mist,
      objs: raft('Y', 12, 2, 2, 2).concat([
        { id: 'mk1', k: 'mark', x: 4, y: 9 }, { id: 'mk2', k: 'mark', x: 7, y: 6 }, { id: 'mk3', k: 'mark', x: 10, y: 2 },
        { id: 'boxA', k: 'crate', x: 9, y: 6, note: '風の通り道のすぐ南（押す・引くで、筋へ入れられる）' }, { id: 'hangA', k: 'hang', x: 11, y: 3 }, { id: 'hangB', k: 'hang', x: 13, y: 7, note: '川の曲がりの手前の真上。舟を追ってくる相手へ' },
        { id: 'pier', k: 'goal', x: 17, y: 10, name: '渡しの桟橋' }, { id: 'chMist', k: 'chest', x: 3, y: 2, coins: 90 },
      ]),
      start: [[2, 10], [1, 10], [2, 11]],
      escort: { id: 'yasha', x: 17, y: 1, hp: 8, mov: 2 },
      enemies: [
        { k: 'mistling', x: 5, y: 7, grp: 1, wake: 3 }, { k: 'mistling', x: 8, y: 3, grp: 1, wake: 3 }, { k: 'archer', x: 6, y: 2, grp: 1, wake: 3 },
        { k: 'kappa', x: 12, y: 5, grp: 2, wake: 3 }, { k: 'kappa', x: 13, y: 6, grp: 2, wake: 3 },
        { k: 'hanzaki', x: 13, y: 9, grp: 3, wake: 0, note: '合図のあと、川下から上がってくる' }, { k: 'kappa', x: 15, y: 8, grp: 3, wake: 0 }, { k: 'kappa', x: 16, y: 9, grp: 3, wake: 0 },
        { k: 'hanzaki', x: 12, y: 1, grp: 4, wake: 0, note: '第3手番に、川上から' }, { k: 'mistling', x: 16, y: 5, grp: 4, wake: 0 }, { k: 'mistling', x: 15, y: 6, grp: 4, wake: 0 },
      ],
    };
  })();

  // ---------------------------------------------------------------- m21　逆巻く淵の巣
  const m21 = (() => {
    const W = 18, H = 13;
    const hmap = fill('5', W, H), tmap = fill('f', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    box(hmap, 3, 2, 14, 10, '2'); box(tmap, 3, 2, 14, 10, 'w');                // 淵（ふちから3段下）
    box(tmap, 7, 5, 10, 7, 's');                                               // まん中の州（巣）
    put(flow, 4, 6, '>>>>>v'); col(flow, 11, 5, 7, 'v'); put(flow, 8, 6, '^<<<<<'); col(flow, 6, 5, 7, '^');   // 逆巻く流れ：州をとりまく輪（時計まわり・18升）
    put(flow, 4, 3, '>>>');                                                    // 堰から輪へ
    col(hmap, 0, 5, 7, '4'); col(hmap, 1, 5, 7, '3'); col(hmap, 2, 5, 7, '2'); box(tmap, 0, 5, 2, 7, 'd');   // 西の坂（1段ずつ）
    put(tmap, 6, 3, 'sss');                                                    // 西の州（幅1。輪のきわ (5,6) まで）
    put(hmap, 11, 8, '4'); put(hmap, 12, 8, '4'); put(hmap, 11, 9, '3'); box(tmap, 8, 9, 9, 10, 's');     // 南の段と、南の州（輪のきわ (8〜9,9) まで）
    box(flow, 15, 4, 16, 8, '<'); box(tmap, 15, 4, 16, 8, 's');                // 東のふちの風の通り道：淵へ吹きおろす（3段下の水）
    box(mist, 5, 4, 12, 8, 'm');
    return {
      id: 'm21', name: '逆巻く淵の巣', W, H, hmap, tmap, flow, mist,
      objs: raft('W', 7, 4, 2, 1).concat([
        { id: 'weir', k: 'weir', x: 4, y: 4 }, { id: 'log1', k: 'log', x: 3, y: 4, note: '放つと、輪を一周する' }, { id: 'tgt', k: 'target', x: 1, y: 1, opens: 'weir' },
        { id: 'rockW', k: 'boulder', x: 1, y: 6, note: '東へ押すと、坂と西の州を転がる' }, { id: 'rockS', k: 'boulder', x: 8, y: 11, note: '南の段をふさぐ。北へ押すと、南の州を転がる' }, { id: 'rockE', k: 'boulder', x: 15, y: 6 },
        { id: 'box1', k: 'crate', x: 2, y: 4 }, { id: 'box2', k: 'crate', x: 10, y: 11 },
        { id: 'hang1', k: 'hang', x: 8, y: 5 }, { id: 'hang2', k: 'hang', x: 9, y: 7 },
        { id: 'chNest', k: 'chest', x: 9, y: 6, charm: 'c_scale' },
      ]),
      start: [[0, 6], [0, 5], [0, 7]], start2: [[9, 12], [8, 12], [10, 12]],
      enemies: [
        { k: 'hanzaki', x: 8, y: 6, active: true }, { k: 'hanzaki', x: 4, y: 3, active: true }, { k: 'hanzaki', x: 13, y: 8, active: true },
        { k: 'kappa', x: 5, y: 5, active: true }, { k: 'kappa', x: 12, y: 7, active: true }, { k: 'kappa', x: 7, y: 2, active: true }, { k: 'kappa', x: 10, y: 10, active: true }, { k: 'kappa', x: 4, y: 8, active: true }, { k: 'kappa', x: 13, y: 9, active: true },
        { k: 'mistling', x: 7, y: 5, active: true }, { k: 'mistling', x: 10, y: 6, active: true }, { k: 'mistling', x: 9, y: 5, active: true },
        { k: 'wisp', x: 12, y: 4, active: true }, { k: 'wisp', x: 5, y: 8, active: true },
      ],
    };
  })();

  // ---------------------------------------------------------------- m22　霧喰いの主
  const m22 = (() => {
    const W = 17, H = 13;
    const hmap = fill('3', W, H), tmap = fill('f', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    box(hmap, 2, 3, 14, 9, '2'); box(tmap, 2, 3, 14, 9, 's');                  // 淵の底の浅瀬（歩ける）
    box(tmap, 0, 5, 15, 7, 'w'); box(hmap, 0, 5, 16, 7, '2');                  // 淵をつらぬく流れ（幅3。主は、水の中にいる）
    col(tmap, 16, 5, 7, 's');                                                  // 東の端の浅瀬（北と南を歩いて行き来できる。流木は、ここで止まる）
    for (const y of [5, 6, 7]) put(flow, y, 1, '>'.repeat(14));
    col(flow, 6, 1, 4, 'v'); col(tmap, 6, 1, 4, 'd'); col(flow, 10, 8, 11, '^'); col(tmap, 10, 8, 11, 'd');   // 二本の風の通り道（はじめは止まっている。通すと、出口の先の川の3升まで吹きぬける＝主の衣をはがす筋）
    put(hmap, 0, 5, '999'); put(tmap, 0, 5, 'xxx'); put(hmap, 0, 9, '999'); put(tmap, 0, 9, 'xxx');           // 北の祠の壁（まん中 (8,0) が祠）
    box(mist, 2, 1, 14, 11, 'm');
    return {
      id: 'm22', name: '霧喰いの主', W, H, hmap, tmap, flow, mist,
      off: ['北の通り道 x=6', '南の通り道 x=10'],
      objs: [
        { id: 'stone', k: 'windstone', x: 8, y: 0, name: '風の石（眠りの楔）' },
        { id: 'levN', k: 'wlever', x: 2, y: 1, lane: 1 }, { id: 'levS', k: 'wlever', x: 14, y: 11, lane: 2 },
        { id: 'weir', k: 'weir', x: 1, y: 6, note: '的を射ると、三本がそろって川を端まで流れる。三手番で、またたまる' }, { id: 'weirN', k: 'weir', x: 1, y: 5 }, { id: 'weirS', k: 'weir', x: 1, y: 7 }, { id: 'log1', k: 'log', x: 0, y: 5 }, { id: 'log2', k: 'log', x: 0, y: 6 }, { id: 'log3', k: 'log', x: 0, y: 7 }, { id: 'tgt', k: 'target', x: 1, y: 3, opens: 'weir' },
        { id: 'box1', k: 'crate', x: 5, y: 2 }, { id: 'box2', k: 'crate', x: 11, y: 2 }, { id: 'box3', k: 'crate', x: 5, y: 10 }, { id: 'box4', k: 'crate', x: 11, y: 10 },
        { id: 'hang1', k: 'hang', x: 8, y: 4 }, { id: 'hang2', k: 'hang', x: 8, y: 8 },
        { id: 'rockW', k: 'boulder', x: 3, y: 9 },
      ],
      start: [[8, 12], [7, 12], [9, 12]],
      enemies: [
        { k: 'nushi', x: 8, y: 6, active: true, boss: true },
        { k: 'kappa', x: 13, y: 5, active: true }, { k: 'kappa', x: 13, y: 7, active: true }, { k: 'mistling', x: 5, y: 4, active: true }, { k: 'mistling', x: 11, y: 8, active: true },
      ],
    };
  })();

  const MAPS = { m15, m16, m17, m18, m19, m20, m21, m22 };
  return { MAPS };
});
