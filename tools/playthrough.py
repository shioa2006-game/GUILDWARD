# GUILDWARD — タイトルから第一章の結末まで、本物のマウスとキーで通す（Playwright + Edge ヘッドレス）
# 使い方: python tools/playthrough.py [--shots DIR] [--reload] [--fast] [--policy greedy|simple] [--order m1:GS,m2:GS,...] [--replay m1:ST]
#   --trace-captions: 予測と最終字幕が異なる時、直前の字幕と実際に適用した手を記録する
#   --rotate-aim: 通常の照準とFで選べなければ、Qで3方向からも同じ実入力を試す
#   --m12-kinu: 保存Bのセナ・トビでキヌ側へ。内部入力を使わず、増援と比較結果まで検査する
#   ギルド：依頼板・依頼の札・「だれと行く？」の仲間の札・出発・帰還の場面を、画面のボタンを本物のクリックで押す
#   依頼の地図：tools/routes.js の手順を、画面の位置を聞いて本物のクリックに置きかえる
#   戦い：tools/bot.js（ページ内）の選んだ行動を、仲間の選択（数字キー）＋クリック＋Space に置きかえる
#   v0.2：依頼5・依頼6の戦いは、想定攻略手順（tools/plans_lib.js）の一手ずつを本物のクリックに置きかえる（ボットは段取りを組めない）
#         鍛冶屋でお守りを買い、ドーラの腕だめし帳でごほうびを受けとり、結末のあと別の二人で受けなおす（--replay。お守りを持たせて出発）
#   --reload: 依頼から帰るたびにページを読みなおし、タイトルの「つづきから」で再開できるかも確かめる
#   v0.3.1（確認を速くする）:
#   --test [倍率]: ページを ?test=倍率（既定4）で開き、ゲームの時間を速く進める。道具の決まった待ちも短くする（ふつうに遊ぶ速さは変わらない）
#   --from ch1|m7|m8 --run m8:ST,m4:TN [--equip]: タイトルからではなく、その所まで進めた記録（ゲームのルールで組み立てる）から始め、
#         --run の依頼だけを本物のクリックで通す。微修正のあとに、関係する依頼だけを確かめるとき用
#   v0.3：第一章の結末と受けなおしのあと、第二章（m7・m8）へ進む（--ch2 m7:GT,m8:ST）。ナギの加入・大うちわ・鷹の目の羽かざりを買い、
#         ナギ入りの編成で第一章を受けなおす（--nagi-replay m4:TN）。引き鉤（引く）・あおぐも、本物のクリックでねらう
import json, os, sys, time, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_nav import reveal_req, click_canvas   # 依頼板の章のタブ（v0.4.1）
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
PARTY = {'GS': ['gard', 'sena'], 'GT': ['gard', 'tobi'], 'ST': ['sena', 'tobi'], 'GN': ['gard', 'nagi'], 'SN': ['sena', 'nagi'], 'TN': ['tobi', 'nagi']}
DEFAULT_CH2 = 'm7:GT,m8:ST'
DEFAULT_NAGI_REPLAY = 'm4:TN'
BUY_AFTER_CH2 = {'m8': ['fan', 'c_hawk']}
# --from の記録（ふつうの通しと同じ編成・同じ買い物で、依頼を「達成した」ことにして組み立てる。宝箱・印・腕だめし帳もルールどおり）
PRESETS = ['ch1', 'm7', 'm8', 'trio2', 'trio3', 'm12', 'm12all']   # v0.4：trio2 ＝ m8 のあと、峠の三つの依頼のうち m9・m10 を済ませた記録（★5。m12 が貼られる・残った m11）
# v0.5：trio3 ＝ 三つとも済ませた記録（★6 で m12 へ）／m12 ＝ trio2 のあと m12 を済ませた記録（★6。m14・m13 が貼られる）／m12all ＝ trio3 のあと m12（★6。風切りの弓まで買う）
PRESET_JS = '''(preset) => {
  const S = G21.S, D = G21.D, C = G21.C;
  const p = G21.newProfile();
  const done = (id, party, fn) => { const st = S.create(D.map(D.req(id).map), C.carry(p, party, id)); st.flags.cleared = true; if (fn) fn(st); return C.complete(p, id, st); };
  const claim = () => { for (const row of C.ledger(p)) if (row.ready) C.claim(p, row.t.n); };
  for (const [id, party] of [['m1', ['gard', 'sena']], ['m2', ['gard', 'sena']], ['m3', ['gard', 'sena']], ['m4', ['sena', 'tobi']], ['m5', ['gard', 'tobi']], ['m6', ['gard', 'sena']]]) done(id, party);
  C.buy(p, 'c_plate'); C.buy(p, 'bow'); C.buy(p, 'gauntlet'); claim();
  const after = (k) => ['m7', 'm8', 'trio2', 'trio3', 'm12', 'm12all'].indexOf(preset) >= ['m7', 'm8', 'trio2', 'trio3', 'm12', 'm12all'].indexOf(k);
  if (after('m7')) done('m7', ['gard', 'tobi'], (st) => { st.up.hook = true; st.items.push('hook', 'kettle'); st.found.push('chHook'); });
  if (after('m8')) { done('m8', ['sena', 'tobi']); C.buy(p, 'fan'); C.buy(p, 'c_hawk'); }
  if (['trio2', 'trio3', 'm12', 'm12all'].includes(preset)) { done('m9', ['gard', 'sena'], (st) => { st.items.push('scarf'); st.found.push('chCoin', 'chCharm'); st.coins = 60; }); done('m10', ['gard', 'tobi']); }
  if (preset === 'trio3' || preset === 'm12all') done('m11', ['sena', 'nagi'], (st) => { st.items.push('tablet2'); st.found.push('chCoin', 'chCoin2'); st.coins = 130; });
  // m12 を済ませた記録（ロウ・キヌを荷馬車まで送りとどけた。宝箱の銀貨80）
  if (preset === 'm12' || preset === 'm12all') done('m12', ['gard', 'sena'], (st) => { for (const n of S.escorts(st)) { n.found = true; n.safe = true; } st.found.push('chCoin'); st.coins = 80; });
  if (preset === 'm12all') { C.buy(p, 'staff'); C.buy(p, 'bigbomb'); C.buy(p, 'bow2'); }
  claim();
  G21.G.prof = p;
  G21.guild();
  window.APP21.save();
  return { roster: p.roster, coins: p.coins, rank: C.rankInfo(p).star, up: Object.keys(p.up).join(','), charms: p.charms.join(',') };
}'''
# v0.10：本体が確定した手（S.apply）を、一手順ごとに記録する（その人の働きかけが済んだか・戦いが始まったか）
STEP_JS = '''(() => {
  window.stepLog = [];
  if (window.STEP21) return;
  window.STEP21 = true;
  const game = G21.S, apply = game.apply;
  game.apply = function(board, plan) {
    const events = apply(board, plan);
    if (board === G21.state()) {
      const flat = []; const walk = (l) => { for (const e of l) { if (e.k === 'group') walk(e.evs); else flat.push(e); } }; walk(events);
      window.stepLog.push({ hero: plan.hero, k: plan.intent && plan.intent.k, act: flat.some(e => e.k === 'act' && e.id === plan.hero), combat: flat.some(e => e.k === 'combat') });
    }
    return events;
  };
})()'''
# 手順をとばす条件（solve_check.js と同じ判定。v0.4）と、物の番号 '@x,y'（その升の物）
SKIP_JS = '''window.SKIP21 = (c) => {
  const S = G21.S, st = G21.state();
  if (c.includes('|')) return c.split('|').some(q => window.SKIP21(q));
  if (c[0] === '!') return !window.SKIP21(c.slice(1));
  const [k, a, b] = c.split(':');
  const xy = (q) => q.split(',').map(Number);
  if (k === 'dry') { const [x, y] = xy(a); return !'wr'.includes(st.t[S.idx(st, x, y)]); }
  if (k === 'found' || k === 'safe') { const u = S.unitById(st, a); return !!u && !!u[k]; }
  if (k === 'ox' || k === 'oxle' || k === 'oyle') { const o = S.objById(st, a); return !o || o.gone || (k === 'ox' ? o.x === +b : k === 'oxle' ? o.x <= +b : o.y <= +b); }
  if (k === 'reach') { const [x, y] = xy(a); return S.partyReach(st).has(S.idx(st, x, y)); }
  if (k === 'free') { const [x, y] = xy(a); return !S.surface(st, x, y).top; }
  if (k === 'gone') { const o = S.objById(st, a); return !o || !!o.gone; }
  return !!st.flags[c];
};
window.REF21 = (ref) => { if (!ref || typeof ref.o !== 'string' || ref.o[0] !== '@') return ref; const st = G21.state(); const [x, y] = ref.o.slice(1).split(',').map(Number); const o = st.objs.filter(q => !q.gone && q.x === x && q.y === y && G21.S.PUSHABLE.includes(q.k)).sort((a, b) => (b.z || 0) - (a.z || 0))[0]; return { o: o ? o.id : 'none' }; };'''
DEFAULT_ORDER = 'm1:GS,m2:GS,m3:GS,m4:ST,m5:GT,m6:GS'
# 依頼5・依頼6の想定手順は「道具なし」で書いてあるので、道具は第一章のあとに買う。お守りは石切り場のあとに買い、受けなおしで持たせる
BUY_AFTER = {'m3': ['c_plate'], 'm6': ['bow', 'gauntlet']}
DEFAULT_REPLAY = 'm1:ST'
EQUIP = {'riko': 'c_tag', 'sena': 'c_plate', 'gard': 'c_plate'}


def load_routes():
    out = subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require('./tools/routes.js')))"], cwd=ROOT)
    return json.loads(out.decode('utf-8'))


def main():
    args = sys.argv[1:]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    checkpoints = args[args.index("--checkpoints")+1] if "--checkpoints" in args else None
    if checkpoints: os.makedirs(checkpoints,exist_ok=True)
    reload_each = '--reload' in args
    fast = '--fast' in args
    policy = args[args.index('--policy') + 1] if '--policy' in args else 'greedy'
    order = [x.split(':') for x in (args[args.index('--order') + 1] if '--order' in args else DEFAULT_ORDER).split(',')]
    replay = [x.split(':') for x in (args[args.index('--replay') + 1] if '--replay' in args else DEFAULT_REPLAY).split(',') if x]
    ch2 = [x.split(':') for x in (args[args.index('--ch2') + 1] if '--ch2' in args else DEFAULT_CH2).split(',') if x]
    nagi_replay = [x.split(':') for x in (args[args.index('--nagi-replay') + 1] if '--nagi-replay' in args else DEFAULT_NAGI_REPLAY).split(',') if x]
    # 確認を速くする（v0.3.1）
    test_scale = 0
    if '--test' in args:
        nxt = args[args.index('--test') + 1] if args.index('--test') + 1 < len(args) else ''
        test_scale = int(nxt) if nxt.isdigit() else 4
    wait_scale = 0.4 if test_scale else 1.0
    from_preset = args[args.index('--from') + 1] if '--from' in args else None
    run_list = [x.split(':') for x in (args[args.index('--run') + 1] if '--run' in args else '').split(',') if x]
    equip_all = '--equip' in args
    if from_preset and from_preset not in PRESETS:
        print('--from は', ', '.join(PRESETS), 'のどれか'); return
    if from_preset and not run_list:
        print('--from を使うときは --run で通す依頼を書く（例：--run m8:ST）'); return
    eval_args = args[args.index('--eval')+1:args.index('--eval')+4] if '--eval' in args else None
    routes = load_routes()
    kinu_route = '--m12-kinu' in args
    if kinu_route:
        if run_list != [['m12', 'ST']] or not eval_args or eval_args[::2] != ['B', 'standard']:
            raise ValueError('--m12-kinu は --eval B モデル standard --run m12:ST と組み合わせる')
        routes['m12']['ST'][-1] = ['riko', {'k': 'move', 'x': 13, 'y': 2}]
    encounters = []
    comparison = False
    errs = []
    stats = {'clicks': 0, 'keys': 0, 'fallback': 0, 'turns': 0, 'fights': 0}
    t_start = time.time()
    with sync_playwright() as p:
        br = p.chromium.launch(channel='msedge')
        pg = br.new_page(viewport={'width': 1280, 'height': 720})
        render_report = args[args.index('--render-report')+1] if '--render-report' in args else None
        coverage = {}
        if render_report:
            def record(data):
                mid, category, token = data
                coverage.setdefault(mid, {}).setdefault(category, set()).add(token)
            pg.expose_function('recordGw09', record)
            pg.add_init_script("""window.addEventListener('load',()=>{
              if(!window.GWAssets)return;
              const draw=R21.draw, seen=new Set();
              function mark(mid,category,token){
                const key=[mid,category,token].join('|');
                if(!seen.has(key)){seen.add(key);window.recordGw09([mid,category,token]);}
              }
              R21.draw=function(...args){
                const result=draw.apply(this,args),f=R21.frame;
                if(G21.scene()==='play'||G21.scene()==='guild'){
                  for(const s of f.sprites)mark(f.sec,'poses',s.e.asset+'/'+s.e.motion);
                  if(G21.G.cur)mark(f.sec,'events',G21.G.cur.e.k);
                }
                return result;
              };
            });""")
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        pg.goto(URL + ('?eval&' if eval_args else '?') + ('test=%d' % test_scale if test_scale else ''))

        def wait(ms):
            # 決まった待ち。--test では、演出を待つ長い待ちだけ短くする（ゲームの時間が速く進むので）。
            # 60ms 以下の待ち（クリックのあと、画面が1〜2コマ進むのを待つ）は、ゲームの速さにかかわらず要るので縮めない
            pg.wait_for_timeout(ms if ms <= 60 else max(60, int(ms * wait_scale)))
        wait(500)

        def setup():
            pg.add_script_tag(path=os.path.join(ROOT, 'tools', 'bot.js'))
            pg.evaluate(SKIP_JS)
            pg.add_script_tag(path=os.path.join(ROOT, 'tools', 'plans_lib.js'))
            pg.add_script_tag(path=os.path.join(ROOT, 'tools', 'boar_plan.js'))   # v0.5：m14 の想定攻略手順（BOAR21）
            if fast:
                pg.evaluate("G21.setOpt({fast: true})")
        setup()

        def shot(name):
            if shots:
                pg.screenshot(path=os.path.join(shots, name + '.png'))

        def to_px(x, y):
            r = pg.evaluate("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return [r.left, r.top, r.width / 1280]; })()")
            return r[0] + x * r[2], r[1] + y * r[2]

        def click_at(x, y):
            px, py = to_px(x, y)
            pg.mouse.move(px, py)
            wait(70)
            pg.mouse.down(); pg.mouse.up()
            stats['clicks'] += 1

        def key(k):
            pg.keyboard.press(k)
            stats['keys'] += 1

        def idle(limit=30):
            t0 = time.time()
            wait(120)
            while time.time() - t0 < limit and pg.evaluate('G21.busy()'):
                wait(60)
            wait(120)

        def btn(name, ms=150):
            wait(ms)
            reveal_req(pg, name, click_at)   # 依頼の札が別の章のタブにあれば、そのタブを押してから（v0.4.1）
            bs = pg.evaluate('G21.buttons()')
            hit = [b for b in bs if b['key'] == name and not b['off']]
            if not hit:
                raise RuntimeError('ボタンがない: ' + name + ' ' + str([b['key'] for b in bs]))
            click_at(hit[-1]['x'], hit[-1]['y'])

        def hub():
            return pg.evaluate('HUB21.debug()')

        def sig():
            return pg.evaluate("JSON.stringify([G21.state().units.map(u=>[u.x,u.y,u.hp,u.ko,u.acted,u.safe]), G21.state().objs.map(o=>[o.x,o.y,o.gone,o.open,o.hit,o.down,o.frozen,o.lit]), G21.state().t.join(''), G21.state().links.length, G21.state().mode])")

        def hero_key(hero):
            ids = pg.evaluate("G21.state().units.filter(u => u.team === 'h').map(u => u.id)")
            return str(ids.index(hero) + 1) if hero in ids else None

        def target_point(hero, intent):
            k = intent['k']
            ref = intent.get('ref')
            if k == 'move':
                return pg.evaluate(f"G21.cellScreen({intent['x']}, {intent['y']})")
            if k == 'blast':
                x, y = intent['x'], intent['y']
                u = pg.evaluate(f"(() => {{ const u = G21.S.unitAt(G21.state(), {x}, {y}); return u && u.team === 'e' ? u.id : null }})()")
                if u:
                    return pg.evaluate(f"G21.unitScreen('{u}')")
                o = pg.evaluate(f"(() => {{ const o = G21.state().objs.find(o => !o.gone && o.k === 'crack' && o.x === {x} && o.y === {y}); return o ? o.id : null }})()")
                if o:
                    return pg.evaluate(f"G21.objScreen('{o}')")
                return pg.evaluate(f"G21.cellScreen({x}, {y})")
            if k == 'freeze' and not ref:
                c = pg.evaluate(f"G21.cellScreen({intent['x']}, {intent['y']})")
                return {'x': c['x'], 'y': c['y'] - 6}
            if k == 'rope':
                return pg.evaluate(f"G21.objScreen('{intent['o']}')")
            if k == 'push' or (k in ('pull', 'waft') and 'dir' in intent):
                # 押す・引く・あおぐ：物（人）の、動かしたい向きの側にマウスを寄せる
                c = pg.evaluate(f"G21.entCenter({json.dumps(ref)})")
                off = pg.evaluate(f"G21.dirOffset({intent['dir']})")
                f = 0.8 if k == 'waft' and 'u' in ref else 1.0
                return {'x': c['x'] + off[0] * f, 'y': c['y'] + off[1] * f}
            if ref and 'u' in ref:
                return pg.evaluate(f"G21.unitScreen('{ref['u']}')")
            if ref and 'o' in ref:
                return pg.evaluate(f"G21.objScreen('{ref['o']}')")
            return None

        def matches(h, hero, intent):
            if not h or not h.get('plan') or not h['plan'].get('ok'):
                return False
            a = h['plan']['intent']
            if a.get('k') != intent['k'] or h['plan'].get('hero') != hero:
                return False
            for f in ('x', 'y', 'o', 'dir'):
                if f in intent and a.get(f) != intent[f]:
                    return False
            # v0.4：あおぐ距離（d）・床を凍らせる（floor）・置き発破（set）も、ねらった行動と同じか
            for f in ('d', 'floor', 'set'):
                # あおぐ距離（d: 2）は、大うちわを持っているときだけ意味がある（持つ前は、いつも2升。v0.4 の直し）
                if f == 'd' and not pg.evaluate('!!G21.state().up.fan'):
                    continue
                if f == 'd' and a.get(f, 3) != intent.get(f, 3):
                    return False
                if f != 'd' and bool(a.get(f)) != bool(intent.get(f)):
                    return False
            if intent['k'] == 'pull' and 'dir' not in intent and a.get('dir') is not None and 'u' in (intent.get('ref') or {}):
                return False
            if 'ref' in intent and a.get('ref') != intent['ref']:
                return False
            return True

        def settle(limit=2.0):
            # カメラが仲間のほうへすべっている間にねらうと、押す時には別の升になる（v0.2 で足した）。止まるまで待つ
            t0 = time.time()
            last = None
            still = 0
            while time.time() - t0 < limit:
                c = pg.evaluate('[G21.R.cam.x, G21.R.cam.y, !!G21.G.camLook, G21.busy()]')
                if last and abs(c[0] - last[0]) < 0.05 and abs(c[1] - last[1]) < 0.05 and not c[2] and not c[3]:
                    still += 1
                    if still >= 3:
                        return
                else:
                    still = 0
                last = c
                wait(60)

        def aim(hero, intent):
            if pg.evaluate('!!(G21.G.camLook && G21.G.camLook.intro)'):
                key('Space'); wait(900)
                stats['skip'] = stats.get('skip', 0) + 1
            settle()
            pts = [target_point(hero, intent)] + alt_points(hero, intent)
            pts = [q for q in pts if q]
            if not pts:
                return None
            for pt in pts:
                got = aim_at(hero, intent, pt)
                if got:
                    return got
            return None

        def aim_with_rotation(hero, intent):
            at = aim(hero, intent)
            if at or '--rotate-aim' not in args:
                return at
            for turns in range(1, 8):
                key('q')
                wait(350)
                at = aim(hero, intent)
                if at:
                    print('  視点回転で選択', pg.evaluate('[G21.G.req,G21.state().turn]'),
                          hero, intent, 'Q', turns)
                    return at
            key('q')
            wait(350)
            return None

        def alt_points(hero, intent):
            # 発破の升が丘などのかげで指せないときは、となりの押せる物を、吹き飛ばしたい側から指す（v0.2 の入力）
            if intent['k'] != 'blast' or pg.evaluate('G21.state().mode') != 'combat':
                return []
            x, y = intent['x'], intent['y']
            js = f"""(() => {{ const st = G21.state(); const out = []; G21.S.DIRS.forEach(([dx, dy], d) => {{ const o = st.objs.find(q => !q.gone && q.x === {x} + dx && q.y === {y} + dy && G21.S.PUSHABLE.includes(q.k)); if (o) {{ const c = G21.entCenter({{o: o.id}}); const f = G21.dirOffset(d); out.push({{x: c.x + f[0], y: c.y + f[1]}}); }} }}); return out; }})()"""
            return pg.evaluate(js)

        def aim_at(hero, intent, pt):
            if not (30 < pt['x'] < 1250 and 100 < pt['y'] < 590):
                dx, dy = (pt['x'] - 640) / 2, (pt['y'] - 330) / 2
                if kinu_route or pg.evaluate('!!window.GWAssets'):
                    for direction, steps in [('Right' if dx > 0 else 'Left', round(abs(dx)/24)),
                                             ('Down' if dy > 0 else 'Up', round(abs(dy)/20))]:
                        for _ in range(steps):
                            key('Arrow' + direction)
                else:
                    pg.evaluate(f"G21.G.camOff[0] += {dx}; G21.G.camOff[1] += {dy}")
                stats['pans'] = stats.get('pans', 0) + 1
                wait(900)
                settle()
                pt = target_point(hero, intent)
            for _ in range(6):
                br_ = pg.evaluate("(() => { const r = G21.G.bubbleRect; return r && G21.G.bubbles.length ? r : null; })()")
                if not br_ or not (br_['x'] - 20 <= pt['x'] <= br_['x'] + br_['w'] + 20 and br_['y'] - 20 <= pt['y'] <= br_['y'] + br_['h'] + 20):
                    break
                click_at(br_['x'] + br_['w'] / 2, br_['y'] + br_['h'] / 2)
                stats['bubble'] = stats.get('bubble', 0) + 1
                wait(150)
                pt = target_point(hero, intent)
            offs = [(0, 0), (0, -6), (0, 6), (-6, 0), (6, 0), (0, -12), (-8, -8), (8, -8), (0, 12), (-12, 0), (12, 0), (-8, 8), (8, 8), (0, -18), (0, -24)]
            for k, (ox, oy) in enumerate(offs):
                px, py = to_px(pt['x'] + ox, pt['y'] + oy)
                pg.mouse.move(px, py)
                wait(50)
                h = pg.evaluate('G21.hover()')
                if matches(h, hero, intent):
                    if k:
                        stats['adjust'] = stats.get('adjust', 0) + 1
                    return (pt['x'] + ox, pt['y'] + oy)
            # 重なった絵は F で順番に指し、同じ位置を押せるかも調べる。
            for ox, oy in [(0, 0), (0, -12), (0, 10)]:
                px, py = to_px(pt['x'] + ox, pt['y'] + oy)
                pg.mouse.move(px, py); pg.wait_for_timeout(320)
                count = pg.evaluate('G21.G.ovl?.n || 0')
                for _ in range(count if count > 1 else 0):
                    pg.keyboard.press('f')
                    if matches(pg.evaluate('G21.hover()'), hero, intent):
                        print('  Fで選択', pg.evaluate('[G21.G.req,G21.state().turn]'), hero, intent)
                        return (pt['x'] + ox, pt['y'] + oy)
            return None

        def do(hero, intent, label=''):
            if '--trace-captions' in args:
                # 複製盤面の予測を除き、実際に確定された手の字幕と同行者を記録する。
                pg.evaluate('''() => {
                  if (window.clickTrace) return;
                  const game = G21.S, apply = game.apply;
                  window.clickTrace = [];
                  window.addEventListener('mousedown', event => {
                    if (event.button !== 0) return;
                    const {G} = G21, rect = document.getElementById('cv').getBoundingClientRect();
                    const x = (event.clientX - rect.left) * 1280 / rect.width;
                    const y = (event.clientY - rect.top) * 720 / rect.height;
                    const contains = r => r && x >= r.x && y >= r.y && x < r.x+r.w && y < r.y+r.h;
                    window.clickInput = {button:[...G.buttons].reverse().find(b=>!b.off && contains(b))?.key,
                      bubble: !!(G.bubbles[0]?.t > .35 && contains(G.bubbleRect)),
                      hover: G21.hover()?.plan, point: [Math.round(x), Math.round(y)]};
                  }, true);
                  game.apply = function(board, plan) {
                    const events = apply(board, plan);
                    if (board === G21.state()) clickTrace.push({ hero: plan.hero, intent: plan.intent,
                      captions: events.filter(e => e.k === 'caption').map(e => e.text) });
                    return events;
                  };
                }''')
            mode = pg.evaluate('G21.state().mode')
            cur = pg.evaluate('G21.G.sel')
            # あおぐ・引く・射る（つらら）は、選んでいる人で決まるので、その人を選んでからねらう（v0.3）
            # v0.4.1：押す手も、押す人を選んでからねらう（ほかの人を選んだままだと、物のかげの升を指すことがある）
            if cur != hero and (mode == 'combat' or intent['k'] in ('move', 'blast', 'waft', 'pull', 'push')):
                kk = hero_key(hero)
                if kk:
                    key(kk); wait(120)
            # 戦いの中でリコが敵を指すとき：引くなら札の上の「引く：入」、射るなら「切」にする
            if mode == 'combat' and hero == 'riko' and intent.get('ref', {}).get('u') and pg.evaluate("G21.S.can(G21.state(), 'riko', 'pull')"):
                want = intent['k'] == 'pull'
                if bool(pg.evaluate('!!G21.G.pullMode')) != want:
                    btn('pullMode'); wait(120)
                    stats['toggle'] = stats.get('toggle', 0) + 1
            set_modes(hero, intent)
            before = sig()
            confirmed = False
            at = None
            for _try in range(3):
                at = aim_with_rotation(hero, intent)
                if not at:
                    break
                # 押す直前に、マウスの下の見こみがねらった行動のままか、もう一度確かめる（見こみの字幕も控える）
                # 見こみはマウスを動かしたときに作りなおされるので、少し動かして作りなおさせてから確かめる
                if pg.evaluate('!!window.GWAssets'):
                    # Fで選んだ札も、実際に描画された次のフレームで確認して、その位置を押す。
                    pg.wait_for_function('id=>R21.frame.frameId>id',arg=pg.evaluate('R21.frame.frameId'))
                else:
                    settle()
                    px, py = to_px(at[0], at[1])
                    pg.mouse.move(px + 1, py)
                    pg.mouse.move(px, py)
                    wait(50)
                h = pg.evaluate('G21.hover()')
                if matches(h, hero, intent):
                    pre_cap = h.get('cap')
                    if '--trace-captions' in args:
                        previous = pg.evaluate('() => { clickTrace.length = 0; return G21.caption(); }')
                    prior = pg.evaluate('G21.G.lastInput?.frameId ?? -1')
                    pg.mouse.down(); pg.mouse.up()
                    stats['clicks'] += 1
                    entry = pg.evaluate('G21.G.lastInput || null')
                    if entry and entry['frameId'] != prior:
                        if entry['intent'] != h['plan']['intent']:
                            raise RuntimeError(('予告と確定が異なる', h, entry))
                        confirmed = True
                    wait(60)
                    if pre_cap:
                        idle()
                        post = pg.evaluate('G21.caption()')
                        if post == pre_cap:
                            stats['pv_same'] = stats.get('pv_same', 0) + 1
                        else:
                            stats['pv_diff'] = stats.get('pv_diff', 0) + 1
                            print('  ？見こみと結果の字幕がちがう', hero, intent['k'], '見こみ「' + str(pre_cap) + '」 結果「' + str(post) + '」')
                            if '--trace-captions' in args:
                                print('    字幕照合', pg.evaluate('[G21.G.req,G21.state().turn]'),
                                      '直前', previous, '押した位置', pg.evaluate('window.clickInput'),
                                      '確定した手', pg.evaluate('clickTrace'))
                    break
                stats['reaim'] = stats.get('reaim', 0) + 1
                at = None
            changed = sig() != before or pg.evaluate('G21.busy()')
            if confirmed and not changed:
                print('  同じ升への確定を表示フレームで確認',hero,intent)
            changed = changed or confirmed
            if not changed:
                h = pg.evaluate('JSON.stringify(G21.hover())')
                print('  ! クリックが効かない', pg.evaluate('[G21.G.req,G21.state().turn]'), hero, json.dumps(intent, ensure_ascii=False), label, h)
                if kinu_route:
                    raise RuntimeError('キヌ側の検査で指定の手を画面から入力できなかった')
                if render_report:
                    diag=pg.evaluate("""i=>{const st=G21.state(),r=G21.S.unitById(st,G21.G.sel);
                      return {tile:[i.x,i.y],actor:[r.id,r.x,r.y,r.mv],view:R21.k,at:G21.G.hoverPt,
                      cells:G21.G.ovl?.cands?.map(h=>[h.unit?.id,h.obj?.id,h.cell,h.moveOnly])}}""",intent)
                    record([pg.evaluate('G21.state().sec'),'fallback',json.dumps(diag,ensure_ascii=False)])
                stats['fallback'] += 1
                # 画面から打てなかった手が、ルールの上ではどうだったか（発破は、爆風が何かに当たるかも）を残す
                print('    口で代行：ルールの上では', pg.evaluate('''(a) => { const [hero, intent] = a, st = G21.state(), S = G21.S, p = S.plan(st, hero, intent);
                  const out = { ok: !!p.ok, why: p.why || null, stand: p.stand || null };
                  if (intent.k === 'blast') out.blastAny = !!S.blastSet(st, intent.x, intent.y).any;
                  return JSON.stringify(out); }''', [hero, intent]))
                r = pg.evaluate(f"JSON.stringify(G21.act('{hero}', {json.dumps(intent)}))")
                if '"ok":false' in r:
                    print('  !! 口からも失敗', r)
            idle()

        def set_modes(hero, intent):
            # v0.4：札の上の切りかえ（大うちわの2升／3升・セナの床・トビの置く）を、ねらう行動に合わせる
            k = intent['k']
            if k == 'waft' and pg.evaluate('!!G21.state().up.fan'):
                want = intent.get('d') == 2
                for _ in range(2):
                    if bool(pg.evaluate('!!G21.G.waftShort')) == want:
                        break
                    btn('waftD'); wait(120); stats['toggle'] = stats.get('toggle', 0) + 1
            if k == 'freeze' and hero == 'sena' and pg.evaluate('!!G21.state().up.staff'):
                want = 2 if intent.get('floor') else 0
                for _ in range(3):
                    if pg.evaluate('G21.modes().iceRaw') == want:
                        break
                    btn('iceMode'); wait(120); stats['toggle'] = stats.get('toggle', 0) + 1
            if k == 'blast' and hero == 'tobi' and pg.evaluate("!!G21.state().up.setbomb && G21.state().mode === 'combat'"):
                want = bool(intent.get('set'))
                for _ in range(2):
                    if bool(pg.evaluate('G21.modes().bombRaw')) == want:
                        break
                    btn('bombMode'); wait(120); stats['toggle'] = stats.get('toggle', 0) + 1

        def fight(tag, pk=None):
            stats['fights'] += 1
            n = 0
            mid = pg.evaluate('G21.state().sec')
            use_plan = bool(pk) and pg.evaluate(f"!!(window.PLAN21 && PLAN21.PLANS['{mid}'] && PLAN21.PLANS['{mid}']['{pk}'])")
            schedule = None
            if mid in ('m10', 'm12', 'm13') and pg.evaluate('!!G21.S.MODELS'):
                raw = pg.evaluate('JSON.stringify(G21.state())')
                schedule = json.loads(subprocess.check_output(['node', 'tools/v07_routes.js', '--battle'],
                    cwd=ROOT, input=raw.encode('utf-8')))
            use_boar = mid == 'm14'
            boar_seed = 0
            if use_boar:
                # v0.10：想定攻略手順が手づまりになる盤面では、えさの升の選び方をずらした手順（tools/boar_plan.js の solve）を、戦いの前に写しで探す
                boar_seed = pg.evaluate("(() => { const r = BOAR21.solve(() => G21.S.clone(G21.state()), { seeds: 12 }); return r.win ? r.seed : -1; })()")
                if boar_seed < 0:
                    raise RuntimeError(mid + ' ' + str(pk) + ' 大猪の想定攻略手順が見つからない')
            if use_plan:
                print(f'  {mid} {pk}: 想定攻略手順で戦う（本物のクリック）')
            if use_boar:
                print(f'  {mid} {pk}: 大猪の想定攻略手順（tools/boar_plan.js。ずらし {boar_seed}）で戦う（本物のクリック）')
            while pg.evaluate('G21.state().mode') == 'combat' and n < 40:
                if kinu_route:
                    encounters.append(pg.evaluate('''() => {const st=G21.state(); return [st.grp,st.turn,
                      st.units.filter(u=>u.team==='e' && u.grp===st.grp).length,
                      (st.waves||[]).map(w=>!!w.done)]}'''))
                if pg.evaluate('G21.G.loseMenu'):
                    print('  負けた → この手番の始めから')
                    btn('retryPhase'); idle(); raise RuntimeError(mid + ' ' + pk + ' 敗北後の再開 ' + pg.evaluate('G21.state().mode'))
                if schedule is not None and n < len(schedule):
                    acts = schedule[n]
                    legal = pg.evaluate('''(acts)=>{const S=G21.S, st=S.clone(G21.state());
                      for(const a of acts){if(st.mode!=='combat') break;const p=S.plan(st,a.hero,a.intent);if(!p.ok)return false;S.apply(st,p)}return true}''', acts)
                    if not legal:
                        print('  盤面に合わせて再計画',mid,pg.evaluate('G21.state().turn'))
                        raw=pg.evaluate('JSON.stringify(G21.state())').encode()
                        updated=json.loads(subprocess.check_output(['node','tools/v07_routes.js','--battle'],cwd=ROOT,input=raw))
                        schedule=schedule[:n]+updated
                        acts=updated[0] if updated else []
                elif use_plan:
                    acts = json.loads(pg.evaluate(f"JSON.stringify(PLAN21.turnActions(G21.state(), '{pk}'))"))
                elif use_boar:
                    acts = json.loads(pg.evaluate("JSON.stringify(BOAR21.turnActions(G21.state(), { seed: %d }))" % boar_seed))
                    # 赤い帯（予告）と、突進の結果を、あとでくらべる
                    fc = pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.boss && !u.ko); const it = b && G21.S.intents(st).find(r => r.id === b.id); return it && it.charge ? it.charge.kind + '@' + it.to.join(',') : ''; })()")
                else:
                    # v0.4：m10 は関所の段の上（y≦4）で受ける（ボットが坂へ下りて囲まれないように。solve_check の HOLD と同じ）
                    zone = '{ zone: (x, y) => y <= 4 }' if mid == 'm10' else 'null'
                    acts = json.loads(pg.evaluate(f"JSON.stringify(BOT21.planPhase(G21.state(), '{policy}', {zone}))"))
                for pl in acts:
                    if pg.evaluate('G21.state().mode') != 'combat':
                        break
                    if 'expect' in pl:
                        got = pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.boss); const it = b && G21.S.intents(st).find(r => r.id === b.id); return it && it.to ? it.to.join(',') : ''; })()")
                        ok_ = got == pl['expect']
                        stats['expect_ok' if ok_ else 'expect_ng'] = stats.get('expect_ok' if ok_ else 'expect_ng', 0) + 1
                        print(f"    赤い線（画面の予告）：大亀は {got} で止まる" + ('  ✓ 手順どおり' if ok_ else f"  ！手順では {pl['expect']}"))
                        continue
                    if pl.get('skip') or pl.get('fail'):
                        print('    手順の手が打てない:', pl)
                        continue
                    before_cap = pg.evaluate('G21.caption()')
                    do(pl['hero'], pl['intent'], 'combat')
                    cap = pg.evaluate('G21.caption()')
                    if use_plan and cap and cap != before_cap and any(w in cap for w in ('ひっくり返', 'なぎ倒', 'お腹', 'ふさいだ')):
                        print('    字幕:', cap)
                if pg.evaluate('G21.state().mode') != 'combat':
                    break
                if n == 0:
                    shot(tag + '_turn1_end')
                if use_boar:
                    fc = pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.boss && !u.ko); const it = b && G21.S.intents(st).find(r => r.id === b.id); return it && it.charge ? it.charge.kind + '@' + it.to.join(',') : ''; })()")
                    if fc:
                        shot(tag + '_band_T%d' % pg.evaluate('G21.state().turn'))
                key('Space')
                if use_boar and fc:
                    idle(30)
                    got = pg.evaluate("(() => { const st = G21.state(); const b = st.units.find(u => u.boss); return b ? b.x + ',' + b.y : ''; })()")
                    ok_ = got == fc.split('@')[1] or pg.evaluate("!G21.state().units.find(u => u.boss && !u.ko)")
                    stats['band_ok' if ok_ else 'band_ng'] = stats.get('band_ok' if ok_ else 'band_ng', 0) + 1
                    print(f"    赤い帯（予告）：{fc}　→ 突進のあと大猪は {got}" + ('  ✓' if ok_ else '  ！ちがう'))
                stats['turns'] += 1
                idle(30)
                n += 1
            shot(tag + '_won')

        def hub_seq(tag):
            nonlocal comparison
            # 帰還の場面（報酬・話・ランク・加入・知らせ・結末）を、本物のクリックで送る
            for _ in range(60):
                d = hub()
                pn = d['panel']
                if pn in (None, 'board', 'menu'):
                    return
                if pn == 'comparison':
                    comparison = True
                    shot(tag + '_comparison'); btn('comparison_next'); continue
                if pn == 'result':
                    wait(300)
                    if d['count'] < 1:
                        wait(700)
                        continue
                    shot(tag + '_result'); btn('resnext'); continue
                if pn in ('rank', 'join', 'news'):
                    wait(900)
                    shot(tag + '_' + pn)
                    btn({'rank': 'ranknext', 'join': 'joinnext', 'news': 'newsnext'}[pn]); continue
                if pn == 'talk':
                    wait(350)
                    click_at(640, 560); continue
                if pn == 'ending':
                    e = d['ending']
                    wait(700)
                    if e and e['final']:
                        wait(800)
                        shot('90_chapter_end')
                        return
                    if e and e['k'] == 1:
                        shot('89_epilogue')
                    if e and e['k'] == 2:
                        shot('89b_epilogue3')   # 第二章：ナギのうちわがふくらむ一枚（v0.5）
                    click_at(640, 400); continue
                wait(300)

        first_board_by_world = [True]
        pending_buys = []
        if eval_args:
            for choice in eval_args:
                btn('eval_' + choice)
            btn('eval_start'); wait(800)
            first_board_by_world[0] = False
        elif '--resume-file' in args:
            with open(args[args.index('--resume-file')+1],encoding='utf-8') as file:
                pg.evaluate("payload=>localStorage.setItem('guildward_save',payload)",file.read())
            pg.reload()
            pg.wait_for_function("window.G21 && G21.buttons().some(b => b.key === 'cont')")
            setup()
            btn('cont'); idle()
            first_board_by_world[0] = False
        elif from_preset:
            # ---- 途中の記録から（v0.3.1）：ゲームのルール（C21.complete・buy）で、その所まで進めた記録を組み立ててギルドへ ----
            info = pg.evaluate(PRESET_JS, from_preset)
            wait(800)
            first_board_by_world[0] = False
            if from_preset == 'm8':
                EQUIP['riko'] = 'c_hawk'
            print('途中の記録から:', from_preset, info)
            shot('00_from_' + from_preset)
        else:
            # ---- タイトル → はじめから → 前口上 → ギルド ----
            shot('00_title')
            btn('new')
            wait(400)
            shot('01_prologue')
            for _ in range(8):
                if pg.evaluate('G21.scene()') != 'story':
                    break
                wait(420)
                click_at(640, 400)
            wait(600)
            shot('02_guild_first')
            hub_seq('02')

        def claim_ledger(tag):
            # ドーラの机まで歩いて話しかけ、腕だめし帳で受けとれる段を受けとる（本物のクリック）
            if not pg.evaluate('G21.C.ledgerOpen(G21.prof()) && G21.C.ledgerReady(G21.prof()) > 0'):
                return
            pt = pg.evaluate("(() => { const r = G21.R.unitRects.find(q => q.id === 'dora'); return r ? { x: (r.x + r.w / 2) * 2, y: (r.y + r.h / 2) * 2 } : null })()")
            click_at(pt['x'], pt['y']); idle(); wait(400)
            for _ in range(6):
                if hub()['panel'] != 'talk':
                    break
                click_at(640, 560); wait(350)
            if hub()['panel'] != 'ledger':
                print('  ! ドーラに話しても腕だめし帳がひらかない', hub()); return
            shot(tag + '_ledger')
            for _ in range(10):
                ks = [b['key'] for b in pg.evaluate('G21.buttons()') if b['key'].startswith('ledger_') and not b['off']]
                if not ks:
                    break
                btn(ks[0]); wait(300)
                print('  腕だめし帳：', ks[0], '→ お守り', pg.evaluate('G21.prof().charms'), '銀貨', pg.evaluate('G21.prof().coins'))
            shot(tag + '_ledger_after')
            btn('closeledger'); wait(200)

        def equip_charms():
            # 「だれと行く？」の札の下のお守りの枠を押して、持っているお守りを持たせる
            owned = pg.evaluate('G21.prof().charms')
            pick = hub()['pick']
            used = set()
            for hero in ['riko'] + pick:
                want = EQUIP.get(hero)
                if not want or want not in owned or want in used:
                    continue
                used.add(want)
                if pg.evaluate(f"G21.prof().equip['{hero}'] === '{want}'"):
                    continue
                btn('charm_' + hero); wait(250)
                shot('charm_picker_' + hero)
                btn('charmpick_' + want); wait(250)
            print('  お守り：', pg.evaluate('JSON.stringify(G21.prof().equip)'))

        def skip_js(skip):
            # v0.4：solve_check と同じ書き方（dry・found・safe・ox・oxle・oyle・reach・free・a|b・!a）は、ページの中の同じ判定で
            if any(skip.startswith(p) for p in ('dry:', 'found:', 'safe:', 'ox:', 'oxle:', 'oyle:', 'reach:', 'free:', '!')) or '|' in skip:
                return f"window.SKIP21({json.dumps(skip)})"
            if skip.startswith('ice:'):
                return f"(() => {{ const st = G21.state(); const [x, y] = '{skip[4:]}'.split(',').map(Number); return st.t[G21.S.idx(st, x, y)] === 'i'; }})()"
            if skip.startswith('gone:'):
                return f"(() => {{ const o = G21.S.objById(G21.state(), '{skip[5:]}'); return !o || !!o.gone; }})()"
            if skip.startswith('down:'):
                return f"!!(G21.S.objById(G21.state(), '{skip[5:]}') || {{}}).down"
            if skip.startswith('yle:'):
                _, uid, yy = skip.split(':')
                return f"(() => {{ const u = G21.S.unitById(G21.state(), '{uid}'); return !!u && u.y <= {yy}; }})()"
            return f"!!G21.state().flags['{skip}']"

        def run_mission(idx, mid, pk, equip=False):
            party = PARTY[pk]
            t0 = time.time()
            # 依頼板をひらく（最初の一回は、広間の依頼板そのものを押す）
            if first_board_by_world[0]:
                pt = pg.evaluate("(() => { const r = G21.R.objRects.find(q => q.id === 'board'); return r ? { x: (r.x + r.w / 2) * 2, y: (r.y + r.h / 2) * 2 } : null })()")
                click_at(pt['x'], pt['y'])
                idle()
                wait(300)
                first_board_by_world[0] = False
                if hub()['panel'] != 'board':
                    print('  ! 依頼板を押してもひらかない', hub())
                    btn('h_board')
            else:
                btn('h_board')
            wait(300)
            btn('req_' + mid)
            wait(200)
            shot(f'{10 + idx * 10}_{mid}_board')
            btn('take')
            wait(300)
            for _ in range(4):
                pick = hub()['pick']
                if sorted(pick) == sorted(party):
                    break
                need = [x for x in party if x not in pick][0]
                btn('pick_' + need)
                wait(150)
            if equip:
                equip_charms()
            shot(f'{10 + idx * 10}_{mid}_party')
            btn('depart')
            wait(1800)
            idle()
            wait(1500)
            shot(f'{11 + idx * 10}_{mid}_start')
            if pg.evaluate('G21.state().mode') == 'combat':
                fight(f'{11 + idx * 10}_{mid}_fight0', pk)
            rt = routes[mid].get(pk) or routes[mid]['GS']
            if kinu_route:
                assert pg.evaluate("G21.state().party.join() === 'riko,sena,tobi' && !Object.values(G21.prof().equip).some(Boolean)")
            if pg.evaluate('G21.state().units.some(u => u.guestHero)'):
                print('  同行のゲスト:', pg.evaluate("G21.state().units.filter(u => u.team === 'h').map(u => u.id).join(',')"))
            def resolve(raw):
                if raw.get('ref') and str(raw['ref'].get('o', '')).startswith('@'):
                    return dict(raw, ref=pg.evaluate(f"window.REF21({json.dumps(raw['ref'])})"))
                return raw
            for k, step in enumerate(rt):
                hero, intent = step[0], step[1]
                skip = step[2] if len(step) > 2 else None
                if skip and pg.evaluate(skip_js(skip)):
                    continue
                raw_intent = intent
                intent = resolve(raw_intent)
                # v0.10：歩く途中で眠っていた敵に気づかれると、その升で止まって戦いになり、働きかけが済まないことがある（m4・m7・m11 の水霊など）。
                # 本体が確定した手を記録しておき、済んでいなければ、戦いのあとで同じ手をもう一度（tools/solve_check.js と同じ考え）
                pg.evaluate(STEP_JS)
                do(hero, intent)
                interrupted = pg.evaluate('''(a) => { const [hero, intent] = a; const u = G21.S.unitById(G21.state(), hero), log = window.stepLog || [];
                  const reached = intent.k === 'move' ? !!u && u.x === intent.x && u.y === intent.y : log.some(r => r.hero === hero && r.act);
                  return log.some(r => r.combat) && !reached; }''', [hero, intent])
                if interrupted and pg.evaluate('G21.state().mode') == 'combat':
                    print(f'  {mid} {pk}: {hero} の {intent["k"]} の途中で気づかれて、戦いに（戦いのあとで、同じ手をもう一度）')
                    fight(f'{12 + idx * 10}_{mid}_fight{k}w', pk)
                    idle()
                    wait(1500)
                    if skip and pg.evaluate(skip_js(skip)):
                        continue
                    intent = resolve(raw_intent)
                    # 歩くだけの手順は、行き先に仲間が立っていたら、やりなおさない（その升を押すと、仲間を選ぶことになる）
                    if pg.evaluate('''(a) => { const [hero, intent] = a, st = G21.state();
                      if (intent.k === 'move') { const occ = G21.S.unitAt(st, intent.x, intent.y); if (occ && occ.id !== hero) return false; }
                      return G21.S.plan(st, hero, intent).ok; }''', [hero, intent]):
                        do(hero, intent)
                if kinu_route and k == len(rt)-1:
                    print('キヌ側の発見直後', pg.evaluate('''() => {const st=G21.state();
                      return [st.mode, st.grp, st.turn, st.units.filter(u=>u.team!=='e').map(u=>[u.id,u.x,u.y,u.found,u.safe]),
                        (st.hidden||[]).length, st.flags.cleared||false]}'''))
                if pg.evaluate('G21.state().mode') == 'combat':
                    shot(f'{12 + idx * 10}_{mid}_fight{k}')
                    fight(f'{12 + idx * 10}_{mid}_fight{k}', pk)
                    # 戦いの直後はカメラが探索の位置へ戻る途中。止まるのを待ってからねらう（v0.1 で追加）
                    idle()
                    wait(1500)
            idle()
            wait(1200)
            cleared = pg.evaluate('!!G21.state().flags.cleared')
            notes = pg.evaluate('G21.stampSeen()')
            print(f'{mid} {pk}: {time.time() - t0:.1f}秒  達成 {cleared}  地図で知らせた腕だめし {notes}  字幕「{pg.evaluate("G21.caption()")}」')
            shot(f'{13 + idx * 10}_{mid}_cleared')
            n0 = pg.evaluate('G21.C.stampCount(G21.prof())')
            btn('goGuild')
            wait(1800)
            hub_seq(f'{14 + idx * 10}_{mid}')
            got = pg.evaluate(f"Object.keys(G21.prof().stamps).filter(k => k.startsWith('{mid}'))")
            chests = pg.evaluate(f"JSON.stringify(G21.prof().chests['{mid}'] || [])")
            print(f'  帰還：腕だめしの印 {n0} → {pg.evaluate("G21.C.stampCount(G21.prof())")}（{mid} の印 {got}）  持ち帰った宝箱 {chests}  銀貨 {pg.evaluate("G21.prof().coins")}')
            shot(f'{15 + idx * 10}_{mid}_guild')
            if hub()['panel'] == 'ending':
                pending_buys.extend(BUY_AFTER.get(mid, []))   # 結末の場面のあいだは、ギルドへもどってから買う
                return
            claim_ledger(f'{16 + idx * 10}_{mid}')
            buy(idx, mid, BUY_AFTER.get(mid, []) + BUY_AFTER_CH2.get(mid, []))

        def buy(idx, mid, items):
            for item in items:
                btn('h_shop'); wait(300)
                if hub()['panel'] == 'talk':
                    click_at(640, 560); wait(400)
                try:
                    # v0.3：鍛冶屋は「一覧＋くわしく」。お守りはタブを切りかえ、品を選んでから鍛える（一覧にないときはスクロール）
                    if pg.evaluate(f"(G21.D.SHOP.find(s => s.id === '{item}') || {{}}).kind === 'charm'"):
                        btn('shoptab_charm')
                    # ボタンの一覧は1コマ前のものなので、タブを押したあとは少し待ってから見る
                    for _ in range(12):
                        wait(250)
                        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
                        if 'shopitem_' + item in keys or 'shopdown' not in keys:
                            break
                        btn('shopdown')
                    btn('shopitem_' + item)
                    shot(f'{17 + idx * 10}_{mid}_shop_{item}')
                    btn('buy_' + item)
                    print('  鍛冶屋で', item, '銀貨', pg.evaluate('G21.prof().coins'))
                except RuntimeError as e:
                    print('  買えなかった', item, e)
                wait(300)
                shot(f'{17 + idx * 10}_{mid}_shop')
                btn('closeshop')

        def reload_and_continue():
            if checkpoints:
                payload=pg.evaluate("localStorage.getItem('guildward_save')")
                with open(os.path.join(checkpoints,'after_'+str(len(pg.evaluate('Object.keys(G21.prof().done)')))+'.json'),'w',encoding='utf-8') as file:
                    file.write(payload)
            wait(300)
            pg.reload()
            wait(700)
            setup()
            btn('cont')
            wait(800)
            print('  読みなおし → つづきから:', pg.evaluate('G21.scene()'), pg.evaluate('G21.prof().coins'), '銀貨', '印', pg.evaluate('G21.C.stampCount(G21.prof())'))

        if from_preset or eval_args or '--resume-file' in args:
            for j, (mid, pk) in enumerate(run_list):
                if reload_each and j:
                    reload_and_continue()
                print(f'通す依頼 {mid} {pk}' + ('（お守りを持たせる）' if equip_all else ''))
                run_mission(40 + j, mid, pk, equip=equip_all)
                # 章の結末（v0.5：m14 のあとの第二章の結末）→ ギルドへもどり、依頼板の第三章の予告を見る
                if hub()['panel'] == 'ending':
                    bs = [b['key'] for b in pg.evaluate('G21.buttons()')]
                    print('  結末の画面のボタン:', bs, ' 第二章の結末を見た:', pg.evaluate('!!G21.prof().chapter2Done'))
                    if 'end_guild' in bs:
                        btn('end_guild'); wait(1200); hub_seq(f'{48 + j}_after_end')
                        btn('h_board'); wait(300)
                        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
                        if 'boardtab_3' in keys:
                            btn('boardtab_3'); wait(250)
                        keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
                        print('  依頼板：第三章のタブ', 'boardtab_3' in keys, ' 予告の札', 'req_ch3' in keys)
                        if 'req_ch3' in keys:
                            btn('req_ch3'); wait(200); shot(f'{48 + j}_board_ch3')
                        btn('closeboard'); wait(200)
                        shot(f'{48 + j}_guild_after_end')
        else:
            for idx, (mid, pk) in enumerate(order):
                run_mission(idx, mid, pk)
                if pg.evaluate('!!G21.prof().chapterDone'):
                    break
                if reload_each:
                    reload_and_continue()
            # 結末のあと
            bs = [b['key'] for b in pg.evaluate('G21.buttons()')]
            print('結末の画面のボタン:', bs)
            if 'end_guild' in bs:
                btn('end_guild')
                wait(1200)
                hub_seq('95')
                btn('h_board'); wait(300)
                if any(b['key'] == 'req_ch2' for b in pg.evaluate('G21.buttons()')):
                    btn('req_ch2'); wait(200)
                    shot('96_board_teaser')
                    print('第二章の予告が依頼板にある:', pg.evaluate("G21.D.TEASER.text"))
                btn('closeboard')
                claim_ledger('97')
                if pending_buys:
                    buy(9, 'm6', pending_buys)
                # 受けなおし：別の二人で、お守りを持たせて
                for j, (mid, pk) in enumerate(replay):
                    if reload_each:
                        reload_and_continue()
                    print(f'受けなおし {mid} {pk}（お守りを持たせる）')
                    run_mission(10 + j, mid, pk, equip=True)
                btn('h_rec'); wait(400); shot('99_records'); btn('closerec')
                # ---- 第二章（v0.3）：m7 → m8（ナギ加入）→ ナギ入りで第一章を受けなおす ----
                btn('h_board'); wait(300)
                keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
                print('第二章：依頼板に m7 がある', 'req_m7' in keys, ' 予告の札は消えた', 'req_ch2' not in keys)
                shot('A0_board_ch2')
                btn('closeboard')
                EQUIP['riko'] = 'c_hawk'
                for j, (mid, pk) in enumerate(ch2):
                    if reload_each:
                        reload_and_continue()
                    print(f'第二章 {mid} {pk}')
                    run_mission(20 + j, mid, pk)
                    # 第二章の結末（v0.6：タイトルからの通しで m14 のあとも続ける）→ ギルドへもどる
                    if hub()['panel'] == 'ending':
                        bs = [b['key'] for b in pg.evaluate('G21.buttons()')]
                        print('  結末の画面のボタン:', bs, ' 第二章の結末を見た:', pg.evaluate('!!G21.prof().chapter2Done'))
                        if 'end_guild' in bs:
                            btn('end_guild'); wait(1200); hub_seq(f'{30 + j}_after_end2')
                print('仲間:', pg.evaluate('G21.prof().roster'), ' ランク★', pg.evaluate('G21.C.rankInfo(G21.prof()).star'), ' 道具', pg.evaluate('JSON.stringify(G21.prof().up)'), ' お守り', pg.evaluate('G21.prof().charms'))
                btn('h_board'); wait(300)
                keys = [b['key'] for b in pg.evaluate('G21.buttons()')]
                if 'req_ch2b' in keys:
                    btn('req_ch2b'); wait(200); shot('A1_board_teaser2')
                    print('第二章のつづきの予告:', pg.evaluate('G21.D.TEASER2.text'))
                btn('closeboard')
                for j, (mid, pk) in enumerate(nagi_replay):
                    if reload_each:
                        reload_and_continue()
                    print(f'ナギ入りの受けなおし {mid} {pk}（鷹の目の羽かざりをリコに）')
                    run_mission(30 + j, mid, pk, equip=True)
                btn('h_rec'); wait(400); shot('A9_records'); btn('closerec')
        print('所要（ゲーム内）:', round(pg.evaluate('G21.prof().time')), '秒  銀貨', pg.evaluate('G21.prof().coins'), '  ランク★', pg.evaluate('G21.C.rankInfo(G21.prof()).star'), '  印', pg.evaluate('G21.C.stampCount(G21.prof())'), pg.evaluate('JSON.stringify(Object.keys(G21.prof().stamps))'))
        if kinu_route:
            print('戦闘の組・手番・累計出現・各波の出現', encounters, '比較結果', comparison)
            count = 5 if eval_args[1] == 'Rn' else 4
            wave = 3 if eval_args[1] == 'Rn' else 2
            assert encounters[0][:3] == [1,1,2] and all(not any(e[3]) for e in encounters if e[0]==1)
            for turn, total in [(1,count), (3,count+wave), (5,count+2*wave)]:
                assert [e[:3] for e in encounters].count([2,turn,total]) == 1, (turn, total)
            assert comparison and pg.evaluate("!!G21.prof().done.m12") and not errs
        if render_report:
            with open(render_report,'w',encoding='utf-8') as out:
                json.dump({mid:{k:sorted(v) for k,v in groups.items()} for mid,groups in coverage.items()},out,ensure_ascii=False,indent=2)
        br.close()
    print(f"赤い線の確かめ：手順どおり {stats.get('expect_ok', 0)}、ちがう {stats.get('expect_ng', 0)}")
    if stats.get('band_ok') or stats.get('band_ng'):
        print(f"大猪の赤い帯（予告）と突進の結果：同じ {stats.get('band_ok', 0)}、ちがう {stats.get('band_ng', 0)}")
    print(f"見こみ（押す前の字幕）と結果の字幕：同じ {stats.get('pv_same', 0)}、ちがう {stats.get('pv_diff', 0)}　押す直前のねらい直し {stats.get('reaim', 0)}")
    print(f"「引く」の切りかえ {stats.get('toggle', 0)}")
    if test_scale:
        print(f"（確認用の速さ ?test={test_scale}。60ms をこえる決まった待ちは {wait_scale} 倍）")
    print(f"クリック {stats['clicks']}、キー {stats['keys']}、戦い {stats['fights']}、手番終了 {stats['turns']}、見わたし {stats.get('pans', 0)}、ねらい直し {stats.get('adjust', 0)}、見わたしを飛ばす {stats.get('skip', 0)}、吹き出し送り {stats.get('bubble', 0)}、口で代行 {stats['fallback']}、かかった時間 {time.time() - t_start:.0f}秒（ツール込み）")
    if errs:
        print('ERRORS:', *errs[:20], sep='\n  ')
    else:
        print('no page errors')


if __name__ == '__main__':
    main()
