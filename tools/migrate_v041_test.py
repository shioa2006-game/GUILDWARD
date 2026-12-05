# GUILDWARD — v0.4.1 の保存データから、v0.5（灰色の狼・雪喰い大猪・氷瀑・第二章の結末）へ続けられるかの確認
# （Playwright + Edge ヘッドレス。人の保存データには触れない：まっさらなブラウザの文脈だけを使う）
# 使い方:
#   git archive --format=zip -o snapshot.zip 297aebd5d864
#   Expand-Archive snapshot.zip <作業用フォルダ>
#   python tools/migrate_v041_test.py --v041 <作業用フォルダ> [--shots DIR]
# 手順：
#   1. v0.4.1 のコードで「峠の三つの依頼のうち二つ（m9・m10）を済ませた」記録（予告の札「灰色の狼の足あと」が出ている）をつくる
#   2. 同じ文脈で v0.5 を開く。「つづきから」→ ギルド → 予告の札は消え、本物の m12 が NEW で貼られている。m12 を受けて出発できる
#   3. v0.4.1 の「依頼のつづき」（m11 の戦いの途中）も、v0.5 でそのまま再開できる（保存の形は v: 2 のまま）
import json, os, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright
from archived_save import LEGACY, open_with_archived_save
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req, click_canvas

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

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
  done('m10', ['gard', 'tobi']);
  A.save();
  return { done: Object.keys(p.done).join(','), merit: p.merit, charms: p.charms.join(','), v: JSON.parse(localStorage.getItem('beyond2_guildward_save')).v };
})()'''


def url(d, q=''):
    return 'file:///' + os.path.join(d, 'index.html').replace('\\', '/') + q


def main():
    args = sys.argv[1:]
    old = args[args.index('--v041') + 1]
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

    with sync_playwright() as p:
        br = p.chromium.launch(channel='msedge')
        ctx = br.new_context(viewport={'width': 1280, 'height': 720})
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)))
        # ---- 1. v0.4.1 で「三つのうち二つ」まで済ませた記録 ----
        pg.goto(url(old, '?test=4')); pg.wait_for_timeout(700)
        ok(pg.evaluate(f'!localStorage.getItem("{LEGACY}")'), 'はじめは保存がない（まっさらなブラウザ）')
        info = pg.evaluate(BUILD)
        print('  v0.4.1 の記録:', info)
        pg.evaluate('window.HUB21.enter(null)'); pg.wait_for_timeout(500)
        click_btn(pg, 'h_board'); pg.wait_for_timeout(400)
        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
        ok('req_ch2c' in keys or any(k.startswith('boardtab_') for k in keys), 'v0.4.1 の依頼板には、予告の札「灰色の狼の足あと（準備中）」が出ている')
        shot(pg, 'v041_board')
        # ---- 2. v0.5 で「つづきから」 ----
        open_with_archived_save(pg, url(ROOT, '?test=4')); pg.wait_for_timeout(800)
        ok(click_btn(pg, 'cont'), 'v0.5 のタイトルに「つづきから」がある')
        pg.wait_for_timeout(1000)
        ok(pg.evaluate('G21.scene()') == 'guild', 'v0.5 で、v0.4.1 の記録からギルドに入れた')
        fresh = pg.evaluate("G21.C.board(G21.prof()).filter(x => x.fresh).map(x => x.r.id).join(',')")
        ok('m12' in fresh, '依頼板に m12 が NEW で貼られている → ' + fresh)
        click_btn(pg, 'h_board'); pg.wait_for_timeout(400)
        click_btn(pg, 'boardtab_2'); pg.wait_for_timeout(300)
        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
        ok('req_ch2c' not in keys and 'req_m12' in keys, '前の版の予告の札は消え、本物の「灰色の狼の足あと」が並ぶ')
        shot(pg, 'v05_board_from_v041')
        click_btn(pg, 'req_m12'); pg.wait_for_timeout(300)
        click_btn(pg, 'take'); pg.wait_for_timeout(500)
        dep = [b for b in pg.evaluate('G21.buttons()') if b['key'] == 'depart']
        ok(dep and not dep[0]['off'], 'm12 を受けて「出発」が押せる')
        click_btn(pg, 'depart'); pg.wait_for_timeout(2500)
        ok(pg.evaluate("G21.scene() === 'play' && G21.state().sec === 'm12' && !!G21.state().hidden"), 'v0.4.1 の記録のまま、m12 に出発できた（ねぐらの組は地図にいない）')
        shot(pg, 'v05_m12_started')
        # ---- 3. v0.4.1 の「依頼のつづき」（m11 の戦いの途中）を v0.5 で再開 ----
        ctx2 = br.new_context(viewport={'width': 1280, 'height': 720})
        pg2 = ctx2.new_page()
        pg2.on('pageerror', lambda e: errs.append('2: ' + str(e)))
        pg2.goto(url(old, '?test=4')); pg2.wait_for_timeout(700)
        pg2.evaluate(BUILD)
        pg2.evaluate("(() => { G21.mission('m11', ['sena', 'nagi'], (st) => { const r = st.units.find(u => u.id === 'riko'); r.x = 7; r.y = 9; }); })()")
        pg2.wait_for_timeout(1500)
        pg2.evaluate("(() => { const r = G21.act('riko', { k: 'move', x: 7, y: 8 }); })()")
        pg2.wait_for_timeout(2500)
        pg2.evaluate('window.APP21.save()')
        sv = pg2.evaluate(f'JSON.parse(localStorage.getItem("{LEGACY}"))')
        mode = sv.get('play') and sv['play']['st'].get('mode')
        ok(sv.get('play') and sv['play'].get('req') == 'm11', 'v0.4.1 で、m11 の途中（' + str(mode) + '）を保存した')
        open_with_archived_save(pg2, url(ROOT, '?test=4')); pg2.wait_for_timeout(800)
        click_btn(pg2, 'cont'); pg2.wait_for_timeout(1200)
        ok(pg2.evaluate("G21.scene() === 'play' && G21.state().sec === 'm11'") and pg2.evaluate('G21.state().mode') == mode, 'v0.5 で、v0.4.1 の「依頼のつづき」（m11・' + str(mode) + '）をその場面から再開できた')
        if mode == 'combat':
            pg2.keyboard.press('Space'); pg2.wait_for_timeout(2500)
            ok(pg2.evaluate("G21.state().turn") >= 2 or pg2.evaluate("G21.state().mode") != 'combat', '再開した戦いで、手番を終えられる（敵の手番が進む）')
        shot(pg2, 'v05_resume_m11')
        br.close()
    print('ページのエラー:', errs[:10] if errs else 'なし')
    print('NG の数:', len([r for r in res if not r[0]]), '/', len(res))


if __name__ == '__main__':
    main()
