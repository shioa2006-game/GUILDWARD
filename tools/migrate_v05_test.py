# GUILDWARD — v0.5 の保存データから、v0.7 へ続けられるかの確認（REVIEW_v0.5_UI_SPEC.md の U-13 の 13.2・U-1 の 1.5 の5）
# （Playwright + Edge ヘッドレス。人の保存データには触れない：まっさらなブラウザの文脈だけを使う）
# 使い方:
#   git archive --format=zip -o snapshot.zip 866dfa3e9b58
#   Expand-Archive snapshot.zip <作業用フォルダ>
#   python tools/migrate_v05_test.py --v05 <作業用フォルダ> [--shots DIR]
# 手順（それぞれ別のまっさらな文脈で）：
#   1. v0.5 で m12 の合図の戦いの途中を保存 → v0.7：タイトルは「つづきから（ギルド・…）」と地図の版の一行。ギルドの記録は同じ。m12 は受けなおせる
#   2. v0.5 で m13 の二つの戦いの間を保存 → v0.7：同じ
#   3. v0.5 で m10・m14 の途中を保存 → v0.7：ギルドで受け直す。地図の版が同じ m5 はその場面から続く。字幕「保存から再開した…」が一度。そのあとの手は戻せる
#   4. v0.5 でギルドにいるとき（m12・m13 を達成ずみ・印つき・m10 の印①を4体の条件で持っている）→ v0.7：記録と印がそのまま
import json, os, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright
from archived_save import CURRENT, LEGACY, open_with_archived_save
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req, click_canvas

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# v0.5 のコードで、第二章の後半まで進めた記録（m12 が貼られている。m10 の印①を v0.5 の条件で持っている）
BUILD = '''(() => {
  const S = window.S21, D = window.D21, C = window.C21, A = window.APP21;
  const p = C.newProfile();
  A.G.prof = p;
  const done = (id, party, fn) => { const st = S.create(D.MAPS[D.req(id).map], C.carry(p, party, id)); st.flags.cleared = true; if (fn) fn(st); return C.complete(p, id, st); };
  for (const [id, party] of [['m1', ['gard', 'sena']], ['m2', ['gard', 'sena']], ['m3', ['gard', 'sena']], ['m4', ['sena', 'tobi']], ['m5', ['gard', 'tobi']], ['m6', ['gard', 'sena']]]) done(id, party);
  C.buy(p, 'c_plate'); C.buy(p, 'bow'); C.buy(p, 'gauntlet');
  done('m7', ['gard', 'tobi'], (st) => { st.up.hook = true; st.items.push('hook', 'kettle'); st.found.push('chHook'); });
  done('m8', ['sena', 'tobi']);
  p.coins += 600; C.buy(p, 'fan'); C.buy(p, 'c_hawk'); p.equip.riko = 'c_hawk';
  done('m9', ['gard', 'sena'], (st) => { st.items.push('scarf'); st.found.push('chCoin', 'chCharm'); st.coins = 60; });
  done('m10', ['gard', 'tobi'], (st) => { st.stats.bestRoll = 4; });   // v0.5 の印①（4体）
  A.save();
  return { done: Object.keys(p.done).join(','), coins: p.coins, merit: p.merit, stamps: Object.keys(p.stamps).join(','), charms: p.charms.join(',') };
})()'''
# 4 のための記録：m12・m13 も達成ずみ（印つき）
BUILD_DONE = '''(() => {
  const S = window.S21, D = window.D21, C = window.C21, A = window.APP21;
  const p = A.G.prof;
  const done = (id, party, fn) => { const st = S.create(D.MAPS[D.req(id).map], C.carry(p, party, id)); st.flags.cleared = true; if (fn) fn(st); return C.complete(p, id, st); };
  done('m12', ['gard', 'sena'], (st) => { for (const n of S.escorts(st)) { n.found = true; n.safe = true; } st.found.push('chCoin'); st.coins = 80; st.stats.escortTurn = 7; });
  done('m13', ['gard', 'tobi'], (st) => { st.items.push('feather'); st.found.push('chCharm', 'chCoin'); st.stats.foeKo = [{ k: 'icegolem', how: 'fall' }, { k: 'icegolem', how: 'void' }, { k: 'icegolem', how: 'fall' }]; st.stats.fightLen = { 1: 5, 2: 6 }; });
  A.save();
  return { done: Object.keys(p.done).join(','), stamps: Object.keys(p.stamps).sort().join(','), coins: p.coins };
})()'''
SNAP = '''key => { const p = JSON.parse(localStorage.getItem(key)).prof; return JSON.stringify({ coins: p.coins, merit: p.merit, rank: p.rank, roster: p.roster, up: p.up, charms: p.charms, equip: p.equip, stamps: p.stamps, done: Object.keys(p.done).sort(), partyLog: p.partyLog, chests: p.chests, trophies: p.trophies, ledger: p.ledger }); }'''


def url(d, q=''):
    return 'file:///' + os.path.join(os.path.abspath(d), 'index.html').replace('\\', '/') + q


def main():
    args = sys.argv[1:]
    old = args[args.index('--v05') + 1]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    errs, res = [], []

    def ok(c, msg):
        res.append((bool(c), msg))
        print(('OK  ' if c else 'NG  ') + msg)

    def click_btn(pg, key):
        pg.wait_for_timeout(250)
        reveal_req(pg, key, click_canvas(pg))
        bs = [b for b in pg.evaluate('G21.buttons()') if b['key'] == key and not b['off']]
        if not bs:
            return False
        r = pg.evaluate("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return [r.left, r.top, r.width / 1280]; })()")
        pg.mouse.click(r[0] + bs[-1]['x'] * r[2], r[1] + bs[-1]['y'] * r[2])
        return True

    def shot(pg, n):
        if shots:
            pg.screenshot(path=os.path.join(shots, n + '.png'))

    def idle(pg, limit=20000):
        t = 0
        while t < limit:
            if not pg.evaluate('G21.busy()'):
                pg.wait_for_timeout(150)
                if not pg.evaluate('G21.busy()'):
                    return
            pg.wait_for_timeout(100); t += 100

    with sync_playwright() as p:
        br = p.chromium.launch(channel='msedge')

        def fresh_ctx(tag):
            ctx = br.new_context(viewport={'width': 1280, 'height': 720})
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: errs.append(tag + ': ' + str(e)))
            pg.goto(url(old, '?test=4')); pg.wait_for_timeout(700)
            ok(pg.evaluate(f'!localStorage.getItem("{LEGACY}")'), tag + '：はじめは保存がない（まっさらなブラウザ）')
            info = pg.evaluate(BUILD)
            print('  v0.5 の記録:', info)
            return ctx, pg

        # ---- 1・2：地図が新しくなった依頼（m10・m12・m13・m14）の途中の保存 ----
        for req in ('m10', 'm12', 'm13', 'm14'):
            ctx, pg = fresh_ctx(req)
            if req == 'm12':
                # 見張りを消して、岩かげのけが人を見つける → 合図の戦い（組2）の途中
                pg.evaluate("G21.mission('m12', ['gard', 'sena'], (st) => { for (const e of G21.S.enemies(st)) if (e.grp === 1) { e.ko = true; e.gone = true; } st.up.hook = true; })")
                pg.wait_for_timeout(600)
                for c in ((1, 2), (11, 1)):
                    pg.evaluate('([x, y]) => G21.act("riko", { k: "move", x, y })', list(c)); idle(pg)
            elif req == 'm13':
                # 中の段の組との戦いに勝ったあと（二つの戦いの間）
                # m13 は m12 のあとの依頼なので、m12 を済ませた記録にしてから
                pg.evaluate("(() => { const S = window.S21, D = window.D21, C = window.C21, p = window.APP21.G.prof; const st = S.create(D.MAPS.m12, C.carry(p, ['gard', 'sena'], 'm12')); for (const n of S.escorts(st)) { n.found = true; n.safe = true; } st.flags.cleared = true; C.complete(p, 'm12', st); window.APP21.save(); })()")
                pg.evaluate("G21.mission('m13', ['gard', 'tobi'], (st) => { for (const e of G21.S.enemies(st)) if (e.grp === 1) { e.ko = true; e.gone = true; } st.flags.won1 = true; })")
                pg.wait_for_timeout(600)
                pg.evaluate('G21.act("riko", { k: "move", x: 2, y: 11 })'); idle(pg)
            else:
                if req == 'm14':
                    pg.evaluate(BUILD_DONE)
                pg.evaluate("id => G21.mission(id, ['gard','tobi'])", req)
                pg.wait_for_timeout(900)
            pg.evaluate('window.APP21.save()')
            sv = pg.evaluate(f'JSON.parse(localStorage.getItem("{LEGACY}"))')
            ok(sv.get('play') and sv['play'].get('req') == req and not sv['play'].get('rev'), '%s：v0.5 で、依頼の途中（%s）を保存した（地図の版の番号はない）' % (req, sv['play']['st'].get('mode') if sv.get('play') else '-'))
            before = pg.evaluate(SNAP, LEGACY)
            open_with_archived_save(pg, url(ROOT, '?test=4')); pg.wait_for_timeout(900)
            lab = [b['label'] for b in pg.evaluate('G21.buttons()') if b['key'] == 'cont']
            ok(lab and lab[0].startswith('つづきから（ギルド'), '%s：v0.7 のタイトルは「%s」' % (req, lab[0] if lab else '-'))
            ok(pg.evaluate('(() => { const s = G21.loadSave(); return !!(s && s.revDropped); })()'), '%s：地図が新しくなった一行が出る（%s）' % (req, pg.evaluate('G21.loadSave().revDropped')))
            shot(pg, 'v07_title_' + req)
            click_btn(pg, 'cont'); pg.wait_for_timeout(1000)
            ok(pg.evaluate('G21.scene()') == 'guild', '%s：ギルドから再開' % req)
            pg.evaluate('window.APP21.save()')
            after = pg.evaluate(SNAP, CURRENT)
            ok(before == after, '%s：銀貨・功績・ランク・道具・仲間・お守りと持たせ方・印・達成と編成の記録・宝箱・飾り棚・帳面が、保存の前と同じ' % req)
            st = pg.evaluate("(r) => G21.C.reqState(G21.prof(), G21.D.req(r))", req)
            ok(st not in ('locked', 'hidden'), '%s：依頼板から受けなおせる（%s）' % (req, st))
            ctx.close()

        # ---- 3：m5（地図は変わらない）の途中の保存 → そのまま続く ----
        ctx, pg = fresh_ctx('m5')
        pg.evaluate("G21.mission('m5', ['gard', 'tobi'])"); pg.wait_for_timeout(2500); idle(pg)
        for _ in range(6):
            pg.keyboard.press('Space'); pg.wait_for_timeout(200)
        idle(pg)
        pg.evaluate('(() => { const S = G21.S, st = G21.state(), u = S.unitById(st, "gard"); for (const [dx, dy] of S.DIRS) { const q = S.plan(st, "gard", { k: "move", x: u.x + dx, y: u.y + dy }); if (q.ok) { G21.act("gard", { k: "move", x: u.x + dx, y: u.y + dy }); return; } } })()')
        idle(pg)
        pg.evaluate('window.APP21.save()')
        turn0 = pg.evaluate('G21.state().turn')
        open_with_archived_save(pg, url(ROOT, '?test=4')); pg.wait_for_timeout(900)
        lab = [b['label'] for b in pg.evaluate('G21.buttons()') if b['key'] == 'cont']
        ok(lab and '米倉' in lab[0], 'm5：v0.7 のタイトルは「%s」（依頼のつづき）' % (lab[0] if lab else '-'))
        click_btn(pg, 'cont'); pg.wait_for_timeout(200)
        cap = pg.evaluate('G21.caption()') or ''
        pg.wait_for_timeout(1000)
        ok(pg.evaluate("G21.scene() === 'play' && G21.state().sec === 'm5' && G21.state().mode === 'combat'") and pg.evaluate('G21.state().turn') == turn0, 'm5：その場面（戦いの第%d手番）から再開できた' % turn0)
        ok('戻せない' in cap, 'm5：再開の直後に、字幕が一度（「%s」）' % cap)
        pg.evaluate('(() => { const S = G21.S, st = G21.state(), u = S.unitById(st, "riko"); for (const [dx, dy] of S.DIRS) { const q = S.plan(st, "riko", { k: "move", x: u.x + dx, y: u.y + dy }); if (q.ok) { G21.act("riko", { k: "move", x: u.x + dx, y: u.y + dy }); return; } } })()')
        idle(pg)
        n = pg.evaluate('G21.G.undo.length')
        ok(n >= 1, 'm5：そのあとの手は戻せる（戻すの履歴 %d）' % n)
        shot(pg, 'v07_resume_m5')
        ctx.close()

        # ---- 4：ギルドにいるときの保存（m12・m13 を達成ずみ・印つき） ----
        ctx, pg = fresh_ctx('guild')
        info = pg.evaluate(BUILD_DONE)
        print('  v0.5 の記録（m12・m13 も）:', info)
        before = pg.evaluate(SNAP, LEGACY)
        open_with_archived_save(pg, url(ROOT, '?test=4')); pg.wait_for_timeout(900)
        click_btn(pg, 'cont'); pg.wait_for_timeout(1000)
        pg.evaluate('window.APP21.save()')
        after = pg.evaluate(SNAP, CURRENT)
        ok(before == after, 'guild：記録と印が、そのまま（%s）' % info['stamps'])
        stamps = json.loads(after)['stamps']
        ok('m10a' in stamps and ('m13a' in stamps or 'm13b' in stamps), 'guild：条件の変わった印（m10①・m13①②）を持っている人は、そのまま（%s）' % ','.join(k for k in stamps if k.startswith('m10') or k.startswith('m13')))
        ctx.close()
        br.close()
    print('ページのエラー:', errs[:10] if errs else 'なし')
    ng = len([r for r in res if not r[0]])
    print('NG の数:', ng, '/', len(res))
    sys.exit(1 if ng or errs else 0)


if __name__ == '__main__':
    main()
