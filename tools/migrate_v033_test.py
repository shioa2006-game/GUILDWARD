# GUILDWARD — v0.3.3 の保存データから、v0.4（峠の三つの依頼）へ続けられるかの確認（Playwright + Edge ヘッドレス。人の保存データには触れない）
# 使い方:
#   git archive --format=zip -o snapshot.zip c003d5b1eb58
#   Expand-Archive snapshot.zip <作業用フォルダ>
#   python tools/migrate_v033_test.py --v033 <作業用フォルダ> [--shots DIR]
# 手順：
#   1. まっさらなブラウザ（Playwright の新しい文脈。保存は空）で v0.3.3 を開き、v0.3.3 のコードで「依頼8まで済ませた」記録をつくる
#      （依頼1〜8を達成・ナギ加入・大うちわ・鷹の目・印・お守り。ギルドで保存）
#   2. 同じ文脈で v0.4 を開く。「つづきから」→ ギルド → 依頼板に m9・m10・m11 が NEW で貼られ、前の予告の札は消えている。m9 を受けて出発できる
#   3. v0.3.3 の「依頼のつづき」（依頼8の受けなおしの途中）も、v0.4 でそのまま再開できる（保存の形は v: 2 のまま）
import json, os, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright
from archived_save import LEGACY, open_with_archived_save
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req, click_canvas   # 依頼板の章のタブ（v0.4.1）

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
  A.save();
  return { roster: p.roster.join(','), up: Object.keys(p.up).join(','), done: Object.keys(p.done).join(','), coins: p.coins, v: JSON.parse(localStorage.getItem('beyond2_guildward_save')).v };
})()'''


def url(d, q=''):
    return 'file:///' + os.path.join(d, 'index.html').replace('\\', '/') + q


def main():
    args = sys.argv[1:]
    old = args[args.index('--v033') + 1]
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
        # ---- 1. v0.3.3 で「依頼8まで済ませた」記録 ----
        pg.goto(url(old, '?test=4'))
        pg.wait_for_timeout(700)
        ok(pg.evaluate(f'!localStorage.getItem("{LEGACY}")'), 'はじめは保存がない（まっさらなブラウザ）')
        ver = pg.evaluate("(() => { const b = (window.G21 ? G21.buttons() : []); return document.title; })()")
        info = pg.evaluate(BUILD)
        print('  v0.3.3 の記録:', info)
        ok(info['v'] == 2 and 'm8' in info['done'] and 'nagi' in info['roster'], 'v0.3.3 のコードで、依頼8まで済ませた記録ができた（保存の形 v2）')
        # ---- 2. v0.4 で「つづきから」 ----
        open_with_archived_save(pg, url(ROOT, '?test=4'))
        pg.wait_for_timeout(800)
        shot(pg, 'm1_title_v04')
        ok(click_btn(pg, 'cont'), 'v0.4 のタイトルに「つづきから」がある')
        pg.wait_for_timeout(1000)
        ok(pg.evaluate('G21.scene()') == 'guild', 'v0.4 で、v0.3.3 の記録からギルドに入れた')
        fresh = pg.evaluate("G21.C.board(G21.prof()).filter(x => x.fresh).map(x => x.r.id).join(',')")
        ok(fresh == 'm9,m10,m11', '依頼板に m9・m10・m11 が NEW で貼られている → ' + fresh)
        click_btn(pg, 'h_board'); pg.wait_for_timeout(400)
        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
        ok('req_ch2b' not in keys and 'req_ch2c' not in keys, '前の版の予告の札（峠の三つの依頼・準備中）は消え、次の予告もまだ出ない')
        shot(pg, 'm2_board_from_v033')
        click_btn(pg, 'req_m9'); pg.wait_for_timeout(300)
        click_btn(pg, 'take'); pg.wait_for_timeout(500)
        dep = [b for b in pg.evaluate('G21.buttons()') if b['key'] == 'depart']
        ok(dep and not dep[0]['off'], 'm9 を受けて「出発」が押せる')
        click_btn(pg, 'depart'); pg.wait_for_timeout(2500)
        ok(pg.evaluate("G21.scene() === 'play' && G21.state().sec === 'm9'"), 'v0.3.3 の記録のまま、m9 に出発できた')
        shot(pg, 'm3_m9_started')
        # ---- 3. v0.3.3 の「依頼のつづき」（依頼8の受けなおしの途中）を v0.4 で再開 ----
        ctx2 = br.new_context(viewport={'width': 1280, 'height': 720})
        pg2 = ctx2.new_page()
        pg2.on('pageerror', lambda e: errs.append('2: ' + str(e)))
        pg2.goto(url(old, '?test=4')); pg2.wait_for_timeout(700)
        pg2.evaluate(BUILD)
        pg2.evaluate("(() => { G21.mission('m8', ['gard', 'nagi'], (st) => { st.units.find(u => u.id === 'riko').x = 7; st.units.find(u => u.id === 'riko').y = 10; }); window.APP21.save(); })()")
        pg2.wait_for_timeout(800)
        sv = pg2.evaluate(f'JSON.parse(localStorage.getItem("{LEGACY}"))')
        ok(sv.get('play') and sv['play'].get('req') == 'm8', 'v0.3.3 で、依頼8の受けなおしの途中（依頼のつづき）を保存した')
        open_with_archived_save(pg2, url(ROOT, '?test=4')); pg2.wait_for_timeout(800)
        click_btn(pg2, 'cont'); pg2.wait_for_timeout(1000)
        if pg2.evaluate('G21.scene()') != 'play':
            click_btn(pg2, 'resume'); pg2.wait_for_timeout(1000)
        ok(pg2.evaluate("G21.scene() === 'play' && G21.state().sec === 'm8' && G21.state().units.find(u => u.id === 'riko').y === 10"), 'v0.4 で、v0.3.3 の「依頼のつづき」（依頼8）をその場面から再開できた')
        shot(pg2, 'm4_resume_m8')
        br.close()
    print('ページのエラー:', errs[:10] if errs else 'なし')
    print('NG の数:', len([r for r in res if not r[0]]), '/', len(res))


if __name__ == '__main__':
    main()
