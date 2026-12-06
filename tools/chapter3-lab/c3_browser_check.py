# GUILDWARD 第三章 Mechanics Lab — ブラウザでの技術検証（Playwright ＋ Edge）
# 使い方: python tools/chapter3-lab/c3_browser_check.py [画面写しの出力先]
#   （Windows では、先に $env:PYTHONIOENCODING='utf-8'）
# 確かめること：Lab が開く／本物のクリックで誘える（予告＝実際）／戻す／始めなおす／手番を終えると流れ→敵の順に進む／
#               8方向の回転と拡大／保存先が本編と別／本編のページは実証の決まりを読みこまない
import os, sys, time, json, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAB = (ROOT / 'tools' / 'chapter3-lab' / 'index.html').as_uri()
MAIN = (ROOT / 'index.html').as_uri()
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None

ok_n = 0
ng = []


def ok(cond, name):
    global ok_n
    if cond:
        ok_n += 1
    else:
        ng.append(name)
        print('FAIL  ' + name)


def main():
    errs = []
    with sync_playwright() as p:
        br = p.chromium.launch(channel='msedge')
        ctx = br.new_context(viewport={'width': 1620, 'height': 720})
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)

        def idle(limit=25):
            t0 = time.time()
            pg.wait_for_timeout(150)
            while time.time() - t0 < limit and pg.evaluate('G21.busy()'):
                pg.wait_for_timeout(60)
            pg.wait_for_timeout(200)

        def shot(name):
            if OUT:
                OUT.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(OUT / (name + '.png')))

        def js(s):
            return pg.evaluate(s)

        def cell(x, y):
            # 升の画面上の位置（キャンバスは CSS で縮むので、実寸へ直す）
            q = js(f"(() => {{ const c = G21.cellScreen({x},{y}); const r = document.getElementById('cv').getBoundingClientRect(); return [r.left + c.x * r.width / 1280, r.top + c.y * r.height / 720]; }})()")
            return q

        def face(x, y):
            # その升が、ほかの地形にかくれない向きまで回す（本編と同じく、見えない升は回して指す）
            for _ in range(8):
                hit = js(f"(() => {{ const c = G21.cellScreen({x},{y}); const q = R21.pick(G21.state(), c.x / 2, c.y / 2); return q ? [q[0], q[1]] : null; }})()")
                if hit == [x, y]:
                    return True
                pg.keyboard.press('e'); idle()
            return False

        def pos(i):
            return js(f"(() => {{ const st = G21.state(); const e = st.units.find(u => u.id === '{i}') || st.objs.find(o => o.id === '{i}'); return [e.x, e.y]; }})()")

        def setup(scen, party, rule=None):
            js(f"(() => {{ const L = C3LAB.LAB; L.scen = '{scen}'; L.party = {json.dumps(party)}; L.rule = Object.assign({{ flow: false, mist: false, wind: false, lure: false }}, {json.dumps(rule or {})}); C3LAB.start(); G21.setOpt({{ fast: true }}); }})()")
            pg.wait_for_timeout(300)
            idle()
            pg.mouse.click(40, 40)   # 始めの見わたしを閉じる
            idle()

        # ---------- 開く ----------
        pg.goto(LAB)
        pg.wait_for_timeout(2500)
        ok(js('G21.scene()') == 'play', 'Lab を開くと、そのまま実証Aが始まる')
        ok(js("!!S21.HERO.kinu && S21.TOPS.includes('raft') && Object.keys(S21.EXT).length >= 8"), 'Lab のページには、実証の決まりが入っている')
        ok(js("C3LAB.LAB.scen") == 'c3a', '最初のシナリオは A')

        # ---------- A：本物のクリックで誘う（予告＝実際）・戻す ----------
        setup('c3a', ['kinu', 'gard'])
        ok(js("G21.state().party.join()") == 'riko,kinu,gard', 'A：リコ・キヌ・ガルドで始まる')
        ok(js("G21.state().mode") == 'explore', 'A：探索から始まる')
        shot('a1_start')
        js("G21.select('kinu')")
        ok(face(6, 4), 'A：谷すじの升が見える向きに回せる')
        x, y = cell(6, 4)
        pg.mouse.move(x, y)
        pg.wait_for_timeout(350)
        hv = js("(() => { const h = G21.G.hv; return h && h.plan ? { ok: h.plan.ok, k: h.plan.intent.k, why: h.why || null, walks: h.pv ? h.pv.evs.filter(e => e.k === 'walk' && e.enemy).map(e => [e.id, e.path[e.path.length - 1].slice(0, 2)]) : [] } : null; })()")
        ok(bool(hv) and hv['ok'] and hv['k'] == 'lure', 'A：キヌを選んで升を指すと、誘うの予告が出る ' + json.dumps(hv, ensure_ascii=False))
        shot('a2_lure_preview')
        before = json.dumps(js("G21.state().units.map(u => [u.id, u.x, u.y])"))
        pg.mouse.click(x, y)
        idle()
        after = {i: pos(i) for i in ['e1', 'e2', 'e3']}
        ok(hv and all(after[w[0]] == w[1] for w in hv['walks']) and len(hv['walks']) == 3, 'A：クリックすると、予告どおりの升へ三体が歩く ' + json.dumps(after))
        ok(js("G21.state().mode") == 'combat', 'A：眠っていた組が起きて、戦いが始まる')
        shot('a3_lured')
        ok(len(js("G21.intentsNow()")) >= 3, 'A：戦いが始まると、敵の次の動き（赤い線）が出る')
        # 探索から戦いを始めた一手は、本編の決まりどおり戻せない（戦いの始まりで「戻す」の履歴が切れる）
        mid = json.dumps(js("G21.state().units.map(u => [u.id, u.x, u.y])"))
        pg.mouse.click(x, y, button='right')
        idle()
        ok(json.dumps(js("G21.state().units.map(u => [u.id, u.x, u.y])")) == mid and mid != before and js("G21.state().mode") == 'combat', 'A：探索から吹いて戦いを始めた一手は、本編と同じく戻せない（記録）')
        # 大岩を転がす（本編と同じ「押す」）
        r = js("G21.act('gard', { k: 'push', ref: { o: 'rock' }, dir: 3 }).ok")
        idle()
        ok(r and js("['e1','e2','e3'].every(i => G21.state().units.find(u => u.id === i).ko)"), 'A：呼びこんだ谷すじへ大岩を転がすと、三体まとめて倒せる')
        shot('a4_boulder')
        ok('まとめて' in (js("document.getElementById('log').textContent") or '') or 'なぎ倒した' in (js("document.getElementById('log').textContent") or ''), 'A：できごとの記録に、字幕が残る')

        # ---------- A：吹いたあとに歩ける・一手番に一度 ----------
        setup('c3a', ['kinu', 'nagi'])
        js("G21.select('kinu')")
        face(6, 4)
        x, y = cell(6, 4)
        pg.mouse.move(x, y); pg.wait_for_timeout(300); pg.mouse.click(x, y); idle()
        face(6, 5)
        k0 = js("(() => { const k = G21.state().units.find(u => u.id === 'kinu'); return { acted: k.acted, mv: k.mv, x: k.x, y: k.y }; })()")
        ok(k0['acted'] is False and k0['mv'] == 4, 'A：探索から吹いて始まった戦いの最初の手番は、キヌもふつうに動ける')
        # 戦いの中で吹く → 行動ずみ・移動は残る → 歩ける
        tx, ty = cell(6, 5)
        js("G21.select('kinu')")
        pg.mouse.move(tx, ty); pg.wait_for_timeout(300)
        hv = js("(() => { const h = G21.G.hv; return h && h.plan ? { ok: h.plan.ok, k: h.plan.intent.k } : null; })()")
        if hv and hv['ok'] and hv['k'] == 'lure':
            snap = json.dumps(js("G21.state().units.map(u => [u.id, u.x, u.y, u.acted, u.mv])"))
            pg.mouse.click(tx, ty); idle()
            ok(json.dumps(js("G21.state().units.map(u => [u.id, u.x, u.y, u.acted, u.mv])")) != snap, 'A：戦いの中で吹くと、盤面が進む')
            pg.mouse.click(tx, ty, button='right'); idle()
            ok(json.dumps(js("G21.state().units.map(u => [u.id, u.x, u.y, u.acted, u.mv])")) == snap, 'A：戦いの中の誘うは、戻す（右クリック）で、吹く前の盤面に戻る')
            js("G21.select('kinu')")
            pg.mouse.move(tx + 1, ty); pg.wait_for_timeout(300); pg.mouse.click(tx + 1, ty); idle()
            k1 = js("(() => { const k = G21.state().units.find(u => u.id === 'kinu'); return { acted: k.acted, mv: k.mv, x: k.x, y: k.y }; })()")
            ok(k1['acted'] is True, 'A：戦いの中で吹くと、行動ずみになる')
            if k1['mv'] > 0:
                moved = False
                for dx, dy in [(0, 1), (-1, 0), (1, 0), (0, -1)]:
                    cx, cy = cell(k1['x'] + dx, k1['y'] + dy)
                    js("G21.select('kinu')")
                    pg.mouse.move(cx, cy); pg.wait_for_timeout(250)
                    h2 = js("(() => { const h = G21.G.hv; return h && h.plan ? { ok: h.plan.ok, k: h.plan.intent.k } : null; })()")
                    if h2 and h2['ok'] and h2['k'] == 'move':
                        pg.mouse.click(cx, cy); idle(); moved = True
                        break
                k2 = js("(() => { const k = G21.state().units.find(u => u.id === 'kinu'); return [k.x, k.y]; })()")
                ok(moved and k2 != [k1['x'], k1['y']], 'A：吹いたあと、残りの移動で歩ける（本物のクリック）')
        else:
            ok(False, 'A：戦いの中で誘うの予告が出ない ' + json.dumps(hv))
        shot('a5_after_lure_move')

        # ---------- 回転（8方向）・拡大 ----------
        setup('c3a', ['kinu', 'gard'])
        ks = []
        for n in range(8):
            ks.append(js('R21.k'))
            pg.keyboard.press('e'); idle()
            if n == 2:
                shot('a6_rotated')
        ok(len(set(ks)) == 8 and js('R21.k') == ks[0], '8方向に回せて、一周で元の向きに戻る ' + json.dumps(ks))
        z0 = js('R21.zoom')
        bx, by = cell(6, 6)
        pg.mouse.move(bx, by); pg.mouse.wheel(0, -400); pg.wait_for_timeout(500)
        z1 = js('R21.zoom')
        ok(z1 > z0, f'ホイールで拡大できる（{z0} → {z1}）')
        shot('a7_zoom')

        # ---------- B：舟・流れ・風（予告＝実際。手番を終える） ----------
        setup('c3b', ['kinu', 'nagi'])
        ok(js("G21.state().mode") == 'combat' and js("G21.state().party.join()") == 'riko,kinu,nagi', 'B：戦いから始まる（リコ・キヌ・ナギ）')
        shot('b1_start')
        for hid, hx, hy in [('riko', 2, 5), ('kinu', 1, 6), ('nagi', 2, 6)]:
            js(f"G21.select('{hid}')")
            cx, cy = cell(hx, hy)
            pg.mouse.move(cx, cy); pg.wait_for_timeout(250); pg.mouse.click(cx, cy); idle()
        ok(pos('riko') == [2, 5] and pos('kinu') == [1, 6] and pos('nagi') == [2, 6], 'B：本物のクリックで、舟の上の升へ歩ける')
        fc = js("G21.intentsNow().flow.map(f => [f.ref.u || f.ref.o, f.to.slice(0, 2)])")
        ok(len(fc) == 7, 'B：流れの見こみ（青い矢印）＝板4枚＋乗っている3人')
        shot('b2_aboard_forecast')
        pg.keyboard.press('Space'); idle()
        ok(all(pos(f[0]) == f[1] for f in fc if f[0].startswith('raft')), 'B：手番を終えると、舟は見こみどおり2升流れる')
        ok(pos('raftA1') == [4, 5], 'B：舟の位置 ' + json.dumps(pos('raftA1')))
        ok(js("G21.state().turn") == 2, 'B：流れ → 敵の手番 → 次の手番、と進む')
        shot('b3_after_turn')
        # 戻す：手番を終えたあとは戻せない（本編と同じ）。手番の中の移動は戻せる
        js("G21.select('riko')")
        p0 = pos('riko')
        cx, cy = cell(p0[0] - 1, p0[1])
        pg.mouse.move(cx, cy); pg.wait_for_timeout(250); pg.mouse.click(cx, cy); idle()
        moved = pos('riko') != p0
        pg.keyboard.press('z'); idle()
        ok(moved and pos('riko') == p0, 'B：舟の上の移動も、戻せる')
        # 風の通り道へ敵を誘いこむ（川へ吹きおろす列）
        setup('c3b', ['kinu', 'nagi'])
        r = js("G21.act('kinu', { k: 'move', x: 5, y: 7 }).ok"); idle()
        hear = js("S21.plan(G21.state(), 'kinu', { k: 'lure', x: 10, y: 3 })")
        ok(isinstance(hear, dict), 'B：風の通り道の升を、誘う先に指せる（届かなければ理由が出る）')

        # ---------- 始めなおす：同じ盤面に戻る ----------
        setup('c3b', ['kinu', 'nagi'])
        s0 = js("JSON.stringify(G21.state().units.map(u => [u.id, u.x, u.y, u.hp]))")
        pg.keyboard.press('Space'); idle()
        pg.click('#go'); pg.wait_for_timeout(400); idle()
        ok(js("JSON.stringify(G21.state().units.map(u => [u.id, u.x, u.y, u.hp]))") == s0 and js("G21.state().turn") == 1, '「始めなおす」で、同じ条件の最初の盤面に戻る')

        # ---------- 編成・切りかえ（キヌなし／流れなし） ----------
        pg.click('#party button:has-text("キヌ")')
        pg.click('#party button:has-text("セナ")')
        pg.check('#r_flow')
        pg.click('#go'); pg.wait_for_timeout(400); idle()
        ok('kinu' not in js("G21.state().party") and len(js("G21.state().party")) == 3, '操作盤で、キヌを外した編成に変えられる ' + json.dumps(js("G21.state().party")))
        ok(js("G21.state().c3.rule.flow") is False and len(js("G21.intentsNow().flow || []")) == 0, '「流れを止める」で、舟も風も動かない')
        raft0 = pos('raftA1')
        pg.keyboard.press('Space'); idle()
        ok(pos('raftA1') == raft0, '流れを止めると、手番を終えても舟は動かない')
        pg.uncheck('#r_flow')

        # ---------- C：霧 ----------
        setup('c3c', ['kinu', 'tobi'])
        ok(js("G21.state().c3.mist.filter(Boolean).length") > 20, 'C：霧の升がある')
        shot('c1_start')
        why = js("(() => { const c = S21.clone(G21.state()); const r = c.units.find(u => u.id === 'riko'); r.x = 8; r.y = 4; r.mv = 0; return S21.plan(c, 'riko', { k: 'shoot', ref: { u: 'e2' } }); })()")
        ok((not why['ok']) and why.get('veiled'), 'C：霧の中の射手は、遠くからは狙えない（理由が出る）')
        js("G21.select('kinu')")
        cx, cy = cell(6, 4)
        pg.mouse.move(cx, cy); pg.wait_for_timeout(350)
        shot('c2_lure_preview')

        # ---------- 保存先：本編と別 ----------
        keys = js("Object.keys(localStorage)")
        ok(any(k.startswith('guildward_ch3lab') for k in keys), 'Lab の保存は、Lab 専用の名前 ' + json.dumps(keys))
        ok('guildward_save' not in keys and 'guildward_opt' not in keys, 'Lab で遊んでも、本編の保存（guildward_save・guildward_opt）は作られない')
        # 本編の保存があるとき、Lab はそれを変えない
        js("localStorage.setItem('guildward_save', 'MAIN-SAVE-SENTINEL')")
        setup('c3a', ['kinu', 'gard'])
        pg.keyboard.press('Tab'); pg.wait_for_timeout(200)
        js("G21.save()")
        ok(js("localStorage.getItem('guildward_save')") == 'MAIN-SAVE-SENTINEL', 'Lab は、本編の保存を書きかえない')
        js("localStorage.removeItem('guildward_save')")
        lab_errs = list(errs)
        ok(len(lab_errs) == 0, 'Lab：ブラウザのエラーなし ' + json.dumps(lab_errs[:5], ensure_ascii=False))

        # ---------- 本編のページ：実証の決まりは入らない ----------
        errs.clear()
        pg2 = ctx.new_page()
        pg2.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg2.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        pg2.goto(MAIN)
        pg2.wait_for_timeout(1500)
        ok(pg2.evaluate("Object.keys(S21.EXT).length === 0 && !S21.HERO.kinu && !S21.TOPS.includes('raft') && !window.C3 && !window.GW_EXT"), '本編のページ：拡張点は空（キヌ・舟・実証の決まりは読みこまれない）')
        ok(pg2.evaluate("!D21.MAPS.c3a && !D21.req('c3a')"), '本編のページ：実証の地図・依頼は無い')
        pg2.evaluate("G21.newProfile(); G21.mission('m1', ['gard', 'sena'])")
        pg2.wait_for_timeout(1200)
        ok(pg2.evaluate("G21.scene() === 'play' && G21.state().c3 === undefined"), '本編のページ：依頼はふつうに始まり、実証の状態はつかない')
        ok(pg2.evaluate("Object.keys(localStorage).includes('guildward_save')"), '本編のページ：保存先は、これまでどおり guildward_save')
        pg2.evaluate("localStorage.removeItem('guildward_save'); localStorage.removeItem('guildward_opt')")
        ok(len(errs) == 0, '本編：ブラウザのエラーなし ' + json.dumps(errs[:5], ensure_ascii=False))
        br.close()
    print(f'pass {ok_n} fail {len(ng)}')
    sys.exit(1 if ng else 0)


if __name__ == '__main__':
    main()
