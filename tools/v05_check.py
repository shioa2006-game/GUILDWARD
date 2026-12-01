# GUILDWARD v0.5 の画面の確かめ（Playwright + Edge ヘッドレス。人の保存データにはさわらない：新しいブラウザの中だけ）
# 使い方: python tools/v05_check.py [--shots DIR] [--only m12|m14|m13|ending]
#   m12：ねぐらの印と指したときの文／見つけると組2が起きる／白い点線＝実際の歩み（数手番）／けが人が倒れたときの画面と「戦いの前にもどる」（近道は残る）／
#        戦いの途中の保存と「つづきから」／戦いの途中で二人とも着いたら「ギルドへ帰る」
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from playthrough import PRESET_JS, URL

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else None
ONLY = args[args.index('--only') + 1] if '--only' in args else None
if SHOTS:
    os.makedirs(SHOTS, exist_ok=True)
res = []


def check(c, msg):
    res.append((bool(c), msg))
    print(('OK  ' if c else 'NG  ') + msg)


with sync_playwright() as p:
    br = p.chromium.launch(channel='msedge')
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.goto(URL + '?test=4')
    pg.wait_for_timeout(600)

    def W(ms):
        pg.wait_for_timeout(ms)

    def shot(name):
        if SHOTS:
            pg.screenshot(path=os.path.join(SHOTS, name + '.png'))

    def idle(limit=20):
        t0 = time.time()
        while time.time() - t0 < limit:
            if not pg.evaluate('G21.busy()'):
                W(120)
                if not pg.evaluate('G21.busy()'):
                    return
            W(80)

    def to_px(x, y):
        r = pg.evaluate("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return [r.left, r.top, r.width / 1280]; })()")
        return r[0] + x * r[2], r[1] + y * r[2]

    def click(x, y):
        X, Y = to_px(x, y); pg.mouse.click(X, Y); W(60)

    def hover(x, y):
        X, Y = to_px(x, y); pg.mouse.move(X, Y); W(120)

    def btn(key):
        bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == key]
        if not bs:
            raise RuntimeError('ボタンがない: ' + key)
        click(bs[0]['x'], bs[0]['y']); W(150)

    def key(k):
        pg.keyboard.press(k); W(60)

    def act(hero, intent):
        r = pg.evaluate('([h, i]) => { const p = G21.act(h, i); return { ok: p.ok, why: p.why }; }', [hero, intent])
        idle()
        return r

    # ---------------- m12 ----------------
    if ONLY in (None, 'm12'):
        pg.evaluate(PRESET_JS, 'trio2'); W(500)
        # 依頼をはじめる（ギルドの画面を通さず、ゲームの「出発」と同じ startMission で）。組1は消しておく（下見を短く）
        pg.evaluate("G21.mission('m12', ['gard', 'sena'], (st) => { for (const e of G21.S.enemies(st)) { e.ko = true; e.gone = true; } })")
        idle(); W(600)
        for _ in range(6):
            key('Space'); W(200)
        idle()
        dens = pg.evaluate("G21.state().objs.filter(o => o.k === 'den' && !o.gone).map(o => [o.x, o.y])")
        v07 = pg.evaluate("!!G21.S.MODELS")
        total = 8 if v07 else 11
        check(len(dens) == total and pg.evaluate("!G21.state().units.some(u => u.grp === 2)"), 'm12：初期の追っ手と波の全ねぐら。組2は地図にいない')
        # ねぐらを指すと「雪狼のねぐら。いまは静か」（指した升の文。立てる・ふさがない）
        pg.evaluate("G21.lookAt(4, 10)"); W(500)
        c = pg.evaluate("G21.cellScreen(6, 8)")   # v0.6：追っ手のねぐら (6,8)
        hover(c['x'], c['y']); W(200)
        tip = pg.evaluate("(() => { const h = G21.hover(); return h ? JSON.stringify(h) : '' })()")
        shot('m12_01_den_hover')
        txt = pg.evaluate("(() => { const st = G21.state(); const hv = G21.G.hv; if (!hv || !hv.cell) return ''; const dn = st.objs.find(o => !o.gone && o.k === 'den' && o.x === hv.cell[0] && o.y === hv.cell[1]); return dn ? 'den' : 'cell ' + hv.cell.join(','); })()")
        check(txt == 'den', 'm12：ねぐらの升を指すと、ねぐらの文が出る（' + txt + '）')
        # 近道を一つ（A：木箱をガルドが2回押す）用意して、見つける
        r1 = act('gard', {'k': 'push', 'ref': {'o': 'cA'}, 'dir': 3}); r2 = act('gard', {'k': 'push', 'ref': {'o': 'cA'}, 'dir': 3})
        check(r1['ok'] and r2['ok'] and pg.evaluate("G21.S.objById(G21.state(), 'cA').y") == 3, 'm12：ガルドが木箱を2回押して、近道 A（下り段）')
        check(any('下りられる' in b for b in pg.evaluate('G21.bubbles()')), 'm12：近道をひらいたときのひとこと')
        r = act('riko', {'k': 'move', 'x': 11, 'y': 1})
        idle(); W(800); idle()   # 戦いの中の Space は「手番を終える」なので押さない（吹き出しは待てば消える）
        st = pg.evaluate("(() => { const st = G21.state(); return { mode: st.mode, grp: st.grp, found: G21.S.escorts(st).every(n => n.found), foes: st.units.filter(u => u.team === 'e' && !u.ko).length }; })()")
        check(st['mode'] == 'combat' and st['grp'] == 2 and st['found'] and st['foes'] == (4 if v07 else 5), 'm12：見つけると、組2「追っ手」がねぐらから起きて戦い ' + json.dumps(st))
        pg.evaluate("G21.lookAt(11, 2)"); W(500)
        shot('m12_02_found_dotted')
        # 白い点線（予告）と、実際の歩み：冒険者は何もせず手番を終える。三手番ぶん、毎回くらべる
        same = 0
        for t in range(3):
            fc = pg.evaluate("JSON.stringify((G21.intentsNow().escort || []).map(r => [r.id, r.path[r.path.length - 1].slice(0, 2)]))")
            key('Space'); idle(); W(300)
            if pg.evaluate('G21.G.loseMenu') or pg.evaluate("G21.state().mode") != 'combat':
                break
            now = pg.evaluate("JSON.stringify(G21.S.escorts(G21.state()).filter(n => !n.safe || true).map(n => [n.id, [n.x, n.y]]))")
            if fc == now:
                same += 1
            else:
                print('   予告', fc, '実際', now)
        check(same == 3, 'm12：白い点線の止まる升と、敵の手番のあとの実際の升が同じ（' + str(same) + '/3 手番）')
        shot('m12_03_turn3')
        # 戦いの途中で保存 → 読みなおし → つづきから
        pg.evaluate("window.APP21.save()")
        before = pg.evaluate("JSON.stringify({ t: G21.state().turn, e: G21.S.escorts(G21.state()).map(n => [n.x, n.y, n.hp]) })")
        pg.reload(); W(800)
        btn('cont'); W(1200); idle()
        after = pg.evaluate("JSON.stringify({ t: G21.state().turn, e: G21.S.escorts(G21.state()).map(n => [n.x, n.y, n.hp]) })")
        check(before == after and pg.evaluate("G21.state().mode") == 'combat', 'm12：戦いの途中で保存して「つづきから」：手番・けが人の升と体力が同じ ' + after)
        # けが人が倒れたときの画面：キヌの体力を 1 にして、狼のとなりへ（この手番の敵の動きで倒れる）
        pg.evaluate("(() => { const st = G21.state(); const k = G21.S.unitById(st, 'kinu'); k.hp = 1; const w = st.units.find(u => u.k === 'wolf' && !u.ko); for (const [dx, dy] of G21.S.DIRS) { const x = k.x + dx, y = k.y + dy; if (G21.S.surface(st, x, y).stand && !G21.S.unitAt(st, x, y)) { w.x = x; w.y = y; w.z = G21.S.surface(st, x, y).z; break; } } G21.G.vs = G21.S.clone(st); })()")
        W(300)
        key('Space'); idle(); W(800)
        lm = pg.evaluate('G21.G.loseMenu')
        lb = [b['label'] for b in pg.evaluate('G21.buttons()') if b['key'] == 'retryFight']
        shot('m12_04_lose')
        check(lm and pg.evaluate("G21.state().loseWhy && G21.state().loseWhy.k") == 'escort', 'm12：けが人が倒れると失敗の画面（' + (lb[0] if lb else '') + '）')
        btn('retryFight'); W(800); idle()
        st = pg.evaluate("(() => { const st = G21.state(); return { mode: st.mode, found: G21.S.escorts(st).some(n => n.found), cA: G21.S.objById(st, 'cA').y, dens: st.objs.filter(o => o.k === 'den' && !o.gone).length }; })()")
        check(st['mode'] == 'explore' and not st['found'] and st['cA'] == 3 and st['dens'] == total, '「戦いの前にもどる」：見つける直前へ。つくった近道（木箱 (11,3)）は残る ' + json.dumps(st))
        shot('m12_05_retry')
        # 近道 B も用意（リコの引き鉤）してから、もう一度見つけ、手番を終えつづけて、戦いの途中で二人とも着く
        r3 = act('riko', {'k': 'pull', 'ref': {'o': 'cB'}, 'dir': 3})
        check(r3['ok'] and pg.evaluate("G21.S.objById(G21.state(), 'cB').y") == 7, 'リコの引き鉤で、近道 B（木箱を (11,7) へ）')
        act('riko', {'k': 'move', 'x': 11, 'y': 1}); W(800); idle()
        # 冒険者を、けが人の道の上からどかす（敵からは遠ざけない。ここでは歩みの確かめ）
        n = 0
        while pg.evaluate("G21.state().mode") == 'combat' and n < 12 and not pg.evaluate('G21.G.loseMenu'):
            # 狼は消し、氷の岩人形だけを、凍らせて残す（戦いは続く。けが人の歩みだけを見る）
            pg.evaluate("(() => { const st = G21.state(); for (const e of st.units) if (e.team === 'e' && !e.ko) { if (e.k === 'wolf') { e.ko = true; e.gone = true; } else e.frozen = 50; } G21.G.vs = G21.S.clone(st); })()")
            key('Space'); idle(); W(200); n += 1
        st = pg.evaluate("(() => { const st = G21.state(); return { mode: st.mode, cleared: !!st.flags.cleared, safe: G21.S.escorts(st).every(n => n.safe), turn: st.stats.escortTurn }; })()")
        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
        shot('m12_06_escort_done')
        check(st['cleared'] and st['safe'] and st['mode'] == 'explore' and 'goGuild' in keys, '戦いの途中で二人とも着く → 達成、残った敵は引きあげ、「ギルドへ帰る」が出る ' + json.dumps(st))

    # ---------------- m14（大猪）：帯・字幕・すき・毛皮・柱の名前 ----------------
    if ONLY in (None, 'm14'):
        pg.evaluate(PRESET_JS, 'm12'); W(500)
        pg.evaluate("G21.mission('m14', ['gard', 'nagi'], (st) => { st.waves = []; })")
        idle(); W(600)
        for _ in range(6):
            if not pg.evaluate('G21.G.camLook && G21.G.camLook.intro'):
                break
            click(640, 400); W(250)
        idle()
        pg.evaluate("window.__seen = { c2: [], bn: [] }; setInterval(() => { const G = G21.G; if (G.caption2 && !window.__seen.c2.includes(G.caption2.text)) window.__seen.c2.push(G.caption2.text); if (G.banner && !window.__seen.bn.includes(G.banner.text)) window.__seen.bn.push(G.banner.text); }, 30)")
        it = pg.evaluate("JSON.stringify(G21.intentsNow().find(r => r.id === 'e1'))")
        check('"line"' in it and '風の石' in it, 'm14 第1手番：うすい帯（次にねらう列。風の石の手前で止まる）が、手番の前に見えている')
        shot('m14_01_thin_band')
        key('Space'); idle(); W(400)
        cap2 = [t for t in pg.evaluate("window.__seen.c2") if 'ねらいを定めた' in t]
        check(cap2, 'はじめてねらいを定めたときの字幕「' + (cap2[0] if cap2 else '') + '」')
        it = pg.evaluate("JSON.stringify(G21.intentsNow().find(r => r.id === 'e1'))")
        check('"charge"' in it and 'wall' in it, '第2手番：赤い帯（突進の列）が、手番の前に見えている')
        shot('m14_02_red_band')
        # 柱の升を指すと、名前と性質（柱の絵は指せる物にしない：後ろの升を指せる）
        pg.evaluate("G21.lookAt(5, 11)"); W(400)
        c = pg.evaluate("G21.cellScreen(5, 11)")
        hover(c['x'], c['y'] + 4); W(200)
        hv = pg.evaluate("(() => { const hv = G21.G.hv; return hv && hv.obj ? hv.obj.k : hv && hv.cell ? 'cell ' + hv.cell.join(',') : ''; })()")
        check(hv == 'icepillar', '氷の柱の升を指すと、氷の柱の文が出る（' + hv + '）')
        shot('m14_03_pillar_hover')
        # 凍らせた番の帯（休む。ねらいは残る）：ナギではなく、凍らせる手の代わりに、ルールで凍らせて見る
        pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.k === 'boar'); b.frozen = 1; b.frozenBy = 'sena'; G21.G.vs = G21.S.clone(st); })()")
        pg.evaluate("G21.lookAt(7, 4)"); W(300)
        pg.mouse.move(5, 5); W(300)
        shot('m14_04_frozen_band')
        pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.k === 'boar'); b.frozen = 0; G21.G.vs = G21.S.clone(st); })()")
        # 目を回した見出し（はじめて）：柱の手前へ大猪を置き、柱へ向けて突進させる
        pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.k === 'boar'); b.x = 2; b.y = 11; b.z = G21.S.surface(st, 2, 11).z; b.aim = 0; for (const h of G21.S.heroes(st)) { h.x = 10 + (h.id === 'riko' ? 0 : h.id === 'gard' ? 1 : 2); h.y = 13; h.z = 3; } G21.G.vs = G21.S.clone(st); })()")
        W(300)
        key('Space'); W(900)
        shot('m14_05_flip')
        idle()
        bn = [t for t in pg.evaluate("window.__seen.bn") if '目を回した' in t]
        check(pg.evaluate("G21.state().units.find(u => u.k === 'boar').flipped") == 1 and bn, '柱へ突進 → 「大猪が目を回した！」の見出し（' + (bn[0] if bn else '') + '）')
        # 風鳴り石を三つ（ナギ）→ 毛皮の霜がはがれる
        pg.evaluate("(() => { const st = G21.state(); st.flags.w1 = true; st.flags.w2 = true; for (const o of st.objs) if (o.id === 'cm1' || o.id === 'cm2') o.rung = true; const n = G21.S.unitById(st, 'nagi'); n.x = 7; n.y = 11; n.z = 3; n.acted = false; n.mv = 4; G21.G.vs = G21.S.clone(st); })()")
        r = act('nagi', {'k': 'waft', 'ref': {'o': 'cm3'}})
        W(600)
        check(r['ok'] and pg.evaluate("G21.state().units.find(u => u.k === 'boar').furOff"), '三つめの風鳴り石：毛皮の霜がはがれる（' + str(r) + '）')
        shot('m14_06_furoff')

    # ---------------- 道具：熊の籠手の連ね押し（v0.4 からの申し送り。画面の見こみと結果） ----------------
    if ONLY in (None, 'tools'):
        pg.evaluate(PRESET_JS, 'm12all'); W(500)
        pg.evaluate("(() => { const p = G21.prof(); p.up.gauntlet2 = true; })()")
        pg.evaluate("G21.mission('m10', ['gard', 'sena'], (st) => { st.waves = []; for (const e of G21.S.enemies(st)) { e.ko = true; e.gone = true; } })")
        idle(); W(400)
        for _ in range(6):
            if not pg.evaluate('G21.G.camLook && G21.G.camLook.intro'):
                break
            click(640, 400); W(250)
        # 二匹の雪狼を、ガルドの前に縦に並べる（段のふちへ向けて）
        pg.evaluate("""(() => { const st = G21.state(); const S = G21.S;
          st.units = st.units.filter(u => u.team !== 'e');
          const mk = (id, x, y) => ({ id, k: 'wolf', team: 'e', x, y, z: S.surface(st, x, y).z, hp: 3, mhp: 3, mv: 5, acted: false, frozen: 0, flipped: 0, ko: false, face: 1, grp: 1, active: true, wake: 99 });
          st.units.push(mk('e91', 7, 9), mk('e92', 7, 10));
          const g = S.unitById(st, 'gard'); g.x = 7; g.y = 8; g.z = S.surface(st, 7, 8).z;
          st.mode = 'combat'; st.turn = 1; st.grp = 1; for (const h of S.heroes(st)) { h.acted = false; h.mv = S.movOf(h); }
          G21.G.vs = S.clone(st); G21.select('gard'); })()""")
        W(300)
        # 押す向きの側には二匹めの狼が立っているので、人と同じく視点を回して（Q/E）、押す側が手前に来ない向きでねらう
        pre, cp = None, None
        for rot in range(4):
            pg.evaluate("G21.lookAt(7, 9)"); W(400)
            cp = pg.evaluate("(() => { const c = G21.entCenter({ u: 'e91' }); const o = G21.dirOffset(1); return { x: c.x + o[0], y: c.y + o[1] }; })()")
            hover(cp['x'] + 30, cp['y'] + 30); hover(cp['x'] + 1, cp['y']); hover(cp['x'], cp['y']); W(250)
            h = pg.evaluate('G21.hover()')
            pre = h and h.get('cap')
            if pre and '連ね押し' in pre:
                break
            key('e'); W(500)
        shot('tools_01_chain_preview')
        check(pre and '連ね押し' in pre, '熊の籠手：押す前の見こみに「連ね押し！」（' + str(pre) + '）')
        X, Y = to_px(cp['x'], cp['y']); pg.mouse.down(); pg.mouse.up(); W(200); idle()
        post = pg.evaluate('G21.caption()')
        shot('tools_02_chain_result')
        check(post == pre, '熊の籠手：押したあとの字幕が、見こみと同じ（' + str(post) + '）')

    print('ERRORS:', errs[:10] if errs else 'なし')
    br.close()
ng = [m for ok, m in res if not ok]
print('確かめ', len(res), '件　NG', len(ng))
sys.exit(1 if ng else 0)
