// GUILDWARD v0.6 — m12・m13 の想定攻略手順（ネタバレ。ルールだけで通す。node tools/v06_plans.js [m12|m13] [組] [-v]）
// 手順は、tools/v06_beam.js（段取りを幅をもってさがす探索）で見つけ、人がまねできる形かを確かめてから、ここに固定した。
// 手の書き方：[仲間, 行動]（行動はゲームの S.plan に渡す intent そのまま）。'bot' は、その手番の残りをボットに任せる。
//   pre   … 戦いの前（探索）。見張りなど、途中で始まった戦いはボットが戦う（合図の戦いは手順で）
//   turns … 戦いの手番ごとの手（手番が足りなければ、残りはボット）
// 何を確かめるか：
//   m12 … 10 の 2.5 の T3「よい作戦なら、けが人は無傷」（物語の持ち物）
//   m13 … 10 の 2.5 の T4（完成条件①②。数値は目安）
'use strict';
const path = require('path');
const S = require(path.join(__dirname, '..', 'js', 'sim.js'));
globalThis.S21 = globalThis.S21 || S;
require(path.join(__dirname, '..', 'js', 'data.js'));
const D = globalThis.D21;
const BOT = require('./bot.js');
const V = require('./v06_sim.js');
const flat = V.flat;
const L = (x, y) => ({ k: 'move', x, y });

const PLANS = {
  m12: {
    // ガルド＋セナ（物語の持ち物）：上の近道 A だけ先に（セナが滝を凍らせる）→ 見つける →
    // 第1手番：ガルドは上の段の雪玉を西へ転がし、西の坂の上を雪の山でふさぐ（重い岩人形は上がれない）。リコは A を下りて中の段へ
    // 第2手番：リコが引き鉤で B の木箱を引いて、近道 B をひらく（追っ手が、閉じた B をあきらめて西へ回りはじめたあと）
    // 第3〜8手番：リコは中の段から射る（高所から）・セナは近づく狼を凍らせて足止め・ガルドは西の坂の上で受ける。
    // けが人は第8手番に、一度もかまれずに着く（だれも倒れない）。印①（無傷）・②（8手番以内）がつく
    GS: {
      pre: [['riko', L(0, 9)], ['riko', L(0, 6)], ['riko', L(1, 2)], ['sena', { k: 'freeze', ref: { o: 'fA' } }], ['riko', L(1, 1)], ['riko', L(11, 1)]],
      turns: [
        [['riko', L(10, 3)], ['gard', { k: 'push', ref: { o: 'sb' }, dir: 2 }], ['sena', L(7, 2)]],
        [['sena', L(6, 2)], ['gard', L(7, 2)], ['riko', { k: 'pull', ref: { o: 'cB' }, dir: 3 }]],
        [['sena', { k: 'freeze', ref: { u: 'e10' } }], ['gard', L(6, 2)], ['riko', { k: 'shoot', ref: { u: 'e3' } }]],
        [['riko', { k: 'shoot', ref: { u: 'e6' } }], ['sena', { k: 'freeze', ref: { u: 'e6' } }]],
        [['riko', { k: 'shoot', ref: { u: 'e13' } }], ['gard', { k: 'push', ref: { u: 'e9' }, dir: 2 }], ['sena', { k: 'freeze', ref: { u: 'e8' } }]],
        [['riko', { k: 'shoot', ref: { u: 'e8' } }], ['gard', { k: 'push', ref: { u: 'e9' }, dir: 2 }], ['sena', { k: 'freeze', ref: { u: 'e10' } }]],
        [['riko', { k: 'shoot', ref: { u: 'e11' } }], ['gard', L(7, 2)], ['sena', { k: 'freeze', ref: { u: 'e5' } }]],
        [['riko', { k: 'shoot', ref: { u: 'e12' } }], ['gard', L(8, 2)], ['sena', { k: 'freeze', ref: { u: 'e5' } }]],
      ],
    },
    // セナ＋ナギ（受けの薄い組・物語の持ち物）：同じく A だけ先に → 見つける →
    // 第1手番：ナギが上の段の雪玉を南へあおぐ（中の段へ落として、そこを転がす）。第2手番：リコが引き鉤で B をひらく。
    // 第4〜6手番：ナギは、坂やふちの狼を、あおいで下の段へ落とす。セナは凍らせて足止め。けが人は第8手番に無傷で着く
    SN: {
      pre: [['riko', L(0, 9)], ['riko', L(0, 6)], ['riko', L(1, 2)], ['sena', { k: 'freeze', ref: { o: 'fA' } }], ['riko', L(1, 1)], ['riko', L(11, 1)]],
      turns: [
        [['nagi', { k: 'waft', ref: { o: 'sb' }, dir: 1 }], ['sena', L(7, 2)], ['riko', L(10, 3)]],
        [['riko', { k: 'pull', ref: { o: 'cB' }, dir: 3 }], ['sena', L(6, 2)], ['nagi', L(6, 1)]],
        [['riko', { k: 'shoot', ref: { u: 'e3' } }], ['sena', { k: 'freeze', ref: { u: 'e10' } }], ['nagi', L(4, 1)]],
        [['riko', { k: 'shoot', ref: { u: 'e6' } }], ['sena', { k: 'freeze', ref: { u: 'e6' } }], ['nagi', { k: 'waft', ref: { u: 'e8' }, dir: 1 }]],
        [['riko', { k: 'shoot', ref: { u: 'e13' } }], ['sena', { k: 'freeze', ref: { u: 'e9' } }], ['nagi', { k: 'waft', ref: { u: 'e10' }, dir: 1 }]],
        [['riko', L(11, 3)], ['sena', { k: 'freeze', ref: { u: 'e4' } }], ['nagi', { k: 'waft', ref: { u: 'e4' }, dir: 1 }]],
        [['riko', { k: 'shoot', ref: { u: 'e11' } }], ['sena', { k: 'freeze', ref: { u: 'e9' } }]],
        [['riko', { k: 'shoot', ref: { u: 'e12' } }], ['sena', { k: 'freeze', ref: { u: 'e9' } }], ['nagi', L(0, 4)]],
      ],
    },
  },
  m13: {
    // tools/v06_beam.js（m13）で見つけ、S5 を切った版と入れた版の両方で通ることを確かめた手順（2026-11-29）。pre：出発の升から、巣を起こすまで
    // ガルド＋セナ：谷のふちの近くで受ける（リコはふちの列へ）。狼は押し落とす・凍らせて矢。岩人形は一体を谷へ、残りは矢（18手番）
    'GS': {
      pre: [["riko",{"k":"move","x":6,"y":12}],["riko",{"k":"move","x":6,"y":11}]],
      turns: [
        [["riko",{"k":"shoot","ref":{"u":"e2"}}],["gard",{"k":"push","ref":{"o":"c2"},"dir":2}],["sena",{"k":"freeze","ref":{"u":"e1"}}]],
        [["riko",{"k":"pull","ref":{"u":"e1"},"dir":1}],["gard",{"k":"push","ref":{"u":"e2"},"dir":3}],["sena",{"k":"freeze","ref":{"u":"e3"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e3"}}],["gard",{"k":"push","ref":{"u":"e9"},"dir":0}],["sena",{"k":"freeze","ref":{"u":"e9"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["gard",{"k":"push","ref":{"u":"e14"},"dir":2}],["sena",{"k":"freeze","ref":{"u":"e14"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e12"}}],["gard",{"k":"push","ref":{"u":"e8"},"dir":3}],["sena",{"k":"freeze","ref":{"u":"e8"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e5"}}],["gard",{"k":"push","ref":{"u":"e13"},"dir":3}],["sena",{"k":"freeze","ref":{"u":"e13"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["gard",{"k":"move","x":8,"y":12}],["sena",{"k":"move","x":5,"y":11}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["gard",{"k":"push","ref":{"o":"c2"},"dir":2}],["sena",{"k":"move","x":6,"y":11}]],
        [["riko",{"k":"shoot","ref":{"u":"e10"}}],["gard",{"k":"move","x":9,"y":12}],["sena",{"k":"move","x":7,"y":12}]],
        [["gard",{"k":"push","ref":{"u":"e11"},"dir":3}],["sena",{"k":"move","x":6,"y":11}],["riko",{"k":"shoot","ref":{"u":"e4"}}]],
        [["gard",{"k":"move","x":9,"y":12}],["sena",{"k":"move","x":8,"y":12}],["riko",{"k":"shoot","ref":{"u":"e4"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["gard",{"k":"move","x":9,"y":11}],["sena",{"k":"move","x":10,"y":12}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["gard",{"k":"push","ref":{"u":"e11"},"dir":1}],["sena",{"k":"move","x":9,"y":11}]],
        [["gard",{"k":"move","x":8,"y":10}],["sena",{"k":"move","x":8,"y":11}],["riko",{"k":"shoot","ref":{"u":"e6"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"move","x":7,"y":10}],["sena",{"k":"move","x":8,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"push","ref":{"o":"c2"},"dir":1}],["sena",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"push","ref":{"o":"c1"},"dir":1}],["sena",{"k":"move","x":6,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}]],
      ],
    },
    // ガルド＋トビ：出発の升のそばで受ける。岩人形は爆風で段から落とす・発破（10手番）
    'GT': {
      pre: [["riko",{"k":"move","x":9,"y":11}]],
      turns: [
        [["tobi",{"k":"blast","x":7,"y":7}],["gard",{"k":"move","x":10,"y":10}],["riko",{"k":"shoot","ref":{"u":"e1"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e12"}}],["tobi",{"k":"blast","x":11,"y":7}]],
        [["tobi",{"k":"blast","x":11,"y":8}],["gard",{"k":"push","ref":{"u":"e14"},"dir":3}],["riko",{"k":"shoot","ref":{"u":"e5"}}]],
        [["tobi",{"k":"blast","x":11,"y":7}],["riko",{"k":"shoot","ref":{"u":"e11"}}]],
        [["tobi",{"k":"blast","x":11,"y":7}],["gard",{"k":"push","ref":{"u":"e3"},"dir":3}],["riko",{"k":"shoot","ref":{"u":"e11"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["gard",{"k":"move","x":9,"y":10}],["tobi",{"k":"blast","x":8,"y":8}]],
        [["tobi",{"k":"blast","x":11,"y":7}],["gard",{"k":"move","x":11,"y":10}],["riko",{"k":"shoot","ref":{"u":"e6"}}]],
        [["tobi",{"k":"blast","x":11,"y":7}],["gard",{"k":"push","ref":{"o":"o3"},"dir":2}],["riko",{"k":"shoot","ref":{"u":"e6"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"push","ref":{"o":"c2"},"dir":1}],["tobi",{"k":"blast","x":8,"y":9}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"move","x":7,"y":10}],["tobi",{"k":"blast","x":6,"y":9}]],
      ],
    },
    // セナ＋トビ：同じく。爆風と高所の矢（10手番）
    'ST': {
      pre: [["riko",{"k":"move","x":9,"y":11}]],
      turns: [
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["sena",{"k":"freeze","ref":{"u":"e2"}}],["tobi",{"k":"blast","x":8,"y":8}]],
        [["riko",{"k":"shoot","ref":{"u":"e12"}}],["sena",{"k":"freeze","ref":{"u":"e3"}}],["tobi",{"k":"blast","x":8,"y":7}]],
        [["tobi",{"k":"blast","x":11,"y":9}],["sena",{"k":"freeze","ref":{"u":"e14"}}],["riko",{"k":"pull","ref":{"u":"e14"},"dir":1}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["sena",{"k":"freeze","ref":{"u":"e8"}}],["tobi",{"k":"blast","x":11,"y":8}]],
        [["riko",{"k":"shoot","ref":{"u":"e5"}}],["sena",{"k":"freeze","ref":{"u":"e13"}}],["tobi",{"k":"blast","x":7,"y":8}]],
        [["tobi",{"k":"blast","x":11,"y":7}],["sena",{"k":"move","x":9,"y":10}],["riko",{"k":"shoot","ref":{"u":"e11"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["sena",{"k":"move","x":10,"y":10}],["tobi",{"k":"blast","x":11,"y":6}]],
        [["tobi",{"k":"blast","x":11,"y":7}],["sena",{"k":"move","x":8,"y":10}],["riko",{"k":"shoot","ref":{"u":"e6"}}]],
        [["tobi",{"k":"blast","x":8,"y":8}],["sena",{"k":"move","x":7,"y":10}],["riko",{"k":"shoot","ref":{"u":"e7"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}]],
      ],
    },
    // トビ＋ナギ：爆風と、あおいで段から落とす（7手番）
    'TN': {
      pre: [["riko",{"k":"move","x":9,"y":11}]],
      turns: [
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["tobi",{"k":"blast","x":7,"y":7}],["nagi",{"k":"waft","ref":{"o":"c2"},"dir":1}]],
        [["riko",{"k":"shoot","ref":{"u":"e9"}}],["tobi",{"k":"blast","x":11,"y":5}],["nagi",{"k":"move","x":10,"y":10}]],
        [["tobi",{"k":"blast","x":11,"y":8}],["riko",{"k":"shoot","ref":{"u":"e11"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["tobi",{"k":"blast","x":11,"y":7}],["nagi",{"k":"waft","ref":{"o":"o2"},"dir":3}]],
        [["tobi",{"k":"blast","x":11,"y":6}],["nagi",{"k":"waft","ref":{"u":"e8"},"dir":3}],["riko",{"k":"shoot","ref":{"u":"e8"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e11"}}],["tobi",{"k":"blast","x":8,"y":8}],["nagi",{"k":"waft","ref":{"o":"c4"},"dir":1}]],
        [["tobi",{"k":"blast","x":11,"y":3}]],
      ],
    },
    // ガルド＋ナギ：出発の升のそばで受け、狼はあおいで・押して落とす。岩人形は一体を谷へ、残りは矢（19手番）
    'GN': {
      pre: [["riko",{"k":"move","x":9,"y":11}]],
      turns: [
        [["gard",{"k":"move","x":10,"y":10}],["nagi",{"k":"waft","ref":{"u":"riko"},"dir":2}],["riko",{"k":"pull","ref":{"u":"e1"},"dir":1}]],
        [["gard",{"k":"push","ref":{"u":"e2"},"dir":3}],["nagi",{"k":"move","x":10,"y":10}],["riko",{"k":"shoot","ref":{"u":"e2"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e12"}}],["gard",{"k":"push","ref":{"u":"e9"},"dir":3}]],
        [["nagi",{"k":"waft","ref":{"u":"e3"},"dir":2}],["gard",{"k":"push","ref":{"u":"e9"},"dir":3}],["riko",{"k":"shoot","ref":{"u":"e5"}}]],
        [["nagi",{"k":"waft","ref":{"u":"riko"},"dir":2}],["gard",{"k":"push","ref":{"u":"e8"},"dir":3}],["riko",{"k":"shoot","ref":{"u":"e8"}}]],
        [["gard",{"k":"push","ref":{"u":"e13"},"dir":3}],["nagi",{"k":"move","x":9,"y":10}],["riko",{"k":"shoot","ref":{"u":"e13"}}]],
        [["nagi",{"k":"waft","ref":{"o":"c2"},"dir":3}],["gard",{"k":"push","ref":{"o":"c2"},"dir":2}],["riko",{"k":"shoot","ref":{"u":"e6"}}]],
        [["gard",{"k":"push","ref":{"o":"c2"},"dir":0}],["nagi",{"k":"waft","ref":{"o":"c2"},"dir":0}],["riko",{"k":"shoot","ref":{"u":"e10"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["gard",{"k":"push","ref":{"u":"e11"},"dir":1}],["nagi",{"k":"move","x":9,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["gard",{"k":"move","x":7,"y":10}]],
        [["gard",{"k":"move","x":6,"y":10}],["riko",{"k":"shoot","ref":{"u":"e6"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["gard",{"k":"push","ref":{"o":"c1"},"dir":1}],["nagi",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["gard",{"k":"move","x":4,"y":10}],["nagi",{"k":"move","x":5,"y":10}]],
        [["nagi",{"k":"move","x":3,"y":10}],["gard",{"k":"move","x":2,"y":10}],["riko",{"k":"shoot","ref":{"u":"e4"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"move","x":2,"y":11}],["nagi",{"k":"move","x":2,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"move","x":3,"y":11}],["nagi",{"k":"move","x":4,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["gard",{"k":"move","x":4,"y":11}],["nagi",{"k":"move","x":5,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}]],
      ],
    },
    // セナ＋ナギ：同じく。凍らせて足止め、狼はあおいで落とす。岩人形は矢（21手番）
    'SN': {
      pre: [["riko",{"k":"move","x":9,"y":11}]],
      turns: [
        [["riko",{"k":"shoot","ref":{"u":"e2"}}],["sena",{"k":"freeze","ref":{"u":"e2"}}],["nagi",{"k":"move","x":9,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e12"}}],["sena",{"k":"freeze","ref":{"u":"e9"}}],["nagi",{"k":"waft","ref":{"o":"c2"},"dir":1}]],
        [["riko",{"k":"shoot","ref":{"u":"e9"}}],["sena",{"k":"freeze","ref":{"u":"e1"}}],["nagi",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e5"}}],["sena",{"k":"freeze","ref":{"u":"e1"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e13"}}],["sena",{"k":"freeze","ref":{"u":"e13"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["sena",{"k":"freeze","ref":{"u":"e1"}}],["nagi",{"k":"move","x":6,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e14"}}],["sena",{"k":"freeze","ref":{"u":"e14"}}],["nagi",{"k":"waft","ref":{"o":"c1"},"dir":3}]],
        [["riko",{"k":"shoot","ref":{"u":"e10"}}],["sena",{"k":"freeze","ref":{"u":"e8"}}],["nagi",{"k":"move","x":7,"y":11}]],
        [["riko",{"k":"shoot","ref":{"u":"e8"}}],["sena",{"k":"move","x":11,"y":11}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["nagi",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["nagi",{"k":"waft","ref":{"o":"c1"},"dir":2}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["nagi",{"k":"move","x":5,"y":10}]],
        [["riko",{"k":"move","x":10,"y":12}],["nagi",{"k":"waft","ref":{"o":"c1"},"dir":2}]],
        [["nagi",{"k":"move","x":3,"y":10}],["sena",{"k":"move","x":10,"y":11}],["riko",{"k":"shoot","ref":{"u":"e11"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e11"}}],["nagi",{"k":"move","x":4,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e11"}}],["nagi",{"k":"move","x":5,"y":10}]],
        [["riko",{"k":"shoot","ref":{"o":"ic1"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e11"}}],["nagi",{"k":"waft","ref":{"u":"riko"},"dir":0}]],
        [["nagi",{"k":"waft","ref":{"u":"riko"},"dir":0}],["riko",{"k":"shoot","ref":{"u":"e7"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["nagi",{"k":"move","x":10,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}]],
      ],
    },
    // ガルド＋ナギ（地形で岩人形を倒す手順）：谷のふちで受け、木箱・つららを上から当てて岩人形を三体（30手番。手は長いが、矢で削らない）
    'GN:terrain': {
      pre: [["riko",{"k":"move","x":6,"y":12}],["riko",{"k":"move","x":6,"y":11}]],
      turns: [
        [["riko",{"k":"shoot","ref":{"u":"e1"}}],["gard",{"k":"push","ref":{"o":"c2"},"dir":2}],["nagi",{"k":"waft","ref":{"u":"riko"},"dir":3}]],
        [["riko",{"k":"shoot","ref":{"u":"e2"}}],["gard",{"k":"push","ref":{"u":"e2"},"dir":3}],["nagi",{"k":"waft","ref":{"o":"c1"},"dir":2}]],
        [["nagi",{"k":"waft","ref":{"o":"c2"},"dir":2}],["gard",{"k":"push","ref":{"u":"e14"},"dir":3}],["riko",{"k":"shoot","ref":{"u":"e1"}}]],
        [["riko",{"k":"shoot","ref":{"u":"e14"}}],["gard",{"k":"push","ref":{"u":"e9"},"dir":1}],["nagi",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e12"}}],["gard",{"k":"push","ref":{"u":"e8"},"dir":0}],["nagi",{"k":"waft","ref":{"o":"c2"},"dir":2}]],
        [["riko",{"k":"shoot","ref":{"u":"e5"}}],["gard",{"k":"push","ref":{"u":"e8"},"dir":0}],["nagi",{"k":"waft","ref":{"u":"riko"},"dir":0}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["nagi",{"k":"waft","ref":{"u":"e13"},"dir":1}]],
        [["riko",{"k":"shoot","ref":{"u":"e11"}}],["nagi",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e10"}}],["nagi",{"k":"move","x":8,"y":10}]],
        [["nagi",{"k":"move","x":6,"y":10}],["riko",{"k":"move","x":7,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["nagi",{"k":"waft","ref":{"u":"riko"},"dir":2}]],
        [["riko",{"k":"shoot","ref":{"u":"e4"}}],["nagi",{"k":"move","x":6,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["nagi",{"k":"move","x":4,"y":10}]],
        [["riko",{"k":"move","x":3,"y":10}],["nagi",{"k":"move","x":2,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}]],
        [["riko",{"k":"move","x":2,"y":11}],["nagi",{"k":"waft","ref":{"u":"riko"},"dir":0}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["nagi",{"k":"move","x":1,"y":10}]],
        [["riko",{"k":"shoot","ref":{"u":"e7"}}],["nagi",{"k":"move","x":2,"y":9}]],
        [["riko",{"k":"shoot","ref":{"u":"e11"}}],["nagi",{"k":"move","x":3,"y":8}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}],["nagi",{"k":"move","x":3,"y":7}]],
        [["riko",{"k":"shoot","ref":{"o":"ic1"}}],["nagi",{"k":"waft","ref":{"o":"c3"},"dir":1}]],
        [["riko",{"k":"move","x":6,"y":10}],["nagi",{"k":"waft","ref":{"o":"c3"},"dir":1}]],
        [["riko",{"k":"move","x":8,"y":10}],["nagi",{"k":"waft","ref":{"o":"o3"},"dir":2}]],
        [["riko",{"k":"move","x":10,"y":10}]],
        [["nagi",{"k":"move","x":4,"y":9}],["riko",{"k":"move","x":11,"y":10}]],
        [["riko",{"k":"move","x":10,"y":9}],["nagi",{"k":"move","x":5,"y":9}]],
        [["nagi",{"k":"move","x":6,"y":9}],["riko",{"k":"move","x":9,"y":9}]],
        [["riko",{"k":"move","x":7,"y":9}],["nagi",{"k":"move","x":8,"y":9}]],
        [["riko",{"k":"pull","ref":{"o":"c4"},"dir":2}],["nagi",{"k":"waft","ref":{"o":"c4"},"dir":1}]],
        [["riko",{"k":"shoot","ref":{"u":"e6"}}]],
      ],
    },
  },
};

// 手順を通す。返り値：{ ok, turns, escortHurt, taken, downs, log, st }
function runPlan(id, pk, plan, o) {
  o = o || {};
  const def = D.MAPS[id];
  const st = S.create(def, { party: V.PARTY[pk], up: Object.assign({}, o.up || V.STORY), hpb: o.hpb === undefined ? V.HPB[id] : o.hpb });
  if (def.startFight) S.startCombat(st, def.startFight, []);
  const log = [];
  const ids = S.heroes(st).map(h => h.id);
  let escortHurt = 0, taken = 0, downs = 0, ok = true, fightTurns = 0;
  const mainGrp = plan.grp || (id === 'm12' ? 2 : 1);
  const botFight = () => { let g = 0; while (st.mode === 'combat' && st.grp !== mainGrp && g++ < 30) { BOT.playerPhase(st, 'greedy'); if (st.mode === 'combat') S.endPlayerPhase(st); } };
  const label = (h, I) => h + ':' + I.k + (I.ref ? '>' + (I.ref.u || I.ref.o) : '') + (I.x !== undefined ? '@' + I.x + ',' + I.y : '') + (I.dir !== undefined ? '/d' + I.dir : '');
  const doAct = (h, I) => {
    const p = S.plan(st, h, I);
    if (!p.ok) { log.push('  NG ' + label(h, I) + ' → ' + p.why); ok = false; return false; }
    const ev = flat(S.apply(st, p));
    const c = ev.find(e => e.k === 'caption');
    log.push('  ' + label(h, I) + (c ? ' 「' + c.text + '」' : ''));
    return true;
  };
  for (const [h, I] of plan.pre || []) { if (!doAct(h, I)) break; botFight(); }
  for (let t = 0; ok && st.mode === 'combat' && !st.lost && t < 40; t++) {
    const acts = (plan.turns || [])[t];
    const esc = S.escorts(st).filter(n => n.found && !n.safe).map(n => n.id + '@' + n.x + ',' + n.y + ' 体力' + n.hp).join(' ');
    log.push('第' + st.turn + '手番' + (esc ? '  けが人 ' + esc : '') + '  敵 ' + S.liveEnemies(st).filter(e => e.active).length);
    if (!acts) { const a = BOT.playerPhase(st, 'greedy'); log.push('  （ボット）' + a.join(' ')); }
    else for (const [h, I] of acts) { if (h === 'bot') { const a = BOT.playerPhase(st, 'greedy'); log.push('  （ボット）' + a.join(' ')); break; } if (!doAct(h, I)) break; if (st.mode !== 'combat') break; }
    if (!ok || st.mode !== 'combat') break;
    for (const e of flat(S.endPlayerPhase(st))) {
      const u = e.id && S.unitById(st, e.id);
      if (e.k === 'dmg' && u && u.escort) escortHurt += e.n;
      if (e.k === 'dmg' && ids.includes(e.id)) taken += e.n;
      if (e.k === 'ko' && ids.includes(e.id)) downs++;
    }
    fightTurns++;
  }
  const done = !!st.flags.cleared && !st.lost;
  return { ok: ok && done, turns: st.stats.fightLen ? st.stats.fightLen[mainGrp] : fightTurns, escortTurn: st.stats.escortTurn, escortHurt, taken, downs, log, st };
}

module.exports = { PLANS, runPlan };
if (require.main === module) {
  const id = process.argv[2] || 'm12';
  const only = process.argv[3] && !process.argv[3].startsWith('-') ? process.argv[3] : null;
  let all = true;
  for (const pk of Object.keys(PLANS[id] || {})) {
    if (only && pk !== only) continue;
    const r = runPlan(id, pk.split(':')[0], PLANS[id][pk]);
    if (process.argv.includes('-v')) console.log(r.log.join('\n'));
    const golem = (r.st.stats.foeKo || []).filter(e => e.k === 'icegolem');
    console.log((r.ok ? 'OK ' : 'NG ') + id + ' ' + pk + ' 戦いの手番 ' + r.turns + (id === 'm12' ? ' けが人が着いた手番 ' + r.escortTurn + ' けが人の受けた傷 ' + r.escortHurt : '') + ' 仲間の受けた傷 ' + r.taken + ' 倒れた ' + r.downs
      + (id === 'm13' ? ' 岩人形の倒れ方 ' + golem.map(e => e.how).join(',') : ''));
    if (!r.ok || (id === 'm12' && r.escortHurt)) all = false;
  }
  process.exit(all ? 0 : 1);
}
