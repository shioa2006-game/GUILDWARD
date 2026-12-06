/* 第三章の地図の下書き（ch3_maps_draft.js）を確かめて、設計書に載せる図（design/missions/chapter3/MAPS_DRAFT.md）を作る。

     node design/data/ch3_render_maps.js          … 確かめて、図を書き出す
     node design/data/ch3_render_maps.js --check  … 確かめるだけ

   確かめること（寸法と置き場所だけ。道すじ・手順・戦いの成立は確かめない）：
     - hmap・tmap・flow・mist の行数と幅が W×H に合っている
     - 谷（hmap の `.`）と tmap の `.` が同じ升にある
     - 物・敵・出発の升・同行の升が、地図の内にあり、谷・壁でない
     - 舟・流木・堰・水門は水の升にある。泳げない敵・仲間は水の升にいない（舟の上をのぞく）
     - 川の流れ（水の升の矢じるし）の先が、地図の外に出ない。風の通り道（陸の矢じるし）に霧が重なるのは「はじめは止まっている」通り道だけ
     - 出発の升どうし・物どうしが重ならない（吊り荷・踏み石・重さの床・板は、ほかの物や人と重なってよい） */
'use strict';
const fs = require('fs');
const path = require('path');
const { MAPS } = require('./ch3_maps_draft.js');

const SWIM = { kappa: 1, hanzaki: 1, wisp: 1, nushi: 1 }, FLY = { bat: 1 };
const ENAME = { goblin: '小鬼', archer: '骨の射手', slime: '粘体', bat: '洞コウモリ', golem: '岩人形', wisp: '水霊', kappa: '川小鬼', mistling: '霧ぼうず', hanzaki: 'はんざき', nushi: '霧喰いの主' };
const ESYM = { goblin: 'g', archer: 'a', slime: 's', bat: 'b', golem: 'G', wisp: 'u', kappa: 'k', mistling: 'n', hanzaki: 'H', nushi: 'N' };
const ONAME = { boulder: '大岩', crate: '木箱', block: '石のブロック', door: '戸', chest: '宝箱', hang: '吊り荷', raft: '舟', log: '流木', weir: '堰', wlever: '風の門のレバー', lever: 'レバー', target: '的', plate: '重さの床', step: '踏み石', dock: '荷揚げ場の板', mark: 'ヤシャの結び目', windstone: '風の石', gate: '水門', crystal: '霜の水晶', seal: '封印石', chime: '風鳴り石', goal: '目的の升', scenery: '景色' };
const OSYM = { boulder: 'O', crate: 'c', block: 'B', door: 'D', chest: '$', hang: '!', raft: '#', log: '=', weir: 'X', wlever: 'L', lever: 'l', target: 'T', plate: '_', step: '+', dock: 'P', mark: '%', windstone: 'S', gate: 'I', crystal: '*', seal: 'Z', chime: 'C', goal: '@', scenery: 'd' };
const OVER = { hang: 1, plate: 1, step: 1, dock: 1, goal: 1, mark: 1 };   // ほかの物・人と重なってよい物
const ONWATER = { raft: 1, log: 1, weir: 1, gate: 1 };
const DIR = { '>': [1, 0], 'v': [0, 1], '<': [-1, 0], '^': [0, -1] };

let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log('  NG ' + msg); } };

function check(m) {
  const { W, H } = m;
  for (const key of ['hmap', 'tmap', 'flow', 'mist']) {
    ok(m[key].length === H, m.id + ' ' + key + ' の行数 ' + m[key].length + ' ≠ ' + H);
    m[key].forEach((r, y) => ok(r.length === W, m.id + ' ' + key + ' y=' + y + ' の幅 ' + r.length + ' ≠ ' + W));
  }
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const T = (x, y) => m.tmap[y][x], Hh = (x, y) => m.hmap[y][x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    ok((Hh(x, y) === '.') === (T(x, y) === '.'), m.id + ' (' + x + ',' + y + ') 谷の印が hmap と tmap でちがう');
    const f = m.flow[y][x];
    if (f !== '.') {
      ok(!!DIR[f], m.id + ' (' + x + ',' + y + ') 流れの字 ' + f);
      ok(T(x, y) !== '.' && T(x, y) !== 'x', m.id + ' (' + x + ',' + y + ') 流れが谷・壁の上');
      const [dx, dy] = DIR[f] || [0, 0];
      if (T(x, y) === 'w') ok(inb(x + dx, y + dy), m.id + ' (' + x + ',' + y + ') 川の流れの先が地図の外');
      else if (m.mist[y][x] === 'm') ok(!!(m.off && m.off.length), m.id + ' (' + x + ',' + y + ') 通っている風の通り道に霧がある');
    }
  }
  const rafts = new Set(m.objs.filter(o => o.k === 'raft').map(o => o.x + ',' + o.y));
  const seen = new Map();
  for (const o of m.objs) {
    ok(inb(o.x, o.y), m.id + ' ' + o.id + ' が地図の外');
    if (!inb(o.x, o.y)) continue;
    ok(!!ONAME[o.k], m.id + ' ' + o.id + ' 知らない種類 ' + o.k);
    const t = T(o.x, o.y);
    ok(t !== '.' && (t !== 'x' || o.k === 'scenery'), m.id + ' ' + o.id + ' が谷・壁の上');
    if (ONWATER[o.k]) ok(t === 'w', m.id + ' ' + o.id + '（' + ONAME[o.k] + '）が水の升にない');
    else if (!OVER[o.k]) ok(t !== 'w' || rafts.has(o.x + ',' + o.y), m.id + ' ' + o.id + '（' + ONAME[o.k] + '）が水の中');
    if (!OVER[o.k]) { const k = o.x + ',' + o.y; ok(!seen.has(k), m.id + ' ' + o.id + ' と ' + seen.get(k) + ' が同じ升'); seen.set(k, o.id); }
  }
  const people = (m.start || []).concat(m.start2 || []).map((s, i) => ({ id: '出発' + (i + 1), x: s[0], y: s[1] }));
  if (m.guest) people.push(m.guest);
  if (m.escort) people.push(m.escort);
  const pseen = new Map();
  for (const p of people) {
    ok(inb(p.x, p.y) && T(p.x, p.y) !== '.' && T(p.x, p.y) !== 'x', m.id + ' ' + p.id + ' の升に立てない');
    ok(T(p.x, p.y) !== 'w' || rafts.has(p.x + ',' + p.y), m.id + ' ' + p.id + ' が水の中');
    const k = p.x + ',' + p.y; ok(!pseen.has(k) && !(seen.has(k) && !rafts.has(k)), m.id + ' ' + p.id + ' の升がふさがっている'); pseen.set(k, p.id);
  }
  for (const e of m.enemies) {
    ok(!!ENAME[e.k], m.id + ' 敵の種類 ' + e.k);
    ok(inb(e.x, e.y) && T(e.x, e.y) !== '.' && T(e.x, e.y) !== 'x', m.id + ' ' + e.k + ' (' + e.x + ',' + e.y + ') に立てない');
    if (inb(e.x, e.y) && T(e.x, e.y) === 'w') ok(SWIM[e.k] || FLY[e.k] || rafts.has(e.x + ',' + e.y), m.id + ' ' + ENAME[e.k] + ' (' + e.x + ',' + e.y + ') が水の中（泳げない）');
    const k = e.x + ',' + e.y; ok(!pseen.has(k), m.id + ' ' + e.k + ' (' + e.x + ',' + e.y + ') が人と同じ升'); pseen.set(k, e.k);
    const blocker = m.objs.find(o => o.x === e.x && o.y === e.y && !OVER[o.k] && o.k !== 'raft');
    ok(!blocker, m.id + ' ' + e.k + ' (' + e.x + ',' + e.y + ') が物（' + (blocker && blocker.id) + '）と同じ升');
  }
}

function grid(m, cell) {
  const head = '      x ' + Array.from({ length: m.W }, (_, x) => (x % 10)).join(' ') + ' ';
  const rows = [head];
  for (let y = 0; y < m.H; y++) rows.push((' y=' + y).padEnd(8) + Array.from({ length: m.W }, (_, x) => cell(x, y)).join(' ') + ' ');
  return '```\n' + rows.join('\n') + '\n```';
}

function render(m) {
  const out = [];
  out.push('## ' + m.id + '　' + m.name + '（' + m.W + '×' + m.H + '）');
  out.push('');
  out.push('**高さ**（`.` は谷）');
  out.push(grid(m, (x, y) => m.hmap[y][x]));
  out.push('');
  out.push('**地面と流れ**（g 草／d 土／s 砂／f 石／k 暗い石／p 板／w 水／x 立てない壁／`.` 谷。矢じるし `> v < ^` は、水の上なら川の流れ、陸の上なら風の通り道）');
  out.push(grid(m, (x, y) => m.flow[y][x] !== '.' ? m.flow[y][x] : m.tmap[y][x]));
  if (m.off) out.push('はじめは止まっている風の通り道：' + m.off.join('／') + '（風の門のレバーで通る）');
  out.push('');
  const at = {};
  for (const o of m.objs) { const k = o.x + ',' + o.y; if (!at[k] || OVER[at[k].k] || at[k].k === 'raft') at[k] = { k: o.k, s: OSYM[o.k] }; }
  for (const e of m.enemies) at[e.x + ',' + e.y] = { s: ESYM[e.k] };
  (m.start || []).forEach((s, i) => { at[s[0] + ',' + s[1]] = { s: String(i + 1) }; });
  (m.start2 || []).forEach((s, i) => { at[s[0] + ',' + s[1]] = { s: 'abc'[i] }; });
  if (m.guest) at[m.guest.x + ',' + m.guest.y] = { s: '4' };
  if (m.escort) at[m.escort.x + ',' + m.escort.y] = { s: 'Y' };
  out.push('**配置**（`-` 谷／`~` 水／`:` 霧／`·` 何もない升）');
  out.push(grid(m, (x, y) => { const a = at[x + ',' + y]; if (a) return a.s; const t = m.tmap[y][x]; return t === '.' ? '-' : t === 'x' ? '"' : t === 'w' ? '~' : m.mist[y][x] === 'm' ? ':' : '·'; }));
  const usedO = [...new Set(m.objs.map(o => o.k))], usedE = [...new Set(m.enemies.map(e => e.k))];
  out.push('記号：' + usedO.map(k => '`' + OSYM[k] + '` ' + ONAME[k]).concat(usedE.map(k => '`' + ESYM[k] + '` ' + ENAME[k])).join('／') + '／`"` 壁／`1〜3` 出発の升（1＝リコ）' + (m.start2 ? '／`a〜c` もう一つの入口' : '') + (m.guest ? '／`4` 同行のキヌ' : '') + (m.escort ? '／`Y` ヤシャ' : ''));
  out.push('');
  out.push('| 物（id） | 種類 | 升 | そなえ |');
  out.push('| --- | --- | --- | --- |');
  const rg = {};
  for (const o of m.objs) {
    if (o.k === 'raft') { (rg[o.g] = rg[o.g] || []).push('(' + o.x + ',' + o.y + ')'); continue; }
    const extra = [o.coins ? '銀貨' + o.coins : '', o.item ? '品 `' + o.item + '`' : '', o.charm ? 'お守り `' + o.charm + '`' : '', o.opens ? '`' + o.opens + '` をひらく' : '', o.lane ? '通り道' + o.lane : '', o.need ? o.need + ' だけ' : '', o.cargo ? '運ぶ荷' : '', o.guard ? '守る荷' : '', o.name || '', o.note || ''].filter(Boolean).join('・');
    out.push('| ' + o.id + ' | ' + ONAME[o.k] + ' | (' + o.x + ',' + o.y + ') | ' + extra + ' |');
  }
  for (const g of Object.keys(rg)) out.push('| raft' + g + ' | 舟（' + rg[g].length + '升） | ' + rg[g].join(' ') + ' | 先頭は一つめ |');
  out.push('');
  out.push('| 敵 | 升 | 組・波 | 起きる距離・そなえ |');
  out.push('| --- | --- | --- | --- |');
  for (const e of m.enemies) out.push('| ' + ENAME[e.k] + ' | (' + e.x + ',' + e.y + ') | ' + (e.wave ? '波' + e.wave : e.grp ? '組' + e.grp : '―') + ' | ' + [e.active ? 'はじめから戦い' : e.wake === 0 ? '合図で出る' : e.wake ? e.wake : '', e.boss ? '強敵' : '', e.note || ''].filter(Boolean).join('・') + ' |');
  const cnt = {}; for (const e of m.enemies) cnt[e.k] = (cnt[e.k] || 0) + 1;
  out.push('');
  out.push('敵の数：' + m.enemies.length + '体（' + Object.keys(cnt).map(k => ENAME[k] + cnt[k]).join('・') + '）');
  out.push('');
  return out.join('\n');
}

for (const id of Object.keys(MAPS)) check(MAPS[id]);
console.log('第三章の地図の下書き：' + Object.keys(MAPS).length + '枚　確かめ ' + checks + ' 項目　NG ' + fails);
if (fails) process.exit(1);
if (!process.argv.includes('--check')) {
  const head = [
    '# 第三章の地図の下書き（m15〜m22）',
    '',
    '**設計案の図。解き方に触れる。** 正式な地図データではない（`js/data.js` にも、第二章までの下書き `design/data/maps_draft.js` にも入れていない）。',
    'Mechanics Lab の地図（`tools/chapter3-lab/c3-scenarios.js`）とも別物：Lab は「決まりを試す箱庭」、こちらは「依頼の間取りの案」。',
    '',
    '- 出どころ：`design/data/ch3_maps_draft.js`。この文書は、そこから `node design/data/ch3_render_maps.js` で作った（手で直さない）。',
    '- **確かめたのは、寸法と、物・敵・出発の升の置き場所だけ**（同じ道具。' + checks + ' 項目）。道すじ・手順・戦いの成立・編成ごとの勝ち筋は、**確かめていない**。正式制作で、`design/data/check_maps.js` と同じ形の確認と、想定攻略手順を足す。',
    '- 座標 (x, y)：x は列（左から 0）、y は行（上から 0）。北は y が小さいほう、東は x が大きいほう。',
    '- 新しい物・敵（舟・吊り荷・流木・堰・風の門のレバー・踏み石・川小鬼・霧ぼうず・はんざき・霧喰いの主）の決まりは、`../../12_CHAPTER3_DESIGN.md` と `../../CHAPTER3_MECHANICS_SPEC.md`。',
    '',
    '---',
    '',
  ].join('\n');
  const body = Object.keys(MAPS).map(id => render(MAPS[id])).join('\n---\n\n');
  const dir = path.join(__dirname, '..', 'missions', 'chapter3');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'MAPS_DRAFT.md'), head + body);
  console.log('書き出し：design/missions/chapter3/MAPS_DRAFT.md');
}
