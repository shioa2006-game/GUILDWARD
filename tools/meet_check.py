# GUILDWARD — 同行のゲストとの出会い（v0.3.2。依頼8のナギ）を、ブラウザの画面で確かめる（攻略情報を含む）
#   python tools/meet_check.py DIR   … DIR に画面を撮る。Playwright＋Edge。ページは ?test=4（確認用の速さ）で開く
#   確かめること：初めての「だれと行く？」にナギの札が出ない／三人で出発・道の先にナギ／ヒント・目的の欄／ナギを指すと声をかける見こみ／
#   出会いの直前で保存 → 再開／会話 → 加わった知らせ → 語りの順／4人目の札・キー4・あおぐ／戻す（Z）／奥へ歩くと途中で出会う／
#   ついてくる／出会いのあとで保存 → 再開（繰り返さない）／受けなおし（加入のあと）は、はじめから4人目
#   記録は tools/playthrough.py の --from と同じく、ゲームのルールで組み立てる（その所までは、クリックで遊んでいない）
import os, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req   # 依頼板の章のタブ（v0.4.1）
from playthrough import PRESET_JS, URL
from playwright.sync_api import sync_playwright

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
res = []
def check(c, msg):
    res.append(('OK ' if c else 'NG ') + msg)
    print(('OK ' if c else 'NG ') + msg)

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
    def click(x, y):
        a, b = px(x, y); pg.mouse.move(a, b); W(80); pg.mouse.down(); pg.mouse.up()
    def btn(k):
        W(200)
        reveal_req(pg, k, click)
        bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == k and not b['off']]
        if not bs: raise RuntimeError('ボタンがない ' + k + ' ' + str([b['key'] for b in pg.evaluate('G21.buttons()')]))
        click(bs[-1]['x'], bs[-1]['y'])
    def idle():
        W(150)
        for _ in range(200):
            if not pg.evaluate('G21.busy()'): break
            W(60)
        W(150)
    def shot(n): pg.screenshot(path=os.path.join(OUT, n + '.png'))
    def heroes(): return pg.evaluate("G21.S.heroes(G21.state()).map(h => h.id).join()")
    def flush_bubbles():
        for _ in range(12):
            if not pg.evaluate('G21.G.bubbles.length'): break
            r = pg.evaluate("(() => { const r = G21.G.bubbleRect; return r && G21.G.bubbles.length && G21.G.bubbles[0].t > 0.5 && G21.G.bubbles[0].t < G21.G.bubbles[0].life - 0.5 ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; })()")
            if not r: W(150); continue
            click(r['x'], r['y']); W(120)
    def to_mission(preset, pick):
        pg.goto(URL + '?test=4'); W(500)
        pg.evaluate("G21.setOpt({fast: true})")
        pg.evaluate(PRESET_JS, preset); W(600)
        btn('h_board'); W(300); btn('req_m8'); W(200)
        shot(preset + '_1_board')
        board_need = pg.evaluate("G21.C.needText(G21.prof(), G21.D.req('m8'))")
        btn('take'); W(400)
        for _ in range(4):
            cur = pg.evaluate('HUB21.debug()')['pick']
            if sorted(cur) == sorted(pick): break
            need = [x for x in pick if x not in cur]
            extra = [x for x in cur if x not in pick]
            btn('pick_' + (extra[0] if extra else need[0])); W(150)
        W(300)
        shot(preset + '_2_party')
        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
        btn('depart')
        # 出発の直後から、吹き出しとカメラを見張る（速さの指定で、すぐ消えるので）
        seen, looks = [], []
        for k in range(40):
            W(100)
            for t in pg.evaluate('G21.scene() === "play" ? G21.bubbles().concat(G21.G.narr.map(n => "narr:" + n.text)) : []'):
                if t not in seen: seen.append(t)
            lk = pg.evaluate('G21.G.camLook && G21.G.camLook.intro ? [G21.G.camLook.x, G21.G.camLook.y] : null')
            if lk and lk not in looks: looks.append(lk)
            if k == 14: shot(preset + '_2b_intro')
        idle()
        print('  出発のカメラ：', looks)
        return keys, board_need, seen, looks

    # ===== 初めての m8（m7 まで済んだ記録） =====
    keys, need, seen, looks = to_mission('m7', ['sena', 'tobi'])
    check([7, 9] in looks, '出発のとき、カメラが道の先のナギを映す → ' + str(looks))
    check('pick_nagi' not in keys and 'charm_nagi' not in keys, '初めて：「だれと行く？」にナギの札（ボタン・お守りの枠）がない')
    check('あおぐ' not in need, '初めて：依頼板の手がかりに、ナギの力の説明がない → ' + need)
    W(300); shot('m7_3_start')
    check(heroes() == 'riko,sena,tobi', '初めて：三人で出発 → ' + heroes())
    st0 = pg.evaluate("(() => { const n = G21.S.unitById(G21.state(), 'nagi'); return { team: n.team, meet: !!n.meet, x: n.x, y: n.y }; })()")
    check(st0['team'] == 'n' and st0['meet'] and (st0['x'], st0['y']) == (7, 9), '初めて：ナギは里の道 (7,9) に立っている（まだ仲間でない）')
    bub = seen
    check(any('大きなうちわ' in b for b in bub) and any('声をかけてみよう' in b for b in bub) and not any('うちがナギ' in b for b in bub), '入口の会話：道の先の子に気づく（名のりは、まだ）→ ' + ' / '.join(bub))
    check('声をかける' in pg.evaluate("G21.D.map('m8').goalText(G21.state(), G21.S.objective(G21.state()))"), '目的の欄：道の先の子に、声をかける')
    flush_bubbles(); idle()
    pg.keyboard.press('h'); W(400)
    check(any('となりへ行って、声をかけてみよう' in b for b in pg.evaluate('G21.bubbles()')), 'ヒント（H）：ナギに声をかけよう、と出る')
    shot('m7_4_hint'); flush_bubbles()
    pg.keyboard.press('4'); W(200)
    check(pg.evaluate('G21.G.sel') != 'nagi', '出会う前は、キー4でナギを選べない')
    # ナギを指すと、となりへ歩いて声をかける見こみ
    pt = pg.evaluate("G21.unitScreen('nagi')")
    a, b = px(pt['x'], pt['y']); pg.mouse.move(a, b); W(120); pg.mouse.move(a + 1, b); W(120)
    hv = pg.evaluate('G21.hover()')
    check(hv and hv.get('plan') and hv['plan']['ok'] and hv['plan']['intent']['k'] == 'move', 'ナギを指すと：となりへ歩く見こみ → ' + json.dumps(hv, ensure_ascii=False))
    shot('m7_5_hover_nagi')
    # 保存（出会いの直前）→ 読みなおし → つづきから（地図の上で一度歩くと、依頼のつづきが保存される）
    pt = pg.evaluate("G21.cellScreen(9, 11)")
    a, b = px(pt['x'], pt['y']); pg.mouse.move(a, b); W(120); pg.mouse.move(a + 1, b); W(150)
    # v0.8：押す前に、ホバーが目的の升へ移ったのを待つ（待たないと、直前に指していたナギへの「声をかける」を押すことがあった。本体は v0.7.2 と同じ）
    pg.wait_for_function("(() => { const h = G21.hover(); return h && h.plan && h.plan.intent && h.plan.intent.k === 'move' && h.plan.intent.x === 9 && h.plan.intent.y === 11; })()", timeout=5000)
    pg.mouse.down(); pg.mouse.up(); W(300); idle()
    check(pg.evaluate("!!G21.S.meetPending(G21.state())"), '南の列を歩くだけでは、まだ出会わない')
    pg.reload(); W(700); pg.evaluate("G21.setOpt({fast: true})")
    btn('cont'); W(900); idle()
    check(pg.evaluate('G21.scene()') == 'play' and pg.evaluate("!!G21.S.meetPending(G21.state())") and heroes() == 'riko,sena,tobi', '出会いの直前で保存 → 再開：まだ出会っていない・三人のまま（' + pg.evaluate('G21.scene()') + '）')
    flush_bubbles()
    # 声をかける（ナギを押す）
    pt = pg.evaluate("G21.unitScreen('nagi')")
    a, b = px(pt['x'], pt['y']); pg.mouse.move(a, b); W(120); pg.mouse.move(a + 1, b); W(120)
    pg.mouse.down(); pg.mouse.up()
    # 会話・知らせ・札を見張る（速さの指定で、すぐ消えるので）
    bub, banners, shot_talk, shot_bn = [], [], False, False
    for k in range(70):
        W(80)
        # いま画面に出ているもの（吹き出しは先頭の一つ・語り・見出し）を、出た順に控える
        now = pg.evaluate('(() => { const G = G21.G, big = G.banner && !G.banner.small && G.banner.t < G.banner.life - 0.3; const out = []; if (G.banner && !G.banner.small) out.push("banner:" + G.banner.text); if (G.narr.length && !big) out.push("narr:" + G.narr[0].text); if (G.bubbles.length && !G.narr.length && !big) out.push(G.bubbles[0].who + ":" + G.bubbles[0].text); return out; })()')
        for t in now:
            if t not in bub: bub.append(t)
        bn = pg.evaluate('G21.G.banner && [G21.G.banner.text, G21.G.banner.sub]')
        if bn and bn not in banners: banners.append(bn)
        if bub and not shot_talk: shot('m7_6_meet_talk'); shot_talk = True
        if bn and 'ナギ' in bn[0] and not shot_bn: shot('m7_7_meet_banner'); shot_bn = True
        if k % 8 == 7 and pg.evaluate('G21.G.bubbles.length && G21.G.bubbles[0].t > 0.4'):
            r0 = pg.evaluate("(() => { const r = G21.G.bubbleRect; return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; })()")
            if r0: click(r0['x'], r0['y'])   # 吹き出しを一つだけ送る
    check(any('うちがナギ' in x for x in bub) or any('長の呼んだ' in x for x in bub), '声をかけると、出会いの会話 → ' + ' / '.join(bub))
    bn = next((b for b in banners if 'ナギ' in b[0]), None)
    check(bn and 'ナギが一緒に来てくれる' in bn[0] and 'あおぐ' in bn[1], '加わった知らせ：' + json.dumps(bn, ensure_ascii=False))
    ix = lambda pat: next((i for i, x in enumerate(bub) if pat in x), 99)
    check(ix('長の呼んだ') < ix('うちがナギ') < ix('よろしくね、ナギ') < ix('banner:ナギが一緒に') < ix('風車は止まったまま') < 99, '画面に出る順：名のり → リコ → 加わった知らせ → 石は三つ → ' + ' / '.join(bub))
    idle(); flush_bubbles(); idle()
    check(heroes() == 'riko,sena,tobi,nagi' and pg.evaluate("G21.S.can(G21.state(), 'nagi', 'waft')"), '出会ったあと：4人目にナギ・あおげる → ' + heroes())
    shot('m7_8_after_meet')
    pg.keyboard.press('4'); W(250)
    check(pg.evaluate('G21.G.sel') == 'nagi', 'キー4でナギを選べる')
    pg.keyboard.press('1'); W(200)
    # 戻す（Z）：出会いの前へ
    pg.keyboard.press('4'); W(200)
    for _ in range(4):
        if pg.evaluate("!!G21.S.meetPending(G21.state())") or not pg.evaluate('G21.G.undo.length'): break
        pg.keyboard.press('z'); W(500); idle()
    check(pg.evaluate("!!G21.S.meetPending(G21.state())") and heroes() == 'riko,sena,tobi' and pg.evaluate('G21.G.sel') == 'riko', '戻す（Z）：出会いの前へ戻る・選んでいた人はリコに → sel=' + str(pg.evaluate('G21.G.sel')))
    shot('m7_9_undo')
    # もう一度、声をかける（今度は奥へ歩いて、途中で出会う）
    pt = pg.evaluate("G21.cellScreen(11, 6)")
    a, b = px(pt['x'], pt['y']); pg.mouse.move(a, b); W(120); pg.mouse.move(a + 1, b); W(150)
    hv = pg.evaluate('G21.hover()')
    shot('m7_10_hover_far')
    pg.mouse.down(); pg.mouse.up(); W(300); idle()
    for _ in range(6): flush_bubbles(); idle()
    r = pg.evaluate("(() => { const st = G21.state(); const r = G21.S.unitById(st, 'riko'), n = G21.S.unitById(st, 'nagi'); return { ry: r.y, rx: r.x, nx: n.x, ny: n.y, team: n.team }; })()")
    check(r['ry'] == 10 and r['team'] == 'h' and abs(r['nx'] - r['rx']) + abs(r['ny'] - r['ry']) == 1, '奥へ歩くと、途中（y=10）で止まって出会う。ナギがとなりへ来る → ' + json.dumps(r))
    # 仲間の追従：リコが歩くと、ナギもついてくる
    pt = pg.evaluate("G21.cellScreen(6, 7)")
    a, b = px(pt['x'], pt['y']); pg.mouse.move(a, b); W(120); pg.mouse.move(a + 1, b); W(150)
    pg.mouse.down(); pg.mouse.up(); W(300); idle(); flush_bubbles(); idle()
    r = pg.evaluate("(() => { const st = G21.state(); const r = G21.S.unitById(st, 'riko'), n = G21.S.unitById(st, 'nagi'); return { d: Math.abs(r.x - n.x) + Math.abs(r.y - n.y), r: [r.x, r.y], n: [n.x, n.y] }; })()")
    check(r['d'] <= 3, '出会ったあと：ナギもついてくる → ' + json.dumps(r))
    shot('m7_11_follow')
    # 保存（出会いのあと）→ 読みなおし → つづきから：出会いは繰り返さない
    pg.reload(); W(700); pg.evaluate("G21.setOpt({fast: true})")
    btn('cont'); W(900); idle()
    bub = pg.evaluate('G21.bubbles()')
    check(heroes() == 'riko,sena,tobi,nagi' and not pg.evaluate("!!G21.S.meetPending(G21.state())") and not any('うちがナギ' in x for x in bub), '出会いのあとで保存 → 再開：ナギは4人目のまま・出会いは繰り返さない')
    shot('m7_12_resume_after')
    # あおぐ：ナギを選んでリコを指す（運べる見こみ）
    pg.keyboard.press('4'); W(200)
    pt = pg.evaluate("G21.unitScreen('riko')")
    a, b = px(pt['x'], pt['y']); pg.mouse.move(a, b); W(120); pg.mouse.move(a + 1, b); W(150)
    hv = pg.evaluate('G21.hover()')
    check(hv and hv.get('plan') and hv['plan'].get('intent', {}).get('k') == 'waft', 'ナギを選んでリコを指すと「あおぐ」の見こみ → ' + json.dumps(hv, ensure_ascii=False)[:160])
    shot('m7_13_waft_preview')

    # ===== 受けなおし（ナギが仲間になったあと） =====
    keys, need, seen, looks = to_mission('m8', ['gard', 'sena'])
    check('pick_nagi' not in keys and 'charm_nagi' in keys, '受けなおし：ナギは選ばない（同行のゲストの札・お守りの枠はある）')
    check('あおぐ' in need, '受けなおし：手がかりは元のまま → ' + need)
    W(300); shot('m8_3_start')
    bub = seen
    check(heroes() == 'riko,gard,sena,nagi' and not pg.evaluate("!!G21.S.meetPending(G21.state())"), '受けなおし：ナギは、はじめから4人目 → ' + heroes())
    check(any('また来てくれたんやね' in x for x in bub) and not any('大きなうちわ' in x for x in bub), '受けなおし：初対面の会話はくりかえさない → ' + ' / '.join(bub))
    br.close()
print('page errors:', errs[:10] if errs else 'なし')
print('NG の数:', sum(1 for r in res if r.startswith('NG')), '/', len(res))
