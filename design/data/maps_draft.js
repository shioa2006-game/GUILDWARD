// GUILDWARD 設計資料 — 地図の下書き（第一章の改良 m5・m6 と、第二章 m7〜m14）
// ・ゲーム本体からは読みこまれない。js/data.js の MAPS と同じ書き方にしてあり、実装のときの下書きに使う。
// ・hmap: 高さ（0-9）。'.' は谷。tmap: f 石 / g 草 / d 土 / p 板 / m 古い石畳 / x 立てない壁の上 / w 水 / r 速い水 / i 氷 / k 暗い石 / s 砂 / n 深い雪（新）
// ・座標 (x, y) は、x が列（左から 0）、y が行（上から 0）。data.js と同じ。
// ・新しい物の種類（icicle, snowball, lever, chime, icepillar, bridge の使い方など）は 05_COMBAT_TERRAIN_AND_ENEMIES.md を見る。
// ・会話・ヒント・依頼板の文は、各依頼の仕様書（missions/）にある。ここは配置だけ。
// ・node design/data/check_maps.js で、寸法・配置・主な道すじを現行の js/sim.js に照らして確かめられる。
// ・【v0.10（2026-12-06。REVIEW_v0.10_MONSTER_BALANCE.md）】敵の数値は種類ごとに一つ。地図の敵に `lite`・`hp` を書かない（m10 16体・m12 13体・m13 14体は、そのまま正式の数）。
//   足した敵：m7 小川の西の水霊（組3）／m9 まんなかの小島の粘体（組3）／m11 氷の床の粘体二体・西の池の水霊（組2）／m13 上の段の雪狼二匹を粘体二体に。
//   m14 の波の敵の「体力3」の例外はやめた（雪狼5・雪小鬼4）。下の v0.8・v0.7 の行は、当時の記録。
// ・【v0.8（2026-12-04。11 の 1.4）】通常プレイの正式なバランスは Rn。lite の敵も出る（m10 16体・m12 13体・m13 14体）。
//   lite は「比較用のモデル R・R7 では出さない敵」の印として残す（評価用の入口で、v0.7 の比較を再現するため）。
// ・【v0.7（2026-12-01 承認。11 の 1.3）】敵の `lite: true` は、「基本のモデル R では出さない敵」の印（比べる用のモデル Rn＝v0.6 の数では出す。05 7.2）。
//   データからは消さない。m10 の三体・m12 の三匹・m13 の二匹に付いている（R の数：m10 13体・m12 10体・m13 12体）。
//   m14 の波の敵の `hp: 3` は、この依頼にかぎり体力 3（雪小鬼・雪狼の体力は、v0.7 で 4 になる。05 4.1・7.3）。
'use strict';
const MAPS = {};

// ---------------------------------------------------------------- 第一章の改良
// m5 川辺の村の米倉：大岩を「橋の列」と「飛び石の列」の手前に下ろす。右の丘へ上がる段を足す。
MAPS.m5 = {
  id: 'm5', base: 'm5', note: 'js/data.js の m5 との差分だけを書く',
  hmapPatch: [[12, 11, '4']],                 // (12,11) を高さ 3 → 4（右の丘へ上がる段）
  objsRemove: [{ k: 'boulder', x: 1, y: 7 }, { k: 'boulder', x: 12, y: 8 }],
  objsAdd: [{ k: 'boulder', x: 4, y: 8 }, { k: 'boulder', x: 11, y: 8 }],
};
// m6 岩喰い大亀：大岩を中段の左右の端へ。石柱は下の段へ。
MAPS.m6 = {
  id: 'm6', base: 'm6', note: 'js/data.js の m6 との差分だけを書く',
  objsRemove: [{ k: 'boulder', x: 4, y: 3 }, { k: 'boulder', x: 10, y: 3 }, { k: 'pillar', x: 2, y: 6 }, { k: 'pillar', x: 12, y: 6 }],
  objsAdd: [{ k: 'boulder', x: 1, y: 6 }, { k: 'boulder', x: 13, y: 6 }, { k: 'pillar', x: 2, y: 9 }, { k: 'pillar', x: 12, y: 9 }],
};
// ---- v0.3 の実プレイ評価のあとの直し（06 3.3・3.5。根拠は REVIEW_v0.3.md の D1・D3）。どちらも、初回の体験を変えない ----
// m2 見張り塔の角笛：東の庭に、長い鉤縄（依頼2の報酬）だけが南の岸から届く鉄の輪を一つ足す。
MAPS.m2 = {
  id: 'm2', base: 'm2', note: 'js/data.js の m2 との差分だけを書く',
  objsAdd: [{ k: 'anchor', id: 'anFar', x: 12, y: 4 }],
};
// m4 風見の遺跡：封印石 (2,12) のとなりに、引き鉤で引くレバーを一つ足す。封印石の灯（r4）の別の手で、灯の数は増えない。
// 引くと、封印石が砕けたのと同じ結果になる（05 3.4）。先に封印石が砕けていたら、引けない。
MAPS.m4 = {
  id: 'm4', base: 'm4', note: 'js/data.js の m4 との差分だけを書く',
  // on は「封印石 (2,12) を砕く」（＝その岩の on の rune:r4 が実行される）。命令の名前・書き方は、実装に委ねる。ここでは結果の rune:r4 だけを書いてある
  objsAdd: [{ k: 'lever', id: 'lvSeal', x: 1, y: 12, on: 'rune:r4', label: '鎖を引いた。封印石が砕けて、門の灯がひとつともった' }],
};

// ---------------------------------------------------------------- 第二章
// m7 峠の茶屋の荷（荷の回収・第二章の入口）
MAPS.m7 = {
  id: 'm7', name: '峠の茶屋の荷', area: '北の峠・ふもとの茶屋道', W: 14, H: 13,
  hmap: [
    '99999666699999',
    '4444444446.444',
    '6444444444.444',
    '6444444444.444',
    '4444444444.444',
    '4444444424.999',
    '22222222222222',
    '22222222222442',
    '22222222222222',
    '22222222222222',
    '11111111111111',
    '22222222222222',
    '22222222222222',
  ],
  tmap: [
    'xxxxxkkkkxxxxx',
    'ffffffffff.ggd',
    'kfffffffff.dgg',
    'kffffffffp.pgg',
    'ffffffffff.ggg',
    'ffffffffff.xxx',
    'nnnnnnddnnnnnn',
    'nnnnnnddnnnffn',
    'nnnnnnddnnnnnn',
    'nnnnnnddnnnnnn',
    'wwwwwwwwwwwwww',
    'nnnnnnddnnnnnn',
    'nnndnnddnnnnnn',
  ],
  objs: [
    { id: 'icA', k: 'icicle', x: 6, y: 10 },                       // 小川の上。落ちると氷の飛び石
    { id: 'icB', k: 'icicle', x: 2, y: 6 },                        // 崖の下。落ちると氷のかたまり（足場）
    { id: 'icC', k: 'icicle', x: 11, y: 7 },                       // 岩の上の射手の頭上
    { id: 'c1', k: 'crate', x: 9, y: 11 },
    { id: 'c2', k: 'crate', x: 4, y: 8 },
    { id: 'c3', k: 'crate', x: 9, y: 1 },                          // 石の柱（高さ6）の上
    { id: 'ck', k: 'crack', x: 8, y: 5, h: 2 },                    // 崖の切れこみをふさぐ岩
    { id: 'an', k: 'anchor', x: 0, y: 3 },
    { id: 'chHook', k: 'chest', x: 0, y: 2, item: 'hook', up: 'hook' },
    { id: 'chCoin', k: 'chest', x: 6, y: 0, coins: 60 },
    { id: 'lv', k: 'lever', x: 11, y: 2, on: 'lower:br' },
    { id: 'br', k: 'bridge', cells: [[10, 3]], z: 4, down: false },
    { id: 'chKettle', k: 'chest', x: 12, y: 1, item: 'kettle' },
    { k: 'wagon', x: 12, y: 12 },
    { k: 'deco', sub: 'tree', x: 0, y: 12, h: 3 }, { k: 'deco', sub: 'tree', x: 13, y: 9, h: 3 }, { k: 'deco', sub: 'rock', x: 1, y: 8, h: 1 },
  ],
  start: [[6, 12, 3], [7, 11, 3], [5, 12, 3]],
  enemies: [
    { k: 'snowgob', x: 4, y: 7, wake: 3 }, { k: 'snowgob', x: 8, y: 7, wake: 3 }, { k: 'snowgob', x: 2, y: 8, wake: 3 },
    { k: 'archer', x: 11, y: 7, wake: 5 },
    // v0.10：小川の西の水霊（組3）。はじめの戦いには加わらない。西の崖の下（つららB）へ寄ると起きる
    { k: 'wisp', x: 1, y: 10, wake: 2, grp: 3 },
    { k: 'snowgob', x: 12, y: 3, wake: 3, grp: 2 }, { k: 'snowgob', x: 13, y: 2, wake: 3, grp: 2 }, { k: 'archer', x: 13, y: 4, wake: 3, grp: 2 },
  ],
  objective: { k: 'item', item: 'kettle' },
};

// m8 風守りの里（装置・ナギと出会う。ナギは同行のゲスト＝4人目）
MAPS.m8 = {
  id: 'm8', name: '風守りの里', area: '北の峠・風守りの里', W: 15, H: 13, guest: 'nagi',
  hmap: [
    '99.......333.99',
    '99..55553333.33',
    '99..55553333.33',
    '99..55553353.33',
    '99.333343333.99',
    '33.333333333333',
    '33.333333333333',
    '33.333333333333',
    '33.333333333333',
    '33.333333333333',
    '993333333333333',
    '333333333333333',
    '333333333333333',
  ],
  tmap: [
    'xx.......nnn.xx',
    'xx..gggdnnnn.ff',
    'xx..gdggndnp.pf',
    'xx..ggggnnfn.ff',
    'xx.nnnndnnnn.xx',
    'nn.nnndddnnnnnn',
    'nn.nndddddnnnnn',
    'nd.ndddddddnnnn',
    'nn.nndddddnnnnn',
    'nn.nnndddnnnnnn',
    'xxnnnndddnnnnnn',
    'nnnnnndddnnnnnn',
    'nnnnnndddnnnnnn',
  ],
  objs: [
    { id: 'chA', k: 'chime', x: 0, y: 7, on: 'rune:c1' },          // 西の岸（谷の向こう）
    { id: 'chB', k: 'chime', x: 14, y: 2, on: 'rune:c2' },         // 東の台（はね橋の先）
    { id: 'chC', k: 'chime', x: 4, y: 1, on: 'rune:c3' },          // 北西の丘（雪狼のねぐら）
    { id: 'an', k: 'anchor', x: 3, y: 5 },
    { id: 'chCoin', k: 'chest', x: 0, y: 5, coins: 50 },
    { id: 'pl', k: 'plate', x: 10, y: 3, on: 'lower:br2' },        // 2段上の岩の上の、重さの床
    { id: 'br2', k: 'bridge', cells: [[12, 2]], z: 3, down: false },
    { id: 'c1', k: 'crate', x: 10, y: 5 },
    { id: 'c2', k: 'crate', x: 8, y: 8 },
    { k: 'wagon', x: 13, y: 12 },
    { k: 'deco', sub: 'house', x: 3, y: 11, h: 3 }, { k: 'deco', sub: 'house', x: 11, y: 10, h: 3 }, { k: 'deco', sub: 'windmill', x: 9, y: 7, h: 3 },
  ],
  start: [[7, 11, 3], [6, 11, 3], [8, 11, 3], [7, 12, 3]],
  enemies: [
    { k: 'wolf', x: 5, y: 2, wake: 3 }, { k: 'wolf', x: 6, y: 1, wake: 3 }, { k: 'wolf', x: 6, y: 3, wake: 3 },
    { k: 'snowgob', x: 9, y: 1, wake: 3, grp: 2 }, { k: 'snowgob', x: 11, y: 1, wake: 3, grp: 2 },
  ],
  objective: { k: 'runes', need: 3, flags: ['c1', 'c2', 'c3'] },
};

// m9 氷の湖の漁師小屋（救助・探索が中心。氷の上をすべらせて、飛び石をつくる）
MAPS.m9 = {
  id: 'm9', name: '氷の湖の漁師小屋', area: '北の峠・鏡の湖', W: 15, H: 13,
  hmap: [
    '999999999999999',
    '111111111111199',
    '111111111122133',
    '111111111122133',
    '112211111111133',
    '112211111111133',
    '111111122111133',
    '111111111111133',
    '111111111111133',
    '111111111111133',
    '222222222222222',
    '222222222222222',
    '222222222222222',
  ],
  tmap: [
    'xxxxxxxxxxxxxxx',
    'wwwwwwwwwwwwwxx',
    'wwwwwwwwwwggwff',
    'wwwwwwwwwwggwff',
    'wwggwwwwwwriiff',   // (10,4)＝すき間⑤：流れの速い水（凍らない。物は沈んで飛び石）。REVIEW_v0.3.md の D7
    'wwggwwwwwwiwwff',
    'wwwrwwwggiwiiff',   // (3,6)＝すき間②：流れの速い水
    'wwwiwwwiwwwwwff',
    'wwwwwwwwwwwwwff',
    'wwwiwwwiwwwwwff',
    'nnndnnndnnnnnnn',
    'nnnnnnnnnnnnnnn',
    'nnnnnnnnnnnnnnn',
  ],
  objs: [
    { id: 'c1', k: 'crate', x: 3, y: 11 },
    { id: 'c2', k: 'crate', x: 5, y: 11 },
    { id: 'c3', k: 'crate', x: 7, y: 11 },
    { id: 'c4', k: 'crate', x: 1, y: 11 },                          // 予備（岸の西の端）
    { id: 'sb1', k: 'snowball', x: 13, y: 4 },
    { id: 'sb2', k: 'snowball', x: 13, y: 6 },
    { id: 'chCoin', k: 'chest', x: 2, y: 4, coins: 60 },
    { id: 'chCharm', k: 'chest', x: 10, y: 2, item: 'scarf' },      // お守り「毛皮の襟巻」
    { k: 'wagon', x: 12, y: 12 },
    { k: 'deco', sub: 'hut', x: 2, y: 5, h: 2 }, { k: 'deco', sub: 'tree', x: 0, y: 12, h: 3 },
  ],
  npcs: [
    { id: 'fa', k: 'fisher', name: '漁師ゴヘイ', x: 3, y: 4, face: 1 },
    { id: 'fb', k: 'fisher', name: '漁師の子ミツ', x: 11, y: 2, face: 1 },
  ],
  start: [[9, 12, 3], [10, 12, 3], [9, 11, 3]],
  enemies: [
    { k: 'wisp', x: 5, y: 7, wake: 3 }, { k: 'wisp', x: 11, y: 8, wake: 3 }, { k: 'wisp', x: 6, y: 3, wake: 3 },
    { k: 'slime', x: 10, y: 3, wake: 2, grp: 2 }, { k: 'slime', x: 11, y: 3, wake: 2, grp: 2 },
    // v0.10：まんなかの小島にも一体（組3）
    { k: 'slime', x: 8, y: 6, wake: 2, grp: 3 },
  ],
  objective: { k: 'rescue', to: [[11, 12], [11, 11], [12, 11], [10, 11], [11, 10], [12, 10], [13, 11]] },
};

// m10 雪の坂の迎え撃ち（退治・三つの波。坂の上から雪玉と大岩を転がす）
// 坂の上の三段（y=5〜7）は、幅1の谷すじが五本（x=2,5,7,9,12）。どの谷すじの真上にも、転がす物が一つある。
MAPS.m10 = {
  id: 'm10', name: '雪の坂の迎え撃ち', area: '北の峠・関所の坂', W: 15, H: 15, startFight: 1,
  hmap: [
    '999999999999999',
    '966666666666669',
    '966666666666669',
    '966666666666669',
    '966666666666669',
    '995995959599599',
    '995995959599599',
    '994994949499499',
    '944444444444449',
    '933393333393339',
    '933393333393339',
    '922222222222229',
    '922222222222229',
    '922222222222229',
    '922222222222229',
  ],
  tmap: [
    'xxxxxxxxxxxxxxx',
    'xfffffffffffffx',
    'xffdfffffffdffx',
    'xfffffffffffffx',
    'xfffffffffffffx',
    'xxnxxnxnxnxxnxx',
    'xxnxxnxnxnxxnxx',
    'xxnxxnxnxnxxnxx',
    'xnnnnnnnnnnnnnx',
    'xnnnxnnnnnxnnnx',
    'xnnnxnnnnnxnnnx',
    'xnnnnnndnnnnnnx',
    'xnnnnndddnnnnnx',
    'xnnnnnndnnnnnnx',
    'xnnnnnnnnnnnnnx',
  ],
  objs: [
    { id: 'sbL', k: 'snowball', x: 2, y: 3 },
    { id: 'sbC', k: 'snowball', x: 7, y: 3 },
    { id: 'sbR', k: 'snowball', x: 12, y: 3 },
    { id: 'bdL', k: 'boulder', x: 5, y: 3 },
    { id: 'bdR', k: 'boulder', x: 9, y: 3 },
    { id: 'c1', k: 'crate', x: 4, y: 2 },
    { id: 'c2', k: 'crate', x: 10, y: 2 },
    { k: 'deco', sub: 'hut', x: 7, y: 1, h: 3 },
  ],
  start: [[7, 2, 1], [6, 2, 1], [8, 2, 1]],
  enemies: [
    { k: 'snowgob', x: 2, y: 13, wake: 99 }, { k: 'snowgob', x: 6, y: 13, wake: 99 }, { k: 'snowgob', x: 8, y: 12, wake: 99 }, { k: 'snowgob', x: 12, y: 13, wake: 99 },
  ],
  waves: [
    // v0.10：16体（lite の印をやめた。v0.7 のモデル R は、第二波の (9,13)・最後の波の両はし (1,13)(13,13) を出さない 13体だった）
    { turn: 3, text: '第二波！', units: [{ k: 'wolf', x: 2, y: 14 }, { k: 'wolf', x: 7, y: 14 }, { k: 'wolf', x: 12, y: 14 }, { k: 'snowgob', x: 5, y: 13 }, { k: 'snowgob', x: 9, y: 13 }] },
    { turn: 5, text: '最後の波！', units: [{ k: 'icegolem', x: 7, y: 14 }, { k: 'snowgob', x: 1, y: 13 }, { k: 'snowgob', x: 3, y: 13 }, { k: 'snowgob', x: 11, y: 13 }, { k: 'snowgob', x: 13, y: 13 }, { k: 'archer', x: 6, y: 14 }, { k: 'archer', x: 8, y: 14 }] },
  ],
  objective: { k: 'kill' },
};

// m11 風穴の氷室（遺跡調査：六つの装置のうち四つ。リコの装置が二つ、仲間ひとりにつき一つ）
MAPS.m11 = {
  id: 'm11', name: '風穴の氷室', area: '北の峠・風穴', W: 15, H: 15,
  hmap: [
    '999999999999999',
    '999993333399999',
    '999993333399999',
    '999999939999999',
    '933553333333.99',
    '933553333333.33',
    '333333333333.33',
    '333333333333.33',
    '333333333333.33',
    '933333333333.99',
    '933333333334999',
    '933333333555999',
    '933333333555999',
    '933333333555999',
    '933333333999999',
  ],
  tmap: [
    'xxxxxxxxxxxxxxx',
    'xxxxxmmmmmxxxxx',
    'xxxxxmmmmmxxxxx',
    'xxxxxxxmxxxxxxx',
    'xkkmmkkkkkkk.xx',
    'xkkmmkkkkkkk.kk',
    'mwwkkkiiiiii.kk',
    'mwwkkkiiiiii.kk',
    'mwwkkkiiiiii.kk',
    'xkkkkkkkkkkk.xx',
    'xkkkkkkkkkkkxxx',
    'xkkkkkkkkmmmxxx',
    'xkkkkkkkkmmmxxx',
    'xkkkkkkkkmmmxxx',
    'xkkkkkkkkxxxxxx',
  ],
  objs: [
    { id: 'gate', k: 'door', x: 7, y: 3, h: 4, lamps: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'] },
    { id: 'chTab', k: 'chest', x: 7, y: 1, item: 'tablet2' },
    { id: 'chCoin', k: 'chest', x: 9, y: 2, coins: 70 },
    { id: 'tg', k: 'target', x: 11, y: 2, on: 'rune:r1' },          // リコ：的（壁の高い所）
    { id: 'lv', k: 'lever', x: 13, y: 6, on: 'rune:r2' },           // リコ：レバー（谷の向こう。引き鉤で引く）
    { id: 'cr', k: 'crystal', x: 0, y: 7, on: 'rune:r3' },          // セナ：霜の水晶
    { id: 'sl', k: 'crack', x: 2, y: 12, h: 2, rubble: false, on: 'rune:r4' },  // トビ：封印石
    { id: 'cm', k: 'chime', x: 3, y: 4, on: 'rune:r5' },            // ナギ：風鳴り石（2段上の壇の上）
    { id: 'pl', k: 'plate', x: 8, y: 12, need: 'block', on: 'rune:r6' },        // ガルド（押す）／トビ（発破）：重さの床
    { id: 'bk', k: 'block', x: 9, y: 12 },
    { id: 'c1', k: 'crate', x: 5, y: 7 },                           // 壇の足場にする木箱
    { id: 'c2', k: 'crate', x: 2, y: 10 },
    { id: 'an', k: 'anchor', x: 13, y: 5 },
    { id: 'chCoin2', k: 'chest', x: 14, y: 8, coins: 60 },
    { id: 'ic1', k: 'icicle', x: 8, y: 9 },
    { id: 'ic2', k: 'icicle', x: 4, y: 6 },
    { k: 'wagon', x: 4, y: 14 },
    { k: 'torch', x: 6, y: 4, fz: 2 }, { k: 'torch', x: 8, y: 4, fz: 2 },
  ],
  start: [[7, 13, 3], [6, 13, 3], [8, 13, 3]],
  enemies: [
    { k: 'icegolem', x: 4, y: 9, wake: 4 }, { k: 'icegolem', x: 9, y: 5, wake: 4 },
    { k: 'bat', x: 6, y: 5, wake: 4 }, { k: 'bat', x: 10, y: 9, wake: 4 }, { k: 'bat', x: 2, y: 10, wake: 4 },
    { k: 'archer', x: 14, y: 7, wake: 6 },
    // v0.10：氷の床の粘体二体（はじめの組）と、西の池の水霊（組2）
    { k: 'slime', x: 8, y: 6, wake: 4 }, { k: 'slime', x: 10, y: 8, wake: 4 },
    { k: 'wisp', x: 1, y: 7, wake: 3, grp: 2 },
  ],
  objective: { k: 'runes', need: 4, flags: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'], on: 'open:gate', item: 'tablet2' },
};

// m12 灰色の狼の足あと（護衛：見つけたあと、けが人が荷馬車まで歩くのを守る。帰り道は先につくれる）
MAPS.m12 = {
  id: 'm12', name: '灰色の狼の足あと', area: '北の峠・三段の岩場', W: 15, H: 13,
  hmap: [
    '999999999999999',
    '977777777777779',
    '977777777777779',
    '564444444444444',
    '444444444444444',
    '444444444444444',
    '444444444444444',
    '311111111111111',
    '211111111111111',
    '111111111111111',
    '111111111111111',
    '111111111111111',
    '...............',
  ],
  tmap: [
    'xxxxxxxxxxxxxxx',
    'xnnnnnnnnnnkkkx',
    'xnnnnnnddddddnx',
    'ffnnnnnnnnnnnnn',
    'nnddddddddddddn',
    'nnnnnnnnnnnnnnn',
    'nnnnnnnnnnnnnnn',
    'fnnnnnnnnnnndnn',
    'fnnnnnnnnnnndnn',
    'nnnnnnnnnnnndnn',
    'nnnnnnnnnddddnn',
    'nnnnnnnnnnnnnnn',
    '...............',
  ],
  objs: [
    { id: 'fA', k: 'fall', x: 10, y: 2, bx: 10, by: 3 },              // 上の段 → 中の段（セナ）
    { id: 'ckA', k: 'crack', x: 9, y: 3, h: 3, rh: 2 },             // 同（トビ。がれきは2段ぶん）
    { id: 'cA', k: 'crate', x: 11, y: 5 },                          // 同（(11,3) へ運ぶと下り段になる）
    { id: 'fB', k: 'fall', x: 10, y: 6, bx: 10, by: 7 },              // 中の段 → 下の段（セナ）
    { id: 'ckB', k: 'crack', x: 9, y: 7, h: 2 },                    // 同（トビ）
    { id: 'cB', k: 'crate', x: 11, y: 9 },                          // 同（(11,7) へ）
    { id: 'bd', k: 'boulder', x: 13, y: 4 },                        // 中の段の道（y=4）を西へ転がる
    { id: 'sb', k: 'snowball', x: 8, y: 2 },                       // 上の段（y=2）を西へ転がる
    { id: 'chCoin', k: 'chest', x: 1, y: 1, coins: 80 },
    { k: 'wagon', x: 13, y: 10 },
  ],
  npcs: [
    // v0.6（REVIEW_v0.5 の S1）：けが人の体力 6 → 8（二度かまれても残る。08 4.2 の幅 5〜8 の内）
    { id: 'rou', k: 'rou', name: 'ロウ', x: 12, y: 1, face: 1, escort: true, hp: 8, onFound: 'wake:2' },
    { id: 'kinu', k: 'kinu', name: 'キヌ', x: 13, y: 1, face: 1, escort: true, hp: 8 },
  ],
  start: [[10, 10, 3], [9, 10, 3], [10, 11, 3]],
  enemies: [
    { k: 'wolf', x: 3, y: 5, wake: 3 }, { k: 'wolf', x: 4, y: 4, wake: 3 },
    // 組2（hide）：合図（けが人を見つける）まで地図に出さない。升には、ねぐらの印だけを置く（05 4.8 の3）
    // v0.6（S1）：「追っ手」。ねぐらを下の段のまんなかへ寄せた（近道 B のふもとまで一手番。B が閉じていれば、西の坂へ回って二手番おくれる）
    //   v0.5 まで：雪狼 (5,9)(6,10)(3,8)(1,10)(2,9)・氷の岩人形 (5,11)
    { k: 'wolf', x: 6, y: 8, wake: 0, grp: 2, hide: true }, { k: 'wolf', x: 7, y: 10, wake: 0, grp: 2, hide: true }, { k: 'wolf', x: 8, y: 9, wake: 0, grp: 2, hide: true },
    // v0.10：13体（lite の印をやめた。v0.7 のモデル R は、追っ手の (5,10)・一度めの遠ぼえの (1,4)・二度めの遠ぼえの (12,8) を出さない 10体だった）
    { k: 'wolf', x: 5, y: 10, wake: 0, grp: 2, hide: true },
    { k: 'icegolem', x: 6, y: 11, wake: 0, grp: 2, hide: true },
  ],
  // v0.6（S1）：遠ぼえで起きる二つの群れ。grp：その組の戦いの中でだけ数え、その戦いの手番で出る（見張りとの戦いでは出ない）。
  //   den：地図のはじめから、出る升に「ねぐらの印」を置く（立てる・ふさがない。指すと、何番めの遠ぼえで起きるかが出る）。05 4.8 の5
  waves: [
    { turn: 3, grp: 2, den: true, text: '西の坂の上で、遠ぼえ', units: [{ k: 'wolf', x: 0, y: 5 }, { k: 'wolf', x: 1, y: 6 }, { k: 'wolf', x: 1, y: 4 }] },
    { turn: 5, grp: 2, den: true, text: '荷馬車のそばのねぐらが、動いた', units: [{ k: 'wolf', x: 8, y: 10 }, { k: 'wolf', x: 8, y: 11 }, { k: 'wolf', x: 12, y: 8 }] },
  ],
  objective: { k: 'escort', to: [[12, 9], [13, 9], [14, 9], [14, 10], [12, 11], [13, 11], [14, 11], [12, 10]] },
};

// m13 氷瀑の上の巣（任意・高難度。凍らない重い敵を、段と氷で落とす）
MAPS.m13 = {
  id: 'm13', name: '氷瀑の上の巣', area: '北の峠・氷瀑', W: 13, H: 14,
  hmap: [
    '9999999999999',
    '9777777777779',
    '9777777777779',
    '9777777777779',
    '9777777777779',
    '9444444444469',
    '9444444444459',
    '9444444444449',
    '9444444444449',
    '9444444444449',
    '9321111111239',   // v0.6（S2）：東の坂を下の段までのばす。(10,10) 高さ2・(11,10) 高さ3 → 中の段 (11,9)
    '9111111111119',
    '9111111111119',
    '9...........9',
  ],
  tmap: [
    'xxxxxxxxxxxxx',
    'xkkkkkkkkkkkx',
    'xkkkkkkkkkkkx',
    'xkkkkkkkkkkkx',
    'xkkkiiiiikkkx',
    'xnnnnnnnnnffx',
    'xnnnnnnnnnnfx',
    'xnnnnnnnnnnnx',
    'xnnnnnnnnnnnx',
    'xnnniiiiinnnx',
    'xffnnnnnnnffx',   // v0.6（S2）：東の坂の二升は石
    'xnnnnnnnnnnnx',
    'xnniiiiiiinnx',
    'x...........x',
  ],
  objs: [
    { id: 'bd', k: 'boulder', x: 6, y: 2 },                         // 列 x=6 を、三つの段をつらぬいて転がる
    { id: 'c1', k: 'crate', x: 5, y: 11 }, { id: 'c2', k: 'crate', x: 8, y: 11 },
    { id: 'c3', k: 'crate', x: 2, y: 7 }, { id: 'c4', k: 'crate', x: 9, y: 8 },
    { id: 'ic1', k: 'icicle', x: 6, y: 5 }, { id: 'ic2', k: 'icicle', x: 3, y: 5 }, { id: 'ic3', k: 'icicle', x: 9, y: 5 },
    { id: 'chCharm', k: 'chest', x: 11, y: 1, item: 'feather' },    // お守り「風切り羽」
    { id: 'chCoin', k: 'chest', x: 1, y: 5, coins: 80 },
    { k: 'wagon', x: 11, y: 12 },
  ],
  start: [[9, 12, 3], [8, 12, 3], [10, 11, 3]],
  enemies: [
    // v0.6（REVIEW_v0.5 の S2）：一つの巣。組はすべて 1（だれか一体が起きれば、全部が起きる。戦いは一つ）。
    //   v0.5 まで：下の二行（上の段の五体）は grp: 2 で、別の戦いだった
    { k: 'wolf', x: 5, y: 7, wake: 4 }, { k: 'wolf', x: 7, y: 8, wake: 4 }, { k: 'wolf', x: 3, y: 6, wake: 4 },
    { k: 'icegolem', x: 9, y: 7, wake: 4 }, { k: 'archer', x: 6, y: 4, wake: 6 },
    { k: 'icegolem', x: 4, y: 2, wake: 4 }, { k: 'icegolem', x: 8, y: 2, wake: 4 },
    { k: 'wolf', x: 6, y: 1, wake: 4 }, { k: 'wolf', x: 10, y: 2, wake: 4 }, { k: 'archer', x: 2, y: 1, wake: 4 },
    // v0.6（S2）で足す四体（10体 → 14体）。数値は変えない。きついときの下げ先（軽い案・12体）は、lite: true の二体を外す
    // v0.7（V4）：基本のモデル R は、この「軽い案」の 12体（lite の二匹を出さない）。Rn（v0.6 の数）では 14体
    // v0.7（P2-1）：氷の岩人形は、行き場がなくても去らない（地図に stay の印。持ち方は実装に委ねる。05 4.9）
    { k: 'icegolem', x: 2, y: 8, wake: 4 },                         // 中の段の西。西の坂の上のそば
    { k: 'archer', x: 10, y: 4, wake: 6 },                          // 上の段の東のふち。東の階段を上がる冒険者を射おろす
    // v0.10：上の段の雪狼二匹 (3,2)(9,3)（v0.7 の lite）を、粘体二体に。14体のまま
    { k: 'slime', x: 3, y: 2, wake: 4 }, { k: 'slime', x: 9, y: 3, wake: 4 },
  ],
  objective: { k: 'kill' },
};

// m14 雪喰い大猪（強敵討伐・第二章のしめくくり）
MAPS.m14 = {
  id: 'm14', name: '雪喰い大猪', area: '北の峠・頂の風の祠', W: 15, H: 15, startFight: 1,
  hmap: [
    '999999999999999',
    '933333333333339',
    '933333333333339',
    '933333333333339',
    '955333333333339',
    '955333333331119',
    '955333333331119',
    '955333333331119',
    '955333333331119',
    '955333333331119',
    '955333333333239',
    '943333333333339',
    '933333333333339',
    '933333333333339',
    '999999999999999',
  ],
  tmap: [
    'xxxxxxxxxxxxxxx',
    'xkkkkkkkkkkkkkx',
    'xkkkkkkkkkkkkkx',
    'xkkkkkkkkkkkkkx',
    'xffkkkkkkkkkkkx',
    'xffnnnnnnnnsssx',
    'xffkkkkkkkisssx',
    'xffkkkkkkkksssx',
    'xffkkkkkkkisssx',
    'xffnnnnnnnnsssx',
    'xffkkkkkkkkkskx',
    'xfkkkkkkkkkkkkx',
    'xkkkkkkkkkkkkkx',
    'xkkkkkkkkkkkkkx',
    'xxxxxxxxxxxxxxx',
  ],
  objs: [
    { id: 'ip1', k: 'icepillar', x: 5, y: 3 }, { id: 'ip2', k: 'icepillar', x: 9, y: 3 },
    { id: 'ip3', k: 'icepillar', x: 5, y: 11 }, { id: 'ip4', k: 'icepillar', x: 9, y: 11 },
    { id: 'ws', k: 'statue', sub: 'windstone', x: 7, y: 7, h: 2 },  // 眠っている風の石（かたい。大猪は止まるだけ）
    { id: 'cm1', k: 'chime', x: 2, y: 2, on: 'rune:w1' }, { id: 'cm2', k: 'chime', x: 12, y: 2, on: 'rune:w2' }, { id: 'cm3', k: 'chime', x: 7, y: 10, on: 'rune:w3' },
    { id: 'ic1', k: 'icicle', x: 4, y: 1 }, { id: 'ic2', k: 'icicle', x: 7, y: 1 }, { id: 'ic3', k: 'icicle', x: 10, y: 1 },
    { id: 'sb1', k: 'snowball', x: 2, y: 5 }, { id: 'sb2', k: 'snowball', x: 2, y: 9 },
    { id: 'c1', k: 'crate', x: 4, y: 12 }, { id: 'c2', k: 'crate', x: 10, y: 12 },
  ],
  start: [[7, 13, 3], [6, 13, 3], [8, 13, 3]],
  enemies: [
    { k: 'boar', x: 7, y: 3, boss: true, wake: 99 },
  ],
  waves: [
    // v0.10：波の敵の「この依頼にかぎり体力 3」をやめた（同じ種類は、どの依頼でも同じ数値。雪狼5・雪小鬼4）
    { turn: 4, text: '雪狼が来た！', units: [{ k: 'wolf', x: 1, y: 1 }, { k: 'wolf', x: 13, y: 1 }] },
    { turn: 7, text: '雪小鬼が来た！', units: [{ k: 'snowgob', x: 1, y: 13 }, { k: 'snowgob', x: 13, y: 13 }] },   // v0.10：三体め (7,1) を外した（取りまきは種類の数値そのまま。体力3 の例外をやめたぶんを、数で合わせる）
  ],
  objective: { k: 'boss' },
};

module.exports = MAPS;
