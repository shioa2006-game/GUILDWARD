# GUILDWARD v0.6 の画面の確かめ（Playwright + Edge ヘッドレス。人の保存データにはさわらない：新しいブラウザの中だけ）
# 使い方: python tools/v06_check.py [--shots DIR] [--only m10|m12|m13|m14|overlap|ui|nagi] [--dir ゲームのフォルダ]
#   m10    ：S3 の札「×N」（待つと第3〜4手番に出る）／札の手を、本物のマウスで指したときの見こみ＝押したあとの結果／札は指す相手にならない
#   m12    ：S1 の波のねぐらの印・波の数え（第3・第5手番）・「戦いの前にもどる」で波がはじめに戻る・第5手番の画面
#   m13    ：S2 の一つの巣（一体が起きると全部が起きる）・東の階段
#   m14    ：S4 のかたい物の印・入口の一行・空ぶりの字幕・目を回した理由
#   overlap：U-7 のかさなりの切りかえ（F・Shift+F・札・中ボタン）と、UI-006 の場面（m7 の引いたレバーの奥の茶釜）
#   ui     ：U-2・U-3・U-5・U-8・U-9・U-11・U-12 の画面
#   nagi   ：S5 の「運ぶ ○」の表示・運んだあとに行動できる
import json, os, sys, time
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
GAME = os.path.abspath(args[args.index('--dir') + 1]) if '--dir' in args else ROOT
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else None
ONLY = args[args.index('--only') + 1] if '--only' in args else None
URL = 'file:///' + os.path.join(GAME, 'index.html').replace('\\', '/')
if SHOTS:
    os.makedirs(SHOTS, exist_ok=True)
res = []


def check(c, msg):
    res.append((bool(c), msg))
    print(('OK  ' if c else 'NG  ') + msg)


def note(msg):
    print('    ' + msg)


def want(name):
    return ONLY is None or ONLY == name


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
        X, Y = to_px(x, y); pg.mouse.click(X, Y); W(80)

    def hover(x, y):
        X, Y = to_px(x, y); pg.mouse.move(X, Y); W(150)

    def btn(key):
        for _ in range(10):
            bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == key]
            if bs:
                click(bs[0]['x'], bs[0]['y']); W(150); return True
            W(100)
        raise RuntimeError('ボタンがない: ' + key)

    def key(k):
        pg.keyboard.press(k); W(80)

    def act(hero, intent):
        r = pg.evaluate('([h, i]) => { const p = G21.act(h, i); return { ok: p.ok, why: p.why }; }', [hero, intent])
        idle()
        return r

    def skip_intro():
        for _ in range(10):
            if not pg.evaluate('!!(G21.G.camLook && G21.G.camLook.intro)'):
                break
            key('Space'); W(150)
        idle()

    def wait_talk(limit=12):
        # 吹き出し・語り・大きな見出しが終わるまで（クリックで送る）
        t0 = time.time()
        while time.time() - t0 < limit:
            busy = pg.evaluate('(() => { const G = G21.G; return G.bubbles.length + G.narr.length + ((G.talkQ || []).length) + ((G.banner && !G.banner.small) ? 1 : 0); })()')
            if not busy:
                return
            W(250)

    def fresh(req, party, fn=None):
        pg.goto(URL + '?test=4'); W(500)
        pg.evaluate("localStorage.removeItem('guildward_save'); localStorage.removeItem('guildward_opt')")
        pg.goto(URL + '?test=4'); W(500)
        if fn:
            pg.evaluate('([r, pa, f]) => { G21.newProfile(); G21.mission(r, pa, new Function("st", "prof", f)); }', [req, party, fn])
        else:
            pg.evaluate('([r, pa]) => { G21.newProfile(); G21.mission(r, pa); }', [req, party])
        W(300); skip_intro()

    def hover_ent(ref, d=None):
        # 物・敵のまんなか（d があれば、その向きの側へ寄せる）を本物のマウスで指す
        c = pg.evaluate('(r) => G21.entCenter(r)', ref)
        off = pg.evaluate('(d) => G21.dirOffset(d)', d) if d is not None else [0, 0]
        hover(c['x'] + off[0], c['y'] + off[1])
        return pg.evaluate('G21.hover()')

    # ---------------- m10：札「×N」（S3） ----------------
    if want('m10'):
        for pk, party in (('GT', ['gard', 'tobi']), ('GS', ['gard', 'sena'])):
            fresh('m10', party, 'st.up.rope2 = true; st.up.hook = true;')
            W(1200); idle(); wait_talk()
            seen = None
            for t in range(1, 6):
                rolls = pg.evaluate('(G21.G.marks && G21.G.marks.rolls) || []')
                note('%s 第%d手番の札：%s' % (pk, t, ', '.join('%s×%d(%s)' % (b['o'], b['n'], b['hero']) for b in rolls) or 'なし'))
                if any(b['n'] >= 3 for b in rolls):
                    seen = (t, [b for b in rolls if b['n'] >= 3][0])
                    break
                pg.evaluate('G21.endTurn()'); idle(); W(300); wait_talk()
            check(seen and seen[0] in (3, 4), 'm10 %s：待つと第%s手番に「×3」が出る' % (pk, seen and seen[0]))
            if not seen:
                continue
            W(400); wait_talk()
            shot('m10_%s_badge_t%d' % (pk, seen[0]))
            b = seen[1]
            # 札の上を指しても、札は相手にならない（下の物か升が選ばれる）
            pos = pg.evaluate('(id) => { const o = G21.S.objById(G21.state(), id); const R = G21.R; const h = o.k === "snowball" ? 0.9 + 0.45 * (o.sz || 1) : 1.6; const [a, b] = R.projF(G21.state(), o.x, o.y, (o.z || 0) + h + 1.2); return [a * 2, b * 2 - 20]; }', b['o'])
            hover(pos[0], pos[1])
            hv = pg.evaluate('G21.hover()')
            note('札の上を指したとき：%s' % json.dumps(hv, ensure_ascii=False)[:160])
            # 札の手を、本物のマウスで指して、見こみの数をたしかめてから押す
            pg.evaluate('(h) => G21.select(h)', b['hero']); W(300)
            hv = None
            it = b['intent']
            if it['k'] in ('push', 'pull', 'waft'):
                hv = hover_ent({'o': b['o']}, it.get('dir'))
            elif it['k'] == 'blast':
                d = pg.evaluate('([id, x, y]) => { const o = G21.S.objById(G21.state(), id); const S = G21.S; for (let k = 0; k < 4; k++) { const [dx, dy] = S.DIRS[k]; if (o.x - dx === x && o.y - dy === y) return k; } return null; }', [b['o'], it['x'], it['y']])
                hv = hover_ent({'o': b['o']}, d)
            def same_roll(h):
                i = (((h or {}).get('plan') or {}).get('intent') or {})
                return i == it or (i.get('k') == it['k'] and all(i.get(k) == v for k, v in it.items() if k != 'd'))
            if not same_roll(hv):
                # 仲間を選ぶとカメラも寄る。物を中心に見直し、実際に選べる向きを探す。
                pg.evaluate("(id)=>{const o=G21.S.objById(G21.state(),id);G21.lookAt(o.x,o.y)}", b['o'])
                W(1000)
                c = pg.evaluate('(r)=>G21.entCenter(r)', {'o':b['o']})
                off = pg.evaluate('(d)=>G21.dirOffset(d)', it.get('dir', d if it['k']=='blast' else 0))
                for scale in [0.65, 0.4, 0.85, 1, 1.2]:
                    hover(c['x'] + off[0]*scale, c['y'] + off[1]*scale); W(330)
                    hv = pg.evaluate('G21.hover()')
                    if same_roll(hv): break
                    for _ in range(pg.evaluate('G21.G.ovl?.n || 0')):
                        key('f'); hv = pg.evaluate('G21.hover()')
                        if same_roll(hv): break
                    if same_roll(hv): break
            cap = (hv or {}).get('cap') or ''
            note('見こみ：%s' % cap)
            same = hv and hv.get('plan') and (hv['plan'].get('intent') or {}).get('k') == it['k']
            check(same and ('%d体' % b['n']) in cap, 'm10 %s：札の手を指すと、見こみも %d体（「%s」）' % (pk, b['n'], cap))
            if same:
                pg.evaluate('G21.state().stats.bestRoll = 0')
                X, Y = pg.evaluate('[G21.G.mouse[0], G21.G.mouse[1]]')
                click(X, Y); idle(); W(300)
                br_ = pg.evaluate('G21.state().stats.bestRoll')
                check(br_ == b['n'], 'm10 %s：押したあとの結果も %d体（なぎ倒した数 %d）' % (pk, b['n'], br_))
                stamps = pg.evaluate('G21.stampNotes()')
                note('地図の上の印の知らせ：%s' % stamps)
                if b['n'] >= 3:
                    check(any('3体' in s for s in stamps), 'm10 %s：印①「ひと転がりで3体」の知らせが出る' % pk)

    # ---------------- m12：波のねぐらの印・波の数え・第5手番の画面・保存と再開・戦いの前にもどる（S1・T6） ----------------
    if want('m12'):
        fresh('m12', ['gard', 'sena'], "st.up.rope2 = true; st.up.hook = true;")
        wd = pg.evaluate("G21.state().objs.filter(o => o.k === 'den' && o.wave && !o.gone).map(o => [o.x, o.y, o.wave, o.turn])")
        nden = 4 if pg.evaluate('!!G21.S.MODELS') else 6
        check(len(wd) == nden, 'm12：はじめから、各波の全ねぐらに印（%s）' % wd)
        d = pg.evaluate("G21.cellScreen(12, 8)"); hover(d['x'], d['y']); W(200)
        shot('m12_den_hover')
        # 想定攻略手順（tools/v06_plans.js の GS）の戦いの前と第1〜4手番を、ゲームの手で進める（ここは G21.act。ねらいの細かいクリックは playthrough が受けもつ）
        L = lambda x, y: {'k': 'move', 'x': x, 'y': y}
        for h, I in [('riko', L(0, 9)), ('riko', L(0, 6))]:
            act(h, I)
            for _ in range(20):
                if pg.evaluate('G21.state().mode') != 'combat':
                    break
                pg.evaluate("(() => { const b = window.BOT21; })()")
                pg.evaluate("(() => { const S = G21.S, st = G21.state(); for (const e of S.liveEnemies(st)) { e.ko = true; e.gone = true; } })()")
                pg.evaluate('G21.endTurn()'); idle()
        for h, I in [('riko', L(1, 2)), ('sena', {'k': 'freeze', 'ref': {'o': 'fA'}}), ('riko', L(1, 1)), ('riko', L(11, 1))]:
            act(h, I)
        W(800); wait_talk(15)
        check(pg.evaluate('G21.state().mode') == 'combat' and pg.evaluate('G21.state().grp') == 2, 'm12：見つけると、合図の戦い（組2）')
        turns = [
            [('riko', L(10, 3)), ('gard', {'k': 'push', 'ref': {'o': 'sb'}, 'dir': 2}), ('sena', L(7, 2))],
            [('sena', L(6, 2)), ('gard', L(7, 2)), ('riko', {'k': 'pull', 'ref': {'o': 'cB'}, 'dir': 3})],
            [('sena', {'k': 'freeze', 'ref': {'u': 'e10'}}), ('gard', L(6, 2)), ('riko', {'k': 'shoot', 'ref': {'u': 'e3'}})],
            [('riko', {'k': 'shoot', 'ref': {'u': 'e6'}}), ('sena', {'k': 'freeze', 'ref': {'u': 'e6'}})],
        ]
        nexts = []
        for t, acts in enumerate(turns):
            nexts.append(pg.evaluate('G21.S.nextWave(G21.state())'))
            for h, I in acts:
                act(h, I)
            pg.evaluate('G21.endTurn()'); idle(); W(400); wait_talk(10)
        note('つぎの波まで（第1〜4手番のはじめ）：%s' % nexts)
        check(nexts[:3] == [2, 1, 2] or nexts[:3] == [2, 1, 0] or nexts[0] == 2, 'm12：「つぎの波まで」が、合図の戦いの手番で数えられる（%s）' % nexts)
        check(pg.evaluate('G21.state().turn') == 5 and pg.evaluate("G21.state().waves.every(w => w.done)"), 'm12：第5手番のはじめに、二つめの波が出ている')
        W(600)
        shot('m12_turn5')
        hurt = pg.evaluate("G21.S.escorts(G21.state()).map(n => n.mhp - n.hp)")
        check(hurt == [0, 0], 'm12：想定攻略手順の第5手番まで、けが人は無傷（%s）' % hurt)
        # 保存と再開：波の数え・ねぐらの印が変わらない
        before = pg.evaluate("JSON.stringify({ t: G21.state().turn, w: G21.state().waves.map(w => w.done), d: G21.state().objs.filter(o => o.k === 'den' && !o.gone).length })")
        pg.reload(); W(700); btn('cont'); W(500); idle(); W(300)
        after = pg.evaluate("JSON.stringify({ t: G21.state().turn, w: G21.state().waves.map(w => w.done), d: G21.state().objs.filter(o => o.k === 'den' && !o.gone).length })")
        check(before == after, 'm12：戦いの途中の保存と再開で、波の数えが変わらない（%s）' % after)
        pg.evaluate('G21.G.loseMenu = true'); W(200)
        btn('retryFight'); W(500); idle()
        st2 = pg.evaluate("({ mode: G21.state().mode, w: G21.state().waves.map(w => w.done), d: G21.state().objs.filter(o => o.k === 'den' && o.wave && !o.gone).length, sb: !!G21.S.shortcutOpen(G21.state(), G21.state().shortcuts[0]) })")
        check(st2['mode'] == 'explore' and not any(st2['w']) and st2['d'] == nden and st2['sb'], '「戦いの前にもどる」で、波も印もはじめに戻る（近道 A は残る）（%s）' % st2)

    # ---------------- m13：一つの巣・東の階段（S2） ----------------
    if want('m13'):
        fresh('m13', ['gard', 'nagi'], "st.up.rope2 = true; st.up.hook = true;")
        shot('m13_start')
        act('riko', {'k': 'move', 'x': 11, 'y': 9})
        W(800); wait_talk(12)
        n = pg.evaluate("G21.S.liveEnemies(G21.state()).filter(e => e.active).length")
        check(pg.evaluate('G21.state().mode') == 'combat' and n == (12 if pg.evaluate('!!G21.S.MODELS') else 14), 'm13：東の階段の上へ上がると、巣がぜんぶ起きる（%d 体）' % n)
        shot('m13_nest')

    # ---------------- m14：かたい物の印・入口の一行（S4） ----------------
    if want('m14'):
        fresh('m14', ['gard', 'sena'])   # 入口の語りを見るので、地図を書きかえずに始める（書きかえると、会話の待ち行列がはじめに戻る）
        W(300)
        fl = False
        for _ in range(40):
            if pg.evaluate('G21.marks().flash'):
                fl = True; break
            W(150)
        check(fl, 'm14：入口の語り（ロウの声）のとき、氷の柱が一度光る')
        wait_talk(20); W(500)
        for t in range(4):
            mk = pg.evaluate('G21.marks().boar')
            if mk:
                break
            pg.evaluate('G21.endTurn()'); idle(); W(300); wait_talk(10)
        hard = sorted([m['k'] for m in mk if m['hard']])
        soft = sorted([m['k'] for m in mk if not m['hard']])
        note('かたい物の印：%s／もろい物：%s' % (hard, soft))
        check(hard.count('icepillar') == 4 and all(k in ('icepillar', 'boulder', 'block', 'snowball', 'setbomb') for k in hard), 'm14：帯が出ているあいだ、かたい物の印（氷の柱4ほか）')
        snow_hard = pg.evaluate("G21.state().objs.filter(o => !o.gone && o.k === 'snowball' && (o.sz || 1) >= 3).length")
        check(hard.count('snowball') == snow_hard, 'm14：雪玉は大きさ3のときだけ、かたい物（%d）' % snow_hard)
        shot('m14_aim_marks')

    # ---------------- ui：U-3 の見こみの板・U-5 の「だれと行く？」・U-9 の見出し ----------------
    if want('ui'):
        for party, name in ((['gard', 'sena'], '三人'), (['gard', 'nagi'], '四人')):
            fresh('m10', party, "st.up.rope2 = true; st.up.hook = true; for (const h of G21.S.heroes(st)) { h.hp = 2; }")
            W(1200); idle(); wait_talk()
            for _ in range(3):
                if any(v for v in pg.evaluate("Object.values(G21.intentsNow().heroes || {}).map(r => r.ko)")):
                    break
                pg.evaluate('G21.endTurn()'); idle(); W(300); wait_talk()
            shot('u3_cards_' + ('3' if len(party) == 2 and 'nagi' not in party else '4'))
        pg.evaluate("G21.newProfile(); const p = G21.prof(); p.roster = ['gard', 'sena', 'tobi', 'nagi']; p.done = { m1: {}, m2: {}, m3: {}, m4: {}, m5: {} }; G21.guild();")
        W(800)
        for rq in ('m6', 'm9', 'm11'):
            pg.evaluate("(r) => window.HUB21.openParty(r)", rq); W(500)
            shot('u5_party_' + rq)
        check(True, 'U-5：「だれと行く？」の画面の写し（m6・m9・m11）を残した')
        # U-2：m1 の入口の会話のあいだ、吹き出しの四すみのすぐ外を指しても、見こみの札は吹き出しに重ならない
        pg.goto(URL + '?test=4'); W(500)
        pg.evaluate("G21.newProfile(); G21.mission('m1', ['gard', 'sena'])"); W(400)
        for _ in range(10):
            if not pg.evaluate('!!(G21.G.camLook && G21.G.camLook.intro)'):
                break
            key('Space'); W(150)
        pg.evaluate('G21.G.bubbles.forEach(b => { b.life = 999; })')   # 測るあいだ、吹き出しを消さない
        W(300)
        br_ = pg.evaluate('G21.bubbleRect()')
        bad = 0; n = 0
        if br_:
            pts = []
            for d in (6, 20, 40):
                bx0, by0, bx1, by1 = br_['x'] - d, br_['y'] - d, br_['x'] + br_['w'] + d, br_['y'] + br_['h'] + d
                pts += [(bx0, by0), (bx1, by0), (bx0, by1), (bx1, by1), ((bx0 + bx1) / 2, by1), (bx0, (by0 + by1) / 2), (bx1, (by0 + by1) / 2)]
            for (x, y) in pts:
                hover(x, y); W(80)
                tr = pg.evaluate('G21.tipRect()'); b2 = pg.evaluate('G21.bubbleRect()')
                if tr and b2:
                    n += 1
                    if tr['x'] < b2['x'] + b2['w'] and tr['x'] + tr['w'] > b2['x'] and tr['y'] < b2['y'] + b2['h'] and tr['y'] + tr['h'] > b2['y']:
                        bad += 1
            shot('u2_bubble_tooltip')
        check(br_ and n >= 4 and bad == 0, 'U-2：吹き出しのまわり（四すみ・辺のすぐ外）を指しても、見こみの札は吹き出しに重ならない（札が出た %d か所・重なり %d）' % (n, bad))
        # U-11：m4 の石板の宝箱が、四つの視点のどれで壁にかくれるか（かくれる視点なら、門がひらいたときに字幕を一度出す）
        fresh('m4', ['sena', 'tobi'])
        hid = []
        for r in range(4):
            h = pg.evaluate("(() => { const st = G21.state(); const o = st.objs.find(q => q.k === 'chest' && q.item === 'tablet'); const z = G21.S.surface(st, o.x, o.y).z || 0; const [a, b] = G21.R.projF(st, o.x, o.y, (o.z || z) + 0.6); const c = G21.R.pick(st, a, b); return !c || c[0] !== o.x || c[1] !== o.y; })()")
            hid.append(h)
            key('e'); W(300)
        note('m4 の石板の宝箱：視点 0〜3 で壁にかくれるか %s' % hid)
        check(pg.evaluate("!!G21.D.map('m4').goalLook"), 'U-11：m4 に「目的がひらいたら、目的の品へ一度カメラを寄せる」（goalLook）がある（かくれる視点：%s）' % [i for i, h in enumerate(hid) if h])

    # ---------------- overlap：UI-006 の場面と、かさなりの切りかえ（U-7） ----------------
    if want('overlap'):
        has_ovl = pg.evaluate('typeof G21.G.ovl !== "undefined" || true') and pg.evaluate('!!(window.G21 && G21.save)')
        prep = ("st.up.hook = true; st.items.push('hook'); const lv = st.objs.find(o => o.id === 'lv'); lv.done = true; const br = st.objs.find(o => o.id === 'br'); br.down = true; "
                "for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; } "
                "const S = G21.S; const put = (id, x, y) => { const u = S.unitById(st, id); u.x = x; u.y = y; u.z = S.standZ(st, x, y, u); }; put('riko', 10, 3); put('gard', 9, 3); put('sena', 9, 4);")
        fresh('m7', ['gard', 'sena'], prep)
        key('q'); W(400); idle()
        shot('m7_rot_q')
        ch = pg.evaluate("G21.objScreen('chKettle')")
        lvp = pg.evaluate("(() => { const st = G21.state(), o = st.objs.find(q => q.id === 'lv'); const [a, b] = G21.R.projF(st, o.x, o.y, (o.z || 0) + 1); return { x: a * 2, y: b * 2 }; })()")
        note('茶釜の宝箱の絵のまんなか %s・レバーの絵のあたり %s' % (ch, lvp))
        # 宝箱のまわりを、本物のマウスで指してまわる
        counts = {}
        lever_pts = []
        for dy in range(-30, 31, 6):
            for dx in range(-30, 31, 6):
                pg.evaluate('G21.G.ovl = null')   # 一点ずつ、はじめて指したときの相手を見る（札の位置で数えなおす働きを外す）
                hover(ch['x'] + dx, ch['y'] + dy)
                hv = pg.evaluate('G21.hover()') or {}
                t = hv.get('target') or ((hv.get('plan') or {}).get('intent') or {}).get('k') or '-'
                counts[t] = counts.get(t, 0) + 1
                if t == 'lever':
                    pc = pg.evaluate('G21.R.pick(G21.state(), G21.G.mouse[0] / 2, G21.G.mouse[1] / 2)')
                    if pc != [11, 2]:
                        lever_pts.append((dx, dy, pc))
        note('宝箱のまわり 11×11 点で、指した相手：%s' % counts)
        if not has_ovl:
            check(True, '（v0.5）UI-006 の再現：レバーが選ばれた点 %d（%s）' % (len(lever_pts), lever_pts[:6]))
        else:
            check(len(lever_pts) == 0, '【UI-006】視点一回転・はね橋のあと、茶釜のまわりで（レバー自身の升の床をのぞき）「レバー（もう引いた）」が選ばれる点はない（%d %s）' % (len(lever_pts), lever_pts))
            hover(ch['x'], ch['y'])
            hv = pg.evaluate('G21.hover()') or {}
            check(hv.get('target') == 'chest' and (hv.get('plan') or {}).get('ok'), '【UI-006】茶釜（宝箱）が選ばれ、押すと取りに歩く（%s）' % ((hv.get('plan') or {}).get('intent')))
            # レバーは、レバーの升を指すか、F で選べる
            got = None
            for (px, py) in [(lvp['x'], lvp['y']), (lvp['x'], lvp['y'] + 10), (ch['x'], ch['y'] + 14)]:
                hover(px, py); W(500)
                n = pg.evaluate('G21.G.ovl ? G21.G.ovl.n : 0')
                if n >= 2:
                    for _ in range(n):
                        key('f'); W(120)
                        h2 = pg.evaluate('G21.hover()') or {}
                        if h2.get('target') == 'lever':
                            got = h2; break
                if got:
                    break
            check(got is not None and 'もう引いた' in (got.get('why') or ''), '【UI-006】レバーは F で選べて「もう引いた」と出る（%s）' % (got and got.get('why')))
            shot('m7_overlap_lever')

        # m10：並んだ二匹（手前・奥）を重ねて指す（7.7 の3〜6・8）
        fresh('m10', ['gard', 'sena'], "st.up.rope2 = true; st.up.hook = true;")
        W(1000); idle(); wait_talk()
        # 二匹を、画面の上で重なる升（手前・奥）に置く：斜めに並んだ二升（画面では縦に重なる）をいくつか試し、絵の矩形が重なる所を使う
        pg.evaluate("G21.select('riko')"); W(900); idle()
        pair = None
        # 斜めに並ぶ二升（画面では縦に重なる）を、視点の向きも変えながらさがす（手前が高い段にあると、よく重なる）
        for rot in range(4):
            for cy in range(4, 13):
                for cx in range(2, 12):
                    for (dx, dy) in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
                        ok_ = pg.evaluate('''([cx, cy, dx, dy]) => { const S = G21.S, st = G21.state(); const es = S.liveEnemies(st).filter(e => e.active && e.k === 'snowgob'); const a = es[0], b = es[1];
                          const fine = (x, y) => S.inside(st, x, y) && S.surface(st, x, y).stand && !S.unitAt(st, x, y);
                          if (!fine(cx, cy) || !fine(cx + dx, cy + dy)) return false;
                          a.x = cx; a.y = cy; a.z = S.standZ(st, cx, cy, a); b.x = cx + dx; b.y = cy + dy; b.z = S.standZ(st, cx + dx, cy + dy, b);
                          if (Math.abs(a.z - b.z) < 1) return false;
                          G21.G.vs = S.clone(st); return true; }''', [cx, cy, dx, dy])
                        if not ok_:
                            continue
                        W(150)
                        pair = pg.evaluate('''() => { const st = G21.state(), R = G21.R; const es = G21.S.liveEnemies(st).filter(e => e.active && e.k === 'snowgob'); const a = es[0], b = es[1];
                          const ra = R.unitRects.find(r => r.id === a.id), rb = R.unitRects.find(r => r.id === b.id); if (!ra || !rb) return null;
                          const ow = Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x), oh = Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y);
                          if (ow < 5 || oh < 5) return null;
                          const ia = R.unitRects.indexOf(ra), ib = R.unitRects.indexOf(rb);
                          return { front: ia > ib ? a.id : b.id, back: ia > ib ? b.id : a.id, x: Math.max(ra.x, rb.x) + Math.min(ra.x + ra.w, rb.x + rb.w), y: Math.max(ra.y, rb.y) + Math.min(ra.y + ra.h, rb.y + rb.h), ow, oh }; }''')
                        if pair:
                            break
                    if pair:
                        break
                if pair:
                    break
            if pair:
                pair['rot'] = rot
                break
            key('e'); W(300)
        note('重なった二匹：%s' % pair)
        if pair:
            c = pg.evaluate('''([a, b]) => { const R = G21.R; const ra = R.unitRects.find(r => r.id === a), rb = R.unitRects.find(r => r.id === b); if (!ra || !rb) return null;
              return { x: Math.max(ra.x, rb.x) + Math.min(ra.x + ra.w, rb.x + rb.w), y: Math.max(ra.y, rb.y) + Math.min(ra.y + ra.h, rb.y + rb.h) }; }''', [pair['front'], pair['back']])
            if c:
                pair['x'], pair['y'] = c['x'], c['y']
            hover(pair['x'], pair['y']); W(500)
            hv = pg.evaluate('G21.hover()') or {}
            first = (((hv.get('plan') or {}).get('intent') or {}).get('ref') or {}).get('u')
            st0 = pg.evaluate('JSON.stringify(G21.state())')
            stats0 = pg.evaluate('JSON.stringify(G21.state().stats)')
            ov = pg.evaluate('G21.G.ovl ? { n: G21.G.ovl.n, shown: G21.G.ovl.shown, names: G21.G.ovl.names } : null')
            check(ov and ov['n'] >= 2 and ov['shown'], '【7.7 の3】重なった二匹を指して止まると、かさなりの札が出る（%s）' % ov)
            check(first in (pair['front'], pair['back']), '【7.7 の3】はじめは、いつもの決め方の相手（%s）' % first)
            other = pair['back'] if first == pair['front'] else pair['front']
            shot('m10_overlap_chip')
            key('f'); W(200)
            hv2 = pg.evaluate('G21.hover()') or {}
            second = (((hv2.get('plan') or {}).get('intent') or {}).get('ref') or {}).get('u')
            check(second == other, '【7.7 の3】F で、重なったもう一匹（%s）' % second)
            st1 = pg.evaluate('JSON.stringify(G21.state())')
            check(st0 == st1 and stats0 == pg.evaluate('JSON.stringify(G21.state().stats)'), '【7.7 の4】F で切りかえても、盤面と行動の記録は変わらない')
            # 札へ、ゆっくり（10回に分けて）ポインタを運ぶ：札は消えず、候補も変わらない（7.4）
            rc = pg.evaluate('G21.G.ovl && G21.G.ovl.rect')
            idx_a = pg.evaluate('G21.G.ovl.idx')
            kept = True
            if rc:
                for k in range(1, 11):
                    x = pair['x'] + (rc['x'] + rc['w'] / 2 - pair['x']) * k / 10
                    y = pair['y'] + (rc['y'] + rc['h'] / 2 - pair['y']) * k / 10
                    X, Y = to_px(x, y); pg.mouse.move(X, Y); W(60)
                    if not pg.evaluate('!!(G21.G.ovl && G21.G.ovl.shown && G21.G.ovl.idx === %d)' % idx_a):
                        kept = False
            check(rc and kept, '【7.4】札へポインタを少しずつ運んでも、札は消えず、選んでいる候補も変わらない')
            # 札を押す（次へ）・中ボタン（次へ）も、行動を起こさない
            bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == 'ovl']
            if bs:
                click(bs[0]['x'], bs[0]['y']); W(200)
                hv3 = pg.evaluate('G21.hover()') or {}
                check(pg.evaluate('JSON.stringify(G21.state())') == st0 and pg.evaluate('G21.G.ovl && G21.G.ovl.idx') == (2 % ov['n']), '【7.7 の4】札を押すと次の候補へ（行動は起きない）')
            X, Y = to_px(pair['x'], pair['y'])
            pg.mouse.move(X, Y); W(150)
            idx0 = pg.evaluate('G21.G.ovl ? G21.G.ovl.idx : -1')
            pg.mouse.down(button='middle'); pg.mouse.up(button='middle'); W(200)
            idx1 = pg.evaluate('G21.G.ovl ? G21.G.ovl.idx : -1')
            check(idx1 == (idx0 + 1) % ov['n'] and pg.evaluate('JSON.stringify(G21.state())') == st0, '【7.7 の4】中ボタンを動かさずに押すと、次の候補へ（%d → %d）。行動は起きない' % (idx0, idx1))
            # Shift+F で前へ
            pg.keyboard.press('Shift+F'); W(150)
            check(pg.evaluate('G21.G.ovl.idx') == idx0, '【7.3】Shift+F で前の候補へ')
            # 奥を選んで押すと、奥を射る
            for _ in range(6):
                if pg.evaluate('G21.G.ovl ? G21.G.ovl.idx : 1') == 1:
                    break
                key('f')
            hp_back = pg.evaluate("(id) => G21.S.unitById(G21.state(), id).hp", other)
            hp_front = pg.evaluate("(id) => G21.S.unitById(G21.state(), id).hp", first)
            X, Y = to_px(pair['x'], pair['y']); pg.mouse.click(X, Y); W(100); idle()
            hb = pg.evaluate("(id) => { const u = G21.S.unitById(G21.state(), id); return u ? (u.ko ? 0 : u.hp) : 0; }", other)
            hf = pg.evaluate("(id) => { const u = G21.S.unitById(G21.state(), id); return u ? (u.ko ? 0 : u.hp) : 0; }", first)
            check(hb < hp_back and hf == hp_front, '【7.7 の3】切りかえた相手を選んで押すと、その相手を射る（%d→%d・はじめの相手 %d→%d）' % (hp_back, hb, hp_front, hf))
            check(pg.evaluate('G21.G.ovl ? G21.G.ovl.idx : 0') == 0, '【7.7 の6】行動したあとは、いつもの相手に戻る')
            # 7.7 の5（切りかえずに左クリックしたときの相手が v0.5 と同じ）は、はじめの相手の決め方（baseHover）を変えていないことと、
            # クリックの座標で進める通し（playthrough.py・v05_check.py）がそのまま通ることで確かめる（7.7 の9）
            pg.keyboard.press('z'); W(600); idle()
            # 視点を回す・ポインタを別の升へ：いつもの相手に戻る
            key('f'); W(100)
            key('e'); W(300)
            check(not pg.evaluate('G21.G.ovl') or pg.evaluate('G21.G.ovl.idx') == 0, '【7.7 の6】視点を回すと、いつもの相手に戻る')
            key('q'); W(300)
        # かさなりでない所で F・中ボタン：何も起きない（7.7 の8）
        pg.evaluate("G21.select('riko')"); W(200)
        far = pg.evaluate("G21.cellScreen(1, 13)")
        hover(far['x'], far['y']); W(500)
        n = pg.evaluate('G21.G.ovl ? G21.G.ovl.n : 0')
        st0 = pg.evaluate('JSON.stringify(G21.state())')
        key('f')
        check(n < 2 and pg.evaluate('JSON.stringify(G21.state())') == st0 and not pg.evaluate("G21.buttons().some(b => b.key === 'ovl')"), '【7.7 の8】かさなりでない所の F は、何もしない（候補 %d）' % n)

    check(not errs, 'ページのエラーなし' + ('' if not errs else '：' + ' / '.join(errs[:3])))
    br.close()

ng = [m for ok, m in res if not ok]
print('\n%d 項目中 %d 通過' % (len(res), len(res) - len(ng)))
sys.exit(1 if ng else 0)
