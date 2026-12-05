"""Edge の使い捨てプロファイルで、二つの保存先・旧版からの移行・塞がれた坂を確認する。"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
NORMAL, EVAL = 'guildward_save', 'guildward_eval'
parser = argparse.ArgumentParser()
parser.add_argument('--v06', type=Path, help='v0.6 の index.html のあるディレクトリ')
args = parser.parse_args()
url = (ROOT / 'index.html').as_uri()
with sync_playwright() as pw:
    br = pw.chromium.launch(channel='msedge')
    ctx = br.new_context(viewport={'width':1280, 'height':720})
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda error: errors.append(str(error)))
    wrong_keys=[]
    pg.expose_function('recordWrongKey',lambda k:wrong_keys.append(k))
    pg.add_init_script("""(()=>{
      const base=Storage.prototype,read=base.getItem;
      // テスト自身が前後の生データを照合するときだけ、監視の外で読む。
      window.rawForCheck=key=>read.call(localStorage,key);
      for(const method of ['getItem','setItem','removeItem']){
        const orig=base[method];
        base[method]=function(key,...rest){
          const forbidden=new URLSearchParams(location.search).has('eval')
            ? 'guildward_save':'guildward_eval';
          if(key===forbidden)window.recordWrongKey([location.search,method,key]);
          return orig.call(this,key,...rest);
        }
      }
    })();""")
    def open_page(target):
        pg.goto(target)
        pg.wait_for_function('window.G21 && G21.buttons().length')
    def click(key):
        selector = '(k)=>G21.buttons().find(b=>b.key===k && !b.off)'
        button = pg.wait_for_function(selector, arg=key).json_value()
        pg.mouse.click(button['x'],button['y'])
        pg.wait_for_timeout(180)
    def raw(key):
        return pg.evaluate('(k)=>window.rawForCheck(k)', key)
    def idle():
        pg.wait_for_function('!G21.busy()')
        pg.wait_for_timeout(250)
    open_page(url+'?test=4')
    pg.evaluate("G21.newProfile();G21.prof().coins=317;G21.guild();G21.save()")
    normal0=raw(NORMAL)
    open_page(url+'?eval&test=4')
    for key in ['eval_C','eval_Rn','eval_first','eval_start']: click(key)
    assert raw(NORMAL)==normal0 and pg.evaluate('G21.prof().evaluation.model')=='Rn'
    prof=pg.evaluate('G21.prof()')
    assert prof['coins']==400 and prof['merit']==27 and not prof['up'].get('fan')
    # 実地図に盤面を作る部分だけ確認用の口を使う。保存・再開・Undo はゲーム本体。
    pg.add_script_tag(path=str(ROOT/'tools'/'v07_stay.js'))
    pg.evaluate("""() => G21.mission('m13',['gard','sena'],st=>{
      window.lastGolem=blockedRamps(G21.S,st);
      for(let i=0;i<4;i++)G21.S.endPlayerPhase(st);
    })""")
    pg.evaluate('G21.G.camLook=null;G21.G.bubbles=[];G21.G.narr=[];G21.G.combatStarted=G21.state().stats.fights;G21.G.phaseStart=G21.S.clone(G21.state());G21.G.combatEntry=G21.S.clone(G21.state());G21.save()')
    idle()
    assert pg.evaluate('G21.S.intents(G21.state()).some(it=>it.staying)')
    first=pg.evaluate('G21.state().turn')
    def pull():
        assert pg.evaluate("G21.act('riko',{k:'pull',ref:{o:'east'},dir:1}).ok")
        idle()
        assert pg.evaluate("G21.S.objById(G21.state(),'east').y")==11
    pull()
    open_page(url+'?eval&test=4')
    click('cont')
    idle()
    assert pg.evaluate("G21.state().model")== 'Rn'
    pg.keyboard.press('z')
    idle()
    assert pg.evaluate("G21.S.objById(G21.state(),'east').y")==10
    assert pg.evaluate('G21.state().turn')==first
    pull()
    pg.evaluate('G21.G.loseMenu=true'); click('retryPhase'); idle()
    assert pg.evaluate("G21.S.objById(G21.state(),'east').y")==10
    assert raw(NORMAL)==normal0
    print('両坂封鎖で4手番待機、引く、保存・再開、Z、同じ手を再実行、手番の始めから。モデルRnを維持。')
    # 復元した同じ盤面で、合法な引き鉤・射撃を実ゲームで最後まで実行する。
    import json
    import subprocess
    saved=raw(EVAL)
    pull()
    result=subprocess.run(['node',str(ROOT/'tools'/'v07_routes.js'),'--battle'],
        input=json.dumps(pg.evaluate('G21.state()')),encoding='utf-8',capture_output=True,check=True)
    for turn in json.loads(result.stdout):
        for action in turn:
            assert pg.evaluate('a=>G21.act(a.hero,a.intent).ok',action)
            idle()
        if pg.evaluate("G21.state().mode==='combat'"):
            pg.evaluate('G21.endTurn()');idle()
    assert pg.evaluate("G21.state().flags.cleared && G21.state().stats.foeKo.some(k=>k.k==='icegolem')")
    print('同じ実機盤面で岩人形を撃破し、全滅条件を達成。')
    # 戦闘中のモデル変更を独立に調べるため、操作直前の使い捨て評価記録を復元する。
    pg.evaluate('([k,v])=>localStorage.setItem(k,v)',[EVAL,saved])
    open_page(url+'?eval&test=4')
    click('eval_R7');click('cont');idle()
    assert pg.evaluate("G21.scene()==='guild' && G21.prof().evaluation.model==='R7'")
    assert raw(NORMAL)==normal0
    eval0=raw(EVAL)
    open_page(url+'?test=4');click('cont');idle()
    assert pg.evaluate('G21.prof().coins')==317
    pg.evaluate("G21.mission('m10',['gard','tobi']);G21.save()")
    # v0.8：通常の入口は正式なモデル（S.OFFICIAL_MODEL＝Rn）
    assert pg.evaluate('G21.state().model')==pg.evaluate('G21.S.OFFICIAL_MODEL')=='Rn'
    assert raw(EVAL)==eval0
    normal1=raw(NORMAL)
    open_page(url+'?eval&test=4')
    click('eval_A');click('eval_R');click('eval_standard');click('eval_start');click('eval_start')
    assert pg.evaluate('G21.prof().merit')==15 and raw(NORMAL)==normal1
    print('同じオリジン。評価→通常・通常→評価・初期化・モデル変更とも相手の生文字列が完全一致。')
    # 通常の明示的な新規開始（記録の削除）も、評価側の実バイト列を維持する。
    eval_reset=raw(EVAL)
    open_page(url+'?test=4');click('new');click('new')
    assert raw(NORMAL)!=normal1 and raw(EVAL)==eval_reset
    print('通常「はじめから」で通常記録を削除。評価の記録は生文字列が一致。')
    if args.v06:
        old=(args.v06.resolve()/'index.html').as_uri()+'?test=4'
        del prof['evaluation']
        open_page(old)
        prof=pg.evaluate("""p=>{
          const {C,D,S}=G21, party=['gard','tobi'];
          const st=S.create(D.MAPS.m13,C.carry(p,party,'m13'));
          st.flags.cleared=true;C.complete(p,'m13',st);
          for(const id of ['m5a','m7a','m8a','m8b','m10a','m12a','m12b','m13a','m13b'])p.stamps[id]=true;
          for(const row of C.ledger(p))if(row.ready)C.claim(p,row.t.n);
          if(!C.buy(p,'bow2').ok)throw Error('旧版で風切りの弓を購入できない');
          C.equipCharm(p,'riko','c_hawk');return p;
        }""",prof)
        assert prof['up']['bow2'] and prof['ledger'] and prof['trophies'] and prof['stamps']['m13b']
        for mid in ['m7','m8','m10','m12','m13','m14']:
            open_page(old)
            pg.evaluate("""([mid,p])=>{G21.G.prof=p;G21.mission(mid,['gard','nagi'],st=>{});G21.save()}""",[mid,prof])
            payload=raw('beyond2_guildward_save')
            open_page(url+'?test=4')
            pg.evaluate('([k,v])=>localStorage.setItem(k,v)',[NORMAL,payload])
            open_page(url+'?test=4')
            migrated=pg.evaluate('G21.loadSave()')
            import json
            legacy=json.loads(payload)
            assert migrated['prof']==legacy['prof'], mid
            if mid in ('m7','m8'):
                assert migrated['play']['st']['units']==legacy['play']['st']['units']
            else: assert migrated['play'] is None
            click('cont')
            pg.wait_for_function('scene=>G21.scene()===scene',arg='play' if mid in ('m7','m8') else 'guild')
            idle()
            print(mid,'旧版の全プロフィール一致。',pg.evaluate('G21.scene()'))
    assert not errors,errors
    assert not wrong_keys,wrong_keys
    print('すべての入口、削除・再開で他方の保存キーへの読取・書込・削除呼出し0。')
    br.close()
