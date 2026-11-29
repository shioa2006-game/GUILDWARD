# GUILDWARD — v0.3.3 の直しを、ブラウザの画面で確かめる（攻略情報を含む）
#   python tools/v033_check.py DIR   … DIR に画面を撮る。Playwright＋Edge。ページは ?test=4（確認用の速さ）で開く
#   確かめること：
#     ①依頼2：受けなおし（ガルド＋トビ）で、堀のヒントに長い鉤縄の手・東の庭の鉄の輪を指すと鉤縄の見こみ・押すと渡る
#     ②依頼3：トビを見つけたとき、会話（吹き出し）→「トビが手を貸してくれる」→「戦い」の順に出る
#     ③依頼4：引き鉤がないとき、レバーは「引く道具があれば…」／引き鉤があれば、引く見こみ・押すと封印石が砕けて灯がともる
#     ④大うちわ：ナギの札の上の「あおぐ：3升／2升」ボタン・見こみの距離・2升で依頼8の石Bの重さの床へ
#     ⑤眠っている敵：戦いの中で、眠っている岩人形を指すと「この戦いに加わる」の見こみ・射ると加わる
#     ⑥同行の条件：いまの仲間では出発できない組がない／条件に合わない組（引き鉤を外した記録）は「出発」が押せず、理由が出る
#     ⑦前の版の「依頼のつづき」（依頼2。鉄の輪がない）から再開すると、鉄の輪が足される
#   記録は tools/playthrough.py の --from と同じく、ゲームのルールで組み立てる（その所までは、クリックで遊んでいない）。
#   地図の上の準備（敵を消す・その升へ動かす）も、ページの中の G21 で行う（画面で見たい所だけ、マウスで指す・押す）
import os, sys, json
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req   # 依頼板の章のタブ（v0.4.1）
from playthrough import PRESET_JS, URL
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else 'v033_shots'
os.makedirs(OUT, exist_ok=True)
res = []
def check(c, msg):
    res.append(('OK ' if c else 'NG ') + msg)
    print(('OK ' if c else 'NG ') + msg)

# 依頼1・2だけ済ませた記録（依頼3の初回のため）
EARLY_JS = '''() => {
  const S = G21.S, D = G21.D, C = G21.C;
  const p = G21.newProfile();
  for (const id of ['m1', 'm2']) { const st = S.create(D.map(D.req(id).map), C.carry(p, ['gard', 'sena'], id)); st.flags.cleared = true; C.complete(p, id, st); }
  C.buy(p, 'bow');   // 長弓（コウモリとの戦いの中から、眠っている岩人形に矢が届くように）
  G21.G.prof = p; G21.guild(); window.APP21.save(); return p.roster.join();
}'''

with sync_playwright() as p:
    br = p.chromium.launch(channel='msedge')
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    W = lambda ms: pg.wait_for_timeout(ms)
    def px(x, y):
        r = pg.evaluate("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return [r.left, r.top, r.width / 1280]; })()")
        return r[0] + x * r[2], r[1] + y * r[2]
    def hover(x, y):
        a, b = px(x, y); pg.mouse.move(a, b); W(100); pg.mouse.move(a + 1, b); W(150)
    def click(x, y):
        hover(x, y); pg.mouse.down(); pg.mouse.up()
    def buttons(): return pg.evaluate('G21.buttons()')
    def btn(k):
        W(200)
        reveal_req(pg, k, click)
        bs = [b for b in buttons() if b['key'] == k and not b['off']]
        if not bs: raise RuntimeError('ボタンがない ' + k + ' ' + str([b['key'] for b in buttons()]))
        click(bs[-1]['x'], bs[-1]['y'])
    def idle():
        W(150)
        for _ in range(250):
            if not pg.evaluate('G21.busy()'): break
            W(60)
        W(150)
    def shot(n): pg.screenshot(path=os.path.join(OUT, n + '.png'))
    def start(preset_js, arg=None):
        pg.goto(URL + '?test=4'); W(500)
        pg.evaluate("G21.setOpt({fast: true})")
        r = pg.evaluate(preset_js, arg) if arg is not None else pg.evaluate(preset_js)
        W(500); return r
    def mission(req, party, js=None):
        # 依頼を始める（js：地図の上の準備。st と prof を受けとる関数の本体）
        pg.evaluate("([r, pt, js]) => G21.mission(r, pt, js ? new Function('st', 'prof', js) : null)", [req, party, js])
        W(600); idle()
        for _ in range(30):
            if not pg.evaluate('G21.G.bubbles.length || G21.G.narr.length'): break
            W(150)
    def watch(n, step=80):
        # 吹き出し（先頭の一つ）・語り・大きな見出しを、画面に出た順に控える
        seen = []
        for _ in range(n):
            W(step)
            now = pg.evaluate('''(() => { const G = G21.G, out = [];
              if (G.banner && !G.banner.small) out.push('banner:' + G.banner.text);
              if (G.banner && G.banner.small) out.push('small:' + G.banner.text);
              if (G.narr.length) out.push('narr:' + G.narr[0].text);
              if (G.bubbles.length && !(G.banner && !G.banner.small && G.banner.t < G.banner.life - 0.3)) out.push(G.bubbles[0].who + ':' + G.bubbles[0].text);
              return out; })()''')
            for t in now:
                if t not in seen: seen.append(t)
        return seen

    # ===== ⑥ 同行の条件（第二章のあと：仲間4人・引き鉤） =====
    start(PRESET_JS, 'm8')
    blocked = pg.evaluate("['m1','m2','m3','m4','m5','m6','m7','m8'].map(id => id + ':' + G21.C.blockedPairs(G21.prof(), G21.D.req(id)).length).join(' ')")
    check(all(x.endswith(':0') for x in blocked.split()), '同行の条件：いまの仲間4人では、どの依頼にも出発できない組がない → ' + blocked)
    btn('h_board'); W(300); btn('req_m4'); W(300); shot('6a_board_m4')
    btn('take'); W(400)
    for _ in range(4):
        cur = pg.evaluate('HUB21.debug()')['pick']
        if sorted(cur) == ['gard', 'nagi']: break
        need = [x for x in ['gard', 'nagi'] if x not in cur]; extra = [x for x in cur if x not in ['gard', 'nagi']]
        btn('pick_' + (extra[0] if extra else need[0])); W(150)
    dep = [b for b in buttons() if b['key'] == 'depart']
    check(dep and not dep[0]['off'], '同行の条件：ガルド＋ナギは、依頼4に出発できる（封印石のレバーを引き鉤で）')
    shot('6b_party_m4_GN')
    # 引き鉤を外した記録（実際には起きない。表示の確かめのため、ページの中だけ）
    pg.evaluate("G21.prof().up.hook = false"); W(300)
    dep = [b for b in buttons() if b['key'] == 'depart']
    check(dep and dep[0]['off'], '（引き鉤がないとき）ガルド＋ナギは「出発」が押せない')
    shot('6c_party_m4_GN_blocked')
    btn('backboard'); W(300); btn('req_m4'); W(300); shot('6d_board_m4_blocked')
    pg.evaluate("G21.prof().up.hook = true")

    # ===== ④ 大うちわ：3升／2升（依頼8の受けなおし。石B） =====
    mission('m8', ['gard', 'sena'], "for (const e of G21.S.enemies(st)) { e.ko = true; e.gone = true; } const n = G21.S.unitById(st, 'nagi'); n.x = 10; n.y = 7; n.z = G21.S.standZ(st, 10, 7, n);")
    pg.keyboard.press('4'); W(250)
    bw = [b for b in buttons() if b['key'] == 'waftD']
    check(bw and '3升' in bw[0]['label'], '大うちわ：ナギを選ぶと、札の上に「あおぐ：3升」ボタン → ' + (bw[0]['label'] if bw else 'なし'))
    def aim_c1():
        c = pg.evaluate("G21.entCenter({o: 'c1'})"); off = pg.evaluate("G21.dirOffset(3)")
        hover(c['x'] + off[0], c['y'] + off[1])
        return pg.evaluate('G21.hover()')
    hv = aim_c1()
    pv3 = pg.evaluate("(() => { const p = G21.G.hv && G21.G.hv.pv; return p && p.state ? [p.state.objs.find(o => o.id === 'c1').y, !!p.state.objs.find(o => o.id === 'br2').down] : null; })()")
    check(hv and hv['plan'] and hv['plan']['ok'] and hv['plan']['intent'].get('d') is None and pv3 == [2, False], '3升のまま：木箱は重さの床を越える見こみ → ' + json.dumps(pv3))
    shot('4a_fan3')
    btn('waftD'); W(300)
    bw = [b for b in buttons() if b['key'] == 'waftD']
    check(bw and '2升' in bw[0]['label'], 'ボタンを押すと「あおぐ：2升」')
    hv = aim_c1()
    pv2 = pg.evaluate("(() => { const p = G21.G.hv && G21.G.hv.pv; return p && p.state ? [p.state.objs.find(o => o.id === 'c1').y, !!p.state.objs.find(o => o.id === 'br2').down] : null; })()")
    check(hv and hv['plan'] and hv['plan']['intent'].get('d') == 2 and pv2 == [3, True], '2升：木箱は岩の上の重さの床へ、はね橋が下りる見こみ → ' + json.dumps(pv2))
    shot('4b_fan2')
    pg.mouse.down(); pg.mouse.up(); W(300); idle()
    r4 = pg.evaluate("(() => { const st = G21.state(); return [st.objs.find(o => o.id === 'c1').y, !!st.objs.find(o => o.id === 'br2').down]; })()")
    check(r4 == [3, True], '押すと、見こみのとおり（木箱は重さの床・はね橋が下りた）→ ' + json.dumps(r4))
    shot('4c_fan2_done')
    pg.keyboard.press('z'); W(400); idle()
    r4z = pg.evaluate("(() => { const st = G21.state(); return [st.objs.find(o => o.id === 'c1').y, !!st.objs.find(o => o.id === 'br2').down]; })()")
    check(r4z == [5, False], '戻す（Z）：木箱は元の升、はね橋は上がったまま → ' + json.dumps(r4z))
    btn('waftD'); W(200)

    # ===== ③ 依頼4：封印石のレバー =====
    mission('m4', ['gard', 'nagi'], "for (const e of G21.S.enemies(st)) { e.ko = true; e.gone = true; }")
    pt = pg.evaluate("G21.objScreen('lvSeal')"); hover(pt['x'], pt['y'])
    hv = pg.evaluate('G21.hover()')
    cap = pg.evaluate("G21.G.hv && G21.G.hv.pv && G21.G.hv.pv.cap && G21.G.hv.pv.cap.text")
    check(hv and hv['plan'] and hv['plan']['ok'] and hv['plan']['intent']['k'] == 'pull', '引き鉤があれば：レバーを指すと「引く」の見こみ → ' + str(cap))
    shot('3a_lever_preview')
    pg.mouse.down(); pg.mouse.up(); W(300); idle()
    r3 = pg.evaluate("(() => { const st = G21.state(); return [!!st.objs.find(o => o.id === 'o7').gone, !!st.flags.r4, G21.S.runeCount(st)]; })()")
    check(r3 == [True, True, 1], '押すと、封印石が砕けて、封印石の灯がともる → ' + json.dumps(r3))
    shot('3b_lever_done')
    pg.keyboard.press('z'); W(400); idle()
    r3z = pg.evaluate("(() => { const st = G21.state(); return [!!st.objs.find(o => o.id === 'o7').gone, !!st.flags.r4, !!st.objs.find(o => o.id === 'lvSeal').done]; })()")
    check(r3z == [False, False, False], '戻す（Z）：封印石・灯・レバーが元にもどる → ' + json.dumps(r3z))
    # 引き鉤がないとき（第一章）
    pg.evaluate("G21.prof().up.hook = false")
    mission('m4', ['gard', 'sena'], "for (const e of G21.S.enemies(st)) { e.ko = true; e.gone = true; }")
    pg.keyboard.press('1'); W(200)
    pt = pg.evaluate("G21.objScreen('lvSeal')"); hover(pt['x'], pt['y'])
    hv = pg.evaluate('G21.hover()')
    why = (hv or {}).get('why') or ((hv or {}).get('plan') or {}).get('why')
    check(why and '引く道具があれば' in why, '引き鉤がないとき：レバーを指すと「引く道具があれば、動かせそうだ」→ ' + str(why))
    shot('3c_lever_nohook')
    pg.evaluate("G21.prof().up.hook = true")

    # ===== ① 依頼2：受けなおし（ガルド＋トビ）。東の庭の鉄の輪 =====
    start(PRESET_JS, 'ch1')
    btn('h_board'); W(300); btn('req_m2'); W(300); btn('take'); W(400)
    for _ in range(4):
        cur = pg.evaluate('HUB21.debug()')['pick']
        if sorted(cur) == ['gard', 'tobi']: break
        need = [x for x in ['gard', 'tobi'] if x not in cur]; extra = [x for x in cur if x not in ['gard', 'tobi']]
        btn('pick_' + (extra[0] if extra else need[0])); W(150)
    shot('1a_party_m2_GT')
    btn('depart'); W(800); idle()
    for _ in range(30):
        if not pg.evaluate('G21.G.bubbles.length || G21.G.narr.length'): break
        W(150)
    pg.keyboard.press('h'); W(400)
    bub = pg.evaluate('G21.bubbles()')
    check(any('長い鉤縄なら' in b for b in bub), '堀のヒント（H）：凍らせる仲間がいなければ、長い鉤縄の別の手 → ' + ' / '.join(bub))
    shot('1b_hint')
    for _ in range(30):
        if not pg.evaluate('G21.G.bubbles.length'): break
        W(150)
    pg.keyboard.press('1'); W(200)
    pt = pg.evaluate("G21.objScreen('anFar')"); hover(pt['x'], pt['y'])
    hv = pg.evaluate('G21.hover()')
    check(hv and hv['plan'] and hv['plan']['ok'] and hv['plan']['intent']['k'] == 'rope', '東の庭の鉄の輪を指すと、鉤縄の見こみ → ' + json.dumps((hv or {}).get('plan'), ensure_ascii=False)[:120])
    shot('1c_ring_preview')
    pg.mouse.down(); pg.mouse.up(); W(400); idle()
    r1 = pg.evaluate("(() => { const r = G21.S.unitById(G21.state(), 'riko'); return [r.x, r.y, G21.state().mode]; })()")
    check(r1[:2] == [12, 4], '押すと、リコが南の岸から東の庭へ渡る（庭の小鬼に気づかれる）→ ' + json.dumps(r1))
    shot('1d_ring_done')

    # ===== ⑦ 前の版の「依頼のつづき」から再開（依頼2。鉄の輪がない保存） =====
    pg.evaluate("""(() => { G21.mission('m2', ['gard', 'sena']); const st = G21.state(); st.objs = st.objs.filter(o => o.id !== 'anFar'); G21.G.entry.objs = G21.G.entry.objs.filter(o => o.id !== 'anFar'); window.APP21.save(); })()""")
    W(300)
    before = pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('beyond2_guildward_save')); return s.play ? s.play.st.objs.some(o => o.id === 'anFar') : null; })()")
    pg.reload(); W(800); pg.evaluate("G21.setOpt({fast: true})")
    btn('cont'); W(900); idle()
    after = pg.evaluate("(() => { const st = G21.state(); const o = st && st.objs.find(q => q.id === 'anFar'); return o ? [o.x, o.y, o.z] : null; })()")
    check(before is False and after == [12, 4, 3], '鉄の輪のない「依頼のつづき」から再開すると、鉄の輪が足される → 保存の中:' + str(before) + ' 再開のあと:' + str(after))

    # ===== ②⑤ 依頼3の初回：眠っている岩人形・トビを見つけたときの順 =====
    start(EARLY_JS)
    mission('m3', ['gard', 'sena'], "G21.S.apply(st, G21.S.plan(st, 'gard', { k: 'move', x: 7, y: 7 }));")
    check(pg.evaluate("G21.state().mode") == 'combat', '依頼3：コウモリとの戦い')
    g = pg.evaluate("G21.S.enemies(G21.state()).find(e => e.k === 'golem').id")
    pg.keyboard.press('1'); W(200)
    pt = pg.evaluate(f"G21.unitScreen('{g}')"); hover(pt['x'], pt['y'])
    join = pg.evaluate("!!(G21.G.hv && G21.G.hv.pv && G21.G.hv.pv.evs.some(e => e.k === 'join'))")
    hv = pg.evaluate('G21.hover()')
    check(join and hv['plan']['intent']['k'] == 'shoot', '戦いの中で、眠っている岩人形を指すと「眠っていた敵が気づいて、この戦いに加わる」の見こみ' + ('' if join else ' → ' + json.dumps(hv, ensure_ascii=False)[:200]))
    shot('5a_join_preview')
    pg.mouse.down(); pg.mouse.up()
    seen = watch(25)
    act = pg.evaluate(f"G21.S.unitById(G21.state(), '{g}').active")
    check(act and any('眠っていた敵が気づいた' in x for x in seen), '射ると、岩人形が戦いに加わる（知らせ）→ ' + ' / '.join(seen)[:200])
    shot('5b_join_done')
    # 保存 → 読みなおし → つづきから：加わった組は、戦いの中のまま
    pg.evaluate("window.APP21.save()"); pg.reload(); W(800); pg.evaluate("G21.setOpt({fast: true})")
    btn('cont'); W(900); idle()
    rj = pg.evaluate(f"(() => {{ const st = G21.state(); const g = G21.S.unitById(st, '{g}'); return [st.mode, g.active, (st.joined || []).join()]; }})()")
    check(rj[0] == 'combat' and rj[1] and rj[2] == '2', '保存 → 再開：戦いの中のまま、加わった岩人形も戦いにいる → ' + json.dumps(rj))
    pg.keyboard.press('z'); W(400); idle()
    # トビを見つける順：コウモリと岩人形を消して、探索から（地図の上の準備はページの中で）
    mission('m3', ['gard', 'sena'], "for (const e of G21.S.enemies(st)) if (e.k === 'bat') { e.ko = true; e.gone = true; } G21.S.apply(st, G21.S.plan(st, 'gard', { k: 'push', ref: { o: 'o1' }, dir: 3 }));")
    pg.keyboard.press('1'); W(200)
    pt = pg.evaluate("G21.objScreen('o2')"); hover(pt['x'], pt['y'])
    pg.mouse.down(); pg.mouse.up()
    seen = watch(70)
    ix = lambda pat: next((i for i, x in enumerate(seen) if pat in x), 99)
    check(ix('こっちっす') < ix('くじいちまって') < ix('banner:トビが手を貸してくれる') < ix('banner:戦い') < 99, '見つけたときの順：会話 →「トビが手を貸してくれる」→「戦い」→ ' + ' / '.join(seen)[:260])
    check(ix('banner:戦い') < ix('岩人形っす') < 99, '岩人形のひとことは「戦い」のあと')
    shot('2_tobi_after')
    br.close()
print('page errors:', errs[:10] if errs else 'なし')
print('NG の数:', sum(1 for r in res if r.startswith('NG')), '/', len(res))
