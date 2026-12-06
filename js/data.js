// GUILDWARD — 依頼の地図・ギルド・物語の文
// hmap: 高さ（0-9, a-z）。'.' は谷（足場なし）。tmap: 地面の種類
//   f 石 / g 草 / d 土 / p 板 / m 古い石畳 / x 立てない壁の上 / w 水 / r 流れの速い水 / i 氷 / k 暗い石 / s 砂
(function (root) {
  'use strict';
  const MAPS = {};
  const add = (m) => { MAPS[m.id] = m; };

  // ======================================================================
  // 依頼1　畑あらしの小鬼（退治・はじめての依頼）
  // ======================================================================
  add({
    id: 'm1', name: '畑あらしの小鬼', area: 'カザミの丘畑',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 13, H: 12,
    hmap: [
      '777777.777777',
      '444444.444444',
      '444444.444444',
      '444444.444444',
      '444444.444444',
      '444444.444444',
      '444444.444444',
      '444444.222222',
      '111111.222222',
      '111111.222222',
      '111111.222222',
      '111111.222222',
    ],
    tmap: [
      'xxxxxx.xxxxxx',
      'ggdggg.gggggg',
      'wwwwww.ggdggg',
      'gggdgg.gggggg',
      'gdgggg.ggggdg',
      'ggggdg.gdgggg',
      'gggggg.gggggg',
      'ggdggg.dddddd',
      'dddddd.dddddd',
      'dddddd.dddddd',
      'dddddd.dddddd',
      'dddddd.dddddd',
    ],
    objs: [
      { k: 'crate', x: 9, y: 8 },
      { k: 'anchor', x: 3, y: 3 },
      { k: 'chest', x: 2, y: 1, coins: 30, say: [['riko', '小鬼がためこんでた銀貨だ！ …ハンスさんに半分返そうか']] },
      { k: 'wagon', x: 12, y: 11 },
      { k: 'deco', sub: 'tree', x: 12, y: 1, h: 3 },
      { k: 'deco', sub: 'tree', x: 0, y: 5, h: 3 },
      { k: 'deco', sub: 'pumpkin', x: 7, y: 10, h: 1 },
      { k: 'deco', sub: 'pumpkin', x: 8, y: 11, h: 1 },
      { k: 'deco', sub: 'pumpkin', x: 2, y: 9, h: 1 },
      { k: 'deco', sub: 'pumpkin', x: 4, y: 10, h: 1 },
      { k: 'deco', sub: 'fence', x: 7, y: 7, h: 1 },
    ],
    start: [[10, 10, 3], [11, 9, 3], [9, 10, 3]],
    enemies: [
      { k: 'goblin', x: 2, y: 7, wake: 2 },
      { k: 'goblin', x: 4, y: 6, wake: 2 },
      { k: 'goblin', x: 1, y: 4, wake: 2 },
    ],
    objective: { k: 'kill' },
    goalText: (st, o) => o.done ? '小鬼を追いはらった！' : '段々畑の上の小鬼をたおす（のこり ' + o.left + '）',
    enterSay: [
      ['riko', 'ここがハンスさんの段々畑…。小鬼は、上のほうだって'],
      ['gard', 'まずは、あの木箱だな。高い段のすぐ下へ押せば、足場になる'],
    ],
    trig: [
      { id: 'onB', r: [7, 1, 12, 6], say: [['riko', '谷の向こうに鉄の輪！ ぼくの鉤縄なら届くよ', { ifNotReach: [3, 3] }]] },   // v0.6（U-4）
      { id: 'pond', r: [0, 3, 5, 7], flag: 'won1', need: ['freeze'], say: [['sena', '奥の池の向こうに、箱が…。凍らせれば渡れます']] },
    ],
    fightSay: { 1: [['riko', 'いた、小鬼だ！'], ['gard', '崖っぷちへ追いこめ。わしが押し落とす'], ['sena', '凍らせれば、押したときにすべって止まりません']] },
    winSay: { 1: [['riko', 'やった！ はじめての依頼、達成だね！']] },
    hints: [
      { done: [9, 5], need: 'push', o: 'o1', mark: [9, 7], text: '高い段のすぐ下（光る升）へ木箱を押せば、足場になる',
        wrong: '木箱は Z で戻せる。高い段のすぐ下、光る升へ押せば足場になる',
        alt: { need: 'blast', mark: [9, 9], text: '木箱の手前（光る升）で発破すれば、高い段のすぐ下へ吹き飛んで足場になるっす' } },   // 受けなおし（ガルドがいない編成）用（v0.2）
      { done: [3, 4], need: 'rope', mark: 'o2', text: '谷の向こうの鉄の輪に、ぼくの鉤縄をかければ渡れるよ' },
      { done: [2, 1], need: 'freeze', mark: [2, 2], text: '（寄り道）池を凍らせれば、奥の箱まで歩いて渡れます' },
    ],
    combatHint: [['gard', '小鬼を崖っぷちから下の畑へ押し落とせば、一押しだ'], ['sena', '凍らせてから押すと、止まらずにすべっていきます'], ['riko', '赤い線は「手番を終えたら、敵がどう動くか」。だれが何点受けるかも出るよ']],
    bg: { top: '#1c2a4a', mid: '#2a3a5c', bot: '#14182c', ridge: '#1a2238', sky: true },
    music: 'field',
  });

  // ======================================================================
  // 依頼2　見張り塔の角笛（宝物回収）
  // ======================================================================
  add({
    id: 'm2', name: '見張り塔の角笛', area: 'カザミ東の見張り塔',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 14, H: 13,
    hmap: [
      '99999999999999',
      '33537775553333',
      '33537775653333',
      '53535555553333',
      '33335555553333',
      '33335555553333',
      '33333333333333',
      '33333333333333',
      '42222222222224',
      '42222222222224',
      '22222222222222',
      '22222222222222',
      '22222222222222',
    ],
    tmap: [
      'xxxxxxxxxxxxxx',
      'ggxgmmmmmmgggg',
      'ggxgmmmmmmgdgg',
      'xpxgmmmmmmgggg',
      'ggggmmmmmmggdg',
      'gdggmmmmmmgggg',
      'ggggggdgggggdg',
      'gggdgggggggggg',
      'xwwwwwwwwwwwwx',
      'xwwwwwwwwwwwwx',
      'gggdggggggggdg',
      'ggggggggdggggg',
      'gggggggggggggg',
    ],
    objs: [
      { k: 'crate', x: 8, y: 2 },
      { k: 'anchor', x: 6, y: 5 },
      { k: 'chest', x: 5, y: 1, item: 'horn', say: [['riko', 'あった、見張りの角笛！'], ['gard', '…重いな。昔はこれで、町じゅうに知らせたものだ']] },
      { k: 'door', id: 'dr', x: 1, y: 3 },
      { k: 'target', x: 4, y: 4, on: 'open:dr', label: '的を射ぬいた。古い倉の扉がひらいた' },
      { k: 'chest', x: 0, y: 1, coins: 40, say: [['sena', '見張りの人たちの、へそくりでしょうか…']] },
      { k: 'wagon', x: 12, y: 12 },
      { k: 'torch', x: 4, y: 1, fz: 3 },
      { k: 'torch', x: 9, y: 1, fz: 3 },
      { k: 'deco', sub: 'tree', x: 13, y: 6, h: 3 },
      { k: 'deco', sub: 'tree', x: 0, y: 11, h: 3 },
      { k: 'deco', sub: 'rock', x: 12, y: 3, h: 1 },
      // v0.3.3：東の庭の鉄の輪。南の岸から届くのは長い鉤縄（この依頼の報酬）だけ。初回は届かない（06 3.3）
      { k: 'anchor', id: 'anFar', x: 12, y: 4 },
    ],
    start: [[11, 11, 3], [12, 10, 3], [10, 11, 3]],
    enemies: [
      { k: 'archer', x: 7, y: 4, wake: 6 },
      { k: 'archer', x: 5, y: 3, wake: 6 },
      { k: 'goblin', x: 2, y: 6, wake: 5 },
      { k: 'goblin', x: 11, y: 5, wake: 5 },
      { k: 'goblin', x: 9, y: 7, wake: 5 },
    ],
    objective: { k: 'item', item: 'horn' },
    goalText: (st, o) => o.done ? '角笛を手に入れた！' : '塔のてっぺんの角笛を手に入れる',
    enterSay: [
      ['riko', 'あれが見張り塔…。てっぺんに角笛があるんだって'],
      ['sena', '手前は堀ですね。凍らせれば渡れます'],
    ],
    trig: [
      { id: 'tower', r: [0, 6, 13, 7], flag: 'won1', say: [['riko', '塔の中段に鉄の輪！ 縄でのぼれるよ', { ifNotReach: [6, 5] }]] },   // v0.6（U-4）：中段へ、もう行けるなら出さない
      { id: 'mid', r: [4, 3, 9, 5], say: [['gard', 'てっぺんまで、あと2段か…。あの台の上の木箱を落とせば、足場になるぞ', { ifNotReach: [5, 1] }]] },   // v0.6（U-4）：てっぺんへ、もう行けるなら
    ],
    fightSay: { 1: [['riko', '塔の上に骨の射手！'], ['gard', '高い所から射られると痛いぞ。まずは手前の小鬼だ']] },
    winSay: { 1: [['sena', '…ふう。高い所を取られると、こうも手こずるんですね']] },
    hints: [
      { done: [6, 7], need: 'freeze', mark: [6, 9], text: '堀の水を凍らせれば、氷の上を歩いて渡れます',
        // 受けなおし（凍らせる仲間がいない編成）用（v0.3.3）：長い鉤縄なら、南の岸から東の庭の鉄の輪へ届く
        alt: { need: 'rope', show: (st) => !!st.up.rope2, mark: 'anFar', text: '堀の向こう、東の庭に鉄の輪。長い鉤縄なら、こっちの岸から届くよ' } },
      { done: [6, 4], need: 'rope', mark: 'o2', text: '塔の中段の鉄の輪に、鉤縄をかけよう' },
      { done: [5, 2], need: 'push', o: 'o1', mark: [7, 2], text: '台の上の木箱を、てっぺんの段のすぐ下（光る升）へ落とせば、足場になる',
        wrong: '木箱は Z で戻せる。てっぺんのすぐ下の光る升へ落とそう',
        alt: { need: 'blast', mark: [9, 2], text: '台の上の木箱の奥（光る升）で発破すれば、てっぺんの段のすぐ下へ落とせるっす' } },   // 受けなおし（ガルドがいない編成）用（v0.2）
      { done: [0, 1], need: 'shoot', mark: 'o4', text: '（寄り道）塔の壁の的を射れば、左の古い倉がひらくかも' },
    ],
    combatHint: [['riko', '中段の射手には、縄でのぼって近くから射るといいよ'], ['gard', '堀のそばの敵は、押せば水に沈む']],
    bg: { top: '#28305a', mid: '#3a4470', bot: '#141a30', ridge: '#1e2644', sky: true },
    music: 'field',
  });

  // ======================================================================
  // 依頼3　石切り場の落盤（救助・トビと出会う）
  // ======================================================================
  add({
    id: 'm3', name: '石切り場の落盤', area: 'カザミ北の石切り場',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 15, H: 14,
    hmap: [
      '999999999999999',
      '6666.5556666666',
      '6666.5556666666',
      '6666.3336666666',
      '3333333333222222'.slice(0, 15),
      '333333333322222',
      '633333333322222',
      '336333333322222',
      '336333333322222',
      '661111111111111',
      '111111111111111',
      '111111111111111',
      '111111111111111',
      '111111111111111',
    ],
    tmap: [
      'xxxxxxxxxxxxxxx',
      'kkkk.fffxxxxxxx',
      'kkkk.fffxxxxxxx',
      'kkkk.fffxxxxxxx',
      'fwwwffffffddddd',
      'ffffffdfffddddd',
      'xfffffffffddddd',
      'ffxfffdfffddddd',
      'ffxfffffffddddd',
      'xxsssssssssssss',
      'sssssssdssssdss',
      'ssdsssssssssss'.padEnd(15, 's'),
      'sssssssssdsssss',
      'sssssssssssssss',
    ],
    objs: [
      { k: 'crate', x: 6, y: 4 },
      { k: 'anchor', x: 3, y: 2 },
      { k: 'fall', x: 2, y: 3, bx: 2, by: 4, label: '滝が凍って、岩棚へのぼれる氷の段になった' },
      { k: 'crack', x: 1, y: 6, h: 2, on: 'flag:freedMiners', label: '岩が砕けた！ 鉱夫たちの道がひらいた' },
      { k: 'chest', x: 7, y: 1, coins: 40, say: [['riko', '石切りの人の忘れ物かな？']] },
      { k: 'wagon', x: 13, y: 12 },
      { k: 'deco', sub: 'rock', x: 9, y: 11, h: 1 },
      { k: 'deco', sub: 'rock', x: 4, y: 12, h: 1 },
      { k: 'deco', sub: 'cart', x: 11, y: 9, h: 1 },
      { k: 'torch', x: 6, y: 1, fz: 2 },
      { k: 'torch', x: 9, y: 4, fz: 2 },
    ],
    npcs: [
      { id: 'tb', k: 'tobi', guest: 'tobi', x: 2, y: 2, face: 0,
        foundSay: [['self', 'おーい！ こっちっす！ …た、助かったぁ'], ['self', '足をくじいちまって。でも、発破なら投げられるっす！']],
        safeSay: [['self', 'みんな、ありがとうっす…！']], onFound: 'wake:2',
        // 下りる道ができても、鉱夫たちが出られるまでは待つ（v0.3.3。一度だけ）
        waitSay: [['self', '下りる道は、あるっすね。…でも、岩の奥の二人が先っす。あのひび岩、おいらに砕かせてほしいっす']] },
      { id: 'm1', k: 'miner', x: 0, y: 7, found: true, face: 0, name: '鉱夫ボロ', safeSay: [['self', '出られた…！ 恩に着るよ']] },
      { id: 'm2', k: 'miner', x: 1, y: 8, found: true, face: 3, name: '鉱夫ダン', safeSay: [['self', '荷馬車だ！ 助かった！']] },
    ],
    start: [[12, 11, 3], [11, 12, 3], [13, 10, 3]],
    enemies: [
      { k: 'bat', x: 6, y: 6, wake: 4 },
      { k: 'bat', x: 8, y: 5, wake: 4 },
      { k: 'bat', x: 4, y: 7, wake: 4 },
      // v0.10：粘体を一体。矢がのまれる敵を、セナ（初回は必ずいる）の氷・ガルドの押すで片づける手を、ここで覚える
      { k: 'slime', x: 7, y: 7, wake: 4 },
      { k: 'golem', x: 3, y: 5, wake: 0, grp: 2 },
    ],
    objective: { k: 'rescue', to: [[12, 12], [13, 11], [12, 13], [12, 11], [14, 12], [14, 11], [13, 13], [11, 12], [11, 11]] },
    goalText: (st, o) => o.done ? '三人とも助けだした！' : '取り残された人を、荷馬車まで送りとどける（' + o.n + ' / 3人）',
    enterSay: [
      ['riko', 'ひどい…岩がくずれてる。だれか、いませんかー！'],
      ['narr', '「おーい…」岩棚の上と、くずれた岩の奥から声がする'],
    ],
    trig: [
      // v0.6（U-4）：岩棚のトビを、もう見つけていたら二行とも出さない。ガルドの行は、岩棚の鉄の輪の升 (3,2) へ、もう行けるときも出さない
      { id: 'mid', r: [3, 4, 9, 8], say: [['sena', '岩棚の上にひとり…。それと、左の岩の奥にも', { ifNotFound: 'tb' }], ['gard', '岩棚へは、あの台からなら縄が届きそうだ。台へは木箱で上がれるな', { ifNotFound: 'tb', ifNotReach: [3, 2] }]] },
    ],
    fightSay: {
      1: [['riko', 'コウモリだ！ 落盤でさわいでる'], ['sena', '凍らせれば落ちます'], ['riko', '足もとに、ぶよぶよしたのもいる。…粘体だ'],
        ['sena|gard|tobi|nagi', { sena: '粘体は、矢がのまれます。凍らせれば、氷のかたまりになりますよ', gard: '粘体に矢は通らん。押して、池か段の下へ落とせ', tobi: '粘体は、発破で吹っ飛ばすっす', nagi: '粘体は軽いんよ。うちが、池まで運んだる' }]],
      2: [['narr', 'ずしん。岩の影が、起きあがった'], ['tb', 'い、岩人形っす！ 重くて押せない相手でも、発破なら吹っ飛ぶっす！']],
    },
    winSay: {
      1: [['gard', '…よし。岩棚の人を、先に見つけよう']],
      2: [['tb', 'へへ…おいらの発破、役に立ったっすか？'], ['riko', '立った立った！ すごいよ！']],
    },
    hints: [
      { done: [6, 2], need: 'push', o: 'o1', mark: [6, 3], text: '木箱を台のすぐ下（光る升）へ押せば、台に上がれる', wrong: '木箱は Z で戻せる。台のすぐ下（光る升）へ押せば、台に上がれる',
        // 別の手は、いる仲間の順に（v0.3）。v0.3.3 からは、トビが鉱夫の助かるまで待つので、滝を先に凍らせても進める
        alt: [{ need: 'waft', text: '台の上へは、うちがリコを運べるんよ。台のすぐ下から、あおぐ', mark: [5, 3] }, { need: 'freeze', text: '岩棚の滝を凍らせても、のぼれる氷の段になります', mark: 'o3' }] },
      { found: 'tb', need: 'rope', mark: 'o2', text: '台から岩棚の鉄の輪へ、鉤縄をかけよう' },
      { flag: 'freedMiners', need: 'blast', mark: 'o4', text: 'あのひび割れた岩なら、おいらの発破で砕けるっす！（トビを選んで、岩を押す）' },
      { safe: 'tb', need: 'freeze', mark: 'o3', text: 'トビさんは縄を渡れません。滝を凍らせれば、氷の段で下りられます',
        // 凍らせる仲間がいない編成（v0.3.3。06 3.4）：木箱を岩棚の西の端の下へ運べば、トビの下りる段になる
        alt: { need: 'rope', mark: [0, 4], text: '木箱を、岩棚の西の端の下へ運べば、トビの下りる段になるよ',
          also: [{ need: 'blast', text: '木箱が岩棚の下のとなりまで来たら、その向こうで発破するっす。木箱が岩棚の下へ動くっす' }] } },
    ],
    combatHint: [['tb', '岩人形のとなりで発破すれば、池へ吹っ飛ばせるっす'], ['sena', '岩人形も、凍らせれば押すとすべります'], ['riko', 'コウモリは矢でも、凍らせて落としても'], ['riko', '粘体に矢は、ほとんど効かないよ。凍らせるか、池や段の下へ'], ['gard', '岩人形の一撃は重い。となりで手番を終えるな']],
    bg: { top: '#2a2438', mid: '#3a3048', bot: '#141018', ridge: '#221c2c' },
    music: 'cave',
  });

  // ======================================================================
  // 依頼4　風見の遺跡（調査：四つの装置のうち三つを動かす）
  // ======================================================================
  add({
    id: 'm4', name: '風見の遺跡', area: '北の丘の古い遺跡',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 15, H: 15,
    hmap: [
      '999999999999999',
      '777733333337777',
      '777733333337777',
      '777777377777777',
      '777733333335555',
      '333333333335555',
      '333333333335555',
      '333333333335555',
      '333333333335555',
      '333333333334333',
      '333333333333333',
      '333332222233333',
      '333332222233333',
      '333332222233333',
      '333332222233333',
    ],
    tmap: [
      'xxxxxxxxxxxxxxx',
      'xxxxmmmmmmmxxxx',
      'xxxxmmmmmmmxxxx',
      'xxxxxxmxxxxxxxx',
      'xxxxmmmmmmmmmmm',
      'mwwwmmmmmmmmmmm',
      'mwwwmmkmmkmmmmm',
      'mwwwmmmmmmmmmmm',
      'mwwwmmkmmkmmmmm',
      'mwwwmmmmmmmmmmm',
      'mmmmmmmmmmmmmmm',
      'gggggggggggggggg'.slice(0, 15),
      'gmmggggggggggmg',
      'ggggggggggggggg',
      'ggggggggggggggg',
    ],
    objs: [
      { k: 'door', id: 'gate', x: 6, y: 3, h: 4, lamps: ['r1', 'r2', 'r3', 'r4'] },
      { k: 'chest', x: 7, y: 1, item: 'tablet', say: [['sena', '風見の石板…！ 本当にあったんですね'], ['riko', '文字がびっしり。セナ、読める？', { ifHero: 'sena' }], ['sena', '…少しだけ。「大亀が目ざめるとき、谷に風が止む」']] },
      { k: 'chest', x: 9, y: 2, coins: 50, say: [['riko', '古いお金だ！ 鍛冶屋のトンボさんに見せよう']] },
      { k: 'target', x: 13, y: 1, on: 'rune:r1', label: '的を射ぬいた。門の一つめの灯がともった' },
      { k: 'crystal', x: 0, y: 7, on: 'rune:r2', label: '水晶が凍りついて、門の灯がひとつともった' },
      { k: 'block', x: 11, y: 7 },
      { k: 'plate', x: 10, y: 7, on: 'rune:r3', label: '石のブロックが重さの床にのって、門の灯がひとつともった' },
      { k: 'crack', x: 2, y: 12, h: 2, rubble: false, on: 'rune:r4', label: '封印石を砕いた。門の灯がひとつともった' },
      { k: 'wagon', x: 7, y: 14 },
      { k: 'statue', x: 6, y: 6, h: 2 },
      { k: 'statue', x: 9, y: 6, h: 2 },
      { k: 'torch', x: 4, y: 4, fz: 2 },
      { k: 'torch', x: 10, y: 4, fz: 2 },
      { k: 'deco', sub: 'rock', x: 13, y: 12, h: 1 },
      { k: 'deco', sub: 'tree', x: 0, y: 13, h: 3 },
      { k: 'deco', sub: 'tree', x: 14, y: 14, h: 3 },
      { k: 'block', x: 11, y: 5 },
      // v0.3.3：封印石につながる古い鎖のレバー。引き鉤で引くと、封印石が砕けて灯がともる（第一章では、まだ動かせない）
      { k: 'lever', id: 'lvSeal', x: 1, y: 12, breaks: [2, 12], label: '鎖を引いた。封印石が砕けて、門の灯がひとつともった' },
    ],
    start: [[7, 13, 3], [6, 12, 3], [8, 12, 3]],
    enemies: [
      { k: 'golem', x: 5, y: 7, wake: 5 },
      { k: 'golem', x: 9, y: 8, wake: 5 },
      { k: 'archer', x: 12, y: 5, wake: 6 },
      { k: 'archer', x: 3, y: 4, wake: 6, z: 7 },
      // v0.10：池の水霊（組2）。霜の水晶へ近づくと起きる。水から出られないので、離れれば去る。いる升を凍らせれば閉じこめられる
      { k: 'wisp', x: 2, y: 7, wake: 3, grp: 2 },
    ],
    objective: { k: 'runes', need: 3, flags: ['r1', 'r2', 'r3', 'r4'], on: 'open:gate', item: 'tablet' },
    // v0.6（U-11）：門がひらいたら、石板の宝箱へ一度カメラを寄せる。壁にかくれる視点なら、一度だけ字幕
    goalLook: { item: 'tablet', hidden: '石板は、壁の奥。Q・E で視点を回すと、見やすい' },
    goalText: (st, o) => o.done ? '風見の石板を手に入れた！' : st.flags.runesDone ? '門がひらいた。奥の石板を手に入れる' : '四つの装置のうち三つを動かし、門をひらく（' + o.n + ' / 3）',
    enterSay: [
      ['sena', 'ここが風見の遺跡…。奥の門に、灯の消えた四つの石'],
      ['riko', '的、水晶、重さの床、ひび割れた石…。どれも装置なのかな'],
    ],
    trig: [
      { id: 'yard', r: [4, 4, 10, 10], flag: 'won1', say: [['sena', '門の灯は四つ。三つともせば、ひらくはずです', { ifNotOpen: 'gate' }]] },   // v0.6（U-4）
    ],
    fightSay: { 1: [['riko', '岩人形が動いた！'], ['gard', '重い相手だ。一撃も重いぞ。地形を使え'], ['riko', '重い相手だね。となりに立たないで、地形を使おう', { ifNoHero: 'gard' }]],
      2: [['riko', '池の中に、何かいる！'], ['sena', '水霊です。水の中しか動けません。…いる升ごと凍らせれば'], ['riko', '水霊だ。矢は効くよ。池から離れれば、追ってこられない', { ifNoHero: 'sena' }]] },
    winSay: { 1: [['riko', 'さあ、装置を動かそう！ 三つでいいんだよね']] },
    hints: [
      { flag: 'r1', need: 'shoot', mark: 'o3', text: '右奥の高い壁に的がある。ぼくが射れば、灯がともるかも' },
      { flag: 'r3', need: 'push', o: 'o5', mark: 'o5', text: '右の段の上の石のブロックを、下の重さの床へ押し落とそう（段の奥から押す）', wrong: 'ブロックがずれたら、段の上のもう一つのブロックでもいい。重さの床（光る升）のとなりの段のふちへ寄せて、奥から押し落とそう' },
      { flag: 'r3', need: 'blast', o: 'o5', mark: [12, 7], text: '石のブロックの奥で発破すれば、下の重さの床へ吹き落とせるっす', wrong: 'ブロックがずれたら、もう一つのブロックで。床のとなりの段のふちへ寄せて、奥で発破っす' },
      { flag: 'r2', need: 'freeze', mark: 'o4', text: '左の池の島に、霜の水晶。わたしが凍らせれば、灯がともるはずです' },
      { flag: 'r4', need: 'blast', mark: 'o7', text: '手前左のひび割れた封印石。おいらの発破で砕けるっす' },
      { flag: 'r4', need: 'pull', mark: 'lvSeal', text: '封印石のとなりの、古い鎖のレバー。引き鉤で引けば、封印がとけるかも' },   // v0.3.3（第二章のあとの受けなおし）
      { flag: 'runesDone', mark: [6, 3], text: '三つ灯れば、門がひらくはず。動かせる装置を探そう' },
      { item: 'tablet', mark: 'o1', text: '門がひらいた！ 奥の石板を取りに行こう' },
    ],
    combatHint: [['gard', '岩人形は平らな所では押せん。段のふちや池のそばなら、押し落とせる'], ['tb', '岩人形も、爆風なら吹っ飛ぶっす。池のそばへ！'], ['sena', '岩人形は池に落とせば沈みます'], ['riko', '池の水霊は、水のふちから3升まで届くよ。離れれば去るし、矢も効く']],
    bg: { top: '#24304a', mid: '#34405e', bot: '#121626', ridge: '#1c2438', sky: true },
    music: 'ruins',
  });

  // ======================================================================
  // 依頼5　川辺の村の米倉（防衛）
  // ======================================================================
  add({
    id: 'm5', name: '川辺の村の米倉', area: 'カザミ川の村',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 15, H: 15,
    hmap: [
      '444444444444444',
      '444444444444444',
      '444444444444444',
      '333333333333333',
      '333333333333333',
      '222232222222222',
      '222232222222222',
      '553333333333555',
      '553333333333555',
      '553333333333555',
      '553333333333555',
      '333333333333433',   // (12,11) は高さ4：南の岸から右の丘へ上がる段（v0.2）
      '333333333333333',
      '333333333333333',
      '333333333333333',
    ],
    tmap: [
      'ggdgggggggdgggg',
      'ggggggdgggggggg',
      'gdggggggggggdgg',
      'ggggdggggggggdg',
      'gggggggggdggggg',
      'rrrrprrrrrrfrrr',
      'rrrrprrrrrrfrrr',
      'ffggpgggggggfff',
      'ffggggdgggggfff',
      'ffgggggggggdfff',
      'ffgdggggggggfff',
      'ggggggggdgggggg',
      'gggggggggggdggg',
      'ggdgggggggggggg',
      'ggggggggggggggg',
    ],
    objs: [
      { k: 'deco', sub: 'granary', x: 7, y: 12, h: 3 },
      { k: 'boulder', x: 4, y: 8 },     // 橋の列の手前（v0.2。北へ押すと橋をぬけて北の岸 (4,3) で止まる）
      { k: 'boulder', x: 11, y: 8 },    // 飛び石の列の手前（v0.2。北へ押すと飛び石 (11,5) の上で止まり、渡り口をふさぐ）
      { k: 'deco', sub: 'house', x: 2, y: 13, h: 3 },
      { k: 'deco', sub: 'house', x: 12, y: 13, h: 3 },
      { k: 'deco', sub: 'tree', x: 0, y: 0, h: 3 },
      { k: 'deco', sub: 'tree', x: 14, y: 1, h: 3 },
      { k: 'deco', sub: 'tree', x: 6, y: 0, h: 3 },
      { k: 'deco', sub: 'fence', x: 5, y: 12, h: 1 },
      { k: 'deco', sub: 'fence', x: 9, y: 12, h: 1 },
      { k: 'wagon', x: 14, y: 14 },
      // 左の崖の上は、だれも上がれないまま。木と岩だけの景色（v0.2）
      { k: 'deco', sub: 'tree', x: 0, y: 8, h: 3 },
      { k: 'deco', sub: 'rock', x: 1, y: 7, h: 1 },
      { k: 'deco', sub: 'rock', x: 0, y: 10, h: 1 },
    ],
    start: [[7, 9, 3], [6, 9, 3], [8, 9, 3]],
    enemies: [
      { k: 'raider', x: 3, y: 1, wake: 99 },
      { k: 'raider', x: 5, y: 2, wake: 99 },
      { k: 'raider', x: 11, y: 1, wake: 99 },
      { k: 'raider', x: 13, y: 2, wake: 99 },
    ],
    waves: [
      { turn: 3, text: '第二波！', units: [{ k: 'raider', x: 2, y: 0 }, { k: 'raider', x: 12, y: 0 }, { k: 'raider', x: 6, y: 1 }, { k: 'archer', x: 8, y: 2 }], say: [['riko', 'また来た！ 川の向こう！']] },
      { turn: 5, text: '最後の波！', units: [{ k: 'raider', x: 4, y: 0 }, { k: 'raider', x: 10, y: 0 }, { k: 'raider', x: 7, y: 1 }, { k: 'raider', x: 13, y: 1 }, { k: 'goblin', x: 1, y: 2 }], say: [['gard', 'これで最後だ。ふんばれ！']] },
    ],
    raid: { cells: [[6, 12], [8, 12], [7, 11], [7, 13]], sacks: 3 },
    objective: { k: 'defend' },
    startFight: 1,
    goalText: (st, o) => { if (o.done) return '米倉を守りきった！'; const w = st.waves.filter(q => !q.done).length; return '米倉の米俵を守る（のこり ' + o.sacks + ' 俵）' + (w ? '　つぎの波まで ' + Math.max(0, (st.waves.filter(q => !q.done)[0].turn - st.turn)) + ' 手番' : '　最後の波'); },
    enterSay: [
      ['riko', '川の向こうから、盗っ人小鬼が来る…！'],
      ['narr', '盗っ人小鬼は、米倉へ一直線。じゃまする者だけをたたく'],
    ],
    fightSay: { 1: [['gard|tobi', { gard: '橋の手前と、飛び石の手前に大岩だ。橋に並んだら、転がすぞ', tobi: '橋の手前と、飛び石の手前に大岩っす。橋に並んだら、転がすっす！' }], ['riko', '赤い線の先が、小鬼の行き先だよ。並ぶのを待とう']] },
    winSay: { 1: [['riko', '守りきったー！'], ['narr', '村の人たちが、米倉のかげから出てきた']] },
    hints: [],
    combatHint: [['riko', '橋の手前の大岩を北へ転がすと、橋の上の列をなぎ倒すよ'], ['gard', '飛び石の手前の大岩は、北へ押せば飛び石の上で止まる。右はふさがるぞ'], ['riko', '右の丘へは、南から上がれる。上からの矢は強いよ'],
      ['gard', '橋の上の小鬼は、押せば川へ落ちる。わしが橋に立てば、ふさげるぞ'], ['tb', '橋の上で発破すれば、まとめて川へ吹っ飛ばせるっす'], ['sena', '橋の上で凍らせれば、うしろの小鬼も通れません']],
    capAt: { '11,5': '大岩が飛び石をふさいだ。盗っ人は橋へ回る' },
    rollSay: [['riko', 'やったー！ まとめて！']],
    bg: { top: '#2a3c5c', mid: '#3e5478', bot: '#16202e', ridge: '#1e2c44', sky: true, sunset: true },
    music: 'battle2',
  });

  // ======================================================================
  // 依頼6　岩喰い大亀（強敵討伐・第一章のしめくくり）
  // ======================================================================
  add({
    id: 'm6', name: '岩喰い大亀', area: '風見の谷の円舞台',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 15, H: 15,
    hmap: [
      '999999999999999',
      '666666666666666',
      '666666666666666',
      '666666666666666',
      '444444454444444',
      '444444444444444',
      '444444444444444',
      '444444444444444',
      '322222222222223',
      '222222222222222',
      '222200000002222',
      '222200000002222',
      '222200000002222',
      '222222212222222',
      '222222222222222',
    ],
    tmap: [
      'xxxxxxxxxxxxxxx',
      'kkkkkkkkkkkkkkk',
      'kkgkkkkkkkkkgkk',
      'kkkkkkkkkkkkkkk',
      'gggggggfggggggg',
      'gggdggiiiggdggg',
      'ggggggiiigggggg',
      'gdggggggggggdgg',
      'fmmmmmmmmmmmmmf',
      'mmmmmmmmmmmmmmm',
      'mmmmsssssssmmmm',
      'mmmmsssssssmmmm',
      'mmmmsssssssmmmm',
      'mmmmmmmfmmmmmmm',
      'mmmmmmmmmmmmmmm',
    ],
    objs: [
      { k: 'boulder', x: 1, y: 6 },     // 中段の西の端（v0.2）。列 y=6 を東へ転がる
      { k: 'boulder', x: 13, y: 6 },    // 中段の東の端（v0.2）。列 y=6 を西へ転がる
      { k: 'pillar', x: 2, y: 9 },      // 下の段（v0.2）。大岩の列をふさがない。東へ倒すと (3,9)〜(5,9)
      { k: 'pillar', x: 12, y: 9 },     // 下の段（v0.2）。西へ倒すと (11,9)〜(9,9)
      { k: 'wagon', x: 13, y: 14 },
      { k: 'torch', x: 1, y: 1, fz: 2 },
      { k: 'torch', x: 13, y: 1, fz: 2 },
      { k: 'torch', x: 3, y: 9, fz: 2 },
      { k: 'torch', x: 11, y: 9, fz: 2 },
    ],
    start: [[7, 7, 3], [5, 7, 3], [9, 7, 3]],
    enemies: [
      { k: 'turtle', x: 7, y: 2, boss: true, wake: 99 },
      { k: 'goblin', x: 2, y: 5, wake: 99 },
      { k: 'goblin', x: 12, y: 5, wake: 99 },
    ],
    waves: [
      { turn: 4, text: '取りまきが来た！', units: [{ k: 'bat', x: 2, y: 2, z: 8 }, { k: 'bat', x: 12, y: 2, z: 8 }, { k: 'goblin', x: 7, y: 1 }] },
    ],
    objective: { k: 'boss' },
    startFight: 1,
    goalText: (st, o) => o.done ? '岩喰い大亀を倒した！' : '岩喰い大亀を倒す（体力 ' + o.hp + '）　ひっくり返すと、次の手番の終わりまでお腹が出る',
    enterSay: [
      ['narr', '谷のまんなかの円舞台に、岩のような甲羅が、のそりと動いた'],
      ['sena', '石板のとおり…。甲羅は矢も爆風もはじきます。でも、ひっくり返せば'],
    ],
    fightSay: { 1: [['riko', '赤い線…あいつ、ぼくのとなりへ来るつもりだ。ここに立ってれば、あの大岩の通り道だよ！']] },
    winSay: { 1: [['riko', 'やった…！ 大亀、倒したよ！'], ['gard', '…見事だ。三人とも']] },
    hints: [],
    combatHint: [['gard', '大亀は、ねらった相手のとなりで止まる。大岩の通り道に立ってさそえ'], ['riko', 'ひっくり返すと、次の手番の終わりまでお腹が出るよ。そこで全員で！'], ['sena', '凍らせれば、押すとすべって段から落ちます'], ['tb', 'ふちの手前で発破すれば、落ちるっす'], ['gard', '下の段の石柱は、鋼の籠手があれば倒せる']],
    flipSay: [['gard|tobi|sena', { gard: 'いまだ、たたみかけろ！', tobi: 'いまっす！ たたみかけるっす！', sena: 'いまです、たたみかけましょう！' }]],
    bg: { top: '#3a2a4a', mid: '#4a3858', bot: '#18121e', ridge: '#2a1e34', sky: true, sunset: true },
    music: 'boss',
  });

  // ======================================================================
  // 第二章「北の峠の風」（v0.3）。地図の座標は design/data/maps_draft.js のとおり
  // 依頼7　峠の茶屋の荷（荷の回収・第二章の入口）
  // ======================================================================
  add({
    id: 'm7', name: '峠の茶屋の荷', area: '北の峠・ふもとの茶屋道',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    // 氷棚は背景の造形。射程・落下先には元の地図の高さを使う。
    iceShelves: { icC: { cliff: [11, 5], lift: 4 } },
    W: 14, H: 13,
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
      { id: 'icA', k: 'icicle', x: 6, y: 10, say: [['riko', '落ちた！ 氷の飛び石だ。これなら渡れるね']] },   // 小川の上。落ちると氷の飛び石
      { id: 'icB', k: 'icicle', x: 2, y: 6 },                        // 崖の下。落ちると氷のかたまり（足場）
      { id: 'icC', k: 'icicle', x: 11, y: 7 },                       // 岩の上の射手の頭上
      { id: 'c1', k: 'crate', x: 9, y: 11 },
      { id: 'c2', k: 'crate', x: 4, y: 8 },
      { id: 'c3', k: 'crate', x: 9, y: 1 },                          // 石の柱（高さ6）の上
      { id: 'ck', k: 'crack', x: 8, y: 5, h: 2, label: 'ひび岩を砕いた。がれきが崖の切れこみの足場になる' },
      { id: 'an', k: 'anchor', x: 0, y: 3 },
      { id: 'chHook', k: 'chest', x: 0, y: 2, item: 'hook', up: 'hook', say: [['riko', 'これ、ツルさんの言ってた山仕事の鉤だ！'], ['narr', '引き鉤：一直線に並んだ軽い物や敵を、手もとへ引きよせる。レバーも引ける']] },
      { id: 'chCoin', k: 'chest', x: 6, y: 0, coins: 60 },
      { id: 'lv', k: 'lever', x: 11, y: 2, on: 'lower:br', label: 'レバーを引いた。はね橋が下りる', say: [['narr', 'はね橋が、きしみながら下りた']] },
      { id: 'br', k: 'bridge', cells: [[10, 3]], z: 4, down: false, hinge: [11, 3] },
      { id: 'chKettle', k: 'chest', x: 12, y: 1, item: 'kettle', say: [['riko', 'あった、茶釜！ …思ったより重い'], ['gard', '貸せ。こういうのは、わしの仕事だ']] },
      { k: 'wagon', x: 12, y: 12 },
      { k: 'deco', sub: 'snowtree', x: 0, y: 12, h: 3 }, { k: 'deco', sub: 'snowtree', x: 13, y: 9, h: 3 }, { k: 'deco', sub: 'rock', x: 1, y: 8, h: 1 },
    ],
    start: [[6, 12, 3], [7, 11, 3], [5, 12, 3]],
    enemies: [
      { k: 'snowgob', x: 4, y: 7, wake: 3 }, { k: 'snowgob', x: 8, y: 7, wake: 3 }, { k: 'snowgob', x: 2, y: 8, wake: 3 },
      { k: 'archer', x: 11, y: 7, wake: 5 },
      // v0.10：小川の西の水霊（組3）。はじめの戦いには加わらない（章の入口は、雪小鬼とつららに集中する）。
      //   西の崖の下（つららB）へ寄ると起きる。水から出られないので、離れれば去る。いる升を凍らせれば、そこが渡れる氷にもなる
      { k: 'wisp', x: 1, y: 10, wake: 2, grp: 3 },
      { k: 'snowgob', x: 12, y: 3, wake: 3, grp: 2 }, { k: 'snowgob', x: 13, y: 2, wake: 3, grp: 2 }, { k: 'archer', x: 13, y: 4, wake: 3, grp: 2 },
    ],
    objective: { k: 'item', item: 'kettle' },
    goalText: (st, o) => o.done ? '茶釜を取り返した！' : '雪小鬼の野営地から、茶釜を取り返す',
    enterSay: [
      ['riko', 'さむっ…！ ここが北の峠の入口かあ'],
      ['narr', '小川の上に、太いつららがぶら下がっている'],
      ['riko', 'あのつらら…射ったら、落ちるかな？'],
    ],
    trig: [
      { id: 'lever', r: [6, 1, 9, 4], up: 'hook', notDown: 'br', say: [['riko', '谷の向こうにレバー。…引き鉤なら、届くよね？']] },
    ],
    fightSay: {
      1: [['riko', '雪小鬼だ！ 雪の上なのに、足が速い…！'], ['gard', '土の見えている道を歩け。雪の中は、こっちが遅れる'], ['sena', 'あの射手の頭の上にも、つららがあります', { ifObj: 'icC' }]],
      2: [['riko', '野営地の小鬼が気づいた！ 橋を渡ってくる', { ifDown: 'br' }], ['riko', '野営地の小鬼に気づかれた！ …橋が上がってるから、向こうからは渡ってこられないね', { ifUp: 'br' }],
        ['gard', '橋の上は狭い。落とすには、いい場所だ', { ifDown: 'br' }], ['tobi', '橋の上で発破っすね！', { ifDown: 'br' }], ['sena', '橋の上で凍らせれば、うしろは通れません', { ifDown: 'br' }]],
      3: [['sena|riko', { sena: '小川に、水霊がいます。水からは出られません。…いる升ごと凍らせれば、渡り道にもなります', riko: '小川の中に、何かいる！ …水霊だ。水からは出られないけど、3升先まで届くよ' }],
        ['riko', '矢は効くよ。川から離れれば、追ってこられない', { ifHero: 'sena' }]],
    },
    winSay: { 1: [['riko', '崖は2段…。あ、崖の下にも、つらら', { ifObj: 'icB', ifNotReach: [2, 4] }]] },
    hints: [
      { done: [6, 9], need: 'shoot', mark: [6, 10], text: '小川の上のつらら、ぼくが射れば落ちるかも', also: [{ need: 'freeze', text: '小川は、凍らせれば渡れます', mark: [6, 10] }] },
      { done: [2, 4], need: 'shoot', o: 'icB', mark: [2, 6], text: '崖の下にも、つらら。落ちたら足場になりそうだよ', wrong: '崖の下の氷のかたまりにのれば、上の段へ上がれるよ（動かしてしまったら Z で戻せる）',
        also: [{ need: 'push', text: '木箱を崖の下へ押せば、足場になる', mark: [4, 6] }, { need: 'blast', text: '崖の切れこみのひび岩、砕けるっす', mark: 'ck' }] },
      { item: 'hook', need: 'rope', mark: 'an', text: '西の高い棚に鉄の輪。上に何かあるよ' },
      { done: [11, 3], need: 'pull', mark: [8, 2], text: '谷の向こうのレバーを、引き鉤で引こう。まっすぐ並ぶ所から' },
      { item: 'kettle', need: 'shoot', mark: 'chKettle', text: '橋を渡って、茶釜を取りに行こう' },
      { done: [6, 0], need: 'pull', o: 'c3', mark: 'c3', text: '（寄り道）柱の上の木箱、引き鉤で引いたら落ちてくるかな', wrong: '（寄り道）木箱を北の棚の下まで引けば、足場になるよ。うまくいかなければ Z で戻せる' },
    ],
    combatHint: [['riko', 'つららは、敵の上に落とせば効くよ'], ['gard', '雪の中は足が重い。土の道か、凍った所を歩け'], ['riko', '橋の上の敵は、落とせば谷だね'], ['gard', '雪小鬼の一撃は、町の小鬼より重い。囲まれるな'], ['riko', '小川の水霊は、矢で倒せるよ。川から4升はなれれば、届かない']],
    bg: { top: '#3a4a6c', mid: '#5c6c8e', bot: '#1a2232', ridge: '#2c3a54', sky: true, snow: true },
    music: 'snow',
  });

  // ======================================================================
  // 依頼8　風守りの里（装置・ナギと出会う。ナギは同行のゲスト＝4人目）
  // ======================================================================
  const rikoWest = (st) => st.units.some(u => u.id === 'riko' && !u.ko && u.x <= 1 && u.y >= 5 && u.y <= 9);
  const ropeWest = (st) => st.links.some(L => L.k === 'rope' && [L.a, L.b].some(c => c[0] <= 1 && c[1] >= 5 && c[1] <= 9));
  add({
    id: 'm8', name: '風守りの里', area: '北の峠・風守りの里', guest: 'nagi',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 15, H: 13,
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
      { id: 'an', k: 'anchor', x: 3, y: 5 },                         // 東の岸の鉄の輪（西の岸から縄をかけて戻る）
      { id: 'chCoin', k: 'chest', x: 0, y: 5, coins: 50 },
      { id: 'pl', k: 'plate', x: 10, y: 3, on: 'lower:br2', label: '木箱が、ふわりと岩の上の重さの床へ。はね橋が下りた' },   // 2段上の岩の上
      { id: 'br2', k: 'bridge', cells: [[12, 2]], z: 3, down: false, hinge: [13, 2] },
      { id: 'c1', k: 'crate', x: 10, y: 5 },
      { id: 'c2', k: 'crate', x: 8, y: 8 },
      { k: 'wagon', x: 13, y: 12 },
      { k: 'deco', sub: 'house', x: 3, y: 11, h: 3 }, { k: 'deco', sub: 'house', x: 11, y: 10, h: 3 }, { id: 'mill', k: 'deco', sub: 'windmill', x: 9, y: 7, h: 3 },
    ],
    start: [[7, 11, 3], [6, 11, 3], [8, 11, 3], [7, 12, 3]],   // 4つめは、ナギがはじめから同行するとき（出会ったあとの受けなおし）の升
    // 初めての依頼では、ナギは里の道に立っていて、そばへ行くと出会う（v0.3.2）。band：ここ（y≦10）へ踏みだすと、その升で止まって出会う
    meet: {
      x: 7, y: 9, face: 1, band: [0, 0, 14, 10],
      banner: { text: 'ナギが一緒に来てくれる（同行のゲスト）', sub: '新しい力「あおぐ」：となりの軽い物・敵・仲間を、2升先へ運ぶ（札の「4」）' },
      say: [
        ['nagi', 'あんたらが、長の呼んだギルドの人？'],
        ['nagi', 'うちがナギ。風鳴り石くらい、うち一人で鳴らせるんよ。…ついてくるんは勝手やけど'],
        ['riko', 'よろしくね、ナギ！ ぼくはリコ'],
      ],
      after: [['narr', '風車は止まったまま。石は三つ。西の岸、東の台、北西の丘']],   // 加わった知らせのあとの語り
    },
    enemies: [
      { k: 'wolf', x: 5, y: 2, wake: 3 }, { k: 'wolf', x: 6, y: 1, wake: 3 }, { k: 'wolf', x: 6, y: 3, wake: 3 },
      { k: 'snowgob', x: 9, y: 1, wake: 3, grp: 2 }, { k: 'snowgob', x: 11, y: 1, wake: 3, grp: 2 },
    ],
    objective: { k: 'runes', need: 3, flags: ['c1', 'c2', 'c3'], doneLabel: '里に風が戻った！',
      doneSay: [['narr', '三つめの石が鳴った。里の風車が、ごとん、と回りだす'], ['nagi', '回った…！ ……でも、峠の上の風は、まだ止まったままや']] },
    runeName: '風鳴り石',
    runeSay: { 1: [['narr', '風鳴り石が、ひゅうと鳴った。里の風車の羽根が、少しだけ動く（{n}／3）']], 2: [['narr', '風鳴り石が、ひゅうと鳴った。里の風車の羽根が、少しだけ動く（{n}／3）']] },
    goalText: (st, o) => o.done ? '三つの風鳴り石が鳴った！' : st.units.some(u => u.meet) ? '道の先の子に、声をかける（風鳴り石 ' + o.n + ' / 3）' : '風鳴り石を三つとも鳴らす（' + o.n + ' / 3）　ナギが同行している',
    // 入口：初めては、道の先にナギが立っている（出会いの会話は meet.say）。出会ったあとの受けなおしは、はじめから一緒（v0.3.2）
    enterSay: [
      ['narr', '風守りの里。止まった風車へ続く道に、大きなうちわを抱えた子が立っている', { ifMeet: true }],
      ['riko', 'あの子が、ヒバさんの孫のナギかな？ 声をかけてみよう', { ifMeet: true }],
      ['nagi', 'また来てくれたんやね。…ついてくるんは勝手やけど', { ifMeet: false }],
      ['narr', '風車は止まったまま。石は三つ。西の岸、東の台、北西の丘', { ifMeet: false }],
    ],
    trig: [
      { id: 'westv', r: [3, 5, 5, 9], flagNot: 'c1', say: [['nagi', '石はあの岸や。…うちのうちわ、人も物も2升先へ運べる。けど、うち自身は運べへん'], ['riko', 'じゃあ、ぼくを運んでよ。向こうで何か考える！']] },
      { id: 'west', r: [0, 5, 1, 9], who: 'riko', say: [['riko', 'わっ、飛んだ…！ ふわっとして、こわくないね'], ['riko', 'こっちに輪はない…。あ、そっちの岸に鉄の輪！ 縄をかけて戻れば、道になるよ']] },
      { id: 'rope', link: [0, 5, 1, 9], say: [['nagi', '……借りは返すわ']] },
      { id: 'rock', r: [9, 4, 11, 7], flagNot: 'c2', say: [['nagi', '岩の上に重さの床。あそこに何かのせたら、橋が下りるんや'], ['gard', '2段上か。押しても上がらんぞ'], ['nagi', '上げるんは、うちの仕事や']] },
    ],
    fightSay: {
      1: [['nagi', '雪狼や！ あいつら、段なんか気にせんと、のぼってくる'], ['riko', '赤い線が、段をこえてる…！'], ['nagi', '上がってきたら、うちが谷へ飛ばしたる']],
      2: [['riko', '雪小鬼！ 橋のたもとに二匹']],
    },
    waftSay: [['nagi', 'どうや！'], ['tobi', 'ひええ、やっぱり飛ばされたくないっす']],
    hints: [
      { show: (st) => st.units.some(u => u.meet), mark: [7, 9], text: 'あの子が、ヒバさんの孫のナギかな？ となりへ行って、声をかけてみよう' },
      { flag: 'c1', need: 'waft', show: (st) => !rikoWest(st) && !ropeWest(st), mark: [3, 7], text: '西の岸へは歩いて行けへん。だれかを運んだら、何かできるかもしれん' },
      { flag: 'c1', need: 'rope', show: (st) => rikoWest(st) && !ropeWest(st), mark: 'an', text: '東の岸の鉄の輪に、こっちから鉤縄をかけるよ' },
      { flag: 'c1', need: 'waft', show: (st) => ropeWest(st), mark: 'chA', text: '縄を渡って、石のとなりへ行く' },
      // 大うちわを持っていると、3升では床を越える。2升に切りかえる（v0.3.3。05 2.1）
      { flag: 'c2', need: 'waft', show: (st) => !!st.up.fan && !(st.objs.find(o => o.id === 'br2') || {}).down, o: 'c1', mark: 'c1', text: '木箱を、岩の上の重さの床へ。大うちわやと飛びすぎるから、札の上のボタンで2升にして、南からあおぐ', wrong: '木箱を、岩の2升手前へ戻して（Z で戻せる）。2升にしてから、あおぐんよ' },
      { flag: 'c2', need: 'waft', show: (st) => !(st.objs.find(o => o.id === 'br2') || {}).down, o: 'c1', mark: 'c1', text: '木箱を、岩の上の重さの床へ。うちが南から、あおぐ', wrong: '木箱を、岩の2升手前へ戻して（Z で戻せる）' },
      { flag: 'c2', need: 'waft', mark: 'chB', text: 'はね橋を渡って、石のとなりから、あおぐんよ' },
      { flag: 'c3', need: 'waft', show: (st) => !st.flags.won1, mark: [7, 4], text: '丘へは、東の坂から上がるんよ' },
      { flag: 'c3', need: 'waft', mark: 'chC', text: '丘へは、東の坂から上がるんよ' },
    ],
    combatHint: [['nagi', '狼は軽い。2升先が谷なら、うちが落とせる'], ['gard', '狼は段をのぼってくる。背中を谷に向けて立つな'], ['sena', '凍らせてから落とすと、砕けやすくなります'], ['riko', '群れると、かみつく力が上がるみたい。ばらけさせよう']],
    bg: { top: '#3a4a6c', mid: '#6a7898', bot: '#1c2434', ridge: '#2e3c56', sky: true, snow: true },
    music: 'village',
  });

  // ======================================================================
  // 依頼9　氷の湖の漁師小屋（救助・v0.4。湖のすき間に物を沈めて道をつくる）
  // すき間：①(3,8) ②(3,6)＝流れの速い水 ③(7,8) ④(10,6) ⑤(10,4)＝流れの速い水（REVIEW_v0.3 の D7）
  // ======================================================================
  const m9Gap = (st, x, y) => { const t = st.t[y * st.W + x]; return t === 'w' || t === 'r'; };
  const m9Fast = (st, x, y) => st.t[y * st.W + x] === 'r';
  // 物が足りなくなったか（残ったすき間 ＞ 動かせる木箱・雪玉＋凍らせられる水）
  const m9Short = (st) => {
    const gaps = [[3, 8], [3, 6], [7, 8], [10, 6], [10, 4]].filter(([x, y]) => m9Gap(st, x, y));
    if (!gaps.length) return false;
    const sena = st.units.some(u => u.team === 'h' && u.k === 'sena' && !u.ko);
    const freezable = sena ? gaps.filter(([x, y]) => !m9Fast(st, x, y)).length : 0;
    const need = gaps.length - freezable;
    const have = st.objs.filter(o => !o.gone && (o.k === 'crate' || o.k === 'snowball')).length;
    return need > have;
  };
  const m9Mover = [{ need: 'push', text: '木箱を、島へ向かう氷の列へ押す' }, { need: 'waft', text: '木箱を氷の上へ、あおぐ。すべっていくで' }, { need: 'blast', text: '木箱の南で発破っす' }];
  add({
    id: 'm9', name: '氷の湖の漁師小屋', area: '北の峠・鏡の湖',
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
    W: 15, H: 13,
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
      'wwggwwwwwwriiff',
      'wwggwwwwwwiwwff',
      'wwwrwwwggiwiiff',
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
      { id: 'chCharm', k: 'chest', x: 10, y: 2, item: 'scarf', say: [['riko', 'あったかそうな襟巻だ。…雪の中でも、足が軽くなりそう'], ['narr', 'お守り「毛皮の襟巻」：持たせた人は、深い雪でも歩数がかさまない（「だれと行く？」で持たせる）']] },
      { k: 'wagon', x: 12, y: 12 },
      { k: 'deco', sub: 'house', x: 2, y: 5, h: 2 }, { k: 'deco', sub: 'snowtree', x: 0, y: 12, h: 3 },
    ],
    npcs: [
      { id: 'fa', k: 'fisher', name: '漁師ゴヘイ', x: 3, y: 4, face: 1,
        foundSay: [['self', '……助かった。せがれが、向こうの島に']], safeSay: [['self', '氷が、道になっとる…']] },
      { id: 'fb', k: 'mitsu', name: '漁師の子ミツ', x: 11, y: 2, face: 1,
        foundSay: [['self', 'あ、ギルドの人？ 父ちゃんは？']], safeSay: [['self', '父ちゃん！']] },
    ],
    start: [[9, 12, 3], [10, 12, 3], [9, 11, 3]],
    enemies: [
      { k: 'wisp', x: 5, y: 7, wake: 3 }, { k: 'wisp', x: 11, y: 8, wake: 3 }, { k: 'wisp', x: 6, y: 3, wake: 3 },
      { k: 'slime', x: 10, y: 3, wake: 2, grp: 2 }, { k: 'slime', x: 11, y: 3, wake: 2, grp: 2 },
      // v0.10：まんなかの小島にも一体（組3）。まわりは水と氷。押す・あおぐ・発破で沈められる。凍らせた氷のかたまりは、飛び石の材料にもなる
      { k: 'slime', x: 8, y: 6, wake: 2, grp: 3 },
    ],
    objective: { k: 'rescue', to: [[11, 12], [11, 11], [12, 11], [10, 11], [11, 10], [12, 10], [13, 11]] },
    goalText: (st, o) => o.done ? '二人とも岸へ帰った！' : '小島の二人を、荷馬車まで送りとどける（' + o.n + ' / 2人）',
    enterSay: [
      ['riko', '湖が、割れた鏡みたいだ…。おーい、ゴヘイさーん！'],
      ['narr', '西の小島と、北東の小島。小屋のかげで、だれかが手を振っている'],
    ],
    trig: [
      { id: 'shore', r: [0, 10, 8, 12], say: [['gard', '氷、水、氷、水…。木箱を押せば、氷をすべって、次の水で沈む', { ifNotReach: [3, 5] }], ['riko', '氷の上って、物がすべるんだよね。…木箱、使えないかな', { ifNoHero: 'gard' }]] },   // v0.6（U-4）：漁師小屋の島へ、もう行けるなら出さない
      { id: 'bank', r: [13, 2, 14, 9], say: [['riko', '雪玉だ。ここから転がしたら、あの氷の列を…', { ifNotReach: [3, 5] }]] },
    ],
    sinkSay: [['riko', 'はまった！ 飛び石だ']],
    iceRunSay: [['riko', 'セナの氷の上を、ずうっとすべっていった…！']],
    stoneSay: [['riko', '飛び石の上で止まった。ここからもう一回、だね']],
    // 流れの速い水を、はじめて指したとき（画面の main.js。一度だけ）
    fastSay: [['sena', 'ここは流れがあって、凍りません。…物を沈めるしか、なさそうです'], ['riko', 'ここだけ、水が動いてる。氷の割れ目から、流れが出てるんだ', { ifNoHero: 'sena' }]],
    fightSay: {
      1: [['riko', '水の中に、何かいる！'], ['sena', '水霊です。水の中しか動けません。…いる升ごと凍らせれば'], ['riko', '矢は効くよ。岸から離れれば、追ってこられない', { ifNoHero: 'sena' }]],
      2: [['fb', 'わー、来た！ そこのぶよぶよ、ずっと小屋の前にいるんだよ！'], ['sena', '粘体は、凍らせると氷のかたまりになります'], ['riko', '粘体に、矢はほとんど効かないんだった。島の外へ落とそう', { ifNoHero: 'sena' }]],
      3: [['riko', '小島にも、ぶよぶよ！'], ['gard|nagi|tobi|sena', { gard: 'まわりは水だ。押せば沈む', nagi: 'まわりは水や。うちが、あおいで沈めたる', tobi: '小島の上っす。吹っ飛ばせば、水の中っす', sena: '凍らせれば、氷のかたまり。…飛び石にも使えそうです' }]],
    },
    winSay: { 2: [['fb', 'すごい！ …あ、父ちゃんは？']] },
    hints: [
      { show: m9Short, text: '木箱が足りない…。Z で戻すか、メニューの「はじめからやり直す」だね', mark: null },
      // ①（島Aへの最初の水）。その編成の手で
      { safe: 'fa', show: (st) => m9Gap(st, 3, 8), need: 'push', mark: 'c1', text: '木箱を、島へ向かう氷の列へ押す',
        alt: [{ need: 'waft', mark: 'c1', text: '木箱を氷の上へ、あおぐ。すべっていくで' }, { need: 'blast', mark: [3, 12], text: '木箱の南で発破っす' }, { need: 'freeze', mark: [3, 8], text: '水の升を凍らせます' }],
        also: [{ need: 'freeze', text: '手前の水なら、わたしが凍らせます' }] },
      // ②（島のすぐ手前。流れがあって凍らない）
      { safe: 'fa', show: (st) => m9Fast(st, 3, 6), mark: [3, 6], text: '島までの水が、あと一つ',
        also: [{ need: 'freeze', text: 'そこは凍りません。木箱を、氷の上へ' }].concat(m9Mover) },
      // ③（小島へ）
      { safe: 'fb', show: (st) => m9Gap(st, 7, 8), need: 'push', mark: 'c3', text: '木箱を、小島へ向かう氷の列へ押す',
        alt: [{ need: 'waft', mark: 'c3', text: '木箱を氷の上へ、あおぐ。小島へ向かう列や' }, { need: 'blast', mark: [7, 12], text: '木箱の南で発破っす。小島へ向かう列っす' }, { need: 'freeze', mark: [7, 8], text: '小島の手前の水を、凍らせます' }],
        also: [{ need: 'freeze', text: '小島の手前の水なら、凍らせられます' }] },
      // ④⑤（島Bへ。東の土手の雪玉）
      { safe: 'fb', show: (st) => m9Gap(st, 10, 6), mark: 'sb2', text: '東の土手の雪玉が、あの氷の列を転がりそう',
        also: [{ need: 'freeze', text: '小島の東の水は、凍らせられます' }] },
      { safe: 'fb', show: (st) => m9Fast(st, 10, 4), mark: 'sb1', text: '東の土手の雪玉が、あの氷の列を転がりそう',
        also: [{ need: 'freeze', text: '島の手前は流れがあって、凍りません。土手の上の雪玉を' }] },
    ],
    // v0.5：リコの一行を、実際の届く範囲に合わせて直した（岸の奥まで3升で届く。東の土手は水より2段高いので、高所の矢で傷3＝一矢。VERIFICATION_v0.4 の6章）
    combatHint: [['sena', '水霊は、いる升を凍らせれば閉じこめられます'], ['riko', '水霊は水から出られないけど、水のふちから3升までは届くよ。東の高い土手から射れば、一矢で倒せる'], ['tobi', '戦いの最中に木箱を吹っ飛ばすと、道のぶんが減るっす。気をつけるっす']],
    bg: { top: '#33445f', mid: '#5c6f90', bot: '#1a2232', ridge: '#2c3a54', sky: true, snow: true },
    music: 'snow',
  });

  // ======================================================================
  // 依頼10　雪の坂の迎え撃ち（退治・三つの波。坂の上から雪玉と大岩を転がす。v0.4）
  // 坂の上の三段（y=5〜7）は、幅1の谷すじが五本（x=2,5,7,9,12）。どの谷すじの真上にも、転がす物がある
  // ======================================================================
  add({
    id: 'm10', name: '雪の坂の迎え撃ち', area: '北の峠・関所の坂', W: 15, H: 15, startFight: 1,
    rev: 3,   // v0.10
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
      'xnnnnnndddnnnnx'.slice(0, 15),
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
      { k: 'deco', sub: 'house', x: 7, y: 1, h: 3 },
    ],
    start: [[7, 2, 1], [6, 2, 1], [8, 2, 1]],
    enemies: [
      { k: 'snowgob', x: 2, y: 13, wake: 99 }, { k: 'snowgob', x: 6, y: 13, wake: 99 }, { k: 'snowgob', x: 8, y: 12, wake: 99 }, { k: 'snowgob', x: 12, y: 13, wake: 99 },
    ],
    waves: [
      { turn: 3, text: '第二波！', units: [{ k: 'wolf', x: 2, y: 14 }, { k: 'wolf', x: 7, y: 14 }, { k: 'wolf', x: 12, y: 14 }, { k: 'snowgob', x: 5, y: 13 }, { k: 'snowgob', x: 9, y: 13 }],
        say: [['riko', '雪狼だ、速い！'], ['nagi', '上がりきる前に、やらんと']] },
      { turn: 5, text: '最後の波！', units: [{ k: 'icegolem', x: 7, y: 14 }, { k: 'snowgob', x: 1, y: 13 }, { k: 'snowgob', x: 3, y: 13 }, { k: 'snowgob', x: 11, y: 13 }, { k: 'snowgob', x: 13, y: 13 }, { k: 'archer', x: 6, y: 14 }, { k: 'archer', x: 8, y: 14 }],
        say: [['riko', 'でっかいのが来た…氷の岩人形！'], ['sena', 'あれは凍りません。もとから氷ですから'],
          ['gard|tobi|nagi', { gard: '大岩では止められる。育った雪玉をぶつけろ', tobi: '大岩じゃ止められるっす。育った雪玉をぶつけるっす！', nagi: '大きい雪玉やないと、効かへんよ' }]] },
    ],
    objective: { k: 'kill' },
    goalText: (st, o) => o.done ? '関所を守りきった！' : '坂をのぼってくる敵を、三つの波ともすべて倒す（のこり ' + o.left + '）',
    enterSay: [
      ['narr', '「来ました！ 坂の下に、明かりがいくつも…！」――関所の番頭ハンゾウ'],
      ['riko', '谷すじは五本。どれも、上に転がす物がある'],
      ['gard|tobi|nagi', { gard: '小さいうちに当てると、雪玉は止まるぞ。坂の中ほどより下にいるうちに放て', tobi: '小さいうちに当てると、雪玉は止まるっす。坂の中ほどより下にいるうちに放つっす', nagi: '小さいうちに当てたら、雪玉は止まってまう。坂の中ほどより下におるうちに放つんや' }],
    ],
    growSay: [['riko', '見て、雪玉が大きくなってる…！']],
    rollSay: [['riko', 'やったー！ まとめて！'], ['gard', '…見事な転がりっぷりだ']],
    stopSay: [['riko', 'あ、止められた。まだ小さかったんだ']],
    winSay: { 1: [['riko', '守りきった！'], ['narr', '坂の上で、関所の者たちが手を振っている']] },
    combatHint: [['riko', '赤い線を見て。みんな、ぼくらに近い谷すじへ集まってくるよ'], ['gard', '雪玉は、坂の中ほどから下の敵に当てろ。上のほうでは、まだ小さい'], ['tobi', '転がす物のうしろで発破っす'], ['nagi', '雪玉は、うちがあおいでも転がる'], ['riko', '上がってきた敵のとなりの雪玉は、もう間に合わない。別の列を使おう']],
    bg: { top: '#2c3858', mid: '#4e5c80', bot: '#161c2c', ridge: '#283450', sky: true, snow: true },
    music: 'snow',
  });

  // ======================================================================
  // 依頼11　風穴の氷室（遺跡調査：六つの装置のうち四つ。リコの装置が二つ、仲間ひとりにつき一つ。v0.4）
  // ======================================================================
  const m11Lit = (st) => !!st.flags.runesDone;
  add({
    id: 'm11', name: '風穴の氷室', area: '北の峠・風穴', W: 15, H: 15,
    rev: 2,   // v0.10：敵の数値・配置を刷新した。前の版の途中の盤面は、ギルドで受けなおす（campaign.js の revCheck）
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
      { id: 'chTab', k: 'chest', x: 7, y: 1, item: 'tablet2', say: [
        ['sena', '二枚目…！ 文字の形が、風見の石板と同じです'], ['riko', '読める？', { ifHero: 'sena' }],
        ['sena', '…「風の石が眠ると、番が目ざめる」。ここまでは同じ。つづきが…「石を眠らせる者あり。風を集め、持ち去る」'],
        ['gard', '持ち去る、だと？', { ifHero: 'sena' }], ['sena', '大亀は、原因ではなかったんです。だれかが、石を眠らせた'],
        ['riko', '二枚目の石板だ…！ 文字の形が、風見の石板と同じだ。持ち帰って、セナに読んでもらおう', { ifNoHero: 'sena' }]] },
      { id: 'chCoin', k: 'chest', x: 9, y: 2, coins: 70, say: [['riko', '古い銀貨だ。氷室の番人の、忘れ物かな']] },
      { id: 'tg', k: 'target', x: 11, y: 2, on: 'rune:r1', label: '的を射ぬいた。門の灯がひとつともった' },          // リコ：的（壁の高い所）
      { id: 'lv', k: 'lever', x: 13, y: 6, on: 'rune:r2', label: 'レバーを引いた。門の灯がひとつともった' },           // リコ：レバー（谷の向こう。引き鉤で引く）
      { id: 'cr', k: 'crystal', x: 0, y: 7, on: 'rune:r3', label: '水晶が凍りついて、門の灯がひとつともった' },        // セナ：霜の水晶
      { id: 'sl', k: 'crack', x: 2, y: 12, h: 2, rubble: false, on: 'rune:r4', label: '封印石を砕いた。門の灯がひとつともった' },  // トビ：封印石
      { id: 'cm', k: 'chime', x: 3, y: 4, on: 'rune:r5', label: '風鳴り石が鳴って、門の灯がひとつともった' },          // ナギ：風鳴り石（2段上の壇の上）
      { id: 'pl', k: 'plate', x: 8, y: 12, need: 'block', on: 'rune:r6', label: '石のブロックが重さの床にのって、門の灯がひとつともった' },   // ガルド（押す）／トビ（発破）：重さの床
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
      // v0.10：氷の床の粘体（はじめの組）。氷の上なので、押す・あおぐ・爆風で東の谷まですべる。凍らせた氷のかたまりは、ぶつける物になる
      { k: 'slime', x: 8, y: 6, wake: 4 }, { k: 'slime', x: 10, y: 8, wake: 4 },
      // v0.10：西の池の水霊（組2）。霜の水晶・壇へ近づくと起きる（風見の遺跡の池と同じ）
      { k: 'wisp', x: 1, y: 7, wake: 3, grp: 2 },
    ],
    objective: { k: 'runes', need: 4, flags: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'], on: 'open:gate', item: 'tablet2',
      doneSay: [['narr', '六つの灯のうち四つがともり、氷の門が音もなくひらいた']] },
    goalText: (st, o) => o.done ? '二枚目の石板を手に入れた！' : st.flags.runesDone ? '門がひらいた。奥の石板を手に入れる' : '六つの装置のうち四つを動かし、門をひらく（' + o.n + ' / 4）',
    enterSay: [
      ['sena', 'ここが風穴…。風が止まっているのに、奥は凍ったままです'],
      ['riko', '門の灯は六つ。ぼくの的と、レバーと…あとは、みんなのだね'],
    ],
    fightSay: { 1: [['riko', '氷でできた岩人形だ！'], ['sena', '…凍りません。もとから氷です'],
      ['gard|tobi|nagi', { gard: '広間のまんなかは氷の床だ。その先は谷。…分かるな？', tobi: '氷の上なら、爆風で谷まですべるっす！', nagi: '動かせへんのやったら、上から物をぶつけたる' }],
      ['riko', '氷の床に、粘体も二匹。あれは矢じゃだめだ'], ['sena', '粘体なら、凍ります。氷のかたまりにして、ぶつける物に']],
      2: [['riko', '池の中に、水霊！'], ['sena', '水霊は、いる升ごと凍らせます'], ['riko', '矢は効くよ。池から離れれば、追ってこられない', { ifNoHero: 'sena' }]] },
    winSay: { 1: [['riko', 'さあ、灯をともそう。四つでいいんだよね']] },
    koSay: { 'icegolem:void': [['riko', 'すべっていった…！']] },
    hints: [
      { flag: 'r1', show: (st) => !m11Lit(st), need: 'shoot', mark: 'tg', text: '北の壁の高い所に的。ぼくが射れば、灯がともるかも' },
      { flag: 'r2', show: (st) => !m11Lit(st), need: 'pull', mark: 'lv', text: '谷の向こうの棚にレバー。引き鉤なら、谷ごしに引けるよ（まっすぐ並ぶ升から）' },
      { flag: 'r3', show: (st) => !m11Lit(st), need: 'freeze', mark: 'cr', text: '西の水の向こうに、霜の水晶。わたしが凍らせます' },
      { flag: 'r4', show: (st) => !m11Lit(st), need: 'blast', mark: 'sl', text: '手前左の封印石。おいらの発破で砕けるっす' },
      { flag: 'r5', show: (st) => !m11Lit(st), done: [4, 5], need: 'waft', o: 'c1', mark: 'c1', text: '壇の上へは、木箱を足場にせなあかん。木箱を、壇のすぐ下へ', wrong: '木箱を、壇のすぐ下（壇のとなりの升）へ。うまくいかんかったら Z で戻せる' },
      { flag: 'r5', show: (st) => !m11Lit(st), need: 'waft', mark: 'cm', text: '壇にのぼって、石のとなりから、あおぐんよ' },
      // 東の坂 (11,10) の上で氷の岩人形が倒れると、残った氷のかたまりが坂をふさぐ（v0.4 の検証で分かった。引き鉤で引けば、段の足場になる）
      { flag: 'r6', show: (st) => !m11Lit(st) && !!st.units.find(u => u.k === 'gard' && !u.ko) && st.objs.some(o => !o.gone && o.x === 11 && o.y === 10 && o.k === 'iceblock'), need: 'pull', mark: [11, 10], text: '東の坂に、氷のかたまりがのっている。引き鉤で北へ引けば、どけられるよ' },
      { flag: 'r6', show: (st) => !m11Lit(st), need: 'push', mark: 'bk', text: '段の上の石のブロックを、西へ押し落とせ。下の重さの床だ（段へは東の坂から）' },
      { flag: 'r6', show: (st) => !m11Lit(st), need: 'blast', mark: [10, 12], text: 'ブロックの東（段の上）で発破っす。下の重さの床へ落ちるっす' },
      { show: (st) => !m11Lit(st), mark: [7, 3], text: '四つ灯れば、門がひらくはず。動かせる装置を探そう' },
      { item: 'tablet2', mark: 'chTab', text: '門がひらいた。奥の石板を取りに行こう' },
    ],
    combatHint: [['gard', '氷の人形が谷のとなりへ来たら、わしが押し落とす。おとりは任せろ'], ['tobi', '氷の床の上の敵は、西で発破すれば東の谷まですべるっす'], ['sena', '氷のかたまりを作ります。ナギさん、あれを当ててください'], ['nagi', '木箱も、つららも、上から当てたら効くで'], ['riko', 'つららの下へさそえば、ぼくが落とすよ'], ['riko', '氷の床の粘体は、押せば谷まですべるよ。矢は、ほとんど効かない'], ['gard', '氷の人形の一撃は、いちだんと重い。となりで手番を終えるな']],
    bg: { top: '#1c2a40', mid: '#2c3e5c', bot: '#0e1420', ridge: '#182436' },
    music: 'cave',
  });

  // ======================================================================
  // 依頼12　灰色の狼の足あと（護衛・v0.5。見つけたけが人が、戦いの中を荷馬車まで歩く。帰り道の近道は先につくれる）
  // 三段（上 y=1〜2 高さ7／中 y=3〜6 高さ4／下 y=7〜11 高さ1）。歩いて行き来できるのは西の坂だけ。
  // 近道：A（上→中）＝木箱 cA を (11,3)・滝 fA・ひび岩 ckA、B（中→下）＝木箱 cB を (11,7)・滝 fB・ひび岩 ckB
  // ======================================================================
  const m12Found = (st) => st.units.some(u => u.id === 'rou' && u.found);
  // 近道が一つでもひらいているか（sim.js の shortcutOpen と同じ見かた。data.js だけで判定できるように写した）
  const m12Open = (st) => (st.shortcuts || []).some(sc => st.objs.some(o => !o.gone && o.x === sc.box[0] && o.y === sc.box[1] && ['crate', 'block', 'iceblock', 'beam', 'rubble'].includes(o.k))
    || st.objs.some(o => o.id === sc.fall && o.frozen) || st.objs.some(o => o.id === sc.crack && o.gone));
  add({
    id: 'm12', name: '灰色の狼の足あと', area: '北の峠・三段の岩場', W: 15, H: 13,
    rev: 4,   // v0.10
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
      { id: 'fA', k: 'fall', x: 10, y: 2, bx: 10, by: 3, label: '滝が凍って、上の段と中の段をつなぐ氷の段になった' },
      { id: 'ckA', k: 'crack', x: 9, y: 3, h: 3, rh: 2 },              // がれきは2段ぶん（7→6→4）
      { id: 'cA', k: 'crate', x: 11, y: 5 },                           // (11,3) へ運ぶと下り段になる
      { id: 'fB', k: 'fall', x: 10, y: 6, bx: 10, by: 7, label: '滝が凍って、中の段と下の段をつなぐ氷の段になった' },
      { id: 'ckB', k: 'crack', x: 9, y: 7, h: 2 },
      { id: 'cB', k: 'crate', x: 11, y: 9 },                           // (11,7) へ
      { id: 'bd', k: 'boulder', x: 13, y: 4 },                         // 中の段の道（y=4）を西へ転がる
      { id: 'sb', k: 'snowball', x: 8, y: 2 },                         // 上の段（y=2）を西へ転がる
      { id: 'chCoin', k: 'chest', x: 1, y: 1, coins: 80, say: [['riko', '古い銀貨だ。…だれかの野営のあとかな']] },
      { k: 'wagon', x: 13, y: 10 },
    ],
    npcs: [
      // v0.6（S1）：体力 6 → 8（二度かまれても残り、三度めの前に手を打てる。08 4.2 の幅 5〜8）
      { id: 'rou', k: 'rou', name: 'ロウ', x: 12, y: 1, face: 2, escort: true, hp: 8 },
      { id: 'kinu', k: 'kinu', name: 'キヌ', x: 13, y: 1, face: 2, escort: true, hp: 8, hurtSay: [['self', 'きゃっ…！']] },
    ],
    start: [[10, 10, 3], [9, 10, 3], [10, 11, 3]],
    enemies: [
      { k: 'wolf', x: 3, y: 5, wake: 3 }, { k: 'wolf', x: 4, y: 4, wake: 3 },
      // 組2「追っ手」（hide）：けが人を見つけるまで地図に出さない。升には、ねぐらの印だけ（05 4.8 の3）
      // v0.6（S1）：ねぐらを下の段のまんなかへ寄せた（近道 B のふもとまで一手番。B が閉じていれば、西の坂へ回って二手番おくれる）。
      //   v0.5 まで：雪狼 (5,9)(6,10)(3,8)(1,10)(2,9)・氷の岩人形 (5,11)
      { k: 'wolf', x: 6, y: 8, wake: 0, grp: 2, hide: true }, { k: 'wolf', x: 7, y: 10, wake: 0, grp: 2, hide: true }, { k: 'wolf', x: 8, y: 9, wake: 0, grp: 2, hide: true },
      { k: 'wolf', x: 5, y: 10, wake: 0, grp: 2, hide: true },
      { k: 'icegolem', x: 6, y: 11, wake: 0, grp: 2, hide: true },
    ],
    // v0.6（S1）：遠ぼえで起きる二つの群れ。grp：合図の戦い（組2）の中でだけ数え、その戦いの手番で出る（見張りとの戦いでは出ない）。
    //   den：地図のはじめから、出る升にねぐらの印（立てる・ふさがない。指すと、何番めの遠ぼえで起きるかが出る）。05 4.8 の5
    waves: [
      { turn: 3, grp: 2, den: true, denText: '一度めの遠ぼえ（合図の戦いの第3手番）', units: [{ k: 'wolf', x: 0, y: 5 }, { k: 'wolf', x: 1, y: 6 }, { k: 'wolf', x: 1, y: 4 }],
        say: [['narr', '西の坂の上で、遠ぼえ'], ['riko', '西からも来た！']] },
      { turn: 5, grp: 2, den: true, denText: '二度めの遠ぼえ（合図の戦いの第5手番）', units: [{ k: 'wolf', x: 8, y: 10 }, { k: 'wolf', x: 8, y: 11 }, { k: 'wolf', x: 12, y: 8 }],
        say: [['narr', '荷馬車のそばのねぐらが、動いた'], ['gard', '帰り道をふさぐ気か'], ['riko', '帰り道に、狼が！', { ifNoHero: 'gard' }]] },
    ],
    objective: { k: 'escort', to: [[12, 9], [13, 9], [14, 9], [14, 10], [12, 11], [13, 11], [14, 11], [12, 10]],
      discovery: { grp: 2, say: [
        ['rou', '…遅いぞ、ガルド', { ifHero: 'gard' }], ['rou', '…風見鶏の者か。遅いぞ', { ifNoHero: 'gard' }],
        ['gard', '口のへらんやつだ。歩けるか'], ['rou', '腕をやられた。キヌは足だ。戦えん'], ['kinu', 'す、すみません…笛、聞こえましたか'],
        ['narr', '下の段のねぐらから、狼たちが一斉に起きあがった'],
        ['rou', '群れは三つだ。下のねぐら、西の坂の上、荷馬車のそば。遠ぼえのたびに、一つずつ起きてくる'],
      ] } },
    goalText: (st, o) => o.done ? '二人とも荷馬車に着いた！' : !o.found ? '岩場で、ロウとキヌを見つける' : 'ロウとキヌを、荷馬車まで送りとどける（' + o.n + ' / 2人）　倒れると失敗',
    looks: [[12, 1], [3, 9]],
    enterSay: [
      ['narr', '遠くで、細い笛の音。上の段の、東の岩かげから'],
      ['riko', '上まで3段…。歩いて上がれるのは、西の坂だけみたいだ'],
      ['gard', '帰りは、けが人を連れている。下見しながら行くぞ'],
      ['riko', '荷馬車のそばにも、ねぐらがある…。帰ってくるころに、ここが起きたら'],   // v0.6（S1）
    ],
    shortcuts: [{ id: 'A', box: [11, 3], fall: 'fA', crack: 'ckA' }, { id: 'B', box: [11, 7], fall: 'fB', crack: 'ckB' }],
    openSay: [['riko', 'これで、ここは下りられる'], ['gard', '…狼も、のぼれるということだ。覚えておけ']],
    climbSay: [['riko', '狼が、ぼくらのつくった段をのぼってくる！']],
    escortDoneSay: [['kinu', '着きました…！'], ['rou', '…恩に着る']],
    escortFleeText: '残った狼たちは、ねぐらへ引きあげていった（追ってこない）',
    rollSayN: 2,
    rollSay: [['rou', '…相変わらず、力まかせだな', { ifHero: 'gard', ifFound: 'rou' }], ['gard', 'ほめ言葉として聞いておく', { ifFound: 'rou' }]],
    trig: [
      { id: 'mats', r: [7, 7, 13, 10], say: [['sena', 'この滝…凍らせれば、上と下がつながります', { ifNotShort: 'B' }], ['tobi', 'このひび岩、砕けば段になるっす', { ifNotShort: 'B' }], ['riko', '木箱を、あの崖の途中へ置ければ…', { ifNotShort: 'B' }]] },   // v0.6（U-4）：近道 B が、もうひらいていたら出さない
      { id: 'dens', r: [0, 7, 7, 11], say: [['riko', '雪狼のねぐらだ…。いまは静かだけど、いくつもあるよ']] },
    ],
    fightSay: {
      1: [['riko', '見張りの狼だ！']],
      2: [['riko', '白い点線が、ロウさんたちの歩く道。赤い線が、狼の来る道だよ'], ['rou', 'ヤシャが、先へ行った。…話はあとだ']],
    },
    // 見張りを倒したあと（中の段の西。一度だけ。v0.6・S1）
    winSay: { 1: [['riko', '坂の上にも、ねぐら。まだ奥にいるんだ']] },
    hints: [
      // ①（見つけていない・まだ上の段にいない）
      { found: 'rou', show: (st) => !st.units.some(u => u.team === 'h' && !u.ko && u.y <= 2), mark: [12, 1], text: '笛の音は、上の段の東。西の坂を回って上がろう' },
      // ②（見つけていない・近道が一つもない）その編成で使える材料
      { found: 'rou', show: (st) => !m12Open(st), need: 'push', mark: 'cA', text: '帰りの段を、先に考えておけ。木箱・滝・ひび岩が、崖の途中にある',
        alt: [{ need: 'freeze', mark: 'fA', text: '帰りの段を、先に考えておきましょう。木箱・滝・ひび岩が、崖の途中にあります' },
          { need: 'blast', mark: 'ckA', text: '帰りの段を、先に考えとくっす。木箱・滝・ひび岩が、崖の途中にあるっす' },
          { need: 'waft', mark: 'cA', text: '帰りの段を、先に考えとこ。木箱・滝・ひび岩が、崖の途中にあるやろ' },
          { need: 'pull', mark: 'cA', text: '帰りの段を、先に考えておこう。木箱・滝・ひび岩が、崖の途中にあるよ' }] },
      { found: 'rou', mark: [12, 1], text: '笛の音は、上の段の東。西の坂を回って上がろう' },
      // ③（戦いが終わったあと・道がない）
      { safe: 'rou', show: m12Found, mark: 'cB', text: '狼はいなくなった。あとは、下りる段があれば…' },
      { safe: 'kinu', show: m12Found, mark: 'cB', text: '狼はいなくなった。あとは、下りる段があれば…' },
    ],
    combatHint: [['riko', '白い点線の先に、赤い線が来ていないか見て'], ['gard', '近道の段は一升ぶんだ。上に立てば、ふさげる'], ['riko', '木箱は、引き鉤で引けば、はずせるよ。狼がのぼれなくなる'],
      ['tobi', 'がれきは一手で道になるっす。ぎりぎりまで待つっす'], ['sena', '滝を凍らせるのは、お二人が着く手番に'], ['nagi', '段の上に来た狼は、うちが落とす'],
      // 熊の籠手を持っているときだけ（v0.5。連ね押しの見せ場。REVIEW_v0.3 の N3）
      ['gard', '狼が二匹、まっすぐ並んだら、熊の籠手でまとめて押せる。段のふちへ向けてな', { ifTool: 'gauntlet2' }],
      // v0.6（S1）
      ['rou', '遠ぼえは二度。手番の数は、右下に出ている', { ifFound: 'rou' }], ['nagi', '谷のふちに並んだ狼は、うちが落とす']],
    bg: { top: '#34405e', mid: '#5a6888', bot: '#1a2030', ridge: '#2a3650', sky: true, snow: true },
    music: 'snow',
  });

  // ======================================================================
  // 依頼13　氷瀑の上の巣（任意・高難度。v0.5。凍らない重い敵を、三つの段とふちの氷で落とす）
  // 上の段 y=1〜4（高さ7。南のふち y=4 の x=4〜8 は氷）／中の段 y=5〜9（高さ4。y=9 の x=4〜8 は氷）／下の段 y=10〜12（高さ1。y=12 の x=3〜9 は氷。その南は谷）
  // ======================================================================
  add({
    id: 'm13', name: '氷瀑の上の巣', area: '北の峠・氷瀑', W: 13, H: 14,
    rev: 4,   // v0.10
    stay: 'icegolem',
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
      'xffnnnnnnnffx',   // v0.6（S2）：東の階段の二升は石
      'xnnnnnnnnnnnx',
      'xnniiiiiiinnx',
      'x...........x',
    ],
    objs: [
      { id: 'bd', k: 'boulder', x: 6, y: 2 },                         // 列 x=6 を、三つの段をつらぬいて転がる
      { id: 'c1', k: 'crate', x: 5, y: 11 }, { id: 'c2', k: 'crate', x: 8, y: 11 },
      { id: 'c3', k: 'crate', x: 2, y: 7 }, { id: 'c4', k: 'crate', x: 9, y: 8 },
      { id: 'ic1', k: 'icicle', x: 6, y: 5 }, { id: 'ic2', k: 'icicle', x: 3, y: 5 }, { id: 'ic3', k: 'icicle', x: 9, y: 5 },
      { id: 'chCharm', k: 'chest', x: 11, y: 1, item: 'feather', say: [['riko', '白い羽…。持っていると、風を切って跳べそうだ'], ['narr', 'お守り「風切り羽」：移動+1、飛びおりられる段差 2→3（「だれと行く？」で持たせる）']] },
      { id: 'chCoin', k: 'chest', x: 1, y: 5, coins: 80, say: [['riko', '古い銀貨だ。…灰色の狼の、置きみやげかな']] },
      { k: 'wagon', x: 11, y: 12 },
    ],
    start: [[9, 12, 3], [8, 12, 3], [10, 11, 3]],
    enemies: [
      // v0.6（S2）：一つの巣。組はすべて 1（だれか一体が起きれば、全部が起きる。戦いは一つ）。v0.5 までは、上の段の五体が組2で別の戦いだった
      { k: 'wolf', x: 5, y: 7, wake: 4 }, { k: 'wolf', x: 7, y: 8, wake: 4 }, { k: 'wolf', x: 3, y: 6, wake: 4 },
      { k: 'icegolem', x: 9, y: 7, wake: 4 }, { k: 'archer', x: 6, y: 4, wake: 6 },
      { k: 'icegolem', x: 4, y: 2, wake: 4 }, { k: 'icegolem', x: 8, y: 2, wake: 4 },
      { k: 'wolf', x: 6, y: 1, wake: 4 }, { k: 'wolf', x: 10, y: 2, wake: 4 }, { k: 'archer', x: 2, y: 1, wake: 4 },
      // v0.6（S2）で足した四体（10体 → 14体）
      { k: 'icegolem', x: 2, y: 8, wake: 4 },                        // 中の段の西。西の坂の上のそば
      { k: 'archer', x: 10, y: 4, wake: 6 },                         // 上の段の東のふち。東の階段を上がる冒険者を射おろす
      // v0.10：上の段の雪狼二匹 (3,2)(9,3) を、粘体二体に（14体のまま）。凍らない人形の巣で、セナが凍らせられる相手。氷のかたまりは、人形へぶつける物になる
      { k: 'slime', x: 3, y: 2, wake: 4 }, { k: 'slime', x: 9, y: 3, wake: 4 },
    ],
    objective: { k: 'kill' },
    goalText: (st, o) => o.done ? '氷瀑の岩棚を片づけた！' : '氷瀑の岩棚の敵を、すべて倒す（のこり ' + o.left + '）',
    enterSay: [
      ['riko', '凍った滝が、三段…。上のふちに射手がいる'],
      ['narr', '「段が三つ、ふちは氷だ」――ロウの声を思い出した'],
      ['riko', '坂は、西と東に二つ。…どっちからも下りてこられるね'],   // v0.6（S2）
    ],
    // v0.6（S2）：戦いは一つ（v0.5 の組2の行「奥に二体。狼も」は、戦いの始めにまとめた）
    fightSay: {
      1: [['riko', '巣が、ぜんぶ起きた！ 上の段にも、氷の人形と狼！'], ['gard', 'ふちの氷に乗せろ。そこからなら、落ちる'], ['riko', 'ふちへさそえば、落とせる…！', { ifNoHero: 'gard' }]],
    },
    // 岩人形が、はじめて谷のふちの列（下の段の y=12）へ来た（一度だけ。v0.6・S2）
    edgeSay: { k: 'icegolem', cells: [[3, 12], [4, 12], [5, 12], [6, 12], [7, 12], [8, 12], [9, 12], [1, 12], [2, 12], [10, 12], [11, 12]], say: [['gard', 'ふちへ来たな。そこなら、わしでも押せる']] },
    // 岩人形がはじめて段から落ちた（生きている）／三段落として谷へ（一度だけ）／すべて倒した
    fallSay: { icegolem: [['riko', '落ちた！ …まだ動いてる。下にも、ふちがあるよ']] },
    tripleSay: [['riko', '上から下まで、落っこちていった…！']],
    clearSay: [['riko', 'やった…！ ロウさんたちが手を出せなかった所、片づけたよ！']],
    hints: [
      // 東の坂 (11,6) の上で氷の岩人形が倒れると、残った氷のかたまりが坂をふさぐ（v0.5 の検証で分かった。m11 と同じ手：引き鉤で引けば、どけられる）
      // v0.6（S2）：東の坂が下の段までのびたので、(10,10)・(11,9)・(11,10) をふさいだときも同じ
      { show: (st) => st.objs.some(o => !o.gone && o.k === 'iceblock' && ((o.x === 11 && o.y >= 3 && o.y <= 6) || (o.x === 10 && o.y === 10) || (o.x === 11 && (o.y === 9 || o.y === 10)))), need: 'pull', mark: [11, 5], text: '東の坂に、氷のかたまりがのっている。引き鉤で引けば、どけられるよ（一度で足りなければ、もう一度）' },
      { show: (st) => !st.flags.won1, mark: [11, 10], text: '坂は、西と東に二つ。中の段へは、どちらからも上がれるよ' },
      { show: (st) => st.flags.won1 && !st.found.includes('chCharm'), mark: [11, 5], text: '上の段へは、中の段の東の坂から上がれるよ' },
    ],
    combatHint: [['gard', '人形がふちの列へ来るよう、わしらがふちの近くに立つ'], ['tobi', '人形の北で発破っす。氷に乗れば、ふちの外まで'], ['sena', 'つららの下へさそえば、リコさんが落とせます'], ['riko', '上の段の大岩、列 x=6 をずっと下まで転がるよ'],
      // v0.6（S2）
      ['gard', '下の段の南は谷だ。ふちの列へ来た人形は、籠手がなくても、わしが落とす'], ['nagi', '谷のふちへ寄ってきた狼は、うちがあおいで落とす。木箱は、人形の頭へ'], ['riko', '坂は二つ。片方の上に立てば、そっちは一体ずつしか来られないよ'], ['sena', '粘体なら、凍ります。氷のかたまりを、人形の頭へ'], ['riko', '粘体は、ふちの氷から落とせば一撃だよ']],
    bg: { top: '#24304c', mid: '#46587a', bot: '#121a28', ridge: '#1e2a40', sky: true, snow: true },
    music: 'snow',
  });

  // ======================================================================
  // 依頼14　雪喰い大猪（強敵討伐・第二章のしめくくり。v0.5。05 4.6）
  // 祠の広場（高さ3）。氷の柱 (5,3)(9,3)(5,11)(9,11)・風の石 (7,7)・風鳴り石 (2,2)(12,2)(7,10)・つらら (4,1)(7,1)(10,1)・
  // 西の棚（高さ5）の雪玉 (2,5)(2,9)・東のくぼ地（高さ1。ふちの手前 (10,6)(10,8) は氷）
  // ======================================================================
  add({
    id: 'm14', name: '雪喰い大猪', area: '北の峠・頂の風の祠', W: 15, H: 15, startFight: 1,
    rev: 3,   // v0.10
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
      { id: 'ws', k: 'statue', sub: 'windstone', x: 7, y: 7, h: 2 },  // 眠っている風の石（かたい。大猪は手前で止まるだけ）
      { id: 'cm1', k: 'chime', x: 2, y: 2, on: 'rune:w1' }, { id: 'cm2', k: 'chime', x: 12, y: 2, on: 'rune:w2' }, { id: 'cm3', k: 'chime', x: 7, y: 10, on: 'rune:w3' },
      { id: 'ic1', k: 'icicle', x: 4, y: 1 }, { id: 'ic2', k: 'icicle', x: 7, y: 1 }, { id: 'ic3', k: 'icicle', x: 10, y: 1 },
      { id: 'sb1', k: 'snowball', x: 2, y: 5 }, { id: 'sb2', k: 'snowball', x: 2, y: 9 },
      { id: 'c1', k: 'crate', x: 4, y: 12 }, { id: 'c2', k: 'crate', x: 10, y: 12 },
    ],
    start: [[7, 13, 3], [6, 13, 3], [8, 13, 3]],
    enemies: [
      { k: 'boar', x: 7, y: 3, boss: true, wake: 99, face: 1 },
    ],
    waves: [
      { turn: 4, text: '雪狼が来た！', units: [{ k: 'wolf', x: 1, y: 1 }, { k: 'wolf', x: 13, y: 1 }], say: [['riko', '取りまきだ！']] },
      { turn: 7, text: '雪小鬼が来た！', units: [{ k: 'snowgob', x: 1, y: 13 }, { k: 'snowgob', x: 13, y: 13 }] },
    ],
    objective: { k: 'boss' },
    goalText: (st, o) => o.done ? '雪喰い大猪を倒した！' : '雪喰い大猪を倒す（体力 ' + o.hp + '）　赤い帯は、次の突進の列',
    looks: [[7, 3]],
    enterSay: [
      ['narr', '祠は、雪にうもれていた。その前で、小山のような白い毛皮が、ゆっくりこちらを向く'],
      ['nagi', '…あいつが、峠の風を止めたんか'],
      ['riko', 'あれが、雪喰い大猪…', { ifNoHero: 'nagi' }],
      ['narr', '（ロウの声）「あいつは、かたい物にぶつかると、しばらく目を回す」'],   // v0.6（S4）：このとき、氷の柱を一度光らせる（introFlash）
    ],
    introFlash: { text: '（ロウの声）「あいつは、かたい物にぶつかると、しばらく目を回す」', k: 'icepillar', tip: 'boar' },
    // はじめてねらいを定めた（字幕は画面の aimCaption）／二度目のねらい（ロウの言葉）
    aimCaption: '大猪が、鼻息を荒くして、ねらいを定めた（次の手番、赤い帯の列を突進する）',
    aimSay: [['riko', '赤い帯…！ あいつ、まっすぐしか走れないんだ。帯の外へ出れば、当たらないよ']],
    aim2Say: [['narr', '（ロウの言葉を思い出した）「あいつは、弱ったやつから、ねらう」']],
    // 帯が氷の柱で止まっているのを、はじめて見た（画面で一度だけ）
    pillarSay: [['riko', '氷の柱にぶつかるって出てる…！ ぶつけたら、どうなるんだろ']],
    flipCaption: '大猪が目を回した！ 次の手番の終わりまで、毛皮がゆるんでいる',
    flipSay: [['gard|tobi|sena|nagi', { gard: 'いまだ、たたみかけろ！', tobi: 'いまっす！ たたみかけるっす！', sena: 'いまです、たたみかけましょう！', nagi: 'いまや、たたみかけるで！' }]],
    bossFallSay: [['riko', '落ちた！ 上から、ねらえるよ']],
    halfSay: [['narr', '大猪が、ひづめで雪をかいた。まだ、止まらない']],
    runeName: '風鳴り石',
    furRunes: { flags: ['w1', 'w2', 'w3'], say: [['narr', '風が、祠を吹きぬけた。大猪の毛皮から、霜がはがれて飛んでいく'], ['nagi', 'いまや！ もう、はじかれへん！']] },
    runeSay: { 1: [['narr', '風鳴り石が鳴った。祠の雪が、少し舞いあがる（1／3）']], 2: [['narr', '風鳴り石が鳴った。祠の雪が、少し舞いあがる（2／3）']] },
    winSay: { 1: [['riko', 'やった…！'], ['nagi', '……風。聞こえる？ 石が、鳴ってる']] },
    hints: [],
    combatHint: [['riko', '赤い帯が、突進の列。うすい帯は、次にねらう列だよ'], ['riko', 'ねらわれるのは、体力のいちばん低い仲間。その仲間の立つ場所で、列が決まるよ'], ['gard', '柱を背にして立て。突進の手番に、よけろ'],
      ['riko', '北の壁まで走らせたら、ぼくが上のつららを落とす'], ['sena', 'くぼ地の手前の氷の升を通る列なら、止まれずに落ちます'], ['tobi', '帯の上に、置き発破っす', { ifTool: 'setbomb' }], ['nagi', 'うちが石を鳴らす間、あいつを引きつけといて']],
    bg: { top: '#262a48', mid: '#464e72', bot: '#121426', ridge: '#20243e', sky: true, snow: true },
    music: 'boss',
  });

  // ======================================================================
  // ギルドの広間（拠点）
  // ======================================================================
  const HUB = {
    id: 'hub', name: '風見鶏ギルド', W: 12, H: 10,
    hmap: [
      '666666666666',
      '611111111111',
      '611111111111',
      '611111111111',
      '611111111111',
      '611111111111',
      '611111111111',
      '611111111111',
      '611111111111',
      '611111111111',
    ],
    tmap: [
      'xxxxxxxxxxxx',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
      'xppppppppppp',
    ],
    objs: [
      { id: 'board', k: 'deco', sub: 'board', x: 3, y: 1, h: 3 },
      { id: 'shelf', k: 'deco', sub: 'shelf', x: 6, y: 1, h: 3 },
      { id: 'counter1', k: 'deco', sub: 'counter', x: 9, y: 2, h: 1 },
      { id: 'counter2', k: 'deco', sub: 'counter', x: 10, y: 2, h: 1 },
      { id: 'hearth', k: 'deco', sub: 'hearth', x: 1, y: 4, h: 3 },
      { id: 'desk', k: 'deco', sub: 'desk', x: 2, y: 8, h: 1, dir: 2 }, // 引き出しをドーラ側に向け、長辺を西壁と平行に置く。
      { id: 'table1', k: 'deco', sub: 'table', x: 5, y: 5, h: 1 },
      { id: 'table2', k: 'deco', sub: 'table', x: 8, y: 7, h: 1 },
      { id: 'anvil', k: 'deco', sub: 'anvil', x: 10, y: 6, h: 1 },
      { id: 'banner', k: 'deco', sub: 'banner', x: 9, y: 1, h: 3 },
      { id: 'barrel', k: 'deco', sub: 'barrel', x: 11, y: 5, h: 1 },
    ],
    start: [[6, 8, 3]],
    bg: { top: '#1a1424', mid: '#221a2c', bot: '#0e0a14', ridge: '#140e1c', indoor: true },
  };

  // ギルドにいる人（出てくる条件つき）。pos は広間の升
  const PEOPLE = [
    { id: 'mimoza', k: 'mimoza', name: 'ミモザ', role: '受付', x: 9, y: 1, face: 1, when: () => true },
    { id: 'dora', k: 'dora', name: 'ドーラ', role: 'ギルドマスター', x: 1, y: 8, face: 0, when: () => true },
    { id: 'tonbo', k: 'tonbo', name: 'トンボ', role: '鍛冶屋', x: 11, y: 6, face: 2, when: () => true },
    { id: 'p_gard', k: 'gard', name: 'ガルド', x: 4, y: 5, face: 0, when: () => true, hero: 'gard' },
    // 風穴の氷室のあとは、机で二枚の石板を並べている（v0.4。07 5章）
    { id: 'p_sena', k: 'sena', name: 'セナ', x: 2, y: 3, face: 0, when: (p) => !p.done.m11, hero: 'sena' },
    { id: 'p_sena2', k: 'sena', name: 'セナ', x: 3, y: 8, face: 2, when: (p) => !!p.done.m11, hero: 'sena' },
    { id: 'p_tobi', k: 'tobi', name: 'トビ', x: 7, y: 7, face: 0, when: (p) => p.roster.includes('tobi'), hero: 'tobi' },
    { id: 'hans', k: 'hans', name: 'ハンス', role: '畑の人', x: 6, y: 5, face: 2, when: (p) => !!p.done.m1 },
    { id: 'kid', k: 'kid', name: 'ペック', role: '町の子', x: 4, y: 2, face: 3, when: (p) => !!p.done.m2 },
    { id: 'bolo', k: 'miner', name: 'ボロ', role: '鉱夫', x: 8, y: 8, face: 3, when: (p) => !!p.done.m3 },
    { id: 'dan', k: 'miner', name: 'ダン', role: '鉱夫', x: 9, y: 7, face: 2, when: (p) => !!p.done.m3 },
    { id: 'elder', k: 'elder', name: 'ヨシノ', role: '川辺の村の長', x: 7, y: 4, face: 1, when: (p) => !!p.done.m5 },
    // 第二章（v0.3）
    { id: 'turu', k: 'turu', name: 'ツル', role: '峠の茶屋のおかみ', x: 2, y: 5, face: 3, when: (p) => !!p.done.m7 },
    { id: 'p_nagi', k: 'nagi', name: 'ナギ', x: 10, y: 4, face: 2, when: (p) => p.roster.includes('nagi'), hero: 'nagi' },
    { id: 'hiba', k: 'hiba', name: 'ヒバ', role: '風守りの里の長', x: 3, y: 7, face: 2, when: (p) => !!p.done.m8 },
    // 第二章　峠の三つの依頼（v0.4。07 5章）
    { id: 'gohei', k: 'fisher', name: 'ゴヘイ', role: '鏡の湖の漁師', x: 10, y: 8, face: 2, when: (p) => !!p.done.m9 },
    { id: 'mitsu', k: 'mitsu', name: 'ミツ', role: '漁師の子', x: 11, y: 8, face: 2, when: (p) => !!p.done.m9 },
    { id: 'hanzo', k: 'hanzo', name: 'ハンゾウ', role: '関所の番頭', x: 7, y: 2, face: 1, when: (p) => !!p.done.m10 },
    { id: 'otane', k: 'otane', name: 'オタネ', role: '漁師の女房', x: 0, y: 0, face: 1, when: () => false },   // 帰還の場面で話すだけ（広間には来ない）
    // 第二章　灰色の狼（v0.5。07 5章）：ロウはドーラの机のそば、キヌはその近く
    { id: 'rou', k: 'rou', name: 'ロウ', role: '「灰色の狼」の頭', x: 1, y: 7, face: 0, when: (p) => !!p.done.m12 },
    { id: 'kinu', k: 'kinu', name: 'キヌ', role: '「灰色の狼」の若手', x: 2, y: 9, face: 3, when: (p) => !!p.done.m12 },
  ];

  // 会話（新しい順に条件を見る。first は一度だけの話）
  const TALK = {
    mimoza: [
      // 第二章　灰色の狼・頂の祠（v0.5）
      { when: (p) => p.chapter2Done, text: ['峠に風が戻ったって、町じゅうその話でもちきりよ', '残った依頼も、いつでも受けられるわ。第三章は…ふふ、もう少し待っててね'] },
      { when: (p) => p.done.m12, text: ['頂の祠の依頼、貼っておいたわ。ロウさんたちがやられた相手よ。…気をつけてね', '氷瀑のほうは、腕に覚えがあればでいいの'] },
      // 第二章　峠の三つの依頼（v0.4）
      { when: (p) => trioDone(p) >= 2, text: ['岩場のほうで、狼の遠ぼえと、人の笛の音がしたって知らせが来てるの', '残った峠の依頼も、いつでも受けられるわよ'] },
      { when: (p) => p.done.m8, text: ['峠から、依頼が三つも届いてるわ。湖、関所、風穴。どれから行く？', 'どれを先にするかで、トンボさんの鍛冶場に並ぶ道具も変わるみたい'] },
      { when: (p) => p.done.m7, text: ['ツルさんのお茶、飲んだ？ 峠を越えてきた人みんなが、ほっとする味なんだって'] },
      { when: (p) => p.chapterDone && !p.done.m7, text: ['北の峠のふもとの茶屋から、依頼が届いてるわ。雪の土地よ。あったかくしていってね'] },
      { when: (p) => p.chapterDone, text: ['ふふ、第一章おしまい…なんてね。リコくんの依頼帳は、まだまだ白紙のページがいっぱいよ'] },
      { when: (p) => p.done.m4 && p.done.m5 && !p.done.m6, text: ['大亀の件、ギルドじゅうの注目の的よ。気をつけてね'] },
      { when: (p) => p.roster.includes('tobi'), text: ['トビくんの登録、すませておいたわ。依頼板に新しいのが三つも！ だれと行くか、迷っちゃうわね'] },
      { when: (p) => p.done.m2, text: ['ほかの三人組は、みんな遠くの依頼に出てるの。北の峠へ行った「灰色の狼」組からは、まだ便りがないわ', '町の近くの依頼は、しばらくリコくんたちが頼りよ'] },
      { when: (p) => p.done.m1, text: ['依頼板、見た？ 依頼をこなすと、新しいのが届くのよ'] },
      { when: () => true, text: ['ようこそ、風見鶏ギルドへ！ …って、リコくんはもう知ってるか。依頼は、うしろの依頼板からね'] },
    ],
    dora: [
      { when: (p) => p.chapter2Done, text: ['峠の風が戻ったね。…ナギのうちわ、ずいぶん元気になったじゃないか', 'ヤシャの足あとは、霧の谷へ。あの子のことだ、また無茶をしてるよ'] },
      { when: (p) => p.done.m12, text: ['ロウが戻って、ギルドがにぎやかになったよ', '頂の祠の大猪…まっすぐ突っこんでくるそうだ。よく見て、行っといで'] },
      { when: (p) => p.done.m7, text: ['峠の茶屋のツルとは、古いなじみでね。あの人の茶で、何度も生きかえったもんさ', '灰色の狼も、あの茶屋を通ったはずだ。…峠の調べ、たのんだよ'] },
      // 第一章の結末のあと（v0.3 で第二章へつなぐ。v0.2 の「続きは、また明日だ」の翌日）
      { when: (p) => p.chapterDone, text: ['北の峠のむこうから、手紙が届いた。「風が止んだ谷が、ほかにもある」とな', '灰色の狼の頭はロウといってね。ガルドとあたしの、昔の仲間さ', '峠のふもとの茶屋から、依頼が来ているよ。峠の調べと、灰色の狼の行方。あんたたちに任せたよ'] },
      { when: (p) => p.rank >= 3, text: ['腕ききか。ガルド、あんたと組んでた頃を思いだすよ', '大亀の噂、聞いてるね。準備ができたら行っといで'] },
      { when: (p) => p.roster.includes('tobi'), text: ['トビは鉱山町の発破師だ。荒っぽく見えて、仕事は丁寧さ', '三人で行くのは変わらない。だれを連れていくかは、あんたが決めな'] },
      { when: (p) => p.rank >= 2, text: ['一人前の札、似合ってるじゃないか。依頼の格も上がるよ'] },
      { when: () => true, text: ['リコ、今日から正式な冒険者だね。三人一組がうちの決まりさ', 'ガルドとセナは、ちょうど手が空いてる。仲よくやりな'] },
    ],
    tonbo: [
      { when: () => true, text: ['よう、リコ。依頼でかせいだ銀貨で、仲間の道具を鍛えてやるぜ'] },
    ],
    gard: [
      { when: (p) => p.done.m12, text: ['ロウのやつ、腕をやられても口だけは達者だ', '…まあ、生きていてくれて、よかった'] },
      { when: (p) => p.up.gauntlet2, text: ['熊の籠手か。二つ並んだら、まとめて押せる', '…わしの若いころに、これがあればな'] },
      { when: (p) => p.chapterDone, text: ['いい依頼ばかりだった', '…ロウのやつ、便りもよこさんで。北の峠か'] },
      { when: (p) => p.roster.includes('nagi'), text: ['わしは飛ばせんのか。…そうか、重いか'] },
      { when: (p) => p.done.m6, text: ['大亀か。わしが若いころは、あんなのに出くわさなかったぞ'] },
      { when: (p) => p.up.gauntlet, text: ['この籠手なら、岩人形だろうが押しかえせる。トンボのやつ、いい仕事をする'] },
      { when: (p) => p.roster.includes('tobi'), text: ['トビの発破か。わしの「押す」と似ているようで、ちがう。一度に何もかも吹っ飛ばす'] },
      { when: (p) => p.done.m1, text: ['ドーラとは昔、組んでいた。あいつに「腰に気をつけな」と言われる歳になったわい'] },
      { when: () => true, text: ['わしはガルド。重いものを動かすのが仕事だ。よろしくな、リコ'] },
    ],
    sena: [
      // 風穴の氷室のあと：机で二枚の石板を並べて、読みあげる（07 5章）
      { when: (p) => p.done.m11, text: ['二枚の石板を並べると…「風の石が眠ると、番が目ざめる」', 'そして二枚目には「石を眠らせる者あり。風を集め、持ち去る」', '読めない所は、まだ半分あります。…だれが、何のために'] },
      { when: (p) => p.up.staff2, text: ['霜降りの杖なら、床を凍らせられます。段のふちまで氷の道を作れば、押した物はふちの外まで', '札の上のボタンで、水・敵／氷のかたまり／床を切りかえます'] },
      { when: (p) => p.chapterDone, text: ['石板には、まだ読めない文字がたくさん。…続きを、いっしょに読みに行きませんか'] },
      { when: (p) => p.done.m4, text: ['風見の石板…。この町の風見鶏も、昔の人の装置だったのかもしれません'] },
      { when: (p) => p.up.staff, text: ['氷晶の杖なら、乾いた床にも氷をつくれます。足場にも、壁にもなります'] },
      { when: (p) => p.roster.includes('tobi'), text: ['トビさんの爆風、計算してみたんです。上下左右に一マスずつ。…きれいな形です'] },
      { when: () => true, text: ['セナです。学院で、古い遺跡のことを調べています。…冒険は、まだ二回目です'] },
    ],
    tobi: [
      { when: (p) => p.up.setbomb, text: ['置き発破は、敵が来る升に先に置いとくっす。敵が動き終えたら、ドーン！', '赤い線を見て、どこへ来るか読むのがコツっす'] },
      { when: (p) => p.chapterDone, text: ['ギルドって、毎日がお祭りっすね！ 次の依頼も、呼んでくださいっす'] },
      { when: (p) => p.roster.includes('nagi'), text: ['ナギさんのうちわで飛ぶって、こわくないんすか…？ おいらは遠慮したいっす'] },
      { when: (p) => p.up.bigbomb, text: ['大玉の発破、二マスまで吹っ飛ぶっす。…自分で言うのもなんすけど、すごいっす'] },
      { when: () => true, text: ['トビっす！ 石切り場で助けてもらった恩、発破で返すっす', '…高いところは、ちょっとだけ苦手っす'] },
    ],
    turu: [
      { when: (p) => p.done.m8, text: ['ほら、あったかいの飲んでいきな', 'ナギちゃん、ギルドに入ったんだって？ あの子の風、きっと峠にも届くさ'] },
      { when: () => true, text: ['ほら、あったかいの飲んでいきな', '峠の上は、まだ風が止まったままだってさ。里の子が、ひとりでがんばってるらしいよ'] },
    ],
    nagi: [
      { when: (p) => p.up.fan, text: ['大うちわ、ええ風が出るわ。3升先までいけるんよ', '…トンボのおっちゃんに、礼言うといてな'] },
      { when: () => true, text: ['うちのうちわは、軽い物も、敵も、仲間も、2升先へ運べる。2段上へも、谷の向こうへも', 'でも、重いもんと、うち自身は運べへん。…せやから、借りができてしまうんや'] },
    ],
    hiba: [{ when: () => true, text: ['風は、呼ぶものじゃ。待つものではない', 'ナギを、よろしくお頼み申します'] }],
    // 第二章　灰色の狼（v0.5）。ロウの「弱ったやつから、ねらう」は、m14 の地図の中で語りとして思い出す言葉（m14 の9章）
    rou: [
      { when: (p) => p.chapter2Done, text: ['ヤシャは、霧の谷へ下りたんだろう', '…あいつが戻るまで、おれはここで腕を治す。ドーラの茶は、まずいがな'] },
      { when: () => true, text: ['峠の頂の祠に、でかい猪がいる。風の石を、雪で埋めてやがる', 'あいつは、弱ったやつから、ねらう。…覚えておけ'] },
    ],
    kinu: [{ when: () => true, text: ['笛の練習、してます。…いつか、お役に立てるように', 'ロウさんの腕も、だいぶよくなってきました'] }],
    // 第二章　峠の三つの依頼（v0.4）
    gohei: [{ when: () => true, text: ['干し魚、棚に置かせてもらった。…湖の氷は、まだ変な割れ方をしとる', '風が止んでから、湖の水の動きがおかしいんじゃ'] }],
    mitsu: [{ when: () => true, text: ['ねえねえ、氷の上をすべらせて道をつくったの、すごかった！', 'ぼくも大きくなったら、ギルドに入れる？'] }],
    hanzo: [{ when: () => true, text: ['通行手形を、お届けにあがりました。これで峠は、いつでもお通りになれます', '雪小鬼の群れ、あれほどの数は初めてでございました'] }],
    hans: [{ when: () => true, text: ['畑はすっかり元どおりさ。お礼に、いちばんでっかいかぼちゃを持ってきたよ。棚に飾ってくれ'] }],
    kid: [
      { when: (p) => p.roster.includes('tobi'), text: ['トビ兄ちゃんの発破、見たい！ ドーンってやつ！'] },
      { when: () => true, text: ['ぼくペック！ 大きくなったら、リコ兄ちゃんみたいな冒険者になるんだ'] },
    ],
    bolo: [{ when: () => true, text: ['あんたらがいなけりゃ、今ごろ岩の中だ。石切り場の連中みんなで、乾杯しに来たぜ'] }],
    dan: [{ when: () => true, text: ['トビのやつ、ギルドに入ったんだってな。あいつの発破は、町いちばんだ'] }],
    elder: [{ when: () => true, text: ['米倉を守ってくれて、ありがとう。村から、感謝の旗を持ってきました'] }],
  };

  // ---------- 依頼板 ----------
  // need: どの力があると進めやすいか（画面に出す事前情報）。say: 仲間のひとこと（だれと行くかの手がかり）
  const REQUESTS = [
    {
      id: 'm1', map: 'm1', title: '畑あらしの小鬼', kind: '退治', client: '畑のハンス', area: 'カザミの丘畑', stars: 1,
      type: 'A',   // 依頼の型（04 6.4）
      text: 'うちの段々畑に、小鬼が三匹居ついちまった。かぼちゃをかじるわ、柵をこわすわ…。追いはらってくれ！',
      goal: '段々畑の上の小鬼を3体たおす', reward: { coins: 80, merit: 1 }, trophy: 'pumpkin',
      features: ['高い段差', '谷', '池'], need: '押す・鉤縄・凍らせる、みんな出番あり',
      unlock: () => true, fixed: true,
      say: { gard: 'はじめての依頼か。肩の力をぬいていけ', sena: 'よろしくお願いします、リコさん', tobi: '木箱なら、発破でも動かせるっす！', nagi: '段の上へなら、うちがだれかを運べるんよ' },
    },
    {
      id: 'm2', map: 'm2', title: '見張り塔の角笛', kind: '宝物回収', client: '町の顔役', area: 'カザミ東の見張り塔', stars: 1,
      text: '東の古い見張り塔に、町の角笛が置き去りのままだ。骨の射手がうろついている。角笛を持ち帰ってほしい。',
      goal: '塔のてっぺんの角笛を手に入れる', reward: { coins: 120, merit: 1, item: 'rope2' }, trophy: 'flag',
      features: ['堀', '高い塔', '骨の射手'], need: '堀を渡る・塔をのぼる',
      unlock: (p) => !!p.done.m1, fixed: true,
      type: 'A',   // 自由編成（04 6.4）。v0.3.3：東の庭の鉄の輪で、凍らせる仲間がいなくても渡れる（長い鉤縄）
      say: { gard: '塔か。高い所の射手は手ごわいぞ', sena: '堀は、わたしが凍らせます', tobi: '塔の上の木箱なら、発破で落とせるっす', nagi: '堀は幅が2升…。向こうへ運ぶには、大きいうちわがほしいなあ' },
    },
    {
      id: 'm3', map: 'm3', title: '石切り場の落盤', kind: '救助・急ぎ', client: '石切り場の親方', area: 'カザミ北の石切り場', stars: 2,
      text: '【急ぎ】石切り場で落盤だ！ 鉱夫が二人と、発破師の若いのがひとり取り残された。だれか、たのむ！',
      goal: '取り残された3人を、荷馬車まで送りとどける', reward: { coins: 150, merit: 2 }, trophy: 'stone',
      features: ['ひび割れた岩', '岩棚', '凍る滝', '粘体（矢がのまれる）'], need: '見つけるだけでなく、帰り道をつくる',
      unlock: (p) => !!p.done.m2, fixed: true, noPick: ['tobi'],   // 受けなおしでも、トビは岩棚にいる側なので選べない
      type: 'C',   // 物語・同行：トビは岩棚にいる側（noPick）。v0.3.3：ガルド＋ナギも、大うちわなしで帰せる（06 3.4）
      say: { gard: '急ぐぞ。けが人は、縄では運べん。歩ける道をつくってやらねば', sena: '帰り道…。氷の段なら、歩いて下りられます', nagi: '台の上へなら、うちが運べる。…けど、けが人は運べへんよ' },
    },
    {
      id: 'm4', map: 'm4', title: '風見の遺跡', kind: '遺跡調査', client: '学院（セナの師）', area: '北の丘の古い遺跡', stars: 2,
      text: '北の丘の遺跡で、門の奥に「風見の石板」があるらしい。門は四つの装置でひらくと伝わる。調べてきてほしい。',
      goal: '四つの装置のうち三つを動かし、奥の石板を手に入れる', reward: { coins: 150, merit: 2 }, trophy: 'tablet',
      features: ['的', '霜の水晶', '重さの床', '封印石', '岩人形', '池の水霊'], need: '装置ごとに、合う力がちがう（三つでよい）',
      unlock: (p) => !!p.done.m3,
      // 力の条件（装置の数。04 6.2・6.4）：その組が動かせる、異なる装置が三つ。v0.3.3 の封印石のレバー（引き鉤）で、いまの仲間の六組はどれも届く
      type: 'B', cond: { k: 'devices', need: 3, text: '門の装置を三つ動かせる二人を',
        list: [{ name: '的', by: ['shoot'] }, { name: '霜の水晶', by: ['freeze'] }, { name: '重さの床', by: ['push', 'blast'] }, { name: '封印石', by: ['blast', 'pull'] }] },
      say: { gard: '重さの床なら、石を押して乗せてやれる', sena: '霜の水晶…。わたしなら、凍らせて灯をともせます', tobi: '封印石なら砕けるっす。石のブロックも吹っ飛ばせるっす', nagi: '石のブロックは重すぎて、うちには運べへん。軽い物があればええんやけど' },
    },
    {
      id: 'm5', map: 'm5', title: '川辺の村の米倉', kind: '防衛', client: '川辺の村の長ヨシノ', area: 'カザミ川の村', stars: 2,
      type: 'A',   // 依頼の型（04 6.4）
      text: '盗っ人小鬼の群れが、毎晩のように米倉をねらってきます。今夜が山。どうか米俵を守ってください。',
      goal: '三つの波をしのぎ、米俵を守る（ひと俵でも残れば成功）', reward: { coins: 150, merit: 2, perSack: 20 }, trophy: 'banner',
      features: ['橋', '飛び石', '流れの速い川', '渡り口の大岩'], need: '渡り口で止める・並んだ所へ大岩を転がす',
      unlock: (p) => !!p.done.m3,
      say: { gard: '橋の手前に大岩がある。並んだ所へ転がせば、まとめてだ', sena: '橋の出口で凍らせれば、通せんぼになります。うしろの小鬼は、橋を通れません', tobi: '大岩のうしろで発破すれば、橋をぬけて転がるっす！', nagi: '橋の上の小鬼なら、うちが川へ飛ばしたる' },   // v0.3：「うしろが橋の上に並びます」は、ほかの渡り口へ回る・その場で待つため、言いまわしを直した（設計の意図は同じ）
    },
    {
      id: 'm6', map: 'm6', title: '岩喰い大亀', kind: '強敵討伐・急ぎ', client: 'ギルドマスター・ドーラ', area: '風見の谷の円舞台', stars: 3,
      type: 'A',   // 依頼の型（04 6.4）
      text: '【急ぎ】風見の谷に、岩を喰う大亀があらわれた。谷の風が止まり、町の風見鶏も回らない。腕ききの三人で、止めてきな。',
      goal: '岩喰い大亀を倒す', reward: { coins: 200, merit: 3 }, trophy: 'shell', final: true,
      features: ['三段の円舞台', '中段の左右の大岩', '甲羅（ひっくり返すと効く）'], need: '大亀は、ねらった仲間のとなりで止まる。大岩の列へさそう・段から落とす',
      unlock: (p) => !!p.done.m4 && !!p.done.m5,
      say: { gard: '中段の端に大岩がある。あれの通り道で大亀を止めてくれ。わしが転がす', sena: '凍らせれば、押したときにすべります。ひっくり返っている間は、霜もお腹に通ります', tobi: '大岩のうしろで発破すれば、端から端まで転がるっす。大亀も、ふちなら爆風で落ちるっす', nagi: '大亀は重すぎて、うちのうちわでは動かへん。まわりの小鬼なら、まかしとき' },
    },
    // ---------- 第二章「北の峠の風」（v0.3） ----------
    {
      id: 'm7', map: 'm7', title: '峠の茶屋の荷', kind: '荷の回収', client: '峠の茶屋のツル', area: '北の峠・ふもとの茶屋道', stars: 2, chapter: 2,
      type: 'A',   // 依頼の型（04 6.4）
      text: '峠のふもとで茶屋をやってるツルだよ。雪小鬼に、冬ごしの荷と、うちの茶釜を持っていかれた。荷はいい。茶釜だけは取り返しておくれ。あれがないと、峠を越える人にお茶が出せないんだよ',
      goal: '雪小鬼の野営地から、茶釜を取り返す', reward: { coins: 140, merit: 2 }, trophy: 'teacup',
      features: ['深い雪', 'つらら', '小川（水霊）', 'はね橋'], need: '雪の中は足が重い（土の道を歩く）。つららは、射れば落ちる',
      unlock: (p) => !!p.chapterDone,
      say: { gard: '雪か。わしの足は、ますます遅くなるな。道を選んで歩くぞ', sena: '小川は、わたしが凍らせます。…つららも、気になりますね', tobi: '崖のひび岩は、おいらに任せるっす。雪も爆風で飛ぶっすよ', nagi: '雪の峠は、うちの庭みたいなもんや。…茶屋のツルさん、元気にしとるかな' },
    },
    {
      id: 'm8', map: 'm8', title: '風守りの里', kind: '装置', client: '風守りの里の長ヒバ', area: '北の峠・風守りの里', stars: 2, chapter: 2,
      type: 'C',   // 依頼の型（04 6.4）
      text: '風守りの里の長、ヒバと申します。峠の風が止んで、里の風車が回りませぬ。風鳴り石を三つ鳴らせば、里には風を呼べるはず。孫のナギが行くと言ってきかぬのですが、近ごろは雪狼も出ます。どうか、あの子と一緒に',
      goal: '里のまわりの風鳴り石を、三つとも鳴らす（ナギが同行する）', reward: { coins: 160, merit: 2 }, trophy: 'windmill',
      features: ['風鳴り石', '谷の向こうの岸', 'はね橋', '雪狼（段をのぼる）'], need: 'ナギの「あおぐ」は、軽い物や仲間を2升先へ運ぶ。ナギ自身は運べない',
      // まだナギに出会っていないとき（初めて）の手がかりと、仲間のひとこと。力の話は、里で出会ってから（v0.3.2）
      needFirst: '風鳴り石の鳴らし方は、里の子ナギが知っているらしい。雪狼は段をのぼってくる',
      unlock: (p) => !!p.done.m7,
      guest: 'nagi', noPick: ['nagi'],   // 里の子ナギが、同行のゲスト（4人目）。初めては里で出会ってから加わり、受けなおしでは、はじめから同行（選ぶ側には出ない）
      say: { gard: '段をのぼる狼か。高い所にいても、気をぬくなよ', sena: '風鳴り石…。風見の遺跡の装置と、同じ作りでしょうか', tobi: 'う、うちわで人を飛ばすって…おいらは遠慮したいっす' },
      sayFirst: { tobi: '里の長の孫っすか。雪狼が出るなら、おいらがしっかりしないとっす' },
    },
    // ---------- 第二章　峠の三つの依頼（v0.4。m8 のあと、好きな順に。二つ済ませると次の依頼の予告） ----------
    {
      id: 'm9', map: 'm9', title: '氷の湖の漁師小屋', kind: '救助', client: '漁師の女房オタネ', area: '北の峠・鏡の湖', stars: 2, chapter: 2,
      // 力の条件（04 6.2・6.4）：物を動かす仲間が一人（押す・発破・あおぐ）。いまの仲間の六組は、どれも満たす
      type: 'B', cond: { k: 'ability', any: ['push', 'blast', 'waft'], who: '物を動かせる仲間', text: '湖に道をつくれる、物を動かせる人を' },
      smith: 'sena',   // 帰ると：鍛冶屋に、だれの新しい道具が並ぶか（03 8章。力の中身は書かない）
      text: '鏡の湖のオタネです。風が止んでから、氷が変な割れ方をして…。うちの人と、せがれのミツが、小屋ごと小島に取り残されました。湖には水霊も出ます。どうか、二人を岸まで',
      goal: '小島の二人を、荷馬車まで送りとどける', reward: { coins: 180, merit: 3 }, trophy: 'fish',
      features: ['割れた氷の湖', '岸の木箱', '土手の雪玉', '水霊', '粘体'], need: '氷の上へ押した物は、すべって水に沈み、飛び石になる',
      unlock: (p) => !!p.done.m8,
      say: { gard: '氷の上は、押した物が止まらん。…それを使うんだな', sena: '水なら、わたしが凍らせます。…流れのある所は、凍りませんけれど。水霊は、水ごと閉じこめられます', tobi: '雪玉なら、遠くからでも転がせるっす', nagi: 'うちなら、木箱を氷の上へ放りこめる。すべっていくで' },
    },
    {
      id: 'm10', map: 'm10', title: '雪の坂の迎え撃ち', kind: '退治', client: '関所の番頭ハンゾウ', area: '北の峠・関所の坂', stars: 2, chapter: 2,
      type: 'A',   // 自由編成（戦い）。転がす物を使えば、どの組でも勝てる。使わなくても勝てる組がある（v0.6・S8）
      smith: 'gard',
      text: '関所の番頭、ハンゾウと申します。谷の雪小鬼が、今夜にも大群でのぼってきます。坂の上に雪玉と大岩を並べましたが、転がす人手がございません。どうか、お力を',
      goal: '坂をのぼってくる敵を、三つの波ともすべて倒す', reward: { coins: 180, merit: 3 }, trophy: 'pass',
      features: ['五本の谷すじ', '坂の上の雪玉と大岩', '大群'], need: '雪玉は、雪の上を転がるほど大きくなる。敵が並ぶのを待って放つ',
      unlock: (p) => !!p.done.m8,
      // セナのひとこと：設計の「ほかの列へ回ってきます」は、凍らせた先頭のうしろの敵の動きを確かめて決める（VERIFICATION_v0.4.md）
      say: { gard: '転がす物が五つか。腕が鳴るわい', sena: '先頭を凍らせれば、その谷すじは通せんぼです。ほかの列へ回ってきます', tobi: 'うしろで発破すれば、離れた所からでも転がせるっす！', nagi: '雪玉なら、うちが坂へ放りこめる。大岩は…重いから無理や' },
    },
    {
      id: 'm11', map: 'm11', title: '風穴の氷室', kind: '遺跡調査', client: '学院のユズリハ（手紙）', area: '北の峠・風穴', stars: 3, chapter: 2,
      // 力の条件（装置の数。04 6.2・6.4）：その組が動かせる、異なる装置が四つ。リコの的・レバーに、仲間の装置を一つずつ
      type: 'B', cond: { k: 'devices', need: 4, text: '門の灯を四つともせる二人を',
        list: [{ name: '的', by: ['shoot'] }, { name: 'レバー', by: ['pull'] }, { name: '霜の水晶', by: ['freeze'] }, { name: '封印石', by: ['blast'] }, { name: '風鳴り石', by: ['waft'] }, { name: '重さの床', by: ['push', 'blast'] }] },
      smith: 'tobi',
      text: 'セナへ、そして風見鶏ギルドのみなさんへ。風見の石板には対になる一枚があり、北の峠の風穴の奥、氷室に納められていると古い記録にあります。門は六つの灯でひらくとのこと。どうか確かめてきてください。――学院　ユズリハ',
      goal: '六つの装置のうち四つを動かし、奥の石板を手に入れる', reward: { coins: 180, merit: 3 }, trophy: 'tablet2',
      features: ['的', 'レバー', '霜の水晶', '封印石', '風鳴り石', '重さの床', '氷の岩人形（凍らない）', '氷の床と谷', '粘体・水霊'], need: 'リコの装置が二つ。同行する二人の装置が一つずつ。合わせて四つ',
      unlock: (p) => !!p.done.m8,
      say: { gard: '重さの床なら、石を押して落としてやれる。…氷の人形か。ふちへ寄せれば、わしが押し落とす', sena: '霜の水晶は、わたしが。…凍らない敵。わたしの氷は、床か、ぶつける物に使うことになりそうです', tobi: '封印石と、石のブロックもいけるっす。氷の上なら、爆風でどこまでもすべるっすよ', nagi: '風鳴り石があるんやて？ うちの出番やん。壇の上へは、木箱を足場にせなあかんな' },
    },
    // ---------- 第二章　灰色の狼（v0.5。峠の三つの依頼のうち二つのあと） ----------
    {
      id: 'm12', map: 'm12', title: '灰色の狼の足あと', kind: '護衛', client: 'ギルドマスター・ドーラ', area: '北の峠・三段の岩場', stars: 3, chapter: 2,
      type: 'A',   // 自由編成（探索）。リコの引き鉤だけで、近道を両方ひらける。この手で、どの組でも果たせる。近道を作らずに全滅させる手は腕だめし（どの組でも通るとは約束しない。v0.6・S8）
      smith: 'riko',
      text: '北の峠の三段の岩場で、狼の遠ぼえと、呼び子の笛の音がしたそうだ。あの笛は、灰色の狼のキヌのだよ。ロウたちは生きてる。迎えに行っておくれ。――ドーラ',
      goal: 'ロウとキヌを見つけ、荷馬車まで送りとどける', reward: { coins: 220, merit: 3, charm: 'c_fang' }, trophy: 'wolfscarf',
      features: ['三段の岩場（3段の崖）', '雪狼の群れ', '滝', 'ひび割れた岩', '木箱'], need: 'けが人は、3段の崖を下りられない。途中に一段あれば下りられる。つくった近道は、狼にも近道。群れは、一つではない',
      unlock: (p) => trioDone(p) >= 2,
      say: { gard: 'ロウは、わしとドーラの昔の仲間だ。…迎えに行く', sena: '滝を凍らせれば、けが人も歩ける氷の段になります', tobi: 'ひび岩は、砕けばがれきの段になるっす。砕くのは、ここぞって時に', nagi: '木箱を崖の途中へ置いたら、段になるやろ。狼がのぼってきたら、うちが落とす' },
    },
    // ---------- 第二章のしめくくり（v0.5。m12 のあと） ----------
    {
      id: 'm14', map: 'm14', title: '雪喰い大猪', kind: '強敵討伐', client: 'ギルドマスター・ドーラ', area: '北の峠・頂の風の祠', stars: 4, chapter: 2,
      type: 'A',   // 自由編成（戦い）。共通の仕かけ（氷の柱・つらら・くぼ地の氷・雪玉）だけで、どの組にも勝ち筋がある（04 6.4）
      text: '頂の祠に、雪を喰う大猪がいる。ロウたちをやったのは、そいつだ。風の石を雪で埋めている。…まっすぐ突っこんでくるそうだよ。よく見て、行っといで。――ドーラ',
      goal: '雪喰い大猪を倒す', reward: { coins: 300, merit: 4 }, trophy: 'boartusk', final: 2,
      features: ['氷の柱', '北の壁のつらら', '東のくぼ地（ふちに氷）', '西の棚の雪玉', '風鳴り石'], need: '大猪は、ねらってから突進する。突進の列は、前の手番に見える',
      unlock: (p) => !!p.done.m12,
      say: { gard: 'まっすぐ来るなら、読める。わしが前に立つ。おまえたちは、ぶつける物を用意しろ', sena: '凍らせれば、突進を一手番おくらせられます。ふちの手前を凍らせれば、止まれずに落ちるはずです', tobi: '来る列に、置いとくっす。踏んだらドカン、っす', nagi: '祠の風鳴り石、三つとも鳴らしたる。風が戻れば、あいつの霜もはがれるはずや' },
    },
    // 任意の高難度（v0.5。m12 のあと、かつ ★6。大猪のあとでも受けられる）
    {
      id: 'm13', map: 'm13', title: '氷瀑の上の巣', kind: '退治（高難度）', client: 'ロウ', area: '北の峠・氷瀑', stars: 5, chapter: 2,
      type: 'A',   // 自由編成（戦い）。どの組にも達成の手はあるが、編成による難しさの差は大きいままにする（04 6.4）
      text: '氷瀑の岩棚に、氷の人形が巣を作っている。おれたちは手を出せなかった。段が三つ、ふちは氷だ。腕に覚えがあるなら、行ってみろ。――ロウ',
      goal: '氷瀑の岩棚の敵を、すべて倒す', reward: { coins: 260, merit: 4 }, trophy: 'iceflower', optional: true,
      features: ['三段の岩棚（段の差は3）', 'ふちの氷', '氷の岩人形4体', '高所の射手', '上の段の大岩'], need: '凍らない重い敵は、ふちの氷へさそって落とす。落ちた先にも、ふちがある。巣は一つ。踏みこめば、全部が起きる',
      unlock: (p) => !!p.done.m12 && (p.rank || 1) >= 6,
      say: { gard: 'ふちへ呼んで、落とす。…二度落とせば、さすがに砕けるだろう', sena: 'わたしの氷は効きません。足止めと、ぶつける物に回ります', tobi: '三段ぶん、吹っ飛ばすっす！', nagi: 'うちは狼を落とす。人形には、木箱をぶつけたる' },
    },
  ];
  const TRIO = ['m9', 'm10', 'm11'];   // 峠の三つの依頼（三つのうち二つで、次の依頼へ）
  const trioDone = (p) => TRIO.filter(id => p.done && p.done[id]).length;
  // 第二章のつづき（v0.3 では m8 のあとの予告。v0.4 からは m9〜m11 が貼られるので出さない）
  const TEASER2 = { id: 'ch2b', chapter: 2, title: '峠の三つの依頼', kind: '第二章のつづき', client: '？？？', text: '湖・関所・風穴――峠のあちこちから、助けを求める便りが届きはじめた。灰色の狼の行方も、まだ分からない。（この依頼は、まだ準備中）' };
  // v0.4 の「三つのうち二つを済ませたあとの m12 の予告（TEASER3）」は、v0.5 で本物の依頼（m12）に置きかえた
  // 第三章の予告（v0.5。第二章の結末のあと。07 6章。第三章の中身は、まだ作らない）
  const TEASER4 = { id: 'ch3', chapter: 3, title: '霧の谷の川下り', kind: '第三章', client: '？？？', text: '祠から南東へ下りていく、ヤシャの足あと。その先には、霧の谷が広がっている。（この依頼は、まだ準備中）' };

  // 第二章の予告（まだ受けられない）
  const TEASER = { id: 'ch2', chapter: 2, title: '北の峠の風', kind: '第二章', client: '？？？', text: '「風が止んだ谷が、ほかにもある」――北の峠から届いた手紙。北の峠へ向かった「灰色の狼」も、まだ戻らない。（この依頼は、まだ準備中）' };

  // ---------- 腕だめしの印（依頼ごとに三つ：①発見 ②腕前 ③別の二人。一つにつき一度きり） ----------
  // test(st, info)：依頼を達成してギルドへ帰ったときの地図の状態で判定する。info = { first, pair, firstPair }
  // live: 'now' は条件を満たしたその場で地図に知らせる／'end' は依頼を達成したときに知らせる
  const koCount = (st, kinds, hows) => (st.stats.foeKo || []).filter(e => (!kinds || kinds.includes(e.k)) && hows.includes(e.how)).length;
  const pairStamp = (id) => ({ id, kind: 'pair', name: '別の二人', text: '初回と違う二人で達成する', live: 'end', test: (st, i) => !i.first && !!i.firstPair && i.pair !== i.firstPair });
  const STAMPS = {
    m1: [
      { id: 'm1a', kind: 'find', name: '崖から押し落とす', text: '小鬼を崖から押し落として倒す', live: 'now', test: (st) => koCount(st, ['goblin'], ['fall', 'void']) >= 1 },
      { id: 'm1b', kind: 'skill', name: '3手番で片づける', text: '戦いを3手番以内に終える', live: 'now', test: (st) => !!st.stats.fightLen && st.stats.fightLen[1] !== undefined && st.stats.fightLen[1] <= 3 },
      pairStamp('m1c'),
    ],
    m2: [
      { id: 'm2a', kind: 'find', name: '堀に沈める', text: '敵を堀の水に沈める', live: 'now', test: (st) => koCount(st, null, ['drown']) >= 1 },
      { id: 'm2b', kind: 'skill', name: 'だれも倒れない', text: 'だれも倒れずに達成', live: 'end', test: (st) => !(st.stats.downs > 0) },
      pairStamp('m2c'),
    ],
    m3: [
      { id: 'm3a', kind: 'find', name: '岩人形を池へ', text: '岩人形を池に沈める', live: 'now', test: (st) => koCount(st, ['golem'], ['drown']) >= 1 },
      { id: 'm3b', kind: 'skill', name: 'ヒントなしで救出', text: 'ヒントを使わずに三人を助ける', live: 'end', test: (st) => !(st.stats.hints > 0) },
      pairStamp('m3c'),
    ],
    m4: [
      { id: 'm4a', kind: 'find', name: '灯を四つとも', text: '門の灯を四つともともす', live: 'now', test: (st) => ['r1', 'r2', 'r3', 'r4'].every(f => st.flags[f]) },
      { id: 'm4b', kind: 'skill', name: '岩人形を二体とも落とす', text: '岩人形を二体とも、谷か池へ落とす', live: 'now', test: (st) => koCount(st, ['golem'], ['void', 'drown']) >= 2 },
      pairStamp('m4c'),
    ],
    m5: [
      { id: 'm5a', kind: 'find', name: '大岩で3体', text: '大岩ひとつで3体以上をなぎ倒す', live: 'now', test: (st) => (st.stats.bestRoll || 0) >= 3 },
      { id: 'm5b', kind: 'skill', name: '米俵を三つとも', text: '米俵を三つとも守る', live: 'end', test: (st) => !!st.raid && st.raid.sacks >= 3 },
      pairStamp('m5c'),
    ],
    m6: [
      { id: 'm6a', kind: 'find', name: '大岩で大亀を返す', text: '大岩を当てて、大亀をひっくり返す', live: 'now', test: (st) => (st.stats.boulderFlip || 0) >= 1 },
      { id: 'm6b', kind: 'skill', name: '8手番で討伐', text: '8手番以内に倒す', live: 'now', test: (st) => st.stats.bossTurn > 0 && st.stats.bossTurn <= 8 },
      pairStamp('m6c'),
    ],
    // 第二章（v0.3）
    m7: [
      { id: 'm7a', kind: 'find', name: 'つららで倒す', text: 'つららを落として敵を倒す', live: 'now', test: (st) => (st.stats.icicleKo || 0) >= 1 },
      { id: 'm7b', kind: 'skill', name: 'だれも倒れない', text: 'だれも倒れずに達成', live: 'end', test: (st) => !(st.stats.downs > 0) },
      pairStamp('m7c'),
    ],
    m8: [
      { id: 'm8a', kind: 'find', name: '雪狼を谷へ', text: '雪狼を、あおいで谷へ落とす', live: 'now', test: (st) => (st.stats.waftKo || []).some(e => e.k === 'wolf' && e.how === 'void') },
      { id: 'm8b', kind: 'skill', name: '4手番で雪狼を', text: '雪狼との戦いを4手番以内に終える', live: 'now', test: (st) => !!st.stats.fightLen && st.stats.fightLen[1] !== undefined && st.stats.fightLen[1] <= 4 },
      pairStamp('m8c'),
    ],
    // 第二章　峠の三つの依頼（v0.4）
    m9: [
      { id: 'm9a', kind: 'find', name: 'すべらせて沈める', text: '木箱か雪玉を、氷の上をすべらせて沈める（3回）', live: 'now', test: (st) => (st.stats.iceSink || 0) >= 3 },
      { id: 'm9b', kind: 'skill', name: '水霊を三体とも', text: '水霊を3体とも倒す（逃がさない）', live: 'now', test: (st) => (st.stats.foeKo || []).filter(e => e.k === 'wisp').length >= 3 },   // 逃げた水霊は数えない（foeKo に入らない）
      pairStamp('m9c'),
    ],
    m10: [
      { id: 'm10a', kind: 'find', name: 'ひと転がりで3体', text: '雪玉か大岩ひとつで3体以上をなぎ倒す', live: 'now', test: (st) => (st.stats.bestRoll || 0) >= 3 },   // v0.6（S3）：4体 → 3体（札「×3」が、そのまま条件）
      { id: 'm10b', kind: 'skill', name: 'だれも倒れない', text: 'だれも倒れずに達成', live: 'end', test: (st) => !(st.stats.downs > 0) },
      pairStamp('m10c'),
    ],
    m11: [
      { id: 'm11a', kind: 'find', name: '灯を五つ以上', text: '門の灯を五つ以上ともす', live: 'now', test: (st) => ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].filter(f => st.flags[f]).length >= 5 },
      { id: 'm11b', kind: 'skill', name: '岩人形を二体とも谷へ', text: '氷の岩人形を二体とも谷へ落とす', live: 'now', test: (st) => koCount(st, ['icegolem'], ['void']) >= 2 },
      pairStamp('m11c'),
    ],
    // 第二章　灰色の狼（v0.5）
    m12: [
      { id: 'm12a', kind: 'find', name: 'けが人を守りぬく', text: 'けが人が一度も傷を受けずに達成', live: 'end', test: (st) => !(st.stats.escortHurt > 0) },
      { id: 'm12b', kind: 'skill', name: '8手番で荷馬車へ', text: '見つけてから8手番以内に、二人とも荷馬車へ', live: 'now', test: (st) => st.stats.escortTurn > 0 && st.stats.escortTurn <= 8 },
      pairStamp('m12c'),
    ],
    m13: [
      // v0.6（S2）：①三体以上（四体のうち）／②戦いは一つ。12手番以内（v0.5 までの「三体とも」「戦いを合わせて12手番」を持っている人は、そのまま）
      { id: 'm13a', kind: 'find', name: '三体を段から', text: '氷の岩人形を三体以上、段から落として倒す', live: 'now', test: (st) => koCount(st, ['icegolem'], ['fall', 'void']) >= 3 },
      { id: 'm13b', kind: 'skill', name: '12手番で片づける', text: '12手番以内に、すべて倒す', live: 'end', test: (st) => !!st.stats.fightLen && st.stats.fightLen[1] !== undefined && st.stats.fightLen[1] <= 12 },
      pairStamp('m13c'),
    ],
    m14: [
      { id: 'm14a', kind: 'find', name: '大猪をくぼ地へ', text: '大猪を、くぼ地へ落とす', live: 'now', test: (st) => !!st.stats.bossFall },
      { id: 'm14b', kind: 'skill', name: '12手番で討伐', text: '12手番以内に倒す', live: 'now', test: (st) => st.stats.bossTurn > 0 && st.stats.bossTurn <= 12 },
      pairStamp('m14c'),
    ],
  };
  const STAMP_KIND = { find: '発見', skill: '腕前', pair: '別の二人' };

  // ---------- ドーラの腕だめし帳（印の数のごほうび。届いた段は、ドーラに話して受けとる） ----------
  const LEDGER = [
    { n: 3, charm: 'c_tag' },
    { n: 6, coins: 100 },
    { n: 9, charm: 'c_tabi' },
    { n: 12, coins: 100 },
    { n: 16, trophy: 'oldbook', coins: 150 },
    { n: 20, coins: 150 },
    { n: 24, title: '腕だめしの達人', trophy: 'vane_s' },
    { n: 30, trophy: 'vane_g' },
    { n: 42, title: '風見鶏の誇り' },
  ];

  // ---------- お守り（一人に一つ。同じ物は二つとない。効果は sim.js の CHARM_FX） ----------
  const CHARMS = {
    c_plate: { name: 'かたい胸当て', text: '持たせた人の体力 +2', from: 'トンボの鍛冶場（石切り場の依頼のあと）' },
    c_tag: { name: '身がわりの木札', text: '倒れる傷を、依頼ごとに一度だけ体力1でこらえる', from: 'ドーラの腕だめし帳（印3つ）' },
    c_tabi: { name: '韋駄天の足袋', text: '移動 +1', from: 'ドーラの腕だめし帳（印9つ）' },
    c_hawk: { name: '鷹の目の羽かざり', text: '射る・凍らせる・発破の届く距離 +1', from: 'トンボの鍛冶場（風守りの里のあと）' },
    c_scarf: { name: '毛皮の襟巻', text: '深い雪でも歩数がかさまない', from: '氷の湖の漁師小屋（地図の宝箱）' },
    // 第二章（v0.5）
    c_fang: { name: '狼の牙の首かざり', text: 'となりに仲間がいるとき、与える傷 +1（矢・発破の爆心・押す・霜）', from: 'ロウから（灰色の狼の足あとのあと）' },
    c_feather: { name: '風切り羽', text: '移動 +1、飛びおりられる段差 2→3', from: '氷瀑の上の巣（地図の宝箱）' },
  };
  // 地図の宝箱で見つけるお守り（品の名 → お守り。v0.4）
  const ITEM_CHARM = { scarf: 'c_scarf', feather: 'c_feather' };

  // ---------- 鍛冶屋の品 ----------
  const SHOP = [
    { id: 'bow', who: 'riko', name: '狩人の長弓', cost: 120, text: '矢の傷 +1、届く距離 +1', when: (p) => !!p.done.m1 },
    { id: 'staff', who: 'sena', name: '氷晶の杖', cost: 160, text: '届く距離 +1。乾いた床に氷のかたまりをつくれる（足場・壁・すべる石になる）', when: (p) => !!p.done.m2 },
    { id: 'gauntlet', who: 'gard', name: '鋼の籠手', cost: 180, text: '重い相手（岩人形・大亀）を、平らな所でも押せる。石柱を倒して橋にできる', when: (p) => !!p.done.m2 },
    { id: 'bigbomb', who: 'tobi', name: '大玉の発破', cost: 160, text: '爆心の傷 +1。爆風で2マス吹き飛ばす', when: (p) => p.roster.includes('tobi') },
    // お守り（「だれと行く？」で一人に一つ持たせる）
    { id: 'c_plate', kind: 'charm', name: 'かたい胸当て', cost: 150, text: '持たせた人の体力 +2', when: (p) => !!p.done.m3 },
    // 第二章（v0.3）
    { id: 'fan', who: 'nagi', name: '大うちわ', cost: 220, text: 'あおぐ距離を3升にできる（札の上のボタンで2升と切りかえられる）。幅2の谷を越えられる。3升先の水へ木箱を置ける', when: (p) => !!p.done.m8 },
    { id: 'c_hawk', kind: 'charm', name: '鷹の目の羽かざり', cost: 200, text: '射る・凍らせる・発破の届く距離 +1', when: (p) => !!p.done.m8 },
    // 第二章（v0.4）：二段目の道具。一段目を持っていること（needs）。買っても、一段目でできたことはそのまま（03 4.1）
    { id: 'staff2', who: 'sena', name: '霜降りの杖', cost: 340, needs: 'staff', text: '「床を凍らせる」：乾いた床 3×3 を氷の床にする（その上で押した物・敵は、止まらずにすべる）。札の上のボタンで、水・敵／氷のかたまり／床を切りかえる', when: (p) => !!p.done.m9 },
    { id: 'gauntlet2', who: 'gard', name: '熊の籠手', cost: 340, needs: 'gauntlet', text: '「連ね押し」：押した先に物・敵がもう一つあれば、二つまとめて動かす。敵を押す傷 1→2', when: (p) => !!p.done.m10 },
    { id: 'setbomb', who: 'tobi', name: '置き発破', cost: 340, needs: 'bigbomb', text: '「置く」：戦いの中で、発破を升に置く。敵の手番の終わりに爆発する（敵が来てから吹き飛ぶ）。札の上のボタンで、投げる／置くを切りかえる', when: (p) => !!p.done.m11 },
    // 第二章（v0.5）：リコの二段目（03 の表）
    { id: 'bow2', who: 'riko', name: '風切りの弓', cost: 340, needs: 'bow', text: '重い敵への矢の傷 +1。高所からの矢が、甲羅・凍った毛皮に刺さる傷 1→2', when: (p) => !!p.done.m12 },
  ];

  // ギルドに飾るもの
  const TROPHY = {
    pumpkin: { name: '大かぼちゃ', from: 'ハンスの畑' },
    flag: { name: '見張り塔の古い旗', from: '見張り塔' },
    stone: { name: '石切り場の記念石', from: '石切り場' },
    tablet: { name: '風見の石板（写し）', from: '風見の遺跡' },
    banner: { name: '川辺の村の感謝の旗', from: '川辺の村' },
    shell: { name: '大亀の甲羅のかけら', from: '風見の谷' },
    oldbook: { name: 'ドーラの古い依頼帳', from: '腕だめし帳（印16）' },
    vane_s: { name: '風見鶏の小さな像', from: '腕だめし帳（印24）' },
    vane_g: { name: '金の風見鶏', from: '腕だめし帳（印30）' },
    teacup: { name: '茶屋の湯のみ', from: '峠の茶屋' },
    windmill: { name: '里の小さな風車', from: '風守りの里' },
    // 第二章（v0.4）
    fish: { name: '鏡の湖の干し魚', from: '氷の湖の漁師小屋' },
    pass: { name: '関所の通行手形', from: '雪の坂の関所' },
    tablet2: { name: '石板の二枚目（写し）', from: '風穴の氷室' },
    // 第二章（v0.5）
    wolfscarf: { name: '灰色の狼の首巻き', from: '灰色の狼の足あと' },
    boartusk: { name: '大猪の牙', from: '頂の風の祠' },
    iceflower: { name: '氷瀑の氷の花', from: '氷瀑の上の巣' },
  };
  const ITEM = { rope2: '長い鉤縄', horn: '見張りの角笛', tablet: '風見の石板', hook: '引き鉤', kettle: '茶釜', scarf: '毛皮の襟巻', tablet2: '二枚目の石板', feather: '風切り羽' };

  const RANKS = [
    { star: 1, name: '見習い', merit: 0 },
    { star: 2, name: '一人前', merit: 2 },
    { star: 3, name: '腕きき', merit: 6 },
    { star: 4, name: '風見の星', merit: 11 },
    { star: 5, name: '峠の案内人', merit: 15 },
    { star: 6, name: '風呼びの星', merit: 24 },
    { star: 7, name: '峠越えの星', merit: 32 },
  ];

  const TEXT = { title: 'GUILDWARD' };

  const PROLOGUE = [
    '丘の町カザミの、いちばん高い屋根の上。風見鶏がくるりと回る建物が、冒険者ギルド「風見鶏」だ。',
    '依頼人が困りごとを持ちこみ、受付が依頼板に貼りだし、冒険者が三人一組で出かけていく。',
    '使い走りをして三年。斥候のリコは、今日はじめて、正式な冒険者の札をもらった。',
    '「三人一組がうちの決まりさ。だれと行くかは――まあ、最初はこっちで決めてやるよ」',
  ];
  // 第二章の結末の語り（v0.5。07 6章の五枚。五枚めは、m11（二枚目の石板）を済ませたかで分ける）
  const EPILOGUE2 = [
    '大猪が倒れると、祠の雪が、内側からほどけるように崩れた。奥で、風の石が低く鳴りはじめる。',
    '峠を、ひとすじの風が下りていった。関所の旗が、湖の氷の粉が、里の風車が、順に目をさます。',
    'ナギのうちわが、ひとりでにふくらんだ。「……戻ってきた。うちの風や」',
    'けれど、祠の雪の上には、峠の向こうへ下りていく足あとが一すじ。ロウが、しゃがんで指でなぞる。「ヤシャだ。風を盗むやつを、追っていった」',
  ];
  const EPILOGUE2_END = { m11: '石板は二枚になった。読めない文字は、まだ半分。リコの依頼帳は、二冊目に入る。――第二章　おわり。', not: '風穴の奥には、まだ見ぬもう一枚の石板。読めない文字は、残ったまま。リコの依頼帳は、二冊目に入る。――第二章　おわり。' };
  const epilogue2 = (p) => EPILOGUE2.concat([p && p.done && p.done.m11 ? EPILOGUE2_END.m11 : EPILOGUE2_END.not]);
  const EPILOGUE = [
    '大亀がしずまると、谷にふたたび風が吹きこんだ。遠く、町の屋根の上で、風見鶏がくるりと回った。',
    'その夜の風見鶏ギルドは、町じゅうの人であふれた。かぼちゃも、旗も、甲羅のかけらも、みんな棚の上で光っていた。',
    '「腕ききどころか、風見の星だよ」ドーラが、リコの札に新しい星を打った。',
    'けれど、セナの石板には、まだ読めない文字が残っている。北の峠からは、見知らぬ手紙が届いた。',
    'リコの依頼帳は、まだ一冊目の、ほんのはじめ。――第一章　おわり。',
  ];

  // 帰還したときの、ギルドでの小さな場面（依頼ごと）
  const RETURN_SAY = {
    m1: [['mimoza', 'おかえり！ はじめての依頼、達成ね。ハンスさんが、お礼を言いに来てるわよ'], ['hans', 'ありがとよ！ うちのかぼちゃ、棚に飾っとくれ'], ['mimoza', '依頼板の札の ◇ は腕だめし。別のやり方でこなすと、印がつくの']],
    m2: [['dora', '角笛が鳴るのは何年ぶりかね。リコ、今日から一人前だ'], ['mimoza', '顔役さんから、昔の見張りが使っていた長い鉤縄をもらったわ。遠くの輪まで届くそうよ']],
    m3: [['bolo', 'トビを、仲間を助けてくれて…ありがとな'], ['tobi', 'あの…おいら、このギルドに入れてもらえないっすか？ 恩は、発破で返すっす！'], ['dora', 'いい度胸だ。今日から、うちの冒険者だよ'], ['dora', '済んだ依頼も、だれとでも受けなおせるよ。腕だめし帳、つけておくからね']],
    m4: [['sena', '石板の文字…「大亀が目ざめるとき、谷に風が止む」。いやな予感がします']],
    m5: [['elder', '米俵を守ってくれた、と村じゅうが大さわぎです。どうぞ、この旗を']],
    m6: [['dora', 'よくやった。今夜は、ギルドじゅうでお祝いだ']],
    m7: [['turu', 'おお、茶釜！ 無事だったかい'], ['turu', 'その鉤は、うちの人のだよ。…あんたが持っておいき。道具は、使ってくれる人の手にあるのがいちばんさ'],
      ['turu', '上の風守りの里じゃ、風車が止まって粉がひけないそうだよ。里の子がひとりで、なんとかしようとしてるって'], ['mimoza', '里からの依頼、依頼板に貼っておいたわ']],
    // ミモザの「依頼が三つも届いてるわ」は、m9〜m11 を貼った v0.4 で戻した（m8 の仕様 9章）
    m8: [['hiba', '風車が回りました。里の者みな、礼を申しております'], ['hiba', 'ナギ。峠の上の風は、おまえが呼んでおいで。…このかたがたと一緒にな'],
      ['nagi', '……うちも、ギルドに入れてもらえる？ 借り、まだ返してへんし'], ['dora', '風守りか。うちに足りなかった力だよ。今日から、うちの冒険者だ'],
      ['mimoza', '峠から、依頼が三つも届いてるわ。湖、関所、風穴。どれから行く？']],
    // 第二章　峠の三つの依頼（v0.4）。関数の形は (p, res) => 台詞の並び（res.party：同行した二人）
    m9: (p, res) => [['otane', 'あんた…ミツ…！ ああ、よかった…'], ['mitsu', '氷の上をね、歩いて帰ってきたんだよ！'], ['otane', '干し魚しかありませんが、どうか棚に']]
      .concat((res.party || []).includes('sena') ? [['sena', '氷の割れ方…風が止んだせいで、湖の水の動きが変わったのかもしれません']] : [])
      .concat(trioSecond(p)),
    m10: (p) => [['hanzo', 'おかげさまで、関所は無事でございます。通行手形を、お納めください。これで峠は、いつでもお通りになれます'],
      ['dora', '転がして片づけたって？ ガルド、あんたの若いころみたいだね'], ['gard', '…わしは、もう少し上品に転がしたぞ']].concat(trioSecond(p)),
    // セナが同行していなかったら、ここで石板を読む（地図の中ではリコの一行だけ。石板の中身は、どの編成でも一度は語られる。m11 の仕様 9章）
    m11: (p, res) => ((res.party || []).includes('sena') ? [] : [
      ['sena', '…読めます。「風の石が眠ると、番が目ざめる」。ここまでは同じ。つづきが…「石を眠らせる者あり。風を集め、持ち去る」'],
      ['sena', '大亀は、原因ではなかったんです。だれかが、石を眠らせた']])
      .concat([['sena', '石板は二枚になりました。読めない所は、まだ半分あります'],
        // m12 のあと（残した一つとして受けた場合）の台詞は v0.5（07 5章）
        p.done && p.done.m12 ? ['dora', '風を持ち去る者。…ロウの言っていたとおりだね'] : ['dora', '風を持ち去る者、ね。…ロウたちは、それを追っていたのかもしれないよ']])
      .concat(trioSecond(p)),
    // 第二章　灰色の狼（v0.5。m12 の9章）。ロウの「ヤシャは…先へ行った」のあとに、m11 を済ませたかで分ける一行をはさむ（07 5章）
    m12: (p) => [['dora', 'ロウ。…生きてたね'], ['rou', 'ドーラ。ガルド。歳をとったな、おたがい'],
      ['rou', '峠の頂の祠に、でかい猪がいる。風の石を、雪で埋めてやがる。おれたちはそこでやられた'],
      ['rou', 'ヤシャは、石を眠らせたやつを追って、先へ行った'],
      p.done && p.done.m11 ? ['sena', '石板の文と同じです。『石を眠らせる者あり』…'] : ['dora', '石を眠らせる、だって？ …学院のユズリハが、風穴の石板のことを言っていたね'],
      ['rou', '…リコといったか。これを持っていけ'],
      ['kinu', 'あの、助けていただいて…。笛、いつかお役に立てるように、練習しておきます'],
      ['mimoza', '依頼板に、頂の祠の依頼を貼ったわ。それと…腕に覚えがあるなら、氷瀑のほうも']],
    // 任意の高難度（v0.5。m13 の9章）
    m13: (p, res) => [['rou', '…片づけたのか。おれたち三人で、だめだった所を'], ['gard', '三人じゃない。四人と、五人めもいる']]
      .concat(res && res.rankUp && res.rankUp.to.star === 7 ? [['dora', '峠越えの星、だね。旗に七つめを縫っておくよ']] : []),
  };
  // 三つのうち二つめを済ませて帰ったとき（07 5章）。三つめ（残した一つ）では言わない
  function trioSecond(p) { return trioDone(p) === 2 ? [['mimoza', '岩場のほうで、狼の遠ぼえと、人の笛の音がしたって知らせが来てるの']] : []; }

  // 加入の画面（トビは v0.1 の文、ナギは 04 3.5 の三行）
  const JOIN = {
    tobi: ['ひび割れた岩や封印石を、発破で砕く。がれきは足場になる', '敵や物のとなりで発破すると、上下左右のものが外へ吹き飛ぶ', '重くて押せない相手（岩人形など）も、爆風なら動かせる', 'これからは、依頼ごとに「だれと行く？」を選べる'],
    nagi: ['軽い物・敵・仲間を、2升先へ運ぶ', '2段上へも、谷の向こうへも', '重い物と、自分は運べない', 'これからは「だれと行く？」で、ナギも選べる'],
  };
  root.D21 = { MAPS, HUB, PEOPLE, TALK, REQUESTS, TEASER, TEASER2, TEASER4, TRIO, trioDone, ITEM_CHARM, JOIN, SHOP, TROPHY, ITEM, RANKS, TEXT, PROLOGUE, EPILOGUE, EPILOGUE2, EPILOGUE2_END, epilogue2, RETURN_SAY, STAMPS, STAMP_KIND, LEDGER, CHARMS,
    map: (id) => MAPS[id], req: (id) => REQUESTS.find(r => r.id === id), stamp: (id) => { for (const k in STAMPS) { const s = STAMPS[k].find(q => q.id === id); if (s) return Object.assign({ req: k }, s); } return null; } };
})(typeof window !== 'undefined' ? window : globalThis);
