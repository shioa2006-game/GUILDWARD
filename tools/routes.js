// GUILDWARD — 依頼ごと・編成ごとの「解き方の一例」（ネタバレ。戦いはボットが戦う）
// [仲間, 行動]。物の番号 oN は、地図の objs の並び順（id のないもの）から 1 ずつふられる。
// 編成の名前は同行する二人の頭文字：GS＝ガルドとセナ、GT＝ガルドとトビ、ST＝セナとトビ
'use strict';
module.exports = {
  m1: {
    GS: [
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 3 }],   // 木箱を高い段のすぐ下へ
      ['gard', { k: 'move', x: 9, y: 5 }],
      ['riko', { k: 'rope', o: 'o2' }],                     // 谷の向こうの輪へ（戦い）
      ['sena', { k: 'freeze', x: 2, y: 2 }],                // （寄り道）池を凍らせる
      ['gard', { k: 'move', x: 2, y: 1 }],                  // 銀貨
    ],
    // v0.2：受けなおしは自由編成（03 6.1）
    GT: [
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 3 }],
      ['gard', { k: 'move', x: 9, y: 5 }],
      ['riko', { k: 'rope', o: 'o2' }],
    ],
    ST: [
      ['tobi', { k: 'blast', x: 9, y: 9 }],                 // 木箱の手前で発破 → 高い段のすぐ下へ
      ['tobi', { k: 'move', x: 9, y: 5 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['sena', { k: 'freeze', x: 2, y: 2 }],                // （寄り道）
      ['tobi', { k: 'move', x: 2, y: 1 }],
    ],
    // v0.3：ナギ入りの受けなおし
    GN: [['gard', { k: 'push', ref: { o: 'o1' }, dir: 3 }], ['gard', { k: 'move', x: 9, y: 5 }], ['riko', { k: 'rope', o: 'o2' }]],
    SN: [['riko', { k: 'rope', o: 'o2' }], ['sena', { k: 'freeze', x: 2, y: 2 }], ['nagi', { k: 'move', x: 2, y: 1 }]],   // 長い鉤縄なら、下の畑から輪へ届く
    TN: [['tobi', { k: 'blast', x: 9, y: 9 }], ['tobi', { k: 'move', x: 9, y: 5 }], ['riko', { k: 'rope', o: 'o2' }]],
  },
  m2: {
    GS: [
      ['sena', { k: 'freeze', x: 6, y: 9 }],                // 堀を凍らせる
      ['gard', { k: 'move', x: 6, y: 7 }],                  // 戦い
      ['riko', { k: 'rope', o: 'o2' }],                     // 塔の中段へ
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 2 }],    // 台の上の木箱を落として足場に
      ['gard', { k: 'move', x: 5, y: 1 }],                  // 角笛
      ['riko', { k: 'shoot', ref: { o: 'o4' } }],           // （寄り道）的 → 倉の扉
      ['gard', { k: 'move', x: 0, y: 1 }],
    ],
    // v0.2：受けなおし。セナとトビ（ガルドとトビは堀を渡れない。VERIFICATION_v0.2.md）
    ST: [
      ['sena', { k: 'move', x: 6, y: 11 }],                 // 堀の手前（敵に気づかれて戦い）
      ['sena', { k: 'freeze', x: 6, y: 9 }, 'ice:6,9'],     // 堀を凍らせる（戦いの中で凍っていれば、とばす）
      ['sena', { k: 'move', x: 6, y: 7 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['tobi', { k: 'blast', x: 9, y: 2 }],                 // 台の上の木箱の奥で発破 → てっぺんのすぐ下へ
      ['riko', { k: 'move', x: 5, y: 1 }],                  // 角笛
    ],
    // v0.3.3：東の庭の鉄の輪（長い鉤縄だけが南の岸から届く。06 3.3）。凍らせる仲間がいなくても、買い物なしで渡れる
    GT: [
      ['riko', { k: 'rope', o: 'anFar' }],                  // 南の岸から東の庭へ（庭の小鬼に気づかれて戦い）
      ['riko', { k: 'move', x: 6, y: 7 }],                  // 北の岸へ（戦いのあと、どこにいても。縄の道を北の岸から張るため）
      ['riko', { k: 'rope', o: 'o2' }],                     // 塔の中段へ（縄は、ガルドの道にもなる）
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 2 }],    // 台の上の木箱を落として足場に
      ['gard', { k: 'move', x: 5, y: 1 }],                  // 角笛
    ],
    GN: [
      ['riko', { k: 'rope', o: 'anFar' }],
      ['riko', { k: 'move', x: 6, y: 7 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 2 }],
      ['gard', { k: 'move', x: 5, y: 1 }],
    ],
    TN: [
      ['riko', { k: 'rope', o: 'anFar' }],
      ['riko', { k: 'move', x: 6, y: 7 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['tobi', { k: 'blast', x: 9, y: 2 }],                 // 台の上の木箱の奥で発破 → てっぺんのすぐ下へ
      ['riko', { k: 'move', x: 5, y: 1 }],
    ],
    // セナ＋ナギ：堀は凍らせる。台の上の木箱は、リコが中段から引き鉤で4回引いて、てっぺんの足場にする（押す・発破の仲間がいない）
    SN: [
      ['sena', { k: 'move', x: 6, y: 11 }],                 // 堀の手前（敵に気づかれて戦い）
      ['sena', { k: 'freeze', x: 6, y: 9 }, 'ice:6,9'],
      ['sena', { k: 'move', x: 6, y: 7 }],
      ['riko', { k: 'rope', o: 'o2' }, 'at:riko:6,5'],
      ['riko', { k: 'pull', ref: { o: 'o1' }, dir: 1 }],
      ['riko', { k: 'pull', ref: { o: 'o1' }, dir: 2 }],
      ['riko', { k: 'pull', ref: { o: 'o1' }, dir: 3 }],
      ['riko', { k: 'pull', ref: { o: 'o1' }, dir: 2 }],
      ['riko', { k: 'move', x: 5, y: 1 }],
    ],
    // v0.3：大うちわがあれば、ナギがトビとリコを堀の向こうへ運べる（ナギ自身は残る）。v0.3.3 では別の手（--up=fan で通す）
    'TN:fan': [
      ['nagi', { k: 'waft', ref: { u: 'tobi' }, dir: 3 }],
      ['nagi', { k: 'waft', ref: { u: 'tobi' }, dir: 3 }, 'yle:tobi:7'],   // 歩く途中で敵が起きたら、戦いのあとで
      ['riko', { k: 'move', x: 6, y: 10 }, 'yle:riko:7'],                   // 南の岸のふちへ（戦いのあと、どこにいても）
      ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: 3 }, 'yle:riko:7'],
      ['riko', { k: 'rope', o: 'o2' }],
      ['tobi', { k: 'blast', x: 9, y: 2 }],
      ['riko', { k: 'move', x: 5, y: 1 }],
    ],
  },
  m3: {
    GS: [
      ['gard', { k: 'move', x: 7, y: 7 }],                  // コウモリと戦い
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 3 }],    // 木箱で台へ
      ['gard', { k: 'move', x: 7, y: 1 }],                  // 銀貨（台の上）
      ['riko', { k: 'rope', o: 'o2' }],                     // 岩棚へ。トビを見つける → 岩人形と戦い
      ['tb', { k: 'blast', x: 1, y: 6 }],                   // ひび割れた岩 → 鉱夫が帰れる
      ['sena', { k: 'freeze', ref: { o: 'o3' } }],          // 滝を凍らせる → トビが帰れる
    ],
    // v0.3.3：先に滝を凍らせてからトビを見つけても、トビは鉱夫が助かるまで帰らない（05 5.4）。滝の氷の段から岩棚へ
    'GS:early': [
      ['gard', { k: 'move', x: 7, y: 7 }],
      ['sena', { k: 'freeze', ref: { o: 'o3' } }],          // 先に滝を凍らせる（v0.3.2 までは、ここで詰んだ）
      ['riko', { k: 'move', x: 2, y: 3 }],                  // 氷の段から岩棚へ → トビを見つける → 岩人形と戦い
      ['tb', { k: 'blast', x: 1, y: 6 }],                   // ひび岩 → 鉱夫が帰り、そのあとトビも帰る
    ],
    'SN:early': [
      ['sena', { k: 'move', x: 7, y: 7 }],
      ['sena', { k: 'freeze', ref: { o: 'o3' } }],
      ['riko', { k: 'move', x: 2, y: 3 }],
      ['tb', { k: 'blast', x: 1, y: 6 }],
    ],
    // ガルド＋ナギ（v0.3.3）：大うちわは要らない。ナギがリコを台へ運び、リコが岩棚へ。木箱を南へ1回押し、西へ2升ずつ3回あおいで
    // 岩棚の西の端の下のとなり (0,5) へ。トビが (0,6) で発破すると、木箱が (0,4) へ動いて下りる段になり、ひび岩も砕ける（06 3.4）
    GN: [
      ['gard', { k: 'move', x: 7, y: 7 }],
      ['riko', { k: 'move', x: 5, y: 3 }],
      ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: 3 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 1 }],
      ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2, d: 2 }],
      ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2, d: 2 }],
      ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2, d: 2 }],
      ['tb', { k: 'blast', x: 0, y: 6 }],
    ],
    // ガルド＋ナギ：大うちわ（3升）があれば、あおぐのは2回で済む（v0.3 の手順）
    'GN:fan': [
      ['gard', { k: 'move', x: 7, y: 7 }],
      ['riko', { k: 'move', x: 5, y: 3 }],
      ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: 3 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['gard', { k: 'push', ref: { o: 'o1' }, dir: 1 }],
      ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2 }],
      ['nagi', { k: 'waft', ref: { o: 'o1' }, dir: 2 }],
      ['tb', { k: 'blast', x: 0, y: 6 }],
    ],
    // 台へはナギがリコを運ぶ（v0.3）
    SN: [
      ['sena', { k: 'move', x: 7, y: 7 }],
      ['riko', { k: 'move', x: 5, y: 3 }],
      ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: 3 }],
      ['riko', { k: 'rope', o: 'o2' }],
      ['tb', { k: 'blast', x: 1, y: 6 }],
      ['sena', { k: 'freeze', ref: { o: 'o3' } }],
    ],
  },
  m4: {
    GS: [
      ['gard', { k: 'move', x: 7, y: 9 }],                  // 戦い
      ['riko', { k: 'shoot', ref: { o: 'o3' } }],           // 的
      ['sena', { k: 'freeze', ref: { o: 'o4' } }],          // 霜の水晶
      ['gard', { k: 'push', ref: { o: 'o5' }, dir: 2 }, 'r3'],    // 石のブロックを重さの床へ
      ['gard', { k: 'move', x: 7, y: 1 }],                  // 石板
    ],
    GT: [
      ['gard', { k: 'move', x: 7, y: 9 }],
      ['riko', { k: 'shoot', ref: { o: 'o3' } }],
      ['tobi', { k: 'blast', x: 2, y: 12 }, 'r4'],                // 封印石
      ['gard', { k: 'push', ref: { o: 'o5' }, dir: 2 }, 'r3'],
      ['gard', { k: 'move', x: 7, y: 1 }],
    ],
    ST: [
      ['sena', { k: 'move', x: 7, y: 9 }],
      ['sena', { k: 'freeze', ref: { o: 'o4' } }],          // 霜の水晶
      ['tobi', { k: 'blast', x: 2, y: 12 }, 'r4'],                // 封印石
      ['tobi', { k: 'blast', x: 12, y: 7 }, 'r3'],                // 石のブロックの奥で発破 → 重さの床へ
      ['riko', { k: 'move', x: 7, y: 1 }],
    ],
    // v0.3.3：封印石のとなりのレバー（引き鉤。06 3.5）。ガルド＋ナギ（的・重さの床・レバー）、セナ＋ナギ（的・水晶・レバー）
    GN: [
      ['gard', { k: 'move', x: 7, y: 9 }],
      ['riko', { k: 'shoot', ref: { o: 'o3' } }, 'r1'],
      ['gard', { k: 'push', ref: { o: 'o5' }, dir: 2 }, 'r3'],
      ['riko', { k: 'pull', ref: { o: 'lvSeal' } }, 'r4'],
      ['riko', { k: 'move', x: 7, y: 1 }],
    ],
    SN: [
      ['sena', { k: 'move', x: 7, y: 9 }],
      ['riko', { k: 'shoot', ref: { o: 'o3' } }, 'r1'],
      ['sena', { k: 'freeze', ref: { o: 'o4' } }, 'r2'],
      ['riko', { k: 'pull', ref: { o: 'lvSeal' } }, 'r4'],
      ['riko', { k: 'move', x: 7, y: 1 }],
    ],
    // v0.3：トビ＋ナギ（的・封印石・重さの床）
    TN: [
      ['tobi', { k: 'move', x: 7, y: 9 }],
      ['riko', { k: 'shoot', ref: { o: 'o3' } }, 'r1'],
      ['tobi', { k: 'blast', x: 2, y: 12 }, 'r4'],
      ['tobi', { k: 'blast', x: 12, y: 7 }, 'r3'],
      ['riko', { k: 'move', x: 7, y: 1 }],
    ],
  },
  m5: { GS: [], GT: [], ST: [], GN: [], SN: [], TN: [] },   // 入るとすぐ戦い（ボットが戦う）
  m6: { GS: [], GT: [], ST: [], GN: [], SN: [], TN: [] },
  // ---------- 第二章（v0.3） ----------
  // m7 本線はリコの手だけ（つらら・鉤縄・引き鉤）。どの二人でも同じ手順（missions/chapter2/m7 の6章）
  m7: (() => {
    const main = [
      ['riko', { k: 'shoot', ref: { o: 'icA' } }],             // 小川の上のつらら → 氷の飛び石
      ['riko', { k: 'move', x: 6, y: 8 }],                     // 北の岸へ → 雪原の戦い（ボット）
      ['riko', { k: 'shoot', ref: { o: 'icB' } }, 'gone:icB'], // 崖の下のつらら → 氷のかたまり（戦いの中で落としていれば、とばす）
      ['riko', { k: 'rope', o: 'an' }],                        // 上の段から、高い棚の鉄の輪へ
      ['riko', { k: 'move', x: 0, y: 2 }],                     // 引き鉤
      ['riko', { k: 'pull', ref: { o: 'lv' } }],               // 谷の向こうのレバー → はね橋
      ['riko', { k: 'move', x: 10, y: 3 }],                    // 橋へ → 野営地の戦い（ボット）
      ['riko', { k: 'move', x: 12, y: 1 }],                    // 茶釜
      ['riko', { k: 'pull', ref: { o: 'c3' }, dir: 2 }],       // （寄り道）柱の上の木箱を引く → 足場
      ['riko', { k: 'move', x: 6, y: 0 }],                     // 銀貨60
    ];
    const tail = main.slice(3);
    return {
      GS: main, GT: main, ST: main, GN: main, SN: main, TN: main,   // ナギが加わったあとの受けなおしでも、本線はリコの手だけ
      // 別の手（6章の表）：小川と崖を、仲間の力で越える
      'GS:alt': [['sena', { k: 'freeze', x: 6, y: 10 }], ['gard', { k: 'move', x: 6, y: 8 }], ['gard', { k: 'push', ref: { o: 'c2' }, dir: 3 }, 'gone:c2'], ['gard', { k: 'push', ref: { o: 'c2' }, dir: 3 }, 'gone:c2'], ['gard', { k: 'move', x: 4, y: 5 }]].concat(tail),
      // 木箱 c1 のうしろ (9,12) は、岩の上の射手が起きる距離（5）の内。戦いのあとで押しなおす
      'GT:alt': [['gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }], ['gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }, 'gone:c1'], ['gard', { k: 'move', x: 9, y: 8 }], ['tobi', { k: 'blast', x: 8, y: 5 }], ['tobi', { k: 'move', x: 8, y: 4 }]].concat(tail),
      'ST:alt': [['tobi', { k: 'blast', x: 9, y: 12 }], ['tobi', { k: 'move', x: 9, y: 8 }], ['tobi', { k: 'blast', x: 8, y: 5 }, 'gone:ck'], ['tobi', { k: 'move', x: 8, y: 4 }]].concat(tail),
    };
  })(),
  // m8 風守りの里：ナギはゲスト（4人目）。三つの石の手順（missions/chapter2/m8 の6章）。雪狼・雪小鬼との戦いはボット
  // v0.3.2：初めては、ナギは里の道 (7,9) に立っていて、となりへ行くと出会って加わる（受けなおしでは、はじめから4人目）
  m8: (() => {
    const main = [
      ['riko', { k: 'move', x: 7, y: 10 }, 'met'],                   // ナギに声をかける（もう一緒なら飛ばす）
      // A：リコを西の岸へ運び、鉤縄で戻って縄の道。ナギが縄を渡って石を鳴らす
      ['riko', { k: 'move', x: 3, y: 7 }],
      ['nagi', { k: 'waft', ref: { u: 'riko' }, dir: 2 }],
      ['riko', { k: 'rope', o: 'an' }],
      ['nagi', { k: 'waft', ref: { o: 'chA' } }],
      ['nagi', { k: 'move', x: 0, y: 5 }],                          // 銀貨50
      // B：木箱を、2段上の岩の上の重さの床へ → はね橋 → 雪小鬼（ボット）→ 石
      // 2升先の岩の上の重さの床へ。大うちわを持っていても、2升に切りかえて（d: 2。v0.3.3。3升だと床を越える）
      ['nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3, d: 2 }, 'down:br2'],
      ['nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3, d: 2 }, 'down:br2'],   // 西の岸から歩く途中で雪狼が起きたら、戦いのあとで
      ['nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3, d: 2 }, 'down:br2'],   // ついてくる仲間が橋のたもとで雪小鬼を起こしたら、もう一度
      ['nagi', { k: 'waft', ref: { o: 'chB' } }, 'c2'],
      ['nagi', { k: 'waft', ref: { o: 'chB' } }, 'c2'],             // 戦いのあとで、もう一度
      // C：坂の下で雪狼が起きる（ボット）→ 丘の上の石
      ['nagi', { k: 'move', x: 7, y: 6 }],
      ['nagi', { k: 'waft', ref: { o: 'chC' } }, 'c3'],
      ['nagi', { k: 'waft', ref: { o: 'chC' } }, 'c3'],
    ];
    return { GS: main, GT: main, ST: main };
  })(),
  // ---------- 第二章　峠の三つの依頼（v0.4） ----------
  // m9 氷の湖の漁師小屋：すき間①(3,8) ②(3,6)＝流れの速い水 ③(7,8) ④(10,6) ⑤(10,4)＝流れの速い水。水霊・粘体との戦いはボット
  // とばす条件 dry:x,y ＝その升は、もう水ではない（埋まった・凍った）。氷の上 (3,9)・(7,9) は水霊の起きる距離の内なので、
  // 押そうとすると戦いになり、押しは取りやめになる（m7 と同じ）。同じ手を、戦いのあとにもう一度書いておく
  m9: (() => {
    const W = (k, ref, dir, d) => d ? ['nagi', { k: 'waft', ref, dir, d }] : ['nagi', { k: 'waft', ref, dir }];
    const after = [
      ['riko', { k: 'move', x: 3, y: 5 }],            // 島A → ゴヘイが歩いて帰る
      ['riko', { k: 'move', x: 2, y: 4 }],            // 銀貨60
    ];
    const islandB = [
      ['riko', { k: 'move', x: 10, y: 4 }],           // 島Bへ → 粘体（戦い）
      ['riko', { k: 'move', x: 10, y: 3 }, 'found:fb'],
      ['riko', { k: 'move', x: 10, y: 2 }],           // 毛皮の襟巻（ミツを見つけて、ミツが歩いて帰る）
      ['riko', { k: 'move', x: 11, y: 3 }, 'found:fb'],
    ];
    // ガルド：押すだけで五つとも（6章の表）。とばす条件は物の位置で（戦いで押しが取りやめになっても、同じ手を続けられる）
    const G = (o, dir, skip) => ['gard', { k: 'push', ref: { o }, dir }, skip];
    const gard = [
      G('c1', 3, 'oyle:c1:10'), G('c1', 3, 'dry:3,8'), G('c1', 3, 'dry:3,8'),
      G('c2', 2, 'oxle:c2:3'), G('c2', 2, 'oxle:c2:3'), G('c2', 2, 'oxle:c2:3'),
      G('c2', 3, 'oyle:c2:8'), G('c2', 3, 'oyle:c2:8'), G('c2', 3, 'oyle:c2:8'),
      G('c2', 3, 'dry:3,6'), G('c2', 3, 'dry:3,6'),        // 氷 (3,9) から（水霊が起きる。戦いのあとで、もう一度）
    ].concat(after, [
      G('c3', 3, 'oyle:c3:10'), G('c3', 3, 'dry:7,8'), G('c3', 3, 'dry:7,8'),
      G('sb2', 2, 'dry:10,6'), G('sb2', 2, 'dry:10,6'),
      G('sb1', 2, 'dry:10,4'), G('sb1', 2, 'dry:10,4'),
    ], islandB);
    // トビ：木箱の南の升で発破（二回で、氷をすべって沈む）。土手の雪玉は (14,6)・(14,4) の発破。
    // 木箱 c2 の東 (6,11) で発破すると、となりの c3 も東へ飛ぶので、c3 を先に沈める
    const T = (x, y, skip) => ['tobi', { k: 'blast', x, y }, skip];
    const tobi = [
      T(7, 12, 'oyle:c3:10'), T(7, 12, 'oyle:c3:10'), T(7, 11, 'dry:7,8'), T(7, 11, 'dry:7,8'),
      T(3, 12, 'oyle:c1:10'), T(3, 12, 'oyle:c1:10'), T(3, 11, 'dry:3,8'), T(3, 11, 'dry:3,8'),
      T(6, 11, 'oxle:c2:4'), T(6, 11, 'oxle:c2:4'), T(5, 11, 'oxle:c2:3'), T(5, 11, 'oxle:c2:3'),
      T(3, 12, 'oyle:c2:10'), T(3, 12, 'oyle:c2:10'), T(3, 11, 'oyle:c2:8'), T(3, 11, 'oyle:c2:8'),
      T(3, 9, 'dry:3,6'), T(3, 9, 'dry:3,6'),
    ].concat(after, [
      ['tobi', { k: 'move', x: 14, y: 10 }, 'dry:10,6'], T(14, 6, 'dry:10,6'), T(14, 6, 'dry:10,6'),
      ['tobi', { k: 'move', x: 14, y: 8 }, 'dry:10,4'], T(14, 4, 'dry:10,4'), T(14, 4, 'dry:10,4'),
    ], islandB);
    // ナギ：2升であおぐ（大うちわを持っていても、2升に切りかえて同じ手順。d: 2）
    const nagi = (d) => [
      W(0, { o: 'c1' }, 3, d).concat(['dry:3,8']), W(0, { o: 'c1' }, 3, d).concat(['dry:3,8']),   // (3,12) から北へ：氷 (3,9) に下りて (3,8) に沈む
      W(0, { o: 'c2' }, 2, d).concat(['ox:c2:3']), W(0, { o: 'c2' }, 3, d).concat(['oyle:c2:8']),   // 西へ (3,11)、北へ → 飛び石 (3,8) の上で止まる
      ['nagi', { k: 'move', x: 3, y: 9 }, 'dry:3,6'], ['nagi', { k: 'move', x: 3, y: 9 }, 'dry:3,6'],   // 氷の上へ（水霊が起きる）
      W(0, { o: 'c2' }, 3, d).concat(['dry:3,6']), W(0, { o: 'c2' }, 3, d).concat(['dry:3,6']),   // 2升先は (3,6)。そのまま沈む
    ].concat(after, [
      W(0, { o: 'c3' }, 3, d).concat(['dry:7,8']), W(0, { o: 'c3' }, 3, d).concat(['dry:7,8']),
      W(0, { o: 'sb2' }, 2, d).concat(['dry:10,6']), W(0, { o: 'sb2' }, 2, d).concat(['dry:10,6']),
      W(0, { o: 'sb1' }, 2, d).concat(['dry:10,4']), W(0, { o: 'sb1' }, 2, d).concat(['dry:10,4']),
    ], islandB);
    // セナ：凍る三つ（①③④）は凍らせる。①を凍らせておけば、岸から動かした木箱が②まですべる。⑤は土手の雪玉
    const sena = (mover) => [
      ['sena', { k: 'freeze', x: 3, y: 8 }, 'dry:3,8'], ['sena', { k: 'freeze', x: 3, y: 8 }, 'dry:3,8'],
    ].concat(mover.c1, after, [
      ['sena', { k: 'freeze', x: 7, y: 8 }, 'dry:7,8'], ['sena', { k: 'freeze', x: 7, y: 8 }, 'dry:7,8'],
      ['sena', { k: 'freeze', x: 10, y: 6 }, 'dry:10,6'], ['sena', { k: 'freeze', x: 10, y: 6 }, 'dry:10,6'],
    ], mover.sb1, islandB);
    const GS = sena({ c1: [['gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }, 'dry:3,6'], ['gard', { k: 'push', ref: { o: 'c1' }, dir: 3 }, 'dry:3,6']],
      sb1: [['gard', { k: 'push', ref: { o: 'sb1' }, dir: 2 }, 'dry:10,4'], ['gard', { k: 'push', ref: { o: 'sb1' }, dir: 2 }, 'dry:10,4']] });
    const ST = sena({ c1: [['tobi', { k: 'blast', x: 3, y: 12 }, 'dry:3,6'], ['tobi', { k: 'blast', x: 3, y: 11 }, 'dry:3,6']],
      sb1: [['tobi', { k: 'move', x: 14, y: 8 }, 'dry:10,4'], ['tobi', { k: 'blast', x: 14, y: 4 }, 'dry:10,4'], ['tobi', { k: 'blast', x: 14, y: 4 }, 'dry:10,4']] });
    const SN = sena({ c1: [W(0, { o: 'c1' }, 3, 2).concat(['dry:3,6']), W(0, { o: 'c1' }, 3, 2).concat(['dry:3,6'])],
      sb1: [W(0, { o: 'sb1' }, 2, 2).concat(['dry:10,4']), W(0, { o: 'sb1' }, 2, 2).concat(['dry:10,4'])] });
    return {
      GS, GT: gard, ST, GN: gard, SN, TN: tobi,
      // 同行の条件の確かめ方（04 6.2・09 段階4a）：ガルド・トビ・ナギのそれぞれが、その一人の手だけで五つとも埋める
      'GT:tobi': tobi, 'GN:nagi': nagi(), 'TN:nagi': nagi(), 'GN:nagi:fan': nagi(2), 'TN:nagi:fan': nagi(2),
    };
  })(),
  // m10 雪の坂の迎え撃ち：入るとすぐ戦い（ボットが戦う。転がす手もボットの候補に入る）
  // ':none' は、転がす物をのぞいた地図（仕掛けを一つも使わなくても勝てるか。m10 の7章）
  m10: { GS: [], GT: [], ST: [], GN: [], SN: [], TN: [], 'GS:none': [], 'GT:none': [], 'ST:none': [], 'GN:none': [], 'SN:none': [], 'TN:none': [] },
  // m11 風穴の氷室：広間へ入ると戦い（ボット）。そのあと、二人の装置を一つずつ＋リコの二つで四つ
  m11: (() => {
    const fight = [['riko', { k: 'move', x: 7, y: 9 }]];          // 広間へ → 氷の岩人形・コウモリ・射手（ボット）
    const riko = [['riko', { k: 'shoot', ref: { o: 'tg' } }, 'r1'], ['riko', { k: 'pull', ref: { o: 'lv' } }, 'r2']];
    const sena = [['sena', { k: 'freeze', ref: { o: 'cr' } }, 'r3']];
    const tobi = [['tobi', { k: 'blast', x: 2, y: 12 }, 'r4']];
    // 壇の足場：木箱 c1 を北へ（(5,8) から2升で (5,5)、大うちわの3升では (5,4)）。戦いで c1 を使ってしまったら、
    // 壇のすぐ下のつらら ic2 を射て、氷のかたまり (4,6) を足場にする（v0.4 の検証で足した別の手）
    const step = [['riko', { k: 'shoot', ref: { o: 'ic2' } }, 'r5|reach:4,5|gone:ic2'], ['nagi', { k: 'move', x: 4, y: 5 }, 'r5'], ['nagi', { k: 'waft', ref: { o: 'cm' } }, 'r5']];
    // v0.10：戦いの爆風などで c1 が列 x=5 から動いていたら、あおがない（北へ運ぶと壇の升そのものにのってしまう）。つららの足場を使う
    const nagi = [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3 }, 'r5|reach:4,5|gone:c1|!ox:c1:5']].concat(step);
    const nagi2 = [['nagi', { k: 'waft', ref: { o: 'c1' }, dir: 3, d: 2 }, 'r5|reach:4,5|gone:c1|!ox:c1:5']].concat(step);
    // 東の坂 (11,10) の上で岩人形が倒れて氷のかたまりが残ったら、坂がふさがる。リコが引き鉤で北へ引けば、段の足場になる（v0.4）
    // v0.10：戦いの爆風で石のブロック bk が段の北へ飛ばされていたら（列 y=12 から外れたら）、西へ押して床へ下ろし、南へ押して重さの床 (8,12) へ
    const gardP = [['riko', { k: 'pull', ref: { o: '@11,10' }, dir: 3 }, 'r6|free:11,10'],
      ['gard', { k: 'push', ref: { o: 'bk' }, dir: 2 }, 'r6|oxle:bk:8'],
      ['gard', { k: 'push', ref: { o: 'bk' }, dir: 1 }, 'r6|!oyle:bk:11'], ['gard', { k: 'push', ref: { o: 'bk' }, dir: 1 }, 'r6|!oyle:bk:11']];
    const tobiP = [['tobi', { k: 'blast', x: 10, y: 12 }, 'r6']];
    const end = [['riko', { k: 'move', x: 7, y: 1 }], ['riko', { k: 'move', x: 9, y: 2 }]];   // 二枚目の石板・銀貨70
    const R = (...xs) => fight.concat(riko, ...xs, end);
    return {
      GS: R(sena, gardP), GT: R(tobi, gardP), GN: R(nagi, gardP),
      ST: R(sena, tobi, tobiP), SN: R(sena, nagi), TN: R(tobi, nagi, tobiP),
      'GN:fan': R(nagi2, gardP), 'SN:fan': R(sena, nagi), 'TN:fan': R(tobi, nagi, tobiP),
    };
  })(),
  // m12 灰色の狼の足あと（v0.5）：下の段 → 西の坂 → 中の段（見張りの狼2。ボット）→ 西の坂 → 上の段 → 岩かげのロウ・キヌを見つける（組2。ボット）
  // 近道（A 上→中・B 中→下）を、見つける前にどう作っておくかで手順を分ける。':none' は近道を一つも作らない
  m12: (() => {
    const go = [['riko', { k: 'move', x: 0, y: 9 }], ['riko', { k: 'move', x: 0, y: 6 }], ['riko', { k: 'move', x: 1, y: 2 }], ['riko', { k: 'move', x: 1, y: 1 }]];
    const find = [['riko', { k: 'move', x: 11, y: 1 }]];
    const A = { pull: [['riko', { k: 'pull', ref: { o: 'cA' }, dir: 3 }]], push: [['gard', { k: 'push', ref: { o: 'cA' }, dir: 3 }], ['gard', { k: 'push', ref: { o: 'cA' }, dir: 3 }]],
      freeze: [['sena', { k: 'freeze', ref: { o: 'fA' } }]], blast: [['tobi', { k: 'blast', x: 9, y: 3 }]], waft: [['nagi', { k: 'waft', ref: { o: 'cA' }, dir: 3, d: 2 }]] };
    const B = { pull: [['riko', { k: 'pull', ref: { o: 'cB' }, dir: 3 }]], push: [['gard', { k: 'push', ref: { o: 'cB' }, dir: 3 }], ['gard', { k: 'push', ref: { o: 'cB' }, dir: 3 }]],
      freeze: [['sena', { k: 'freeze', ref: { o: 'fB' } }]], blast: [['tobi', { k: 'blast', x: 9, y: 7 }]], waft: [['nagi', { k: 'waft', ref: { o: 'cB' }, dir: 3, d: 2 }]] };
    const R = (a, b) => go.concat(a || [], b || [], find);
    const out = {};
    // 編成ごとの「その組らしい近道」（両方を先に作る）／近道なし／A だけ先に（B は戦いの中でボットに任せる）／リコの引き鉤だけ
    const own = { GS: ['push', 'freeze'], GT: ['push', 'blast'], ST: ['freeze', 'blast'], GN: ['push', 'waft'], SN: ['freeze', 'waft'], TN: ['blast', 'waft'] };
    for (const pk of Object.keys(own)) {
      const [m1, m2] = own[pk];
      out[pk] = R(A[m1], B[m2]);
      out[pk + ':' + m2 + m1] = R(A[m2], B[m1]);
      out[pk + ':none'] = R();
      out[pk + ':A'] = R(A[m1]);
      out[pk + ':pull'] = R(A.pull, B.pull);
    }
    // 近道なし＋上の段の雪玉を西の坂の上まで転がしておく（大きさ3で砕けて雪の山。重い岩人形は2段をのぼれず、坂の上へ来られない）
    const mound = [['gard', { k: 'push', ref: { o: 'sb' }, dir: 2 }]];
    out['GS:none:mound'] = go.concat(mound, find); out['GN:none:mound'] = go.concat(mound, find); out['GT:none:mound'] = go.concat(mound, find);
    return out;
  })(),
  // m13 氷瀑の上の巣（v0.5。任意）：下の段 → 西の坂 → 中の段（組1。ボット）→ 宝箱（銀貨80）→ 東の坂 → 上の段（組2。ボット）→ 宝箱（風切り羽）
  m13: (() => {
    // 東の坂 (11,6) の上で中の段の氷の岩人形が倒れると、氷のかたまりが坂をふさぐ（m11 と同じ）。リコが引き鉤で南へ引いてどける
    const R = [['riko', { k: 'move', x: 1, y: 9 }], ['riko', { k: 'move', x: 1, y: 5 }], ['riko', { k: 'pull', ref: { o: '@11,6' }, dir: 1 }, 'free:11,6'],
      // 上の段の組の岩人形が、坂の上 (11,3)〜(11,5) で倒れたときも同じ（二度引けば、坂の下まで下りてくる）
      ['riko', { k: 'pull', ref: { o: '@11,5' }, dir: 1 }, 'free:11,5'], ['riko', { k: 'pull', ref: { o: '@11,6' }, dir: 1 }, 'free:11,6'],
      ['riko', { k: 'pull', ref: { o: '@11,4' }, dir: 1 }, 'free:11,4'], ['riko', { k: 'pull', ref: { o: '@11,5' }, dir: 1 }, 'free:11,5'], ['riko', { k: 'pull', ref: { o: '@11,6' }, dir: 1 }, 'free:11,6'],
      ['riko', { k: 'move', x: 11, y: 4 }], ['riko', { k: 'move', x: 11, y: 1 }]];
    const out = {};
    for (const pk of ['GS', 'GT', 'ST', 'GN', 'SN', 'TN']) out[pk] = R;
    return out;
  })(),
  // m14 雪喰い大猪：入るとすぐ戦い（大猪は tools/boar_plan.js の想定攻略手順で戦う）
  m14: { GS: [], GT: [], ST: [], GN: [], SN: [], TN: [] },
};
