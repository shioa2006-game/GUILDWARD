/* 第三章 Mechanics Lab：実証シナリオの地図。
   第三章の正式な地図データではない（本編の js/data.js には入れない）。設計書の地図案（design/missions/chapter3/）とも別物で、
   「決まりを試す」ための小さな箱庭。座標は (x, y)。x は左から 0、y は上から 0。 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.C3SCEN = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const fill = (ch, w, h) => Array.from({ length: h }, () => ch.repeat(w));
  const put = (rows, y, x, s) => { rows[y] = rows[y].slice(0, x) + s + rows[y].slice(x + s.length); };

  // ======================================================================
  // A　笛と仕掛け（キヌの「誘う」の基礎と、既存の仲間・仕掛けとの組み合わせ）
  //   南の高台（開始）― 中央の谷すじ（幅1。上に大岩）― 北の野（眠っている小鬼）― 東の崖（3段下の川原）と見張り岩（射手）
  // ======================================================================
  const A = {
    id: 'c3a', name: '実証A　笛と仕掛け', area: '霧の谷・試しの岩場', W: 13, H: 11,
    hmap: [
      '3333333333300',
      '3333333333300',
      '3333333333300',
      '3333353533300',
      '3333353536600',
      '3333353535600',
      '3333333334400',
      '55444444445..',
      '55555555555..',
      '55555555555..',
      '55555555555..',
    ],
    tmap: [
      'gggggggggggss',
      'gggggggggggss',
      'gggggggggggss',
      'gggggfdfgggss',
      'gggggfdfgffss',
      'gggggfdfgffss',
      'ggggggdggffss',
      'ffddddddddf..',
      'ggggggdgggg..',
      'ggggggggggg..',
      'ggggggggggg..',
    ],
    objs: [
      { id: 'rock', k: 'boulder', x: 6, y: 8 },
      { id: 'boxW', k: 'crate', x: 3, y: 7 },
      { id: 'boxE', k: 'crate', x: 8, y: 7 },
      { id: 'icG', k: 'icicle', x: 6, y: 4 },
      { id: 'icE', k: 'icicle', x: 10, y: 2 },
    ],
    start: [[6, 10, 3], [5, 10, 3], [7, 10, 3]],
    enemies: [
      // 一の組：谷すじの北で眠っている小鬼
      { k: 'goblin', x: 5, y: 2, grp: 1, wake: 3 }, { k: 'goblin', x: 6, y: 1, grp: 1, wake: 3 }, { k: 'goblin', x: 7, y: 2, grp: 1, wake: 3 },
      // 二の組：東の崖のそばの岩人形・小鬼と、見張り岩の射手
      { k: 'golem', x: 9, y: 1, grp: 2, wake: 3 }, { k: 'goblin', x: 8, y: 2, grp: 2, wake: 3 }, { k: 'goblin', x: 9, y: 3, grp: 2, wake: 3 }, { k: 'archer', x: 10, y: 4, grp: 2, wake: 3 },
    ],
    objective: { k: 'none' },
    goalText: () => '【実証A】笛で敵を動かし、大岩・崖・つらら・仲間の手とつなげてみる',
    c3: { noFlee: true },
    bg: { top: '#3a4a5c', mid: '#5c6c78', bot: '#1c242c', ridge: '#34424e', sky: true },
    music: 'field',
  };

  // ======================================================================
  // B　風と流れ（風の通り道・川の流れ・舟）
  //   南岸（開始。東に谷の切れ目、その上を風が吹く）― 東へ流れる川（幅3。途中で北岸へ寄る）― 北岸（敵。川へ吹きおろす風の通り道）
  // ======================================================================
  const B = (() => {
    const W = 15, H = 11;
    const hmap = fill('2', W, H), tmap = fill('g', W, H), flow = fill('.', W, H);
    for (const y of [4, 5, 6]) tmap[y] = 'w'.repeat(W);   // 水面は岸と同じ高さ（舟へそのまま乗り移れる。岸から押せる）
    for (const y of [7, 8, 9]) put(hmap, y, 9, '.');          // 南岸の切れ目（谷）
    put(flow, 4, 7, '>>>>>>');                                  // 川：北岸ぞいを東へ
    put(flow, 5, 1, '>>>>>>^>>>>>');                            // 川：南岸ぞいを東へ。x=7 で北へ寄る
    put(flow, 6, 1, '>>>>>>>');
    for (const y of [1, 2, 3]) put(flow, y, 10, 'v');           // 北岸の風の通り道：川へ吹きおろす
    put(flow, 8, 5, '>>>>');                                    // 南岸の風の通り道：谷の切れ目へ向かって東へ
    for (const y of [1, 2, 3]) put(tmap, y, 10, 's');
    put(tmap, 8, 5, 'ssss');
    return {
      id: 'c3b', name: '実証B　風と流れ', area: '霧の谷・渡し場', W, H, startFight: 1,
      hmap, tmap,
      objs: [
        { id: 'raftA1', k: 'raft', g: 'A', x: 2, y: 5 }, { id: 'raftA2', k: 'raft', g: 'A', x: 1, y: 5 },
        { id: 'raftA3', k: 'raft', g: 'A', x: 2, y: 6 }, { id: 'raftA4', k: 'raft', g: 'A', x: 1, y: 6 },
        { id: 'boxS', k: 'crate', x: 4, y: 9 },
        { id: 'boxN', k: 'crate', x: 9, y: 0 },
        { id: 'chE', k: 'chest', x: 12, y: 9, coins: 30 },
      ],
      start: [[2, 8, 0], [1, 8, 0], [2, 9, 0]],
      enemies: [
        { k: 'goblin', x: 4, y: 2, active: true }, { k: 'goblin', x: 6, y: 1, active: true }, { k: 'goblin', x: 9, y: 2, active: true },
        { k: 'archer', x: 7, y: 2, active: true }, { k: 'archer', x: 12, y: 2, active: true },
        { k: 'golem', x: 11, y: 1, active: true },
      ],
      objective: { k: 'none' },
      goalText: () => '【実証B】舟・川の流れ・風の通り道を使って、北岸の敵と戦ってみる',
      c3: { flow, noFlee: true },
      bg: { top: '#3a4a5c', mid: '#5c6c78', bot: '#1c242c', ridge: '#34424e', sky: true },
      music: 'field',
    };
  })();

  // ======================================================================
  // C　霧の渡し（小さな依頼ふう：霧・笛・舟・風をまとめて）
  //   南岸（開始）― 川（東へ流れる。幅2）― 北岸の霧の野（霧の中に射手と粘体。中ほどを風の通り道が横切る）
  // ======================================================================
  const C = (() => {
    const W = 13, H = 12;
    const hmap = fill('2', W, H), tmap = fill('g', W, H), flow = fill('.', W, H), mist = fill('.', W, H);
    for (const y of [7, 8]) tmap[y] = 'w'.repeat(W);
    put(hmap, 0, 0, '4444'); put(hmap, 1, 0, '4444');          // 北西の岩棚（射手の持ち場。2段上）
    put(hmap, 2, 0, '3333');
    for (const y of [0, 1, 2, 3, 4, 5, 6]) put(hmap, y, 12, '.'); // 東は谷
    put(flow, 7, 1, '>>>>>>>>>');                               // 川：東へ
    put(flow, 8, 1, '>>>>>>>>>');
    put(flow, 4, 3, '>>>>>>>>>');                               // 霧の野を横切る風の通り道：東の谷へ
    put(tmap, 4, 3, 'sssssssss');
    for (const y of [0, 1, 2, 3, 5, 6]) put(mist, y, 3, 'mmmmmmmm');
    put(mist, 0, 0, 'mmm'); put(mist, 1, 0, 'mmm'); put(mist, 2, 0, 'mmm');
    return {
      id: 'c3c', name: '実証C　霧の渡し', area: '霧の谷・霧の野', W, H, startFight: 1,
      hmap, tmap,
      objs: [
        { id: 'raftC1', k: 'raft', g: 'C', x: 2, y: 8 }, { id: 'raftC2', k: 'raft', g: 'C', x: 1, y: 8 },
        { id: 'raftC3', k: 'raft', g: 'C', x: 2, y: 7 }, { id: 'raftC4', k: 'raft', g: 'C', x: 1, y: 7 },
        { id: 'boxC', k: 'crate', x: 5, y: 10 },
      ],
      start: [[2, 10, 3], [1, 10, 3], [3, 10, 3]],
      enemies: [
        { k: 'archer', x: 1, y: 1, active: true }, { k: 'archer', x: 8, y: 2, active: true },
        { k: 'slime', x: 5, y: 2, active: true }, { k: 'slime', x: 7, y: 5, active: true },
        { k: 'goblin', x: 4, y: 6, active: true }, { k: 'goblin', x: 9, y: 6, active: true },
        { k: 'golem', x: 10, y: 3, active: true },
      ],
      objective: { k: 'none' },
      goalText: () => '【実証C】霧の中の敵を、誘いだす・霧を払う・風に乗せる、で倒してみる',
      c3: { flow, mist, noFlee: true },
      bg: { top: '#4a5460', mid: '#6c7880', bot: '#20282e', ridge: '#3c4850', sky: true },
      music: 'field',
    };
  })();

  const maps = { c3a: A, c3b: B, c3c: C };
  const reqs = [
    { id: 'c3a', map: 'c3a', title: '実証A　笛と仕掛け', kind: '実証', client: 'Mechanics Lab', area: A.area, stars: 1, chapter: 3, type: 'A', text: '', goal: '笛で敵を動かし、仕掛けとつなげる', reward: { coins: 0, merit: 0 }, features: [], unlock: () => true, say: {} },
    { id: 'c3b', map: 'c3b', title: '実証B　風と流れ', kind: '実証', client: 'Mechanics Lab', area: B.area, stars: 1, chapter: 3, type: 'A', text: '', goal: '舟・流れ・風を使って戦う', reward: { coins: 0, merit: 0 }, features: [], unlock: () => true, say: {} },
    { id: 'c3c', map: 'c3c', title: '実証C　霧の渡し', kind: '実証', client: 'Mechanics Lab', area: C.area, stars: 1, chapter: 3, type: 'A', text: '', goal: '霧の中の敵を倒す', reward: { coins: 0, merit: 0 }, features: [], unlock: () => true, say: {} },
  ];
  // 画面の説明（遊び方の入口だけ。解き方の例は CHAPTER3_LAB_PLAYTEST_GUIDE.md の別の節）
  const notes = {
    c3a: { title: 'A　笛と仕掛け', lead: '眠っている敵を、キヌの笛で好きな升へ呼びこむ。探索中に吹くと、その組との戦いが始まる。',
      tries: ['谷すじ（岩にはさまれた幅1の道）へ呼びこんでから、上の大岩を転がす', '東の崖のふちへ呼んで、押す・あおぐ・爆風で落とす（3段）', '見張り岩の射手を、笛で岩から下ろす', 'つららの下へ呼んで、リコが射落とす', 'キヌを外して、同じ敵と戦ってくらべる'] },
    c3b: { title: 'B　風と流れ', lead: '手番を終えると、敵が動く前に「流れ」が動く。舟は2升流れ、風の通り道の軽いものは2升運ばれる（青い矢印が見こみ）。',
      tries: ['舟に乗って、北岸へ寄るところで下りる', '北岸の風の通り道（川へ吹きおろす）へ、敵を入れる', '南岸の風の通り道に乗って、谷の切れ目を越える（ガルドは重くて乗れない）', 'セナで水を凍らせて、舟を止める・歩いて渡る', '「流れを止める」を入れて、同じ地図をくらべる'] },
    c3c: { title: 'C　霧の渡し', lead: '霧の中にいる相手は、となりからしか狙えない（敵の射手も同じ）。霧は、あおぐ・発破で払える。風の通り道には霧がたまらない。',
      tries: ['霧の中の射手・粘体を、笛で風の通り道へ誘いだす', 'ナギのあおぐ・トビの発破で、霧を払ってから射る', '風の通り道の先（東の谷）を使う', '「霧を消す」を入れて、同じ地図をくらべる'] },
  };
  return { maps, reqs, notes };
});
