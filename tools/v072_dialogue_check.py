"""UI-015。保存Cの初期盤面から手を打ち、Edgeの描画済み吹き出しを読む。"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--game', type=Path, default=ROOT, help='比較する版のゲームのルート')
args = parser.parse_args()
EDGE = 'ふちへ来たな。そこなら、わしでも押せる'
KEY = 'beyond2_guildward_eval' if "'beyond2_guildward_eval'" in (args.game / 'js/main.js').read_text(encoding='utf-8') else 'guildward_eval'


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto((args.game.resolve() / 'index.html').as_uri() + '?eval&test=4')
    page.wait_for_function('window.G21 && G21.buttons().length')

    def settle():
        return page.evaluate("""() => {
          const {G} = G21, seen = [];
          for (let i = 0; i < 1800; i++) {
            G21.step(1, 0.15);
            const b = G.bubbleRect && G.bubbles[0];
            if (b && b.t > 0 && seen.at(-1) !== b.text) seen.push(b.text);
            if (!G.busy && !G.trans && !G.bubbles.length && !G.narr.length &&
                !G.talkQ.length && !G.banner) return seen;
          }
          throw Error('演出が終わらない');
        }""")

    def begin():
        page.evaluate("""() => {
          G21.hold(true);
          G21.G.prof = G21.C.evaluationProfile('C', 'Rn', 'standard');
          G21.mission('m13', ['gard', 'tobi']);
        }""")
        settle()
        assert page.evaluate("""() => {const st=G21.state(); return st.model==='Rn' &&
          st.evaluation.slot==='C' && st.evaluation.gear==='standard' &&
          Object.values(st.evaluation.charms).every(x=>!x) &&
          st.party.join() === 'riko,gard,tobi' && G21.S.enemies(st).length===14}""")

    def act(hero, kind, x, y):
        assert page.evaluate("([h,k,x,y]) => G21.act(h,{k,x,y}).ok", [hero, kind, x, y])
        settle()

    def turn():
        page.keyboard.press('Space')
        return settle()

    def button(key):
        b = page.evaluate('k => G21.buttons().find(b => b.key===k && !b.off)', key)
        assert b, key
        page.mouse.click(b['x'], b['y'])

    def saved():
        return page.evaluate('k => localStorage.getItem(k)', KEY)

    def resume(payload):
        page.evaluate('([key,v]) => localStorage.setItem(key,v)', [KEY, payload])
        page.reload()
        page.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='cont')")
        page.evaluate('G21.hold(true)')
        button('cont')
        settle()
        assert page.evaluate('G21.state()') == json.loads(payload)['play']['st']

    def play_to_edge(knocked_out):
        act('gard', 'move', 5, 10)
        for t in range(1, 6):
            if knocked_out:
                if t == 3:
                    act('riko', 'move', 9, 12)
                if t == 4:
                    act('tobi', 'move', 3, 12)
            else:
                if t == 2:
                    act('riko', 'move', 4, 12)
                    act('gard', 'move', 5, 12)
                    act('tobi', 'blast', 10, 9)
                if t == 4:
                    act('tobi', 'blast', 9, 11)
            seen = turn()
            if t < 5:
                assert EDGE not in seen
        return seen

    results = []
    for knocked_out in (False, True):
        begin()
        seen = play_to_edge(knocked_out)
        state = page.evaluate("""() => {
          const st=G21.state(), g=G21.S.unitById(st,'gard');
          return [st.turn,g.hp,g.ko,!!st.said.edgeSay,
            G21.S.liveEnemies(st).filter(u=>u.k==='icegolem' && u.y===12).map(u=>[u.id,u.x,u.y])];
        }""")
        print('第5敵手番後', state, '画面', seen, flush=True)
        assert state[0] == 6 and state[2] == knocked_out and state[4]
        results.append((state[3], seen.count(EDGE)))
    # ガルドが前の手番で既に倒れ、まだ岩人形がふちにいない保存を再開する。
    begin()
    act('gard', 'move', 5, 10)
    turn()
    act('gard', 'move', 9, 12)
    turn()
    act('tobi', 'blast', 11, 10)
    turn()
    assert page.evaluate("G21.act('riko',{k:'shoot',ref:{u:'e1'}}).ok")
    settle()
    act('tobi', 'blast', 9, 12)
    turn()
    resume(saved())
    assert page.evaluate("""() => {const s=G21.state(); return s.turn===5 &&
      G21.S.unitById(s,'gard').ko && !s.said.edgeSay &&
      !G21.S.liveEnemies(s).some(e=>e.k==='icegolem' && e.y===12)}""")
    act('tobi', 'blast', 6, 11)
    seen = turn()
    assert page.evaluate("""() => {const e=G21.S.unitById(G21.state(),'e11');
      return e.x===3 && e.y===12 && !G21.state().lost}""")
    results.append((page.evaluate('!!G21.state().said.edgeSay'), seen.count(EDGE)))
    print('前の手番で戦闘不能、再開後に(3,12)に到達', results[-1], '画面', seen, flush=True)
    assert results == [(True, 1), (False, 0), (False, 0)], results

    # 同じ第5手番の途中保存から、リコが移動した手をZで戻す。
    # 岩人形e4はどちらも(9,12)へ来る。ガルドの生死だけで発言可否が変わる。
    begin()
    act('gard', 'move', 5, 10)
    turn()
    act('riko', 'move', 4, 12)
    act('gard', 'move', 5, 12)
    act('tobi', 'blast', 10, 9)
    turn()
    turn()
    act('riko', 'move', 3, 12)
    act('tobi', 'blast', 9, 11)
    turn()
    act('riko', 'move', 4, 12)
    before_enemy = saved()
    assert turn().count(EDGE) == 1
    after_hint = saved()
    resume(after_hint)
    assert page.evaluate("G21.state().said.edgeSay===1")
    assert EDGE not in turn()
    assert page.evaluate('G21.state().lost')
    button('retryPhase')
    settle()
    assert page.evaluate("G21.S.unitById(G21.state(),'gard').hp===2 && G21.state().said.edgeSay===1")
    assert EDGE not in turn()
    button('retryFight')
    settle()
    assert page.evaluate("G21.state().mode==='explore' && !G21.state().said.edgeSay")
    assert play_to_edge(False).count(EDGE) == 1

    resume(before_enemy)
    page.keyboard.press('z')
    settle()
    assert page.evaluate("""() => {const s=G21.state(); return s.turn===5 && s.stats.undo===1 &&
      G21.S.unitById(s,'riko').x===3 && G21.S.unitById(s,'gard').hp===8 && !s.said.edgeSay}""")
    assert EDGE not in turn()
    after_ko = saved()
    resume(after_ko)
    assert page.evaluate("""() => {const s=G21.state(), e=G21.S.unitById(s,'e4');
      return G21.S.unitById(s,'gard').ko && e.x===9 && e.y===12 && !s.said.edgeSay}""")
    for _ in range(4):
        page.keyboard.press('h')
        assert page.evaluate("G21.G.bubbles.length===1 && G21.G.bubbles[0].who==='riko'")
        settle()
    # 同じZの戻り先から、リコの一手を打ち直すと正規の一回が出る。
    resume(before_enemy)
    page.keyboard.press('z')
    settle()
    act('riko', 'move', 4, 12)
    assert turn().count(EDGE) == 1
    print('戦闘不能・発言後・発言前の保存再開、Zの分岐、H、手番・戦闘のやり直しを確認')

    # m13の達成台詞はリコ。ガルド自身に勝利台詞のあるm3でも、最後の一矢を画面で比較する。
    for mission, victory in [('m13', 'やった…！ ロウさんたちが手を出せなかった所、片づけたよ！'),
                             ('m3', '…よし。岩棚の人を、先に見つけよう')]:
        page.evaluate("""id => G21.mission(id,['gard','sena'],st => {
          const {S} = G21;
          S.startCombat(st,1,[]);
          const r=S.unitById(st,'riko'), g=S.unitById(st,'gard'), last=S.unitById(st,'e1');
          Object.assign(g,{hp:0,ko:true});
          for (const e of S.liveEnemies(st)) if (e.active && e!==last) Object.assign(e,{hp:0,ko:true});
          Object.assign(last,{x:r.x-1,y:r.y,z:r.z,hp:1});
        })""", mission)
        settle()
        assert page.evaluate("G21.act('riko',{k:'shoot',ref:{u:'e1'}}).ok")
        assert victory in settle(), mission
        assert page.evaluate("""() => {const s=G21.state(), g=G21.S.unitById(s,'gard');
          return s.mode==='explore' && !g.ko && g.hp===g.mhp}""")
        page.keyboard.press('z')
        settle()
        assert page.evaluate("G21.state().mode==='combat' && G21.S.unitById(G21.state(),'gard').ko")
        print(mission, '最後の敵を撃破、全回復、勝利・達成台詞の描画、Zで戦闘不能を復元')
    assert not errors, errors
    browser.close()
