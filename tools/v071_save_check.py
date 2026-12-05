"""m12の自動保存と再開。--v07には展開した修正前のゲームのルートを渡せる。"""
import argparse
import json
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'guildward_eval'
parser = argparse.ArgumentParser()
parser.add_argument('--v07', type=Path)
args = parser.parse_args()

with sync_playwright() as pw:
    br = pw.chromium.launch(channel='msedge')
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))

    def open_game(root):
        pg.goto((root.resolve() / 'index.html').as_uri() + '?eval&test=4')
        pg.wait_for_function('window.G21 && G21.buttons().length')

    def click(key):
        b = pg.wait_for_function('k => G21.buttons().find(b => b.key===k && !b.off)', arg=key).json_value()
        pg.mouse.click(b['x'], b['y'])

    def idle():
        pg.wait_for_function('!G21.G.busy && !G21.G.trans')
        pg.wait_for_timeout(80)

    def act(hero, intent):
        assert pg.evaluate('([h,i])=>G21.act(h,i).ok', [hero, intent]), (hero, intent)
        idle()

    def approach(side):
        x, y = (13, 2) if side == 'kinu' else (11, 1)
        act('riko', {'k': 'move', 'x': x, 'y': y})

    def watch_dialogue(intent, prefixes, legacy=False):
        # 描画後の吹き出し・語りの矩形と表示中の先頭行を読む。次の台詞が出るまで同じ行を数えない。
        seen = pg.evaluate("""intent => {
          const {G} = G21, lines = [];
          G21.hold(true);
          try {
            if (!G21.act('riko', intent).ok) throw Error('発見の手を打てない');
            for (let i=0; i<1200; i++) {
              G21.step(1, 0.1);
              const b = G.narrRect ? G.narr[0] : G.bubbleRect ? G.bubbles[0] : null;
              if (b && b.t>0 && lines[lines.length-1]!==b.text) lines.push(b.text);
              if (!G.busy && !G.talkQ.length && !G.bubbles.length && !G.narr.length) return lines;
            }
            throw Error('会話が終わらない');
          } finally {G21.hold(false)}
        }""", intent)
        actual = [p for line in seen for p in prefixes if line.startswith(p)]
        print('画面で読めた発見台詞', actual)
        if not legacy:
            assert actual == prefixes, seen

    no_gard = ['…風見鶏の者か', '腕をやられた', 'す、すみません', '下の段のねぐらから', '群れは三つだ']

    def raw():
        legacy = args.v07 and pg.url.split('?')[0] == (args.v07.resolve() / 'index.html').as_uri()
        return pg.evaluate('k=>localStorage.getItem(k)', 'beyond2_guildward_eval' if legacy else KEY)

    def load_game(payload):
        open_game(ROOT)
        pg.evaluate('([k,v])=>localStorage.setItem(k,v)', [KEY, payload])
        pg.reload()
        pg.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='cont')")
        sv = pg.evaluate('G21.loadSave()')
        assert sv['prof'] == json.loads(payload)['prof']
        click('cont')
        pg.wait_for_function("G21.scene()!=='title'")
        idle()
        return sv

    def checkpoint(label):
        before = pg.evaluate('JSON.parse(JSON.stringify(G21.state()))')
        saved = json.loads(raw())['play']['st']
        assert saved == before, label
        load_game(raw())
        assert pg.evaluate('G21.state()') == before, label
        assert before['model'] == 'Rn'
        print(label, before['mode'], before['turn'], [w.get('done', False) for w in before['waves']])

    def prepare():
        pg.evaluate("""() => {G21.G.prof=G21.C.evaluationProfile('B','Rn','standard');
          G21.guild();G21.save()}""")
        guild = raw()
        pg.evaluate("G21.mission('m12',['sena','tobi'])")
        idle()
        for obj in ('fB', 'fA'):
            act('sena', {'k': 'freeze', 'ref': {'o': obj}})
        return guild, raw()

    def check_start():
        assert pg.evaluate("""() => {const st=G21.state(), S=G21.S;
          return st.mode==='combat' && st.grp===2 && st.turn===1 && !st.hidden &&
            S.escorts(st).every(u=>u.found && !u.safe && u.hp===8 && u.y===1) &&
            st.units.filter(u=>u.grp===2 && u.active).length===5 && st.waves.every(w=>!w.done)}""")

    def check_before():
        assert pg.evaluate("""() => {const st=G21.state(), S=G21.S; return st.mode==='explore' &&
          S.escorts(st).every(u=>!u.found && !u.safe) && st.hidden.length===5 &&
          st.stats.fights===0 && st.shortcuts.every(sc=>S.shortcutOpen(st,sc))}""")

    if args.v07:
        open_game(args.v07)
        guild, before = prepare()
        watch_dialogue({'k':'move','x':11,'y':1}, no_gard, legacy=True)
        good = raw()
        check_start()
        open_game(args.v07)
        prepare()
        approach('kinu')
        bad = raw()
        assert pg.evaluate("G21.state().flags.cleared && G21.state().hidden.length===5 && G21.state().stats.fights===0")
        click('goGuild')
        pg.wait_for_function("G21.scene()==='guild' && G21.prof().done.m12")
        completed = raw()
        for payload in (guild, bad, completed):
            sv = load_game(payload)
            assert not sv['play'] and pg.evaluate("G21.scene()==='guild'")
            assert pg.evaluate("['open','done'].includes(G21.C.reqState(G21.prof(),G21.D.req('m12')))")
        assert json.loads(completed)['prof']['done']['m12']['times'] == 1
        pg.evaluate("G21.mission('m12',['sena','tobi'])")
        assert pg.evaluate('G21.state().hidden.length===5 && G21.prof().done.m12.times===1')
        load_game(good)
        check_start()
        pg.keyboard.press('z')
        check_before()
        approach('kinu')
        check_start()
        load_game(before)
        pg.evaluate('G21.save()')  # 移行した発見前の盤面を現行版で保存
        print('v0.7の受注前・発見前・正常な護衛中・省略直後・報酬受取後の5保存を確認')
    else:
        open_game(ROOT)
        prepare()

    # 実際の地図・装備で見張りを避ける。再開ごとに盤面全体を比較する。
    check_before()
    checkpoint('発見直前')
    approach('rou')
    check_start()
    checkpoint('ロウから発見')
    pg.keyboard.press('z')
    check_before()
    watch_dialogue({'k':'move','x':13,'y':2}, no_gard)
    check_start()
    checkpoint('Z後にキヌから再発見')
    for turn in range(2, 6):
        pg.evaluate('G21.endTurn()')
        idle()
        checkpoint(f'護衛第{turn}手番')
        assert pg.evaluate('G21.state().waves.map(w=>!!w.done)') == [turn >= 3, turn >= 5]
        before = pg.evaluate('G21.state()')
        step = pg.evaluate("""() => { const st=G21.state();
          for (const h of G21.S.heroes(st)) for (const [dx,dy] of G21.S.DIRS) {
            const i={k:'move', x:h.x+dx, y:h.y+dy};
            if (G21.S.plan(st,h.id,i).ok) return [h.id,i];
          } }""")
        assert step, turn
        act(*step)
        checkpoint(f'第{turn}手番の途中')
        pg.keyboard.press('z')
        after = pg.evaluate('G21.state()')
        before['stats']['undo'] += 1
        assert before == after, turn
    # 味方を動かさずにいると、この配置ではロウが倒れる。
    for _ in range(10):
        if pg.evaluate('G21.state().lost'):
            break
        pg.evaluate('G21.endTurn()')
        idle()
    assert pg.evaluate("G21.state().loseWhy.k==='escort'")
    click('retryPhase')
    idle()
    assert pg.evaluate("!G21.state().lost && G21.state().grp===2")
    pg.evaluate('G21.endTurn()')
    idle()
    assert pg.evaluate("G21.state().loseWhy.k==='escort'")
    click('retryFight')
    idle()
    check_before()
    approach('rou')
    check_start()
    # 終盤までの合法手は既存の攻略器で選び、本体の入力処理を通す。
    schedule = subprocess.check_output(['node','tools/v07_routes.js','--battle'], cwd=ROOT,
                                        input=json.dumps(pg.evaluate('G21.state()')).encode())
    for turn in json.loads(schedule):
        for step in turn:
            if pg.evaluate("G21.state().mode==='combat'"):
                act(step['hero'], step['intent'])
        if pg.evaluate("G21.state().mode==='combat'"):
            pg.evaluate('G21.endTurn()')
            idle()
    assert pg.evaluate("G21.state().flags.cleared && G21.S.escorts(G21.state()).every(u=>u.safe)")
    checkpoint('護衛成功・報酬受取前')
    click('goGuild')
    pg.wait_for_function("G21.prof().done.m12 && G21.scene()==='guild'")
    load_game(raw())
    assert pg.evaluate("G21.prof().done.m12.times===1 && G21.prof().evaluation.model==='Rn'")
    # 見張りの最後の一体を倒した一手で、両側の冒険者が同時に発見する局面。
    pg.evaluate("""() => G21.mission('m12',['gard','tobi'],st=>{
      const S=G21.S; S.startCombat(st,1,[]);
      const [first,last]=S.enemies(st); first.ko=true;
      Object.assign(last,{x:11,y:2,z:7,hp:1});
      Object.assign(S.unitById(st,'riko'),{x:11,y:1,z:7});
      Object.assign(S.unitById(st,'gard'),{x:13,y:2,z:7});
    })""")
    watch_dialogue({'k':'shoot','ref':{'u':'e2'}}, ['…遅いぞ、ガルド','口のへらんやつだ', *no_gard[1:]])
    check_start()
    checkpoint('見張り撃破と二人同時発見')
    pg.keyboard.press('z')
    assert pg.evaluate("""() => {const st=G21.state();return st.mode==='explore' && st.flags.won1 &&
      st.hidden.length===5 && G21.S.escorts(st).every(u=>!u.found)}""")
    approach('kinu')
    check_start()
    assert not errors, errors
    print('敗北、手番やり直し、戦いの前に戻り反対側から再発見、成功、報酬受取後の再開。すべて通過')
    br.close()
