/* 第三章 Mechanics Lab：画面（シナリオ選び・編成・切りかえ・仮の絵・予告）。
   本編の画面（js/main.js）はそのまま使い、足りない所だけを、main.js の拡張点（window.GW_EXT）から足す。絵は、既存の素材と図形の仮表示。 */
(function () {
  'use strict';
  const S = S21, D = D21, R = R21, X = window.GW_EXT, G = G21.G, GR = GWRender;
  const $ = (id) => document.getElementById(id);

  // ---------- 実証の地図と、キヌの名札を入れる ----------
  for (const id in C3SCEN.maps) D.MAPS[id] = C3SCEN.maps[id];
  for (const r of C3SCEN.reqs) if (!D.req(r.id)) D.REQUESTS.push(r);
  APP21.HC.kinu = S.HERO.kinu.color;
  APP21.VERBNAME.lure = '誘う（呼び子の笛）';

  const UI_KEY = 'guildward_ch3lab_ui';
  const COMP = ['gard', 'sena', 'tobi', 'nagi', 'kinu'];
  const LAB = { scen: 'c3a', party: ['kinu', 'gard'], tools: true, rule: { flow: false, mist: false, wind: false, lure: false }, lureOff: false, tint: null, started: false, log: [] };
  try { const o = JSON.parse(localStorage.getItem(UI_KEY) || 'null'); if (o && C3SCEN.maps[o.scen] && Array.isArray(o.party)) { LAB.scen = o.scen; LAB.party = o.party.filter(id => COMP.includes(id)).slice(0, 2); LAB.tools = o.tools !== false; Object.assign(LAB.rule, o.rule || {}); } } catch (e) { /* 初回 */ }
  const keep = () => { try { localStorage.setItem(UI_KEY, JSON.stringify({ scen: LAB.scen, party: LAB.party, tools: LAB.tools, rule: LAB.rule })); } catch (e) { /* 保存できなくても遊べる */ } };

  // ---------- 画面の大きさ（右に操作盤のぶんを空ける） ----------
  const cv = $('cv');
  function fit() {
    const w = Math.max(320, window.innerWidth - 340), h = window.innerHeight;
    const s = Math.min(w / 1280, h / 720);
    cv.style.width = Math.floor(1280 * s) + 'px'; cv.style.height = Math.floor(720 * s) + 'px';
  }
  window.addEventListener('resize', fit); fit();

  // ---------- キヌの操作：升を指すと「誘う」。聞こえる敵のいない升は「歩く」 ----------
  const kinuSel = () => { const u = G.st && S.unitById(G.st, G.sel); return u && u.k === 'kinu' && !u.ko ? u : null; };
  const lureOn = () => LAB.lureOff === !!G.keyShift;   // ボタンで切、Shift で一時的に逆
  // 舟の上の升：本編では「水の升」は凍らせる相手だが、舟があれば歩く先にする
  function raftCell(hv, finishPlan) {
    const st = G.st;
    if (hv.unit || !hv.cell) return false;
    const [x, y] = hv.cell;
    const sf = S.surface(st, x, y);
    if (!sf.top || sf.top.k !== 'raft') return false;
    const sel = S.unitById(st, G.sel);
    if (!sel || sel.ko) return false;
    const combat = st.mode === 'combat';
    if (combat && sel.acted && !(sel.k === 'kinu' && sel.mv > 0)) { hv.why = S.HERO[sel.k].name + 'は行動ずみ（Tab で次の仲間）'; return true; }
    hv.plan = S.plan(st, sel.id, { k: 'move', x, y }); hv.actor = sel.id;
    if (!hv.plan.ok) hv.why = hv.plan.why; else if (combat) finishPlan(hv);
    return true;
  }
  X.derive = function (hv, G0, finishPlan) {
    const st = G.st, u = kinuSel();
    if (!u) return raftCell(hv, finishPlan);
    const combat = st.mode === 'combat';
    if (hv.unit && hv.unit.team !== 'e') return false;       // 仲間・人は、いつもの選び方
    const cell = hv.unit ? [hv.unit.x, hv.unit.y] : hv.cell;
    if (!cell) return false;
    if (combat && u.acted) {
      // 吹いたあと：残りの移動で歩ける（吹いて、逃げる）
      if (hv.unit) { hv.why = 'キヌは、この手番はもう吹いた（残りの移動で歩ける）'; return true; }
      hv.plan = S.plan(st, u.id, { k: 'move', x: cell[0], y: cell[1] }); hv.actor = u.id;
      if (!hv.plan.ok) hv.why = u.mv > 0 ? hv.plan.why : 'キヌは行動ずみ（Tab で次の仲間）'; else finishPlan(hv);
      return true;
    }
    if (!lureOn()) return raftCell(hv, finishPlan);
    const p = S.plan(st, u.id, { k: 'lure', x: cell[0], y: cell[1] });
    if (!p.ok) { if (hv.unit) { hv.why = p.why; return true; } return raftCell(hv, finishPlan); }   // 聞こえる敵がいない升は、歩く
    hv.plan = p; hv.actor = u.id; hv.lure = cell;
    finishPlan(hv);
    return true;
  };
  X.buttons = function (button, G0, selU, refresh) {
    if (!selU || selU.k !== 'kinu' || (G.st.mode === 'combat' && selU.acted)) return;
    const on = lureOn();
    button('lureMode', '🎵 誘う：' + (on ? '入（升を指す）' : '切（歩く）') + '（Shift）', 14, 572, 290, 36, () => { LAB.lureOff = !LAB.lureOff; refresh(); }, { size: 15, bg: on ? 'rgba(120,80,170,0.92)' : 'rgba(60,56,80,0.92)' });
  };

  // ---------- 床の色：誘える升・音の聞こえる広さ ----------
  const man = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
  X.tint = function (tint, st) {
    LAB.tint = tint;
    const live = G.st;
    if (!live || G.busy || G.scene !== 'play') return;
    const u = kinuSel();
    if (!u || (live.mode === 'combat' && u.acted) || !lureOn()) return;
    const foes = S.liveEnemies(live).filter(e => !e.gone && !(e.frozen > 0) && !(e.flipped > 0) && !S.ENEMY[e.k].big);
    const far = (live.mode === 'combat' ? u.mv : 99) + C3.LURE.range;
    for (let y = 0; y < live.H; y++) for (let x = 0; x < live.W; x++) {
      if (man(x, y, u.x, u.y) > far) continue;
      if (!foes.some(e => man(e.x, e.y, x, y) <= C3.LURE.hear)) continue;
      const i = S.idx(live, x, y);
      if (live.t[i] === 'v') continue;
      if (!tint[i]) tint[i] = { c: '#c9a0ff', a: 0.13 + 0.05 * Math.sin(G.t * 3) };
    }
    const hv = G.hv;
    if (hv && hv.lure && hv.plan && hv.plan.ok) {
      const [bx, by] = hv.lure;
      for (let y = 0; y < live.H; y++) for (let x = 0; x < live.W; x++) {
        const d = man(x, y, bx, by);
        if (d > C3.LURE.hear || live.t[S.idx(live, x, y)] === 'v') continue;
        tint[S.idx(live, x, y)] = d === 0 ? { c: '#fff0a0', a: 0.62 } : { c: '#d8b0ff', a: 0.34 };
      }
    }
  };

  // ---------- 盤面の上の印：風・流れ・霧・誘う予告・流れの見こみ ----------
  const zOf = (st, x, y) => { const i = S.idx(st, x, y); if ('wr'.includes(st.t[i])) return st.h[i]; const sf = S.surface(st, x, y); return sf.void ? 0 : sf.z; };
  function arrow(c, x0, y0, x1, y1, col, w) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = 5;
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w || 1.5;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - L * Math.cos(a - 0.5), y1 - L * Math.sin(a - 0.5)); c.lineTo(x1 - L * Math.cos(a + 0.5), y1 - L * Math.sin(a + 0.5)); c.closePath(); c.fill();
  }
  X.overlay = function (c, st, G0, H) {
    const live = G.st;
    if (!live || !live.c3 || G.scene !== 'play') return;
    const c3 = live.c3, t = G.t;
    const P = (x, y, z) => R.projF(st, x, y, z);
    c.save();
    // 風の通り道・川の流れ：矢じるしが、向きへ流れていく
    if (c3.rule.flow) for (let y = 0; y < live.H; y++) for (let x = 0; x < live.W; x++) {
      const d = c3.flow[S.idx(live, x, y)];
      if (d < 0) continue;
      const water = C3.isWater(live, x, y);
      if (water && S.surface(live, x, y).top) continue;   // 舟の下は描かない
      const [dx, dy] = S.DIRS[d];
      const z = zOf(live, x, y) + 0.03;
      for (const off of [0, 0.5]) {
        const k = ((t * (water ? 0.5 : 0.9) + off) % 1) - 0.5;
        const [ax, ay] = P(x + dx * (k - 0.16), y + dy * (k - 0.16), z), [bx, by] = P(x + dx * k, y + dy * k, z);
        const [lx, ly] = P(x + dx * (k - 0.16) - dy * 0.17, y + dy * (k - 0.16) + dx * 0.17, z), [rx, ry] = P(x + dx * (k - 0.16) + dy * 0.17, y + dy * (k - 0.16) - dx * 0.17, z);
        c.globalAlpha = 0.75 * (1 - Math.abs(k) * 2) + 0.1;
        c.strokeStyle = water ? '#d8f0ff' : '#f4fbff'; c.lineWidth = water ? 1.2 : 1.6;
        c.beginPath(); c.moveTo(lx, ly); c.lineTo(bx, by); c.lineTo(rx, ry); c.stroke();
        if (!water) { c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
      }
    }
    // 霧：人や敵を隠さない、うすい白（升ごとに三つのかたまりが、ゆっくり動く）
    if (c3.rule.mist) for (let y = 0; y < live.H; y++) for (let x = 0; x < live.W; x++) {
      const i = S.idx(live, x, y);
      if (!c3.mist[i]) continue;
      const z = zOf(live, x, y);
      const [a0] = P(x - 0.5, y + 0.5, z), [a1] = P(x + 0.5, y - 0.5, z);
      const rw = Math.max(4, Math.abs(a1 - a0) / 2);
      // 升の形どおりのうすい白（どの升が霧かを、はっきりさせる）
      c.globalAlpha = 0.16; c.fillStyle = '#eef2f8';
      c.beginPath(); [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([ox, oy], k) => { const [qx, qy] = P(x + ox, y + oy, z + 0.02); if (k) c.lineTo(qx, qy); else c.moveTo(qx, qy); }); c.closePath(); c.fill();
      for (let k = 0; k < 3; k++) {
        const ph = t * 0.35 + i * 1.7 + k * 2.1;
        const [px, py] = P(x + 0.22 * Math.cos(ph), y + 0.22 * Math.sin(ph * 0.8), z + 0.25 + 0.2 * k);
        c.globalAlpha = 0.2;
        c.fillStyle = '#f2f5fa';
        c.beginPath(); c.ellipse(px, py, rw * (0.78 - 0.1 * k), rw * (0.42 - 0.06 * k), 0, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
    if (!G.busy && !G.loseMenu) {
      // 流れの見こみ（手番を終えたとき、敵が動く前に運ばれる先）
      const flow = live.mode === 'combat' && G.intents && G.intents.flow;
      const seen = new Set();
      for (const f of flow || []) {
        if (f.ref.o) { const o = S.objById(live, f.ref.o); if (o && o.k === 'raft') { const g = o.g || o.id; if (seen.has(g)) continue; seen.add(g); } }
        const [x0, y0] = P(f.from[0], f.from[1], f.from[2] + 0.5);
        const tz = f.lost ? f.from[2] : zOf(live, f.to[0], f.to[1]);
        const [x1, y1] = P(f.to[0], f.to[1], tz + 0.5);
        c.globalAlpha = 0.9;
        arrow(c, x0, y0, x1, y1, f.lost ? '#ff8a7a' : '#7fd0ff', 1.6);
        if (f.lost) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x1 - 4, y1 - 4); c.lineTo(x1 + 4, y1 + 4); c.moveTo(x1 + 4, y1 - 4); c.lineTo(x1 - 4, y1 + 4); c.stroke(); }
      }
      // 誘うの予告：寄ってくる道すじと行き先（本編の「写しで試す」予告をそのまま使う）
      const hv = G.hv;
      if (hv && hv.lure && hv.plan && hv.plan.ok && hv.pv) {
        for (const e of hv.pv.evs) {
          if (e.k !== 'walk' || !e.enemy) continue;
          c.globalAlpha = 0.95;
          for (let k = 1; k < e.path.length; k++) {
            const a = e.path[k - 1], b = e.path[k];
            const [x0, y0] = P(a[0], a[1], a[2] + 0.3), [x1, y1] = P(b[0], b[1], b[2] + 0.3);
            H.dashed(c, x0, y0, x1, y1, '#e6c8ff', 2, 2);
          }
          const last = e.path[e.path.length - 1];
          const [gx, gy] = P(last[0], last[1], last[2] + 0.05);
          R.diamondLine(c, Math.round(gx), Math.round(gy), 9, '#f0d8ff');
          c.fillStyle = '#f0d8ff'; c.beginPath(); c.arc(gx, gy - 7, 2.5, 0, 7); c.fill();
        }
        const [bx, by] = hv.lure;
        const [sx, sy] = P(bx, by, zOf(live, bx, by) + 1.3 + 0.12 * Math.sin(t * 6));
        c.globalAlpha = 1; c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
        c.lineWidth = 2.5; c.strokeStyle = '#2a1840'; c.strokeText('♪', sx, sy); c.fillStyle = '#fff0a0'; c.fillText('♪', sx, sy);
      }
      // 切りかえ「敵の手番に動く」：音の印のついた敵
      for (const e of live.units) if (e.lure && !e.ko) {
        const [sx, sy] = P(e.x, e.y, e.z + 1.6);
        c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.lineWidth = 2; c.strokeStyle = '#2a1840'; c.strokeText('♪', sx, sy); c.fillStyle = '#e6c8ff'; c.fillText('♪', sx, sy);
      }
    }
    c.restore();
  };

  // ---------- 舟の仮の絵（水面に浮く板。本編の「絵のない物」の描き口に足す） ----------
  const drawObj0 = R.proceduralObject;
  R.proceduralObject = function (c, st, o, t, disp) {
    if (o.k !== 'raft') return drawObj0.apply(this, arguments);
    const cam = R.displayCamera;
    if (!cam) return;
    const d = disp || o, size = cam.zoom * (d.spriteScale || 1);
    const [ax, ay] = GR.project(cam, d.x, d.y, d.z || 0);
    const inv = (p) => [ax + (p[0] - ax) / size, ay + (p[1] - ay) / size];
    const top = GR.tile(cam, d.x, d.y, d.z || 0).map(inv);
    const mid = [0, 1].map(j => top.reduce((s, p) => s + p[j], 0) / 4);
    const inset = top.map(p => [mid[0] + (p[0] - mid[0]) * 0.94, mid[1] + (p[1] - mid[1]) * 0.94]);
    GR.polygon(c, inset.map(p => [p[0], p[1] + 2]), '#4a3220');
    GR.polygon(c, inset, '#a87a48', '#5a3a1e');
    c.strokeStyle = 'rgba(70,44,22,0.75)'; c.lineWidth = 1;
    for (const k of [0.25, 0.5, 0.75]) {
      const a = [inset[0][0] + (inset[3][0] - inset[0][0]) * k, inset[0][1] + (inset[3][1] - inset[0][1]) * k];
      const b = [inset[1][0] + (inset[2][0] - inset[1][0]) * k, inset[1][1] + (inset[2][1] - inset[1][1]) * k];
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    }
    // 歩ける升・誘える升の色は、板の上にも出す
    const live = G.vs || G.st;
    const tint = LAB.tint && live && LAB.tint[S.idx(live, Math.round(d.x), Math.round(d.y))];
    if (tint) { c.save(); c.globalAlpha = tint.a; GR.polygon(c, inset, tint.c); c.restore(); }
  };

  // ---------- できごとの記録（字幕を、右の欄にも残す） ----------
  function note(evs) {
    const flat = []; const walk = (l) => { for (const e of l) { if (e.k === 'group') walk(e.evs); else flat.push(e); } }; walk(evs);
    for (const e of flat) if (e.k === 'caption' && e.text) LAB.log.unshift((G.st.mode === 'combat' ? '第' + G.st.turn + '手番　' : '探索　') + e.text);
    LAB.log = LAB.log.slice(0, 40);
    $('log').innerHTML = LAB.log.map(s => '<div>' + s.replace(/[<>&]/g, '') + '</div>').join('');
  }
  for (const name of ['apply', 'endPlayerPhase']) {
    const f = S[name];
    S[name] = function (st) { const evs = f.apply(this, arguments); if (st === G.st) { try { note(evs); } catch (e) { console.error(e); } } return evs; };
  }

  // ---------- 操作盤 ----------
  const NAME = (id) => S.HERO[id].name + '「' + S.HERO[id].verbName + '」';
  function build() {
    $('scen').innerHTML = '';
    for (const id in C3SCEN.notes) {
      const b = document.createElement('button');
      b.textContent = C3SCEN.notes[id].title; b.className = id === LAB.scen ? 'on' : '';
      b.onclick = () => { LAB.scen = id; keep(); build(); start(); b.blur(); };
      $('scen').appendChild(b);
    }
    $('party').innerHTML = '';
    for (const id of COMP) {
      const b = document.createElement('button');
      b.textContent = NAME(id); b.className = LAB.party.includes(id) ? 'on' : '';
      b.onclick = () => {
        if (LAB.party.includes(id)) LAB.party = LAB.party.filter(q => q !== id); else { LAB.party.push(id); if (LAB.party.length > 2) LAB.party.shift(); }
        keep(); build(); document.activeElement && document.activeElement.blur();
      };
      $('party').appendChild(b);
    }
    const n = C3SCEN.notes[LAB.scen];
    $('lead').textContent = n.lead;
    $('tries').innerHTML = n.tries.map(s => '<li>' + s + '</li>').join('');
    $('tools').checked = LAB.tools; $('r_flow').checked = LAB.rule.flow; $('r_mist').checked = LAB.rule.mist; $('r_wind').checked = LAB.rule.wind; $('r_lure').checked = LAB.rule.lure;
  }
  for (const [id, key] of [['r_flow', 'flow'], ['r_mist', 'mist'], ['r_wind', 'wind'], ['r_lure', 'lure']]) $(id).onchange = () => { LAB.rule[key] = $(id).checked; keep(); $(id).blur(); };
  $('tools').onchange = () => { LAB.tools = $('tools').checked; keep(); $('tools').blur(); };
  $('go').onclick = () => { start(); $('go').blur(); };

  function start() {
    if (LAB.party.length !== 2) { $('state').textContent = '同行する二人を選んでください（いま ' + LAB.party.length + ' 人）'; return; }
    Object.assign(C3.RULE, { flow: !LAB.rule.flow, mist: !LAB.rule.mist, windHeroes: !LAB.rule.wind, lureNow: !LAB.rule.lure });
    const prof = G21.newProfile();
    prof.roster = ['gard', 'sena', 'tobi', 'nagi'];
    prof.up.hook = true; prof.up.rope2 = true;                      // 物語で必ず持つ道具（長い鉤縄・引き鉤）
    if (LAB.tools) { for (const s of D.SHOP) if (s.who) prof.up[s.id] = true; prof.merit = 32; }
    LAB.lureOff = false; LAB.log = []; $('log').innerHTML = '';
    LAB.started = true; LAB.now = { scen: LAB.scen, party: LAB.party.slice() };
    build();
    G21.mission(LAB.scen, LAB.party.slice());
  }
  function status() {
    if (!LAB.started) return;
    // Lab では、ギルド・題字へは行かない（行ったら、同じ条件で始めなおす）
    if (G21.scene() !== 'play' && !G.trans) { start(); return; }
    const st = G.st; if (!st) return;
    const foes = S.liveEnemies(st).filter(e => !e.gone);
    const awake = foes.filter(e => e.active).length;
    const who = LAB.now.party.map(id => S.HERO[id].name).join('・');
    let s = C3SCEN.notes[LAB.now.scen].title + '／リコ・' + who + '　' + (st.mode === 'combat' ? '戦い 第' + st.turn + '手番' : '探索中') + '　のこりの敵 ' + foes.length + (foes.length - awake ? '（眠り ' + (foes.length - awake) + '）' : '');
    if (!foes.length) s += '　→ 敵をすべて倒した。条件を変えて「始めなおす」でくらべられます';
    if (st.lost) s += '　→ 全滅。「始めなおす」か、画面の「やりなおす」で';
    $('state').textContent = s;
  }
  setInterval(status, 400);
  window.C3LAB = { LAB, start, status };
  build();
  start();
})();
