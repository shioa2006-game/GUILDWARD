"""Edgeの表示済みフレームを読み、実際のポインタ・キー・ボタンで検査する。"""
import argparse
import base64
import io
import json
import math
import platform
import statistics
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PAGE = ROOT / "tools/rendering-lab/index.html"
OUT = ROOT / "verification/rendering-lab"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/GUILDWARD"))


def check(browser, url, suite):
    context = browser.new_context(viewport={"width": 1440, "height": 1000}, device_scale_factor=1,has_touch=suite=="interaction")
    pg = context.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    # 個人のプロフィールは使用しない。LabによるStorageアクセス自体を検出する。
    pg.add_init_script("""window.storageCalls=[];for(const name of ['localStorage','sessionStorage']){
      const get=Object.getOwnPropertyDescriptor(window,name).get;
      Object.defineProperty(window,name,{get(){storageCalls.push(name);return get.call(this)}});}""")
    pg.goto(url + ("?scene=chest&test" if suite == "chest" else "?test"))
    pg.wait_for_function("!!window.labProbe", timeout=10000)
    pg.set_default_timeout(4500)
    assert not pg.locator("#errors").text_content()
    if suite == "chest":
        assert pg.locator("#scene").input_value() == "chest"
    q = lambda expr: pg.evaluate("() => {const {frame,view,st,seq,elapsed,shown,clock,diagnostics}=labProbe();return (" + expr + ")}")
    click = lambda key: pg.locator("#" + key).click()
    select = lambda key, value: pg.locator("#" + key).select_option(str(value))
    def scene(key, variant=0):
        select("scene", key)
        select("variant", variant)
        click("reset")
    def compare():
        if not pg.locator("#comparison").evaluate("e=>e.open"):
            pg.locator("#comparison summary").click()
    def point(id, edge=None):
        hit = pg.evaluate("""id=>{const f=labProbe().frame,h=f.hits.filter(h=>h.id===id).at(-1);
          if(!h)throw Error('hitなし '+id);return h.rect || [h.poly.reduce((a,p)=>a+p[0],0)/4,
          h.poly.reduce((a,p)=>a+p[1],0)/4,0,0]}""",id)
        rect = pg.locator("#board").bounding_box()
        x,y,w,h=hit
        a,b=edge if edge else (.5,.5)
        return [rect["x"]+(x+w*a)*rect["width"]/640,rect["y"]+(y+h*b)*rect["height"]/360]
    def aim(id):
        pg.locator("#board").scroll_into_view_if_needed()
        p=point(id)
        pg.mouse.move(*p)
        for _ in range(12):
            if q("shown?.target.id")==id:
                return p
            pg.keyboard.press("f")
        raise AssertionError((id,q("shown?.candidates.map(c=>c.id)")))
    def act(id):
        aim(id)
        assert q("shown.plan?.ok"),(id,pg.locator("#preview").text_content())
        rev=q("frame.stateRevision")
        pg.mouse.down(); pg.mouse.up()
        assert q("frame.stateRevision") == rev+1,(id,pg.locator("#preview").text_content())
    def skip():
        compare()
        if pg.locator("#skip").is_enabled(): click("skip")
    captures={}
    def pixels():
        data=pg.locator("#board").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
        return Image.open(io.BytesIO(base64.b64decode(data)))
    def shot(tag):
        pixels().save(OUT/(tag+".png"))
        captures[tag]=q("({k:frame.camera.k,clock,elapsed,tx:frame.camera.tx,ty:frame.camera.ty,revision:frame.stateRevision})")
    def step_to(t):
        for _ in range(220):
            if q("elapsed")>=t-.001: return
            click("step")
        raise AssertionError(t)
    scene("shoot",0)
    initial=q("JSON.stringify(st)")
    for _ in range(8): pg.keyboard.press("e")
    assert q("JSON.stringify(st)") == initial and q("frame.camera.k")==0
    assert abs(q("frame.camera.tx")-320)<.001 and abs(q("frame.camera.ty")-192)<.001
    act("e1");skip()
    assert q("st.units.find(u=>u.id==='e1').hp")==2
    click("undo")
    assert q("JSON.stringify(st)")==initial
    scene("field");act("@4,1");skip()
    assert q("st.units[0].z")==3
    if suite == "smoke":
        assert not errors and q("storageCalls.length")==0
        print("ブラウザ起動・一周・移動・射撃・Undo・Storage OK",url)
        context.close()
        return
    if suite == "chest":
        scene("chest"); compare(); click("pause")
        chest = "frame.sprites.find(s=>s.id==='ch')"
        first = q("JSON.stringify(st)")
        assert pg.locator("#chestShape").input_value() == "chest_original"
        crops = []
        def compare_chest(motion, thumb=False):
            signature = q("[JSON.stringify(st),clock,elapsed,frame.stateRevision]")
            for k in range(8):
                pair = []
                for shape in ("treasure_chest", "chest_original"):
                    select("chestShape", shape)
                    s = q(f"((s)=>[s.e.motion,s.clip.png,s.pos,s.row,s.frame])({chest})")
                    assert s[0] == motion and ("chest-original/" in s[1]) == (shape == "chest_original")
                    pair.append(s[2:])
                    if thumb and k == 0:
                        x, y = map(round, s[2])
                        crops.append(pixels().crop((x-31,y-32,x+31,y+14)))
                assert pair[0] == pair[1]
                click("right")
            assert q("[JSON.stringify(st),clock,elapsed,frame.stateRevision]") == signature
        compare_chest("idle", True)
        select("mode","A")
        assert pg.locator("#chestShape").is_disabled()
        select("mode","C")
        assert q(f"{chest}.clip.png").startswith("../chest-original/")
        select("mode","B")
        act("ch")
        start = q("seq.tracks.find(t=>t.type==='opening').start")
        step_to(start+190)
        compare_chest("opening")
        skip()
        act("@1,6"); skip()
        compare_chest("open", True)
        act("ch"); skip()
        assert q("st.coins") == 1
        for _ in range(3): click("undo")
        assert q("JSON.stringify(st)") == first
        # 行は同じ盤面の開閉前後。列は第1便と原型比率。最近傍で整数倍にする。
        zoom = 3
        w, h = crops[0].size
        sheet = Image.new("RGB",(2*w*zoom,2*h*zoom),"#24354b")
        for i, crop in enumerate(crops):
            sheet.paste(crop.resize((w*zoom,h*zoom),Image.Resampling.NEAREST),
                        (i%2*w*zoom,i//2*h*zoom))
        sheet.save(OUT/"chest-shape.png")
    if suite == "gallery":
        scene("field"); compare(); click("pause")
        # 原寸は実際に描画済みのCanvas画素。通常倍率はブラウザの画面を別途取得。
        shot("field-B")
        for k in range(8):
            shot(f"view-{k}")
            pg.keyboard.press("e")
        for mode in ["A","C","B"]:
            select("mode",mode);shot("field-"+mode)
        for i in range(3):
            scene("steps",i);click("pause");shot(f"support-{i}")
        select("size",".85");shot("support-85");select("size","1")
        for key,variant,target,stamps in [
            ("shoot",1,"e1",[360,400]),("shoot",0,"e1",[360,400]),
            ("blast",0,"e1",[470,530]),("blast",4,"e1",[530,800]),("push",0,"rock",[540,1120]),
            ("bridge",0,"p",[540,970,1060]),("bridge",2,"p",[910]),("chest",0,"ch",[])]:
            scene(key,variant);click("pause");act(target)
            attack=q("seq.tracks.find(t=>t.type==='attack')?.start || 0")
            for stamp in stamps:
                step_to(attack+stamp);shot(f"{key}-{variant}-{stamp}")
            skip();shot(f"{key}-{variant}-end")
        scene("crowd",1);click("pause");shot("crowd-16")
        scene("crowd");click("pause");aim("e1");shot("crowd")
        pg.locator("#inspector summary").click();click("debug");aim("e1");shot("selection")
        click("debug")
        scene("bridge");act("p");skip();pg.locator("[data-verb=move]").click()
        act("@6,5");skip();shot("bridge-crossing")
        assert q("st.units.find(u=>u.id==='gard').z")==1
        # 同一の支持面を8視点で実際に描き、人物の周囲だけを原寸で並べる。
        contact=Image.new("RGB",(8*100,7*82),"#1c282d")
        draw=ImageDraw.Draw(contact)
        for row,(key,variant,support) in enumerate([
            ("steps",0,"crate 1"),("steps",1,"crate 2"),("field",0,"step 1"),
            ("field",0,"step 2"),("steps",2,"step 3"),("bridge",0,"beam"),("crowd",0,"crowd")]):
            scene(key,variant);click("pause");who="riko"
            if row in [2,3]:
                act("@2,1" if row==2 else "@3,1");skip()
            if key=="bridge":
                act("p");skip();pg.locator("[data-verb=move]").click();act("@6,5");skip();who="gard"
            for k in range(8):
                x,y=q("frame.sprites.find(s=>s.id==='"+who+"').pos")
                x,y=round(x),round(y)
                contact.paste(pixels().crop((x-50,y-50,x+50,y+16)),(100*k,row*82))
                draw.text((100*k+4,row*82+66),support+" / "+str(k),fill="white")
                pg.keyboard.press("e")
        contact.save(OUT/"contacts.png")
        for variant in range(4):
            scene("bridge",variant);act("p");skip();shot("bridge-length-"+str(3-variant))
        scene("wolf");click("pause");click("end")
        atk=q("seq.tracks.find(t=>t.type==='attack').start")
        step_to(atk+330);shot("wolf-bite");skip()
        assert q("st.units[0].hp")==4
        scene("field");pg.reload();pg.wait_for_function("!!window.labProbe")
        pg.screenshot(path=OUT/"interface.png",full_page=True)
        pg.add_style_tag(content="#board{width:1280px;height:720px}.viewport{width:1280px}main{padding:0}.stage{border:0}.layout{display:block}.stagehead,.heading,header{display:none}")
        pg.locator("#board").screenshot(path=OUT/"field-B-2x.png")
        (OUT/"captures.json").write_text(json.dumps(captures,indent=2),encoding="utf-8")
    if suite == "input":
        records=[]; edge_records=[]
        for timing in ["live","fixed"]:
            if timing=="fixed":
                pg.clock.install();pg.clock.pause_at(pg.evaluate("Date.now()+1000"))
            for mode in ["static","follow","shake","rotate","overlap"]:
                def configure():
                    scene("shoot",6)
                    if mode in ["follow","shake"]:
                        if not pg.locator("#inspector").evaluate("e=>e.open"):
                            pg.locator("#inspector summary").click()
                        click(mode)
                    if mode=="rotate": pg.keyboard.press("e")
                for trial in range(6):
                    configure()
                    if timing=="fixed": pg.clock.run_for(64)
                    if mode=="overlap":
                        # 2体の胴体が重なる交差域で、奥のe1をFで選ぶ。
                        p=point("e1",(.5,.82));pg.mouse.move(*p)
                        assert {"e1","e2"} <= set(q("shown.candidates.map(h=>h.id)"))
                        pg.keyboard.press("f")
                        assert q("shown.target.id")=="e1"
                        pg.mouse.down();pg.mouse.up()
                    else: act("e1")
                    rec=q("diagnostics.log.at(-1)")
                    assert rec["previewTarget"]==rec["appliedTarget"]=="e1"
                    assert rec["hitIds"]==["e1"] and rec["damage"]=={"e1":3}
                    assert dict(rec["hpAfter"])["e1"]==max(0,dict(rec["hpBefore"])["e1"]-rec["damage"]["e1"])
                    records.append(dict(timing=timing,mode=mode,trial=trial+1,**rec))
                configure()
                for i in range(24):
                    if timing=="fixed": pg.clock.run_for(16)
                    # 重なる矩形の最前面を、同じ表示フレームの四辺の内側で独立に求める。
                    frac=[(.16,.16),(.84,.16),(.84,.84),(.16,.84)][i%4]
                    p=point("e1",frac);pg.mouse.move(*p)
                    rec=q("""(()=>{const b=board.getBoundingClientRect(),p=shown?.point;
                      if(!p)return {ok:false};const rs=frame.hits.filter(h=>h.rect).filter(h=>{
                       const [x,y,w,v]=h.rect;return x<=p[0]&&p[0]<x+w&&y<=p[1]&&p[1]<y+v});
                      const expected=rs.at(-1)?.id || null,actual=shown.target.rect?shown.target.id:null;
                      return {frameId:frame.frameId,revision:frame.stateRevision,point:p,expected,actual,ok:expected===actual,
                        camera:[frame.camera.k,frame.camera.tx,frame.camera.ty]}})()""")
                    assert rec["ok"],(mode,i,rec)
                    edge_records.append(dict(mode=mode,timing=timing,trial=i+1,**rec))
        (OUT/"input.json").write_text(json.dumps(dict(shots=records,edges=edge_records),ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    if suite=="interaction":
        for k in range(8):
            scene("field");pg.keyboard.press("Home")
            for _ in range(k): pg.keyboard.press("e")
            for id in ["riko","gard","e1","rock","one","@4,1"]:
                aim(id);assert q("shown.target.id")==id
            act("@4,1");skip();assert q("st.units[0].z")==3
        for variant,target in [(0,"rock"),(1,"one"),(2,"e1"),(3,"p"),(4,"rock"),(5,"rock")]:
            scene("push",variant);act(target);skip()
            assert q("diagnostics.log.at(-1).intent.dir")==0
        scene("shoot",4);compare();click("pause");act("e1");step_to(360)
        snapshot=q("[clock,elapsed,JSON.stringify(st),frame.sprites.find(s=>s.id==='riko').frame]")
        pg.keyboard.press("e")
        assert q("frame.sprites.find(s=>s.id==='riko').row")==q("GWRender.imageRow(frame.camera.k,view.byId.riko.heading)")
        for m in ["A","C","B"]:
            select("mode",m)
            assert snapshot==q("[clock,elapsed,JSON.stringify(st),frame.sprites.find(s=>s.id==='riko').frame]")
        select("speed","1.6");click("pause");pg.wait_for_timeout(120);click("undo");pg.wait_for_timeout(650)
        assert q("st.units.find(u=>u.id==='e1').hp")==4
        act("e1");click("reset");pg.wait_for_timeout(700);assert q("st.units.find(u=>u.id==='e1').hp")==4
        scene("chest");act("ch");skip();assert q("st.coins")==1
        click("undo");act("ch");skip();assert q("st.coins")==1 and q("view.byId.ch.motion")=="open"
        # タッチ対応端末をエミュレート。実機の指・物理ディスプレイは人間評価の対象。
        pg.set_viewport_size({"width":390,"height":844});scene("shoot",0);pg.locator("#board").scroll_into_view_if_needed()
        p=point("e1")
        before=q("frame.stateRevision");pg.touchscreen.tap(*p)
        if q("frame.stateRevision")==before: click("confirm")
        assert q("st.units.find(u=>u.id==='e1').hp")==2
        click("right");assert q("frame.camera.k")==1
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth")
        # 実際に1枚だけ通信失敗させ、素材名・理由と代替描画を確認する。
        pg.route("**/rico/breathe.png",lambda route:route.abort("failed"))
        pg.reload();pg.wait_for_function("!!window.labProbe")
        assert "rico/breathe.png" in pg.locator("#errors").text_content()
        scene("field");act("@4,1");skip()
    if suite == "performance":
        load=q("diagnostics.loadMs")
        rows=[]; retained={}
        cdp=context.new_cdp_session(pg)
        def census():
            cdp.send("Runtime.evaluate",{"expression":"Array.from(document.querySelectorAll('canvas'))","objectGroup":"lab-census"})
            cdp.send("HeapProfiler.collectGarbage")
            result={}
            for cls in ["HTMLImageElement","HTMLCanvasElement"]:
                ref=cdp.send("Runtime.evaluate",{"expression":cls+".prototype","objectGroup":"lab-census"})["result"]["objectId"]
                items=cdp.send("Runtime.queryObjects",{"prototypeObjectId":ref,"objectGroup":"lab-census"})["objects"]["objectId"]
                result[cls]=cdp.send("Runtime.callFunctionOn",{"objectId":items,"returnByValue":True,
                    "functionDeclaration":"function(){return {count:this.length,pixels:this.reduce((s,e)=>s+e.width*e.height,0)}}"
                    })["result"]["value"]
            cdp.send("Runtime.releaseObjectGroup",{"objectGroup":"lab-census"})
            return result
        def measure(tag,action=None,frames=120):
            start=q("diagnostics.ticks")
            if action: action()
            pg.wait_for_function("n=>labProbe().diagnostics.ticks>=n",arg=start+frames,timeout=15000)
            samples=q(f"diagnostics.samples.filter(s=>s.id>{start}).slice(0,{frames})")
            def stats(key):
                a=sorted(s[key] for s in samples)
                return [round(statistics.median(a),3),round(a[math.ceil(.95*len(a))-1],3)]
            streak=longest=0
            for s in samples:
                streak=streak+1 if s["dt"]>20 else 0
                longest=max(longest,streak)
            rows.append(dict(tag=tag,n=len(samples),draw_ms=stats("draw"),raf_ms=stats("dt"),
                             over_20ms=sum(s["dt"]>20 for s in samples),longest=longest))
        for mode in ["B","A"]:
            scene("field");compare();select("mode",mode);measure(mode+"-idle")
            def rotations():
                for _ in range(8 if mode=="B" else 4):
                    pg.keyboard.press("e");pg.wait_for_timeout(90)
            measure(mode+"-rotate",rotations)
            scene("crowd");measure(mode+"-dense14")
            scene("crowd",1);measure(mode+"-dense16")
            scene("blast");measure(mode+"-blast",lambda:act("e1"),45)
            scene("push");measure(mode+"-roll",lambda:act("rock"),100)
            retained[mode]=census()
        select("mode","B");retained["return-B"]=census()
        result=dict(browser=browser.version,platform=platform.platform(),processor=platform.processor(),
                    viewport=[1440,1000],deviceScaleFactor=1,load_ms=load,ready_ms=q("diagnostics.readyMs"),
                    resources=q("performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/spritestack/')).map(r=>[r.name.split('/assets/spritestack/')[1],r.decodedBodySize])"),
                    retained=retained,rows=rows)
        (OUT/"performance.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    assert not errors, errors
    assert q("storageCalls.length")==0
    print(suite,"OK",url,flush=True)
    context.close()


def main():
    p=argparse.ArgumentParser()
    p.add_argument("suites",nargs="*",default=["smoke","interaction","chest","gallery","input","performance"])
    args=p.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/tools/rendering-lab/index.html"
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="msedge")
            for suite in args.suites:
                check(browser,url,suite)
                if suite=="smoke":
                    check(browser,PAGE.as_uri(),"smoke")
                    check(browser,url.replace("/tools/","/GUILDWARD/tools/"),"smoke")
            browser.close()
    finally:
        server.shutdown();server.server_close()


if __name__=="__main__": main()
