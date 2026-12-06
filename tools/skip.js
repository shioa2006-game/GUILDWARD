// GUILDWARD — 手順（tools/routes.js）の「とばす条件」の判定（solve_check.js・compare.js で共通。ページの中は playthrough.py の SKIP_JS）
// 書き方：フラグの名前／ice:x,y（もう凍っている）／gone:id／down:id（はね橋が下りている）／at:id:x,y・yle:id:y（仲間の位置）／
//   v0.4：dry:x,y（もう水ではない）／found:id・safe:id（救助の人）／ox:id:x・oxle:id:x・oyle:id:y（物の位置）／
//         reach:x,y（仲間がそこへ歩ける）／free:x,y（のれる物がのっていない）／a|b（どれか）／!a（反対）
'use strict';
function skipped(S, st, c) {
  if (c.includes('|')) return c.split('|').some(q => skipped(S, st, q));
  if (c[0] === '!') return !skipped(S, st, c.slice(1));
  const [k, a, b] = c.split(':');
  const xy = (q) => q.split(',').map(Number);
  if (k === 'dry') { const [x, y] = xy(a); return !'wr'.includes(st.t[S.idx(st, x, y)]); }
  if (k === 'found' || k === 'safe') { const u = S.unitById(st, a); return !!u && !!u[k]; }
  if (k === 'ox' || k === 'oxle' || k === 'oyle') { const o = S.objById(st, a); return !o || o.gone || (k === 'ox' ? o.x === +b : k === 'oxle' ? o.x <= +b : o.y <= +b); }
  if (k === 'reach') { const [x, y] = xy(a); return S.partyReach(st).has(S.idx(st, x, y)); }
  if (k === 'free') { const [x, y] = xy(a); return !S.surface(st, x, y).top; }
  if (k === 'at') { const u = S.unitById(st, a); const [x, y] = xy(b); return !!u && u.x === x && u.y === y; }
  if (k === 'yle') { const u = S.unitById(st, a); return !!u && u.y <= +b; }
  if (k === 'down') return !!(S.objById(st, a) || {}).down;
  if (k === 'gone') { const o = S.objById(st, a); return !o || o.gone; }
  if (k === 'ice') { const [x, y] = xy(a); return st.t[S.idx(st, x, y)] === 'i'; }
  return !!st.flags[c];
}
// 物の番号 '@x,y'：その升にある押せる物（戦いで倒れた氷の岩人形が残した氷のかたまり、など）
function resolveRef(S, st, intent) {
  if (!(intent.ref && typeof intent.ref.o === 'string' && intent.ref.o[0] === '@')) return intent;
  const [x, y] = intent.ref.o.slice(1).split(',').map(Number);
  // 重なっているときは、いちばん上の物（下の物は「上に物がのっている」で動かせない。v0.10：粘体の氷のかたまりが重なることがある）
  const o = st.objs.filter(q => !q.gone && q.x === x && q.y === y && S.PUSHABLE.includes(q.k)).sort((a, b) => (b.z || 0) - (a.z || 0))[0];
  return Object.assign({}, intent, { ref: { o: o ? o.id : 'none' } });
}
module.exports = { skipped, resolveRef };
