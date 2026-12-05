# GUILDWARD v0.6：保存から再開したあとの「戻す」と「この手番の始めから」の確かめ（REVIEW_v0.5_UI_SPEC.md の U-1 の 1.5）
# （Playwright + Edge ヘッドレス。人の保存データにはさわらない：新しいブラウザの文脈だけを使う）
# 使い方: python tools/v06_save_check.py [--dir <ゲームのフォルダ>] [--only m2|explore|fail|size]
#   --dir に v0.5 を取りだしたフォルダを渡すと、直す前の動き（UI-001 の再現）を記録できる
#   m2     ：1・2・4（Dots の手順：m2 の戦いの第2手番にガルドを動かす → 再読みこみ → 戻す／もう一人動かして「この手番の始めから」／「戦いの前にもどる」）
#   explore：3（探索中に三手 → 再読みこみ → 三回戻せる・四回めは無効）
#   fail   ：6（保存を容量で失敗させる → 履歴を減らして保存できる → 再開すると字幕・「この手番の始めから」は効く）
#   size   ：7（m10・m12 で、履歴を積んだときの保存の大きさと時間）
import json, os, sys, time
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
GAME = os.path.abspath(args[args.index('--dir') + 1]) if '--dir' in args else ROOT
ONLY = args[args.index('--only') + 1] if '--only' in args else None
URL = 'file:///' + os.path.join(GAME, 'index.html').replace('\\', '/') + '?test=4'
res = []


def check(c, msg):
    res.append((bool(c), msg))
    print(('OK  ' if c else 'NG  ') + msg)


def note(msg):
    print('    ' + msg)


with sync_playwright() as p:
    br = p.chromium.launch(channel='msedge')
    ctx = br.new_context(viewport={'width': 1280, 'height': 720})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))

    def W(ms):
        pg.wait_for_timeout(ms)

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

    def btn(key):
        for _ in range(10):
            bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == key]
            if bs:
                click(bs[0]['x'], bs[0]['y']); W(150); return True
            W(100)
        raise RuntimeError('ボタンがない: ' + key)

    def btn_off(key):
        bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == key]
        return (not bs) or bool(bs[0]['off'])

    def act(hero, intent):
        r = pg.evaluate('([h, i]) => { const p = G21.act(h, i); return { ok: p.ok, why: p.why }; }', [hero, intent])
        idle()
        return r

    def pos(id):
        return pg.evaluate('(id) => { const u = G21.S.unitById(G21.state(), id); return [u.x, u.y]; }', id)

    def skip_intro():
        for _ in range(8):
            if not pg.evaluate('!!(G21.G.camLook && G21.G.camLook.intro)'):
                break
            pg.keyboard.press('Space'); W(150)
        idle()

    def reload_continue():
        pg.reload(); W(700)
        btn('cont'); W(500); idle(); skip_intro(); W(300)

    def step_to_free(hero):
        # その仲間が、いまの手番で一升動ける升をさがして歩く（戦いの中）
        return pg.evaluate('''(id) => {
          const S = G21.S, st = G21.state(), u = S.unitById(st, id);
          for (const [dx, dy] of S.DIRS) { const p = S.plan(st, id, { k: 'move', x: u.x + dx, y: u.y + dy }); if (p.ok) { return [u.x + dx, u.y + dy]; } }
          return null; }''', hero)

    def fresh(req, party):
        pg.goto(URL); W(600)
        pg.evaluate("localStorage.removeItem('guildward_save'); localStorage.removeItem('guildward_opt')")
        pg.goto(URL); W(600)
        pg.evaluate("([r, pa]) => { G21.newProfile(); G21.mission(r, pa); }", [req, party])
        W(300); skip_intro()

    # ---------------- 1・2・4：m2 の戦い（Dots の手順） ----------------
    if ONLY in (None, 'm2'):
        fresh('m2', ['gard', 'sena'])
        # ガルドを北へ歩かせ、子鬼に気づかれて戦いになるまで
        # どこへ一歩歩いても、子鬼に気づかれて戦いになる（m2 の下の段）
        t0 = step_to_free('riko')
        act('riko', {'k': 'move', 'x': t0[0], 'y': t0[1]})
        check(pg.evaluate("G21.state().mode") == 'combat', 'm2：戦いが始まった（手番 %s）' % pg.evaluate('G21.state().turn'))
        W(1500); idle()
        pg.evaluate('G21.endTurn()'); idle(); W(400)
        check(pg.evaluate('G21.state().turn') == 2, 'm2：第2手番になった')
        g0 = pos('gard'); s0 = pos('sena')
        to = step_to_free('gard')
        act('gard', {'k': 'move', 'x': to[0], 'y': to[1]})
        g1 = pos('gard')
        check(g1 != g0 and not btn_off('undo'), 'm2：第2手番にガルドを動かした（%s → %s）。「戻す Z」が有効' % (g0, g1))
        info = pg.evaluate('G21.G.saveInfo || null')
        if info:
            note('保存：%d 字・%.2f ミリ秒・履歴 %d' % (info['bytes'], info['ms'], info['undo']))
        reload_continue()
        check(pg.evaluate('G21.state().mode') == 'combat' and pos('gard') == g1, '再読みこみ → 依頼の続きから：戦いの中・ガルドは動いたあとの升')
        cap = pg.evaluate('G21.caption()')
        note('再開の直後の字幕：%s' % cap)
        undo_ok = not btn_off('undo')
        check(undo_ok, '【UI-001】再開のあと、「戻す Z」が有効')
        pg.keyboard.press('z'); W(300); idle()
        check(pos('gard') == g0, '【UI-001】Z で、ガルドが動く前の升へ戻る（いま %s・動く前 %s）' % (pos('gard'), g0))
        # 2：もう一度ガルドを動かして保存 → 再読みこみ → セナも動かす → 「この手番の始めから」
        act('gard', {'k': 'move', 'x': to[0], 'y': to[1]})
        reload_continue()
        to2 = step_to_free('sena')
        act('sena', {'k': 'move', 'x': to2[0], 'y': to2[1]})
        pg.evaluate('G21.G.loseMenu = true'); W(200)
        btn('retryPhase'); W(400); idle()
        gp, sp = pos('gard'), pos('sena')
        check(gp == g0 and sp == s0, '【1.5 の2】「この手番の始めから」で、第2手番の本来の始めへ（ガルド %s／始め %s・セナ %s／始め %s）' % (gp, g0, sp, s0))
        # 4：戦いの途中で再読みこみ → 「戦いの前にもどる」
        act('gard', {'k': 'move', 'x': to[0], 'y': to[1]})
        reload_continue()
        pg.evaluate('G21.G.loseMenu = true'); W(200)
        btn('retryFight'); W(400); idle()
        check(pg.evaluate('G21.state().mode') == 'explore', '【1.5 の4】再開のあと「戦いの前にもどる」で、戦いの前（探索中）へ')

    # ---------------- 3：探索中の三手 ----------------
    if ONLY in (None, 'explore'):
        fresh('m1', ['gard', 'sena'])
        start = pos('riko')
        trail = pg.evaluate('''() => {
          const S = G21.S, st = G21.state(), u = S.unitById(st, 'riko'); const out = [];
          let x = u.x, y = u.y;
          for (let k = 0; k < 3; k++) { let done = false; for (const [dx, dy] of S.DIRS) { const p = S.plan(G21.state(), 'riko', { k: 'move', x: x + dx, y: y + dy }); if (p.ok && !out.some(q => q[0] === x + dx && q[1] === y + dy) && !(x + dx === u.x && y + dy === u.y)) { out.push([x + dx, y + dy]); x += dx; y += dy; done = true; break; } } if (!done) break; }
          return out; }''')
        for c in trail:
            act('riko', {'k': 'move', 'x': c[0], 'y': c[1]})
        n0 = pg.evaluate('G21.G.undo.length')
        reload_continue()
        n1 = pg.evaluate('G21.G.undo.length')
        check(n0 == 3 and n1 == 3, '【1.5 の3】探索中に三手 → 再読みこみ：戻すの履歴 %d → %d' % (n0, n1))
        for k in range(3):
            pg.keyboard.press('z'); W(200); idle()
        check(pos('riko') == start, '【1.5 の3】三回戻すと、はじめの升（%s）' % pos('riko'))
        check(btn_off('undo') and pg.evaluate('G21.G.undo.length') == 0, '【1.5 の3】四回めは無効')

    # ---------------- 6：保存の失敗 ----------------
    if ONLY in (None, 'fail'):
        fresh('m2', ['gard', 'sena'])
        # どこへ一歩歩いても、子鬼に気づかれて戦いになる（m2 の下の段）
        t0 = step_to_free('riko')
        act('riko', {'k': 'move', 'x': t0[0], 'y': t0[1]})
        W(1200); idle()
        pg.evaluate('G21.endTurn()'); idle(); W(300)
        g0 = pos('gard')
        # 保存の関数を差しかえる：戻すの履歴が二つ以上入る保存は、容量で失敗したことにする（検証のときだけ）
        pg.evaluate('''() => { const raw = Storage.prototype.setItem; window.__failSave = true;
          Storage.prototype.setItem = function (k, v) { if (window.__failSave && k === 'guildward_save') { const m = /"undo":\\[(.*)\\]\\}\\}$/.exec(v); const n = m && m[1] ? (m[1].match(/"mode":/g) || []).length : 0; if (n >= 2) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } } return raw.call(this, k, v); }; }''')
        t1 = step_to_free('gard'); act('gard', {'k': 'move', 'x': t1[0], 'y': t1[1]})
        t2 = step_to_free('sena'); act('sena', {'k': 'move', 'x': t2[0], 'y': t2[1]})
        info = pg.evaluate('G21.G.saveInfo')
        sv = pg.evaluate("JSON.parse(localStorage.getItem('guildward_save'))")
        check(info and info['ok'] and info['cut'], '【1.5 の6】容量で失敗 → 履歴を減らして保存できた（保存の中の履歴 %d・印 undoCut=%s）' % (len(sv['play']['undo']), sv['play'].get('undoCut')))
        check(sv['play']['phaseStart'] is not None and sv['play']['combat'] is not None and sv['play']['entry'] is not None, '【1.5 の6】手番の始め・戦いの前・依頼の始めは残っている')
        reload_continue()
        cap = pg.evaluate('G21.caption()') or ''
        check('戻せない' in cap, '【1.5 の6】再開のあと、字幕「%s」' % cap)
        pg.evaluate('G21.G.loseMenu = true'); W(200)
        btn('retryPhase'); W(400); idle()
        check(pos('gard') == g0, '【1.5 の6】「この手番の始めから」は効く（ガルド %s／始め %s）' % (pos('gard'), g0))
        # どうしても保存できないとき：だまって古い保存のままにしない
        pg.evaluate('''() => { Storage.prototype.setItem = function (k, v) { if (k === 'guildward_save') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } }; }''')
        t3 = step_to_free('gard')
        if t3:
            act('gard', {'k': 'move', 'x': t3[0], 'y': t3[1]})
        cap = pg.evaluate('G21.caption()') or ''
        check('保存できなかった' in cap, '【1.5 の6】まったく保存できないときは、字幕で知らせる（「%s」）' % cap)

    # ---------------- 7：大きさと時間 ----------------
    if ONLY in (None, 'size'):
        # m12：探索中に 60 手以上（行き来して履歴をいっぱいに）
        fresh('m12', ['gard', 'sena'])
        pg.evaluate('''() => { const S = G21.S; for (const e of S.enemies(G21.state())) { e.ko = true; e.gone = true; } }''')
        a = pos('riko')
        b = step_to_free('riko') or a
        for k in range(64):
            c = b if k % 2 == 0 else a
            pg.evaluate('([x, y]) => G21.act("riko", { k: "move", x, y })', c)
            idle(5)
        info = pg.evaluate('G21.G.saveInfo')
        ms = pg.evaluate('''() => { const t = []; for (let k = 0; k < 20; k++) { const t0 = performance.now(); G21.save(); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return [t[10], t[19]]; }''') if pg.evaluate('!!G21.save') else None
        check(info['undo'] == 60, 'm12：探索中の戻すの履歴は 60 のまま（%d）' % info['undo'])
        check(info['bytes'] < 1024 * 1024, 'm12：履歴 60 の保存の大きさ %.0f KB（1 MB 未満）' % (info['bytes'] / 1024))
        note('m12：保存にかかった時間（行動のあと）%.2f ミリ秒' % info['ms'] + ('・くり返し20回の中央 %.2f／最大 %.2f ミリ秒' % (ms[0], ms[1]) if ms else ''))
        check((ms[0] if ms else info['ms']) < 5, 'm12：保存の時間の目安 5 ミリ秒未満')
        # m10：入るとすぐ戦い。一手番で動ける手を全部（戦いの中の履歴は、手番ごとに空になる）
        fresh('m10', ['gard', 'tobi'])
        W(1500); idle()
        for h in ('riko', 'gard', 'tobi'):
            t = step_to_free(h)
            if t:
                act(h, {'k': 'move', 'x': t[0], 'y': t[1]})
        info = pg.evaluate('G21.G.saveInfo')
        ms = pg.evaluate('''() => { const t = []; for (let k = 0; k < 20; k++) { const t0 = performance.now(); G21.save(); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return [t[10], t[19]]; }''') if pg.evaluate('!!G21.save') else None
        note('m10：戦いの中（履歴 %d）の保存 %.0f KB・%.2f ミリ秒' % (info['undo'], info['bytes'] / 1024, info['ms']) + ('・くり返し20回の中央 %.2f／最大 %.2f ミリ秒' % (ms[0], ms[1]) if ms else ''))
        check(info['bytes'] < 1024 * 1024, 'm10：保存の大きさ 1 MB 未満')

    check(not errs, 'ページのエラーなし' + ('' if not errs else '：' + ' / '.join(errs[:3])))
    br.close()

ng = [m for ok, m in res if not ok]
print('\n%d 項目中 %d 通過' % (len(res), len(res) - len(ng)))
sys.exit(1 if ng else 0)
