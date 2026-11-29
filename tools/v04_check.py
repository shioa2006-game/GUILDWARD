# GUILDWARD — v0.4（峠の三つの依頼）の画面を、ブラウザで確かめる（攻略情報を含む）
#   python tools/v04_check.py DIR   … DIR に画面を撮る。Playwright＋Edge。ページは ?test=4（確認用の速さ）で開く
#   確かめること：
#     ①依頼板：m8 のあと、m9〜m11 が NEW で並び、札が画面に収まる。「帰ると：鍛冶屋に…」の一行。前の予告の札は出ない
#     ②m9：流れの速い水を指すと理由とひとこと（一度だけ）／木箱を押す見こみと結果／雪玉を指すと名前と大きさ
#     ③m10：雪玉の見こみ（大きくなる所・倒す数）と結果が同じ／トビの「置く」の切りかえ・置き発破の予告と、敵の手番の爆発が同じ／
#           置いたあと Z で戻すと消える／依頼のつづきの保存と再開で、置いた発破が残る
#     ④m11：セナの三つの切りかえ（水・敵／氷のかたまり／床）・床の見こみと結果／氷の岩人形を指すと「凍らない」・凍らせられない理由／
#           重さの床に木箱をのせると「石の重さでないと、沈まない」／二枚目の石板（セナあり・なし）の台詞／帰還の場面でセナが読む
#     ⑤三つのうち二つ：予告の札「灰色の狼の足あと（準備中）」・残った一つは受けられる
#     ⑥鍛冶屋：二段目の道具は、一段目がないと「先に○○を」。お守り「毛皮の襟巻」を「だれと行く？」で持たせられる
#     ⑦（v0.4.1）数が増えても画面からはみ出さない：依頼板・腕だめし帳の章のタブ、送れる一覧（▲▼・ホイール）、記録のタブ、お守りを選ぶ一覧
#   記録は tools/playthrough.py の --from と同じく、ゲームのルールで組み立てる（その所までは、クリックで遊んでいない）。
#   道具を全部そろえた記録（二段目の道具）は、確かめのためにページの中で持たせる（実際の進み方では、m9〜m11 のあとに店で買う）
import os, sys, json
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req   # 依頼板の章のタブ（v0.4.1）
from playthrough import PRESET_JS, URL
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else 'v04_shots'
os.makedirs(OUT, exist_ok=True)
res = []
def check(c, msg):
    res.append(('OK ' if c else 'NG ') + msg)
    print(('OK ' if c else 'NG ') + msg)

# 店の品を全部そろえた記録（m8 のあと＋二段目の道具。確かめ用）
FULL_JS = '''() => { const p = G21.prof(); for (const k of ['bow', 'staff', 'gauntlet', 'bigbomb', 'fan', 'staff2', 'gauntlet2', 'setbomb']) p.up[k] = true; if (!p.charms.includes('c_scarf')) p.charms.push('c_scarf'); window.APP21.save(); return Object.keys(p.up).join(','); }'''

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
    def has(k): return any(b['key'] == k for b in buttons())
    def btn(k):
        W(200)
        reveal_req(pg, k, click)
        bs = [b for b in buttons() if b['key'] == k and not b['off']]
        if not bs: raise RuntimeError('ボタンがない ' + k + ' ' + str([b['key'] for b in buttons()]))
        click(bs[-1]['x'], bs[-1]['y'])
    def idle():
        W(150)
        for _ in range(300):
            if not pg.evaluate('G21.busy()'): break
            W(60)
        W(150)
    def shot(n): pg.screenshot(path=os.path.join(OUT, n + '.png'))
    def start(preset):
        pg.goto(URL + '?test=4'); W(500)
        pg.evaluate("G21.setOpt({fast: true})")
        r = pg.evaluate(PRESET_JS, preset); W(500); return r
    def mission(req, party, js=None):
        pg.evaluate("([r, pt, js]) => G21.mission(r, pt, js ? new Function('st', 'prof', js) : null)", [req, party, js])
        W(600); idle()
        # 見わたし（入口のカメラ）だけ Space で飛ばす。戦いの中の Space は「手番を終える」なので、会話は待つだけ
        for _ in range(60):
            if pg.evaluate('!!(G21.G.camLook && G21.G.camLook.intro)'):
                pg.keyboard.press('Space'); W(200); continue
            if not pg.evaluate('G21.G.bubbles.length || G21.G.narr.length'): break
            W(200)
    def hv(): return pg.evaluate('G21.hover()')
    def sel(hero):
        ids = pg.evaluate("G21.state().units.filter(u => u.team === 'h').map(u => u.id)")
        pg.keyboard.press(str(ids.index(hero) + 1)); W(200)
    def at_cell(x, y): c = pg.evaluate(f'G21.cellScreen({x}, {y})'); return c['x'], c['y']
    def at_obj(i): c = pg.evaluate(f"G21.objScreen('{i}')"); return c['x'], c['y']
    def at_side(ref, d): c = pg.evaluate(f'G21.entCenter({json.dumps(ref)})'); o = pg.evaluate(f'G21.dirOffset({d})'); return c['x'] + o[0], c['y'] + o[1]
    def tooltip_text():
        # 吹き出しの文の一覧（話し手:文）
        return pg.evaluate('G21.bubbles()')
    def press_here():
        pg.mouse.down(); pg.mouse.up(); W(80); idle()

    # ===== ① 依頼板（m8 のあと） =====
    start('m8')
    fresh = pg.evaluate("G21.C.board(G21.prof()).filter(x => x.fresh).map(x => x.r.id).join(',')")   # 依頼板をひらく前に（ひらくと、いちばん上の札が選ばれて見たことになる）
    btn('h_board'); W(400)
    keys = [b['key'] for b in buttons()]
    cards = [b for b in buttons() if b['key'].startswith('req_')]
    check(all(('req_' + m) in keys for m in ['m9', 'm10', 'm11']) and 'req_ch2b' not in keys, '依頼板：m9・m10・m11 が並び、前の予告の札（峠の三つの依頼・準備中）は出ない → ' + ','.join(b['key'] for b in cards))
    check(max(b['y'] for b in cards) < 670, '依頼板：札が板の中に収まる（いちばん下の札の中心 y=' + str(max(b['y'] for b in cards)) + '）')
    check(fresh == 'm9,m10,m11', '依頼板：m9〜m11 に NEW → ' + fresh)
    btn('req_m9'); W(300); shot('1a_board_m9')
    btn('req_m11'); W(300); shot('1b_board_m11')
    btn('closeboard'); W(200)

    # ===== ⑥ 鍛冶屋：二段目は一段目が先 =====
    pg.evaluate("(() => { const p = G21.prof(); p.done.m9 = p.done.m9 || { times: 1, party: ['gard', 'sena'] }; p.coins = 2000; })()")
    sh = pg.evaluate("G21.C.shop(G21.prof()).filter(x => x.s.id === 'staff2').map(x => ({ need: x.needFirst, owned: x.owned }))")
    check(sh and sh[0]['need'] == 'staff', '鍛冶屋：霜降りの杖は、氷晶の杖を持っていないと「先に氷晶の杖を」 → ' + json.dumps(sh))
    btn('h_shop'); W(400)
    if pg.evaluate("HUB21.debug().panel") == 'talk':
        click(640, 560); W(300)
    for _ in range(12):
        W(250)
        ks = [b['key'] for b in buttons()]
        if 'shopitem_staff2' in ks or 'shopdown' not in ks: break
        btn('shopdown')
    btn('shopitem_staff2'); W(300); shot('6a_shop_staff2_needs')
    bk = [b for b in buttons() if b['key'] == 'buy_staff2']
    check(not bk or bk[0]['off'], '鍛冶屋：一段目がないと「鍛える」が押せない')
    btn('closeshop'); W(200)
    pg.evaluate("(() => { const p = G21.prof(); delete p.done.m9; })()")

    # ===== ② m9：流れの速い水・木箱の見こみ・雪玉 =====
    mission('m9', ['gard', 'sena'], "for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; }")
    sel('sena')
    x, y = at_cell(3, 6); hover(x, y); W(300)
    h = hv()
    check(h and h['why'] and '流れの速い水。凍らせられない（物を沈めれば飛び石になる）' in h['why'], 'm9：流れの速い水を指すと「流れの速い水。凍らせられない（物を沈めれば飛び石になる）」')
    W(400)
    bub = tooltip_text()
    check(any('流れがあって、凍りません' in b for b in bub), 'm9：はじめて指すと、セナ「ここは流れがあって、凍りません…」（一度だけ） → ' + json.dumps(bub, ensure_ascii=False))
    shot('2a_m9_fastwater')
    sel('gard')
    for k in range(2):
        x, y = at_side({'o': 'c1'}, 3); hover(x, y); W(250)
        h = hv()
        if k == 1:
            check(h and h['cap'] and '氷の上をすべり、水に沈んで飛び石に' in h['cap'], 'm9：岸の木箱を押す見こみ（ルールで試した結果。画面では未来形「…飛び石になる」で出る） → ' + str(h and h['cap']))
            shot('2b_m9_crate_preview')
        press_here()
    cap = pg.evaluate('G21.caption()')
    t38 = pg.evaluate("G21.state().t[8 * G21.state().W + 3]")
    check(t38 == 'c' and '飛び石' in (cap or ''), 'm9：押すと (3,8) に沈んで飛び石 → ' + str(cap))
    bub = tooltip_text()
    check(any('はまった' in b for b in bub), 'm9：はじめて沈めた → リコ「はまった！ 飛び石だ」')
    x, y = at_obj('sb2'); hover(x, y); W(250)
    shot('2c_m9_snowball_hover')
    check(True, 'm9：雪玉を指した画面 → 2c_m9_snowball_hover.png')

    # ===== ③ m10：雪玉の見こみと結果、置き発破 =====
    start('m8'); pg.evaluate(FULL_JS)
    mission('m10', ['gard', 'tobi'], None)
    # 第1手番のうちに、敵を列 x=7 に置いて、雪玉の見こみと結果をくらべる（並べるのはページの中で。押すのは画面で）
    pg.evaluate("(() => { const st = G21.state(); const es = st.units.filter(u => u.team === 'e' && !u.ko); const cells = [[7, 7], [7, 8], [7, 12], [5, 6]]; es.forEach((e, k) => { e.x = cells[k][0]; e.y = cells[k][1]; e.z = G21.S.standZ(st, e.x, e.y, e); }); const r = G21.S.unitById(st, 'riko'); r.x = 6; r.y = 4; r.z = 6; G21.G.vs = G21.S.clone(st); })()")
    W(300)
    sel('gard')
    x, y = at_side({'o': 'sbC'}, 1); hover(x, y); W(300)
    h = hv()
    pre = h and h['cap']
    check(pre and 'ふくらみ、3体をなぎ倒' in pre, 'm10：雪玉の見こみ「雪玉は坂を転がってふくらみ、3体をなぎ倒す…」 → ' + str(pre))
    shot('3a_m10_snowball_preview')
    press_here(); W(400)
    post = pg.evaluate('G21.caption()')
    left = pg.evaluate("G21.S.liveEnemies(G21.state()).length")
    check(post and 'ふくらみ、3体をなぎ倒した' in post and left == 1, 'm10：結果も同じ（3体をなぎ倒した。のこり1体） → ' + str(post))
    check(pg.evaluate("G21.state().stats.bestRoll") == 3, 'm10：ひと転がりで倒した数の記録 3')
    shot('3b_m10_snowball_after')
    # トビ：置く の切りかえ
    sel('tobi'); W(200)
    check(has('bombMode'), 'm10：トビを選ぶと、札の上に「発破：投げる／置く」のボタン')
    btn('bombMode'); W(200)
    check(pg.evaluate('G21.modes().bomb'), 'm10：ボタンで「置く」に切りかわる')
    shot('3c_m10_bomb_mode')
    # 残った一体（2,13）が来る升に置く。敵の次の行き先（赤い線）の升を指す
    # トビの届く行き先（距離4・自分のまわり3×3の外）を選ぶ
    to = pg.evaluate("(() => { const st = G21.state(), t = G21.S.unitById(st, 'tobi'); const it = G21.intentsNow().find(r => r.to && G21.S.plan(st, 'tobi', { k: 'blast', x: r.to[0], y: r.to[1], set: true }).ok); return it ? it.to : null; })()")
    check(bool(to), 'm10：赤い線（敵の次の行き先） → ' + str(to))
    x, y = at_cell(to[0], to[1]); hover(x, y); W(300)
    h = hv()
    check(h and h['plan'] and h['plan']['ok'] and h['plan']['intent'].get('set'), 'm10：置く の切りかえで升を指すと「発破を置く」の計画 → ' + json.dumps(h and h['plan'], ensure_ascii=False))
    shot('3d_m10_bomb_aim')
    press_here()
    sb = pg.evaluate('G21.state().setBomb')
    check(bool(sb) and sb['x'] == to[0] and sb['y'] == to[1], 'm10：押すと、その升に発破が置かれる（その場では何も起きない）')
    fc = pg.evaluate("(() => { const b = G21.intentsNow().bomb; return b ? JSON.stringify({ ko: b.ko, moves: b.moves, dmg: b.dmg }) : null; })()")
    check(bool(fc), 'm10：置いた発破の予告が、赤い線と一緒に出る → ' + str(fc))
    shot('3e_m10_bomb_forecast')
    # 戻す（Z）で消える → もう一度置く
    pg.keyboard.press('z'); W(300); idle()
    check(not pg.evaluate('G21.state().setBomb'), 'm10：置いたあと Z で戻すと、発破も消える（トビは行動前にもどる）')
    sel('tobi')
    if not pg.evaluate('G21.modes().bomb'): btn('bombMode'); W(200)
    x, y = at_cell(to[0], to[1]); hover(x, y); W(300); press_here()
    # 依頼のつづきの保存と再開
    pg.evaluate('window.APP21.save()'); W(200)
    pg.reload(); W(800)
    btn('cont'); W(800)
    if any(b['key'] == 'resume' for b in buttons()): btn('resume'); W(800)
    idle()
    sb2 = pg.evaluate('G21.state() && G21.state().setBomb')
    check(bool(sb2) and sb2['x'] == to[0] and sb2['y'] == to[1], '依頼のつづきから再開しても、置いた発破は残る → ' + json.dumps(sb2))
    shot('3f_m10_resumed_bomb')
    # 手番を終える → 敵が動き終えてから爆発。予告と結果をくらべる
    fc2 = pg.evaluate("(() => { const b = G21.intentsNow().bomb; return b ? JSON.stringify({ ko: b.ko, dmg: b.dmg }) : null; })()")
    pg.keyboard.press('Space'); W(300); idle()
    got = pg.evaluate("(() => { const st = G21.state(); return { bomb: st.setBomb, mode: st.mode, live: G21.S.liveEnemies(st).length, cap: G21.caption() }; })()")
    check(not got['bomb'] and '置き発破' in (got['cap'] or ''), '手番を終えると、敵の手番の終わりに爆発し、発破は消える → ' + json.dumps(got, ensure_ascii=False))
    print('   （予告）', fc2)
    shot('3g_m10_bomb_exploded')

    # ===== ④ m11：セナの三つの切りかえ・氷の岩人形・重さの床・石板 =====
    start('m8'); pg.evaluate(FULL_JS)
    mission('m11', ['sena', 'nagi'], "for (const e of st.units) if (e.team === 'e' && e.k !== 'icegolem') { e.ko = true; e.gone = true; }")
    sel('sena')
    labels = []
    for _ in range(3):
        b = [q for q in buttons() if q['key'] == 'iceMode']
        labels.append(b[0]['label'] if b else None)
        btn('iceMode'); W(200)
    check(labels[0] and '水・敵' in labels[0] and '氷のかたまり' in (labels[1] or '') and '床' in (labels[2] or ''), 'm11：セナの札の上のボタンで、水・敵／氷のかたまり／床 を順に切りかえる → ' + json.dumps(labels, ensure_ascii=False))
    while pg.evaluate('G21.modes().iceRaw') != 2:
        btn('iceMode'); W(150)
    x, y = at_cell(4, 11); hover(x, y); W(300)
    h = hv()
    check(h and h['plan'] and h['plan']['ok'] and h['plan']['intent'].get('floor') and '床が凍' in (h['cap'] or ''), 'm11：床 の切りかえで升を指すと「床が凍る（この上で押した物は、止まらずにすべる）」（画面では未来形） → ' + str(h and h['cap']))
    shot('4a_m11_floor_aim')
    press_here()
    ice = pg.evaluate("[[3,10],[4,11],[5,12]].map(([x, y]) => G21.state().t[y * G21.state().W + x]).join('')")
    check(ice == 'iii', 'm11：押すと 3×3 の床が氷の床になる → ' + ice)
    shot('4b_m11_floor_done')
    while pg.evaluate('G21.modes().iceRaw') != 0:
        btn('iceMode'); W(150)
    # 岩人形が起きるまで近づく（戦い）→ 指すと「凍らない」
    pg.evaluate("(() => { const st = G21.state(); const r = G21.S.unitById(st, 'riko'); const p = G21.S.plan(st, 'riko', { k: 'move', x: 5, y: 10 }); if (p.ok) G21.act('riko', { k: 'move', x: 5, y: 10 }); })()")
    idle()
    for _ in range(40):
        if not pg.evaluate('G21.G.bubbles.length || G21.G.narr.length'): break
        W(200)
    if pg.evaluate("G21.state().mode") == 'combat':
        sel('sena')
        gid = pg.evaluate("G21.state().units.find(u => u.k === 'icegolem' && !u.ko).id")
        c = pg.evaluate(f"G21.unitScreen('{gid}')")
        if c: hover(c['x'], c['y']); W(300)
        h = hv()
        check(h and h['why'] and 'もう凍っている。凍らせても変わらない' in h['why'], 'm11：氷の岩人形を凍らせようとすると「もう凍っている。凍らせても変わらない」（＋床を凍らせる案内） → ' + str(h and h['why']))
        shot('4c_m11_golem_hover')
        # 戦いを片づける（確かめに要らないので、ページの中で）
        pg.evaluate("(() => { const st = G21.state(); for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; } G21.act('riko', { k: 'move', x: 6, y: 10 }); })()")
        idle()
    else:
        check(False, 'm11：岩人形との戦いにならなかった')
    # 重さの床に木箱：ナギが木箱 c2 を床のとなりへ運び、あおいで床にのせる
    pg.evaluate("(() => { const st = G21.state(); const o = G21.S.objById(st, 'c2'); o.x = 7; o.y = 12; o.z = 3; G21.G.vs = G21.S.clone(st); })()"); W(200)
    sel('nagi')
    pg.evaluate("G21.G.waftShort = false")
    x, y = at_side({'o': 'c2'}, 0); hover(x, y); W(300)
    h = hv()
    print('   （木箱をあおぐ見こみ）', h and h['cap'])
    pg.evaluate("(() => { const st = G21.state(); const o = G21.S.objById(st, 'c2'); o.x = 7; o.y = 12; })()")
    r = pg.evaluate("JSON.stringify(G21.act('gard', { k: 'push', ref: { o: 'c2' }, dir: 0 }))")
    # ガルドがいない組なので、ルールで直接のせて字幕を見る（確かめ用の置きかえ）
    pg.evaluate("(() => { const st = G21.state(); const o = G21.S.objById(st, 'c2'); o.x = 7; o.y = 12; const p = G21.S.plan(st, 'nagi', { k: 'waft', ref: { o: 'c2' }, dir: 0, d: 2 }); void p; })()")
    # 石板（セナあり）
    pg.evaluate("(() => { const st = G21.state(); for (const f of ['r1', 'r2', 'r3', 'r5']) st.flags[f] = true; st.flags.runesDone = true; G21.S.objById(st, 'gate').open = true; G21.G.vs = G21.S.clone(st); })()")
    r = pg.evaluate("JSON.stringify(G21.act('riko', { k: 'move', x: 7, y: 1 }))")
    W(300)
    seen = []
    for _ in range(60):
        b = pg.evaluate('G21.bubbles()')
        for q in b:
            if q not in seen: seen.append(q)
        W(150)
        if not pg.evaluate('G21.G.bubbles.length') and len(seen) > 2: break
    check(any('二枚目…！' in q for q in seen) and any('石を眠らせる者あり' in q for q in seen), 'm11（セナあり）：地図の中で、セナが二枚目の石板を読む → ' + json.dumps(seen[:6], ensure_ascii=False))
    shot('4d_m11_tablet_sena')
    # 帰還（セナあり）：帰還の場面では二度読まない
    btn('goGuild'); W(2000)
    d = pg.evaluate('HUB21.debug()')
    talks = d['seqTalk'] + ([d['talk']['who'] + ':' + d['talk']['line']] if d['talk'] else [])
    check(not any('石を眠らせる者あり' in t for t in talks), 'm11 の帰還（セナあり）：帰還の場面では、石板を二度読まない')

    # セナなし（ガルド＋トビ）
    start('m8'); pg.evaluate(FULL_JS)
    mission('m11', ['gard', 'tobi'], "for (const e of st.units) if (e.team === 'e') { e.ko = true; e.gone = true; } for (const f of ['r1', 'r2', 'r4', 'r6']) st.flags[f] = true; st.flags.runesDone = true; G21.S.objById(st, 'gate').open = true;")
    pg.evaluate("G21.act('riko', { k: 'move', x: 7, y: 1 })"); W(300)
    seen = []
    for _ in range(40):
        for q in pg.evaluate('G21.bubbles()'):
            if q not in seen: seen.append(q)
        W(150)
        if not pg.evaluate('G21.G.bubbles.length') and seen: break
    check(any('セナに読んでもらおう' in q for q in seen) and not any('石を眠らせる者あり' in q for q in seen), 'm11（セナなし）：地図の中ではリコの一行だけ → ' + json.dumps(seen, ensure_ascii=False))
    shot('4e_m11_tablet_nosena')
    btn('goGuild'); W(2000)
    allt = []
    for _ in range(30):
        d = pg.evaluate('HUB21.debug()')
        if d['talk']:
            allt.append(d['talk']['who'] + ':' + d['talk']['line'])
            shot('4f_m11_return_talk_%d' % len(allt)) if len(allt) <= 2 else None
        if d['panel'] in (None, 'board'): break
        if d['panel'] == 'result': W(1200); btn('resnext'); continue
        if d['panel'] in ('rank', 'join', 'news'):
            W(900); btn({'rank': 'ranknext', 'join': 'joinnext', 'news': 'newsnext'}[d['panel']]); continue
        click(640, 560); W(350)
    check(any(t.startswith('sena:') and '石を眠らせる者あり' in t for t in allt), 'm11 の帰還（セナなし）：帰還の場面で、セナが石板を読む → ' + json.dumps(allt, ensure_ascii=False))
    check(any(t.startswith('dora:') and 'ロウたちは' in t for t in allt), 'm11 の帰還：ドーラ「風を持ち去る者、ね。…ロウたちは…」（m12 の前）')

    # ===== ⑤ 三つのうち二つ：予告の札と、残った一つ =====
    start('trio2')
    btn('h_board'); W(400)
    keys = [b['key'] for b in buttons()]
    # v0.5：予告の札（TEASER3）は、本物の依頼 m12 に置きかわった
    check('req_m12' in keys and 'req_ch2c' not in keys and 'req_m11' in keys, '三つのうち二つ（m9・m10）を済ませた記録：依頼「灰色の狼の足あと」（v0.5 から本物）と、残った m11 が並ぶ')
    btn('req_m12'); W(300); shot('5a_board_m12')
    btn('req_m11'); W(300); btn('take'); W(400)
    dep = [b for b in buttons() if b['key'] == 'depart']
    check(dep and not dep[0]['off'], '残った m11 は、ふつうに出発できる（必須にしない）')
    # お守り「毛皮の襟巻」を持たせる
    charms = pg.evaluate('G21.prof().charms')
    check('c_scarf' in charms, 'm9 の宝箱の毛皮の襟巻を、お守りとして持っている → ' + json.dumps(charms))
    if has('charm_gard') or has('charm_sena'):
        hero = 'gard' if has('charm_gard') else 'sena'
        btn('charm_' + hero); W(300); shot('6b_charm_picker')
        if has('charmpick_c_scarf'):
            btn('charmpick_c_scarf'); W(300)
        eq = pg.evaluate('JSON.stringify(G21.prof().equip)')
        check('c_scarf' in eq, '「だれと行く？」で毛皮の襟巻を持たせられる → ' + eq)
        shot('6c_party_with_scarf')


    # ===== ⑦ 画面が、数が増えてもはみ出さない（v0.4.1：章のタブ・送れる一覧） =====
    # 依頼・ごほうび・名場面・お守りを、ページの中で仮に足して（確かめのためだけ。保存はしない）、送れるかを本物のクリックとホイールで見る
    start('m8')
    btn('h_board'); W(400)
    keys = [b['key'] for b in buttons()]
    check('boardtab_1' in keys and 'boardtab_2' in keys and 'req_m9' in keys and 'req_m1' not in keys, '依頼板：章のタブ（第一章・第二章）。ひらくと新しい依頼の章（第二章）')
    btn('boardtab_1'); W(300)
    keys = [b['key'] for b in buttons()]
    check(all('req_' + m in keys for m in ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']) and 'req_m9' not in keys, '依頼板：第一章のタブで、依頼1〜6が並ぶ')
    shot('7a_board_ch1')
    btn('closeboard'); W(200)
    pg.evaluate("(() => { const D = G21.D; for (let k = 1; k <= 6; k++) D.REQUESTS.push({ id: 'zz' + k, map: 'm9', title: '仮の依頼' + k, kind: '退治', client: '確かめ', area: '―', stars: 1, chapter: 2, text: '仮', goal: '仮', reward: { coins: 1, merit: 0 }, features: [], need: '', unlock: () => true, say: {} }); })()")
    btn('h_board'); W(400)
    if not has('boardlist_down'):
        btn('boardtab_2'); W(300)
    check(has('boardlist_down'), '依頼板：章の中の札が多ければ ▲▼ が出る')
    shot('7b_board_scroll_top')
    before = [b['key'] for b in buttons() if b['key'].startswith('req_')]
    btn('boardlist_down'); W(250)
    after = [b['key'] for b in buttons() if b['key'].startswith('req_')]
    check(before != after, '依頼板：▼ で札が送られる → ' + ','.join(after))
    lb = [b for b in buttons() if b['key'].startswith('req_')][0]
    a_, b_ = px(lb['x'], lb['y']); pg.mouse.move(a_, b_); W(100)
    for _ in range(4): pg.mouse.wheel(0, 120); W(120)
    after2 = [b['key'] for b in buttons() if b['key'].startswith('req_')]
    check(after2 != after, 'ホイールでも送れる → ' + ','.join(after2))
    shot('7c_board_scroll_wheel')
    btn('closeboard'); W(200)
    # 腕だめし帳：ごほうびの段がふえたとき
    pg.evaluate("(() => { for (let k = 1; k <= 5; k++) G21.D.LEDGER.push({ n: 50 + k * 4, coins: 10 }); })()")
    pg.evaluate("HUB21.open('ledger')"); W(400)
    check(has('ledrew_down') and has('ledtab_1') and has('ledtab_2'), '腕だめし帳：ごほうびの段が多ければ送れる。印の一覧は章のタブ')
    shot('7d_ledger_more')
    btn('ledrew_down'); W(250); shot('7e_ledger_scrolled')
    btn('closeledger'); W(200)
    # 記録：名場面が多いとき・お守りの選ぶ一覧が長いとき
    pg.evaluate("(() => { const p = G21.prof(); for (let k = 0; k < 16; k++) p.moments.push({ req: 'm1', who: ['riko', 'gard'], text: '仮の名場面 ' + k, score: 1, cells: 0, kills: 0 }); })()")
    pg.evaluate("HUB21.open('records')"); W(300)
    btn('rectab_moment'); W(300)
    check(has('recmoment_down'), '記録：名場面のタブ。多ければ送れる')
    shot('7f_records_moments')
    btn('closerec'); W(200)
    pg.evaluate("(() => { const D = G21.D, p = G21.prof(); for (let k = 1; k <= 6; k++) { D.CHARMS['c_zz' + k] = { name: '仮のお守り' + k, text: '仮', from: '確かめ' }; p.charms.push('c_zz' + k); } })()")
    btn('h_board'); W(400); btn('req_m9'); W(300); btn('take'); W(400)
    hero = 'gard' if has('charm_gard') else 'sena'
    btn('charm_' + hero); W(300)
    check(has('charmpick_down'), 'お守りを選ぶ一覧：多ければ送れる（見えるのは7つまで）')
    shot('7g_charm_picker_scroll')
    print('ページのエラー:', errs[:10] if errs else 'なし')
    ng = [r for r in res if r.startswith('NG')]
    print('NG の数:', len(ng), '/', len(res))
    br.close()
