// v0.8：通常プレイの正式なバランス（Rn）。比較用の R・R7 の定義は変えない。
'use strict';
module.exports = function (S, D, C, ok) {
  ok(S.OFFICIAL_MODEL === 'Rn' && Object.hasOwn(S.MODELS, S.OFFICIAL_MODEL), 'v0.8 正式なモデルは Rn');
  // 比較用の三つの定義（v0.7 の比較結果を再現するため、そのまま）
  ok(S.MODELS.R === S.BAL && S.MODELS.Rn === S.BAL, 'R と Rn の数値は共通の表');
  ok(S.MODELS.R7.push === 2 && S.MODELS.R7.bearPush === 3 && S.MODELS.R7.frost === 2, 'R7 は押す2・熊の籠手3・霜2');
  ok(S.BAL.push === 1 && S.BAL.bearPush === 2 && S.BAL.frost === 1, '正式：押す1・熊の籠手2・霜1（R7 は採らない）');
  ok(S.BAL.snowgobHp === 4 && S.BAL.wolfHp === 4 && S.BAL.fall2 === 1 && S.BAL.fall3 === 4 && S.BAL.rock === 4 && S.BAL.drop === 4 && S.BAL.snow.join() === '0,3,4,5' && S.BAL.bow2Heavy === 1, '正式：雪小鬼・雪狼4・落下1/4・大岩4・落ちる物4・雪玉3/4/5・風切りの弓は重い敵に+1');
  ok(!!S.FULL_COUNT.Rn && !S.FULL_COUNT.R && !S.FULL_COUNT.R7, 'lite の敵を出すのは Rn だけ');
  // モデルを指定しない（通常の依頼・既定の検証）と正式なモデル。依頼を始めたときの敵の数
  const total = (st) => S.enemies(st).length + (st.hidden || []).length + st.waves.reduce((n, w) => n + w.units.length, 0);
  for (const [id, n, parts] of [['m10', 16, [4, 5, 7]], ['m12', 13, [2, 5, 3, 3]], ['m13', 14, [14]]]) {
    const st = S.create(D.MAPS[id], {});
    ok(st.model === 'Rn' && total(st) === n, 'v0.8 既定の ' + id + '：' + st.model + '・' + total(st) + '体');
    const now = id === 'm12' ? [S.enemies(st).length, (st.hidden || []).length, ...st.waves.map(w => w.units.length)]
      : id === 'm10' ? [S.enemies(st).length, ...st.waves.map(w => w.units.length)] : [S.enemies(st).length];
    ok(now.join() === parts.join(), 'v0.8 ' + id + ' の内訳 ' + now.join('・'));
  }
  // m12：見張り2・護衛戦の開始5（追っ手 雪狼4・氷の岩人形1）・第3手番3・第5手番3
  { const st = S.create(D.MAPS.m12, {});
    ok(st.hidden.filter(e => e.k === 'wolf').length === 4 && st.hidden.filter(e => e.k === 'icegolem').length === 1 && st.waves.every(w => w.units.every(u => u.k === 'wolf')), 'v0.8 m12 護衛戦の開始は雪狼4・氷の岩人形1、波は雪狼'); }
  // m14 の波の体力3 はモデルによらない
  { const st = S.create(D.MAPS.m14, {});
    ok(st.waves.every(w => w.units.every(u => u.hp === 3)), 'v0.8 m14 の波の敵は体力3'); }
  // 評価用の保存は、選んだモデルのまま（R・Rn・R7 を残す）
  for (const m of ['R', 'Rn', 'R7']) {
    const p = C.evaluationProfile('C', m, 'standard');
    ok(p.evaluation.model === m, '評価用の保存のモデル ' + m);
  }
};
