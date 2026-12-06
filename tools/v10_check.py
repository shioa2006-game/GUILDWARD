"""v0.10 モンスターバランス刷新を、ブラウザ（Edge）の画面で確かめる。

  python tools/v10_check.py

確かめること（結果は verification/v10/browser.json と画像）:
  1. 入口（通常・評価用）が開き、ページのエラーがない。評価用の入口にモデルの選択がない
  2. 粘体：指したときの見こみの傷と、実際のクリックの結果が同じ（矢の傷 1）。長弓＋高所でも 1
  3. 足した敵（m3・m4・m7・m9・m11・m13）と m14 の取りまきが、地図に出て描かれる
  3b. m7 の水霊：西の崖（引き鉤の宝箱への上り口）へ向かうと起きる。歩く前の見こみに「途中で敵に気づかれ、戦いになる」が出る
  4. 足した組の戦い（m4 の池の水霊）：近づくと戦いになり、予告の傷と結果が同じ（離れれば去ることは tools/v10_rules.js で）
  5. v0.10 の依頼の途中の保存と再開
  6. v0.9.1（676bf12）の本体が書いた保存：ギルドの記録はそのまま、依頼の途中だけ受けなおし。評価用の保存は、
     モデル名だけ正式なものに。通常用と評価用の保存の場所は分かれたまま

盤面の用意（敵をどかす・仲間を置く）は内部の入口（G21.mission）で行い、確かめたい操作は実際のマウス・キーで行う。
解き方に触れる。
"""
import io
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from v09_browser import ROOT, server  # noqa: E402

OUT = ROOT / 'verification' / 'v10'
BASE = '676bf12'   # v0.9.1（今回の基準コミット）
NORMAL, EVAL = 'guildward_save', 'guildward_eval'


def ready(p, mid):
    p.wait_for_function("id=>R21.frame?.sec===id", arg=mid)
    p.evaluate("GWRender.assets.ready()")
    p.evaluate("()=>{const g=G21.G;g.camLooks=[];g.camLook=null;g.bubbles=[];g.talkQ=[];g.narr=[];g.banner=null}")
    p.wait_for_timeout(120)


def mission(p, mid, party, setup="()=>{}"):
    p.evaluate("([id,party])=>G21.mission(id,party," + setup + ")", [mid, party])
    ready(p, mid)


def shot(p, name):
    p.locator('canvas#cv').screenshot(path=str(OUT / (name + '.jpg')), type='jpeg', quality=78)


def aim_unit(p, uid):
    """敵を、実際のマウスで指す（重なっていたら F で送る）。"""
    p.evaluate("id=>{const u=G21.S.unitById(G21.state(),id);G21.lookAt(u.x,u.y)}", uid)
    p.wait_for_timeout(60)
    p.evaluate('G21.step(1,.016)')
    pt = p.evaluate("id=>G21.unitScreen(id)", uid)
    box = p.locator('canvas#cv').bounding_box()
    scale = box['width'] / 1280
    p.mouse.move(box['x'] + pt['x'] * scale, box['y'] + pt['y'] * scale)
    p.evaluate('G21.step(1,.016)')
    for _ in range(10):
        if p.evaluate("id=>G21.G.hv?.target?.id===id", uid):
            return
        p.keyboard.press('f')
        p.evaluate('G21.step(1,.016)')
    raise AssertionError(['指せない', uid, p.evaluate('G21.hover()')])


def settle(p):
    """演出が終わるまで待つ。"""
    p.wait_for_function("!G21.busy()", timeout=30000)
    p.wait_for_timeout(80)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    report = {}
    with TemporaryDirectory() as tmp, sync_playwright() as pw, server() as url:
        browser = pw.chromium.launch(channel='msedge')
        p = browser.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))

        # ---------- 1. 入口 ----------
        p.goto(url + '?test=4')
        p.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='new')")
        p.wait_for_timeout(300)
        shot(p, 'title')
        report['title'] = [b['key'] for b in p.evaluate('G21.buttons()')]
        assert p.evaluate("G21.S.OFFICIAL_MODEL") == 'V10' and p.evaluate("Object.keys(G21.S.MODELS).join()") == 'V10'

        # ---------- 2. 粘体：見こみ＝結果 ----------
        # m3：敵は粘体だけ残し、リコを平地のとなり2升に（長弓あり）。見こみの傷と、クリックしたあとの体力をくらべる
        mission(p, 'm3', ['gard', 'sena'], """st=>{
          st.up.bow=true;
          for(const e of st.units.filter(u=>u.team==='e'&&u.k!=='slime')){e.ko=true;e.gone=true}
        }""")
        slime = p.evaluate("G21.state().units.find(u=>u.k==='slime').id")
        p.evaluate("id=>{const S=G21.S,st=G21.state();S.startCombat(st,S.unitById(st,id).grp,[]);}", slime)
        p.evaluate("G21.select('riko')")
        aim_unit(p, slime)
        hover = p.evaluate("""id=>{const h=G21.G.hv;return {ok:h.plan?.ok,intent:h.plan?.intent,dmg:h.pv?.dmg?.[id],
          ko:(h.pv?.ko||[]).includes(id)}}""", slime)
        shot(p, 'slime-preview')
        before = p.evaluate("id=>G21.S.unitById(G21.state(),id).hp", slime)
        p.mouse.down(); p.mouse.up()
        settle(p)
        after = p.evaluate("id=>G21.S.unitById(G21.state(),id).hp", slime)
        said = p.evaluate("G21.state().said?.softArrow")
        report['slime'] = dict(preview=hover, before=before, after=after, said=bool(said), caption=p.evaluate('G21.caption()'))
        assert hover['ok'] and hover['intent']['k'] == 'shoot' and hover['dmg'] == 1 and not hover['ko'], hover
        assert before - after == 1 and said, report['slime']
        shot(p, 'slime-result')
        # 高所（2段以上）＋長弓＋狼の牙でも、見こみは 1（ルールの写しで。升は盤面からさがす）
        high = p.evaluate("""id=>{const S=G21.S,st=S.clone(G21.state());st.up.bow=true;st.charms={riko:'c_fang'};
          const t=S.unitById(st,id), out=[];
          for(let y=0;y<st.H;y++)for(let x=0;x<st.W;x++){const sf=S.surface(st,x,y);
            if(!sf.stand||S.unitAt(st,x,y)||sf.z-t.z<2)continue;
            const c=S.clone(st),r=S.unitById(c,'riko');r.x=x;r.y=y;r.z=sf.z;r.acted=false;
            const pl=S.plan(c,'riko',{k:'shoot',ref:{u:id}});if(!pl.ok||pl.path.length>1)continue;
            const pv=S.preview(c,pl);out.push(pv.dmg[id]);}
          return out}""", slime)
        report['slimeHigh'] = high
        assert high and all(d == 1 for d in high), high

        # ---------- 3. 足した敵が地図に出る ----------
        want = {'m3': {'slime': 1, 'bat': 3, 'golem': 1}, 'm4': {'wisp': 1, 'golem': 2, 'archer': 2},
                'm7': {'wisp': 1, 'snowgob': 5, 'archer': 2}, 'm9': {'slime': 3, 'wisp': 3},
                'm11': {'slime': 2, 'wisp': 1, 'icegolem': 2, 'bat': 3, 'archer': 1},
                'm13': {'slime': 2, 'wolf': 5, 'icegolem': 4, 'archer': 3}}
        report['maps'] = {}
        for mid, kinds in want.items():
            mission(p, mid, ['gard', 'sena'])
            got = p.evaluate("""()=>{const st=G21.state(),c={};
              for(const u of st.units.filter(u=>u.team==='e').concat(st.hidden||[]))c[u.k]=(c[u.k]||0)+1;
              return {c,model:st.model,stats:st.units.filter(u=>u.team==='e').map(u=>[u.k,u.hp,u.mhp])}}""")
            assert got['c'] == kinds and got['model'] == 'V10', (mid, got)
            # どの敵も、種類の数値そのまま
            enemy = p.evaluate("G21.S.ENEMY")
            assert all(hp == mhp == enemy[k]['hp'] for k, hp, mhp in got['stats']), (mid, got['stats'])
            p.evaluate("G21.step(2,.016)")
            shot(p, 'map-' + mid)
            report['maps'][mid] = got['c']
        # m14：取りまきは雪狼2（第4手番）・雪小鬼2（第7手番）。体力は種類の数値
        mission(p, 'm14', ['gard', 'sena'])
        waves = p.evaluate("G21.state().waves.map(w=>[w.turn,w.units.map(u=>[u.k,u.hp===undefined])])")
        report['m14waves'] = waves
        assert waves == [[4, [['wolf', True], ['wolf', True]]], [7, [['snowgob', True], ['snowgob', True]]]], waves

        # ---------- 3b. m7：小川の西の水霊は、西の崖（引き鉤の宝箱への上り口）へ歩く道のそば ----------
        # はじめの戦いのあと、つららを落として、鉄の輪を実際のマウスで指す。見こみの板に「途中で敵に気づかれ、戦いになる」が出る
        mission(p, 'm7', ['gard', 'tobi'], """st=>{
          const S=G21.S;
          for(const e of st.units.filter(u=>u.team==='e'&&(u.grp||1)===1)){e.ko=true;e.gone=true}
          const put=(id,x,y)=>{const u=S.unitById(st,id);u.x=x;u.y=y;u.z=S.surface(st,x,y).z};
          put('riko',6,8);put('gard',6,9);put('tobi',7,8);
          const pl=S.plan(st,'riko',{k:'shoot',ref:{o:'icB'}}); if(!pl.ok) throw Error(pl.why); S.apply(st,pl);
        }""")
        p.evaluate("G21.select('riko')")
        p.evaluate("()=>{const o=G21.S.objById(G21.state(),'an');G21.lookAt(o.x,o.y)}")
        p.wait_for_timeout(80)
        p.evaluate('G21.step(1,.016)')
        pt = p.evaluate("G21.objScreen('an')")
        box = p.locator('canvas#cv').bounding_box()
        p.mouse.move(box['x'] + pt['x'] * box['width'] / 1280, box['y'] + pt['y'] * box['width'] / 1280)
        p.evaluate('G21.step(2,.016)')
        m7 = p.evaluate("""()=>{const S=G21.S,st=G21.state(),h=G21.G.hv;
          const flat=l=>{const o=[];const w=a=>{for(const e of a){if(e.k==='group')w(e.evs);else o.push(e)}};w(l||[]);return o};
          const pos=c=>S.heroes(c).map(u=>[u.id,u.x,u.y]);
          const out={target:h&&h.target&&h.target.id,intent:h&&h.plan&&h.plan.intent,
            warn:flat(h&&h.pv&&h.pv.evs).filter(e=>e.k==='combat').map(e=>[e.grp,!!e.cancel])};
          // 岸から離れて一升ずつ歩いても、ついて歩く仲間が小川のそばに入れば起きる（その升を記録する）
          const c=S.clone(st);out.walk=[];
          for(const [x,y] of [[5,7],[4,7],[3,7],[2,7]]){const m=S.plan(c,'riko',{k:'move',x,y});if(!m.ok)break;S.apply(c,m);out.walk.push([x,y,c.mode,pos(c)]);if(c.mode==='combat')break}
          return out}""")
        shot(p, 'm7-wisp-warning')
        report['m7wisp'] = m7
        assert m7['target'] == 'an' and m7['intent']['k'] == 'rope' and m7['warn'] == [[3, True]], m7

        # ---------- 4. 足した組の戦い（m4 の池の水霊） ----------
        mission(p, 'm4', ['gard', 'sena'], """st=>{
          for(const e of st.units.filter(u=>u.team==='e'&&u.k!=='wisp')){e.ko=true;e.gone=true}
        }""")
        wisp = p.evaluate("G21.state().units.find(u=>u.k==='wisp').id")
        # 水霊から 4〜5 升の、歩いて行ける升へリコを置き、そこから 3 升以内へ一歩（本体の「歩く」で、戦いが始まる）
        plan = p.evaluate("""id=>{const S=G21.S,st=G21.state(),w=S.unitById(st,id),r=S.unitById(st,'riko');
          const d=(x,y)=>Math.abs(x-w.x)+Math.abs(y-w.y);
          const cells=[];for(let y=0;y<st.H;y++)for(let x=0;x<st.W;x++){const sf=S.surface(st,x,y);if(sf.stand&&!S.unitAt(st,x,y))cells.push([x,y,sf.z])}
          for(const [x,y,z] of cells.filter(c=>d(c[0],c[1])>=4&&d(c[0],c[1])<=6).sort((a,b)=>d(a[0],a[1])-d(b[0],b[1]))){
            const c=S.clone(st),h=S.unitById(c,'riko');h.x=x;h.y=y;h.z=z;
            if(S.wakeCheck&&S.wakeCheck(c))continue;
            for(const [tx,ty] of cells.filter(q=>d(q[0],q[1])<=3)){
              const pl=S.plan(c,'riko',{k:'move',x:tx,y:ty});
              if(pl.ok){r.x=x;r.y=y;r.z=z;return {from:[x,y],to:[tx,ty]}}
            }
          }
          return null}""", wisp)
        assert plan, '池のそばへ歩ける升が見つからない'
        p.evaluate("G21.step(1,.016)")
        r = p.evaluate("to=>{const pl=G21.act('riko',{k:'move',x:to[0],y:to[1]});return pl.ok}", plan['to'])
        assert r
        settle(p)
        st = p.evaluate("()=>{const st=G21.state();return {mode:st.mode,grp:st.grp,active:st.units.filter(u=>u.team==='e'&&u.active&&!u.ko).map(u=>u.k)}}")
        report['m4wisp'] = dict(walk=plan, start=st, said=p.evaluate("G21.bubbles()"))
        assert st['mode'] == 'combat' and st['grp'] == 2 and st['active'] == ['wisp'], st
        p.wait_for_timeout(200)
        # 会話を送って、予告（赤い線）の傷と、手番を終えたあとの結果をくらべる
        for _ in range(12):
            if not p.evaluate("G21.bubbles().length || G21.G.talkQ?.length"):
                break
            p.keyboard.press('Enter'); p.wait_for_timeout(120)
        settle(p)
        shot(p, 'm4-wisp')
        intents = p.evaluate("G21.S.intents(G21.state()).filter(r=>r.target).map(r=>[r.id,r.target,r.dmg])")
        hp0 = p.evaluate("Object.fromEntries(G21.S.heroes(G21.state()).map(h=>[h.id,h.hp]))")
        p.evaluate("G21.endTurn()")
        settle(p)
        hp1 = p.evaluate("Object.fromEntries(G21.S.heroes(G21.state()).map(h=>[h.id,h.hp]))")
        loss = {k: hp0[k] - hp1[k] for k in hp0 if hp0[k] != hp1[k]}
        expect = {}
        for _, target, dmg in intents:
            expect[target] = expect.get(target, 0) + dmg
        report['m4wisp'].update(intents=intents, loss=loss)
        assert loss == expect, (intents, loss)

        # ---------- 5. v0.10 の途中の保存と再開 ----------
        p.evaluate("G21.save()")
        saved = p.evaluate("JSON.parse(localStorage.getItem('guildward_save'))")
        assert saved['play'] and saved['play']['st']['model'] == 'V10'
        state0 = p.evaluate("JSON.stringify(G21.state())")
        p.goto(url + '?test=4')
        p.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='cont')")
        p.keyboard.press('Enter')
        p.wait_for_function("G21.scene()==='play'")
        assert p.evaluate("JSON.stringify(G21.state())") == state0
        report['resume'] = dict(scene='play', model='V10', sec=saved['play']['st']['sec'])

        # ---------- 6. v0.9.1 の保存 ----------
        archive = subprocess.check_output(['git', 'archive', '--format=zip', BASE, 'index.html', 'js', 'assets'], cwd=ROOT)
        with ZipFile(io.BytesIO(archive)) as source:
            source.extractall(tmp)
        old = browser.new_page(viewport={'width': 1280, 'height': 720})
        old_errors = []
        old.on('pageerror', lambda e: old_errors.append(str(e)))
        old_url = (Path(tmp) / 'index.html').as_uri()
        records = {}
        # 通常用：進んだ記録（評価用の用意された記録から、評価の印を外したもの）で、ギルド／依頼の途中（m1・m9・m10）
        for name in ['guild', 'm1', 'm9', 'm10']:
            old.goto(old_url)
            old.wait_for_function("window.G21 && G21.buttons().length>0")
            old.evaluate("""id=>{
              G21.G.prof=G21.C.evaluationProfile('C','Rn','standard');
              delete G21.G.prof.evaluation;
              if(id==='guild') G21.guild(); else G21.mission(id,['gard','sena']);
              G21.save();
            }""", name)
            records[name] = old.evaluate("localStorage.getItem('guildward_save')")
            assert records[name], name
        # 評価用：前の版のモデル（Rn・R7）で作った記録（ギルド／m12 の途中）
        for model, where in [('Rn', 'guild'), ('R7', 'm12')]:
            old.goto(old_url + '?eval')
            old.wait_for_function("window.G21 && G21.buttons().length>0")
            old.evaluate("""([model,where])=>{
              G21.G.prof=G21.C.evaluationProfile('B',model,'standard');
              if(where==='guild') G21.guild(); else G21.mission(where,['gard','sena']);
              G21.save();
            }""", [model, where])
            records['eval-' + model] = old.evaluate("localStorage.getItem('guildward_eval')")
            assert records['eval-' + model], model
        assert not old_errors, old_errors
        old.close()

        def strip(prof):
            return {k: v for k, v in prof.items() if k != 'time'}

        report['legacy'] = {}
        for name in ['guild', 'm1', 'm9', 'm10']:
            raw = records[name]
            before = json.loads(raw)
            p.goto(url + '?test=4')
            p.evaluate("([k,v,e])=>{localStorage.clear();localStorage.setItem(k,v)}", [NORMAL, raw, ''])
            p.goto(url + '?test=4')
            p.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='cont')")
            p.wait_for_timeout(250)
            if name == 'm10':
                shot(p, 'legacy-title')
            loaded = p.evaluate("(()=>{const s=G21.loadSave();return {play:!!s.play,migrated:!!s.migratedPlay,rev:s.revDropped||null}})()")
            p.keyboard.press('Enter')
            p.wait_for_function("G21.scene()==='guild'", timeout=30000)
            prof = p.evaluate('G21.prof()')
            assert strip(prof) == strip(before['prof']), name
            assert not loaded['play'] and (name == 'guild' or loaded['migrated']), (name, loaded)
            # 受けなおした依頼は、v0.10 の盤面
            if name != 'guild':
                p.evaluate("id=>G21.mission(id,['gard','sena'])", name)
                ready(p, name)
                assert p.evaluate("G21.state().model") == 'V10'
            report['legacy'][name] = dict(loaded, coins=prof['coins'], done=len(prof['done']), stamps=len(prof.get('stamps') or {}))
        # 評価用：通常用の保存を置いたまま、評価用の入口で開く。通常用の文字列は変わらない
        normal_raw = records['guild']
        for model in ['Rn', 'R7']:
            raw = records['eval-' + model]
            before = json.loads(raw)
            p.goto(url + '?eval&test=4')
            p.evaluate("([n,e])=>{localStorage.clear();localStorage.setItem('guildward_save',n);localStorage.setItem('guildward_eval',e)}", [normal_raw, raw])
            p.goto(url + '?eval&test=4')
            p.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='cont')")
            p.wait_for_timeout(250)
            keys = [b['key'] for b in p.evaluate('G21.buttons()')]
            label = [b['label'] for b in p.evaluate('G21.buttons()') if b['key'] == 'cont'][0]
            assert not any(k in keys for k in ['eval_R', 'eval_Rn', 'eval_R7']), keys
            assert all(k in keys for k in ['eval_A', 'eval_B', 'eval_C', 'eval_standard', 'eval_first', 'eval_start']), keys
            if model == 'Rn':
                shot(p, 'eval-legacy')
            loaded = p.evaluate("(()=>{const s=G21.loadSave();return {legacy:s.legacyModel||null,model:s.prof.evaluation.model,play:!!s.play}})()")
            assert loaded == {'legacy': model, 'model': 'V10', 'play': False}, loaded
            p.keyboard.press('Enter')
            p.wait_for_function("G21.scene()==='guild'", timeout=30000)
            prof = p.evaluate('G21.prof()')
            want_prof = strip(before['prof']); want_prof['evaluation'] = dict(want_prof['evaluation'], model='V10')
            assert strip(prof) == want_prof, model
            p.evaluate("G21.save()")
            assert p.evaluate("localStorage.getItem('guildward_save')") == normal_raw, '通常用の保存が変わった'
            assert json.loads(p.evaluate("localStorage.getItem('guildward_eval')"))['prof']['evaluation']['model'] == 'V10'
            p.evaluate("G21.mission('m12',['gard','sena'])"); ready(p, 'm12')
            assert p.evaluate("G21.state().model") == 'V10'
            report['legacy']['eval-' + model] = dict(loaded, label=label, slot=prof['evaluation']['slot'])
        # 評価用の入口（記録なし）：新しく始めると v0.10
        p.goto(url + '?eval&test=4')
        p.evaluate("localStorage.clear()")
        p.goto(url + '?eval&test=4')
        p.wait_for_function("window.G21 && G21.buttons().some(b=>b.key==='eval_start')")
        p.wait_for_timeout(250)
        shot(p, 'eval-entry')
        box = p.locator('canvas#cv').bounding_box(); scale = box['width'] / 1280
        b = [q for q in p.evaluate('G21.buttons()') if q['key'] == 'eval_start'][0]
        p.mouse.click(box['x'] + b['x'] * scale, box['y'] + b['y'] * scale)
        p.wait_for_function("G21.scene()==='guild'", timeout=30000)
        assert p.evaluate("G21.prof().evaluation.model") == 'V10'
        assert p.evaluate("localStorage.getItem('guildward_save')") is None, '評価用の入口が、通常用の保存を書いた'
        report['evalNew'] = p.evaluate("G21.prof().evaluation")

        report['pageErrors'] = errors
        assert not errors, errors
        browser.close()
    (OUT / 'browser.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    print('v0.10 の画面の確かめ：すべて通った（verification/v10/browser.json）')


if __name__ == '__main__':
    main()
