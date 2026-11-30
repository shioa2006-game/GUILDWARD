// GUILDWARD 戦闘バランス研究：レポートに載せた表を、保存した結果から作りなおす
//   node design/data/balance_v07/tables.js stage3 [G0|G2|G3]   … 第3段階：モデルごと・依頼ごとの平均（P1・P4）
//   node design/data/balance_v07/tables.js plan <実験,…> [依頼]  … 計画型 P5：編成ごとの手番・受けた傷・倒れた仲間（モデルを横に並べる）
//   node design/data/balance_v07/tables.js mix <実験,…>          … 計画型 P5：倒し方の内わけ・一撃・敵の攻撃（モデルごと・依頼ごとの平均）
'use strict';
const R = require('./report.js');
const C = require('./compare.js');
const { MODELS } = require('./balance_models.js');
const p = (x) => isNaN(x) ? '―' : Math.round(x * 100) + '%';
const won = (r) => r.fightsOk === undefined ? r.ok : r.fightsOk;
const PAIRS = ['GS', 'GT', 'ST', 'GN', 'SN', 'TN'];
const NAME = { GS: 'ガルド＋セナ', GT: 'ガルド＋トビ', ST: 'セナ＋トビ', GN: 'ガルド＋ナギ', SN: 'セナ＋ナギ', TN: 'トビ＋ナギ' };

function stage3(g, models) {
  const have = (n) => require('fs').existsSync(require('path').join(__dirname, 'results', n + '.json'));
  const rows = R.load(['modelsA', 'models', 'models2', 'modelsR'].filter(have).join(',')).filter(r => r.g === g);
  models = models || [...new Set(rows.map(r => r.model))];
  const ids = [...new Set(rows.map(r => r.id))];
  console.log('| モデル | ' + ids.map(id => id + ' 勝ち | ' + id + ' 手番 | ' + id + ' 傷 | ' + id + ' 敵の攻撃 | ' + id + ' 一撃 | ' + id + ' 地形・仕掛け').join(' | ') + ' |');
  console.log('|' + ' --- |'.repeat(1 + ids.length * 6));
  for (const m of models) {
    const cells = [];
    for (const id of ids) { const q = rows.filter(r => r.model === m && r.id === id); if (!q.length) { cells.push('―', '―', '―', '―', '―', '―'); continue; } const s = C.stats(q); cells.push(p(s.win), isNaN(s.turns) ? '―' : s.turns.toFixed(1), Math.round(s.taken) + '%', s.atk.toFixed(1), p(s.one), p(s.terr + s.gim)); }
    console.log('| ' + m + ' | ' + cells.join(' | ') + ' |');
  }
}
// 計画型：編成ごと。セルは「手番／受けた傷%（倒れた仲間）」。見つからなければ ✗
function plan(names, onlyId, tag) {
  let rows = R.load(names).filter(r => r.policy === 'plan' && (tag === undefined ? !r.tag : r.tag === tag));
  if (onlyId) rows = rows.filter(r => r.id === onlyId);
  const models = [...new Set(rows.map(r => r.model))];
  const keys = [...new Set(rows.map(r => r.id + '|' + r.g))];
  console.log('| 依頼・装備 | 編成 | ' + models.join(' | ') + ' |');
  console.log('|' + ' --- |'.repeat(2 + models.length));
  for (const k of keys) for (const pk of PAIRS) {
    const [id, g] = k.split('|');
    const cells = models.map(m => { const r = rows.find(q => q.model === m && q.id === id && q.g === g && q.pk === pk); if (!r) return '―'; return won(r) ? r.turns + '手番／' + r.takenPct + '%' + (r.downs ? '（倒れ' + r.downs + '）' : '') + (r.escortDmg ? '［けが人 傷' + r.escortDmg + '］' : '') : '✗'; });
    console.log('| ' + id + ' ' + g + ' | ' + NAME[pk] + ' | ' + cells.join(' | ') + ' |');
  }
}
function mix(names, tag) {
  const rows = R.load(names).filter(r => r.policy === 'plan' && (tag === undefined ? true : (r.tag || '') === tag));
  const groups = [...new Set(rows.map(r => r.model + '|' + (r.tag || '') + '|' + r.id + '|' + (r.pk.includes('T') ? 'トビ入り' : 'トビなし')))];
  console.log('| モデル | 方針 | 依頼 | 組 | 見つかった | 手番 | 傷 | 倒れ | 敵の攻撃 | 攻撃前に倒れた敵 | 一撃 | 直接：地形：仕掛け | 一手で倒した最多 |');
  console.log('|' + ' --- |'.repeat(13));
  for (const gk of groups) {
    const [m, t, id, tb] = gk.split('|');
    const q = rows.filter(r => r.model === m && (r.tag || '') === t && r.id === id && (r.pk.includes('T') ? 'トビ入り' : 'トビなし') === tb);
    const s = C.stats(q); const w = q.filter(won);
    const nk = w.reduce((a, r) => a + r.nKilled, 0) || 1;
    console.log('| ' + [m, t === 'direct' ? '直接攻撃だけ' : t ? t : '何でも使う', id, tb, w.length + '/' + q.length, isNaN(s.turns) ? '―' : s.turns.toFixed(1), w.length ? Math.round(R.avg(w.map(r => r.takenPct))) + '%' : '―', R.avg(q.map(r => r.downs)).toFixed(1), w.length ? R.avg(w.map(r => r.enemyAttacks)).toFixed(1) : '―', w.length ? p(R.avg(w.map(r => r.nNoAtk / r.nFoes))) : '―', w.length ? p(R.avg(w.map(r => r.lightKilled ? r.oneDirect / r.lightKilled : 0))) : '―', w.length ? [w.reduce((a, r) => a + r.kDirect, 0), w.reduce((a, r) => a + r.kTerrain, 0), w.reduce((a, r) => a + r.kGimmick, 0)].map(x => Math.round(100 * x / nk)).join('：') : '―', Math.max(...q.map(r => r.bestMulti || 0))].join(' | ') + ' |');
  }
}
if (require.main === module) {
  const [mode, a, b, c] = process.argv.slice(2);
  if (mode === 'stage3') stage3(a || 'G2', b ? b.split(',') : null);
  else if (mode === 'plan') plan(a, b, c);
  else if (mode === 'mix') mix(a, b);
  else console.log('使い方は、このファイルの先頭の注釈を見る');
}
module.exports = { stage3, plan, mix, MODELS };
