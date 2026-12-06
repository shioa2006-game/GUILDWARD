"""石切り場の洞コウモリに氷術を当て、盤面に描く画素の下端と支持面を照合する。"""
from playwright.sync_api import sync_playwright
from v09_browser import server
from v09_save import resume


# 測定にはゲーム本体と同じコマを描く。地面の中心から画像の不透明な下端までの距離。
MEASURE = """id => {
    const s = R21.frame.sprites.find(sprite => sprite.id === id);
    const [x,y,w,h] = s.box;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.translate(-x,-y);
    s.image(c);
    const pixels = c.getImageData(0,0,w,h).data;
    let bottom = 0;
    for (let i=3; i<pixels.length; i+=4)
        if (pixels[i]) bottom = Math.floor(i/4/w)+1;
    if (!bottom) throw Error('コウモリの画素がない');
    return s.pos[1] - (y+bottom);
}"""


def freeze(page, terrain):
    return page.evaluate("""async terrain => {
        const {S,G} = G21;
        let target;
        G21.hold(true);
        G21.mission('m3',['gard','sena'],st => {
            S.startCombat(st,1,[]);
            target = S.liveEnemies(st).find(e => e.k === 'bat');
            const {x,y,z} = target;
            const i = S.idx(st,x,y);
            if (terrain === 'water') { st.t[i]='w'; st.h[i]=z-2; }
            if (terrain === 'void') st.t[i]='v';
            if (terrain === 'ledge') target.z+=2;
            const sena=S.unitById(st,'sena');
            Object.assign(sena,{x:x+1,y,z:S.surface(st,x+1,y).z});
        });
        G.camLook=null; G.camLooks=[]; G.banner=null; G.bubbles=[]; G.narr=[]; G.talkQ=[];
        await GWRender.assets.ready();
        G21.step(1,.016);
        const id=target.id, before=measure(id);
        const action=G21.act('sena',{k:'freeze',ref:{u:id}});
        if (!action.ok) throw Error(action.why);
        const ko=G.queue.find(e => e.k==='ko' && e.id===id)?.how;
        const drops=G.queue.filter(e => e.k==='fall' && e.ref.u===id).map(e=>e.drop);
        const heights=[], gaps=[];
        for (let i=0; i<2000 && G.busy; i++) {
            G21.step(1,.016);
            const ev=G.cur?.e;
            if (ev?.k==='freezeUnit' && ev.id===id) gaps.push(measure(id));
            if (ev?.k==='fall' && ev.ref.u===id)
                heights.push(R21.frame.sprites.find(s=>s.id===id).e.z);
        }
        if (G.busy) throw Error('凍結演出が終わらない');
        return {id,before,gaps,drops,ko,heights,hp:target.hp};
    }""", terrain)


def main():
    with sync_playwright() as pw, server() as url:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.add_init_script("window.measure = " + MEASURE)
        page.goto(url)
        for terrain, drop, cause in [("water", 2, "drown"), ("void", 14, "void"), ("ledge", 2, "fall")]:
            result = freeze(page, terrain)
            assert result["drops"] == [drop] and result["ko"] == cause, result
            h = result["heights"]
            assert len(h) > 1 and h == sorted(h, reverse=True) and h[0] > h[-1], result

        result = freeze(page, "ground")
        bat = result["id"]
        assert result["hp"] == 1 and not result["drops"] and result["before"] > 2, result
        gaps = result["gaps"]
        assert gaps == sorted(gaps, reverse=True) and len(set(gaps)) >= 3, result

        for zoom in [.5, 1, 1.25, 2]:
            for k in range(8):
                gap = page.evaluate("""([id,k,zoom])=>{
                    R21.k=k; R21.zoom=zoom; G21.step(1,.016);
                    const s=R21.frame.sprites.find(s=>s.id===id);
                    const [x,y,w,h]=s.rect;
                    const hits=GWRender.candidates(R21.frame,[x+w/2,y+h/2]);
                    if (!hits.some(hit=>hit.id===id)) throw Error('着地した敵を選べない');
                    let box;
                    const capture={save(){},restore(){},drawImage(...args){box=args.slice(-4)}};
                    R21.drawUnit(capture,G21.state(),s.e,s.e,0);
                    if (String(box)!==String(s.box)) throw Error('予測像の位置が異なる');
                    return measure(id);
                }""", [bat, k, zoom])
                assert abs(gap) <= 1, (k, zoom, gap)
        page.evaluate("()=>{R21.zoom=1; R21.k=0; G21.save()}")
        resume(page, url, "play")
        assert abs(page.evaluate("id=>measure(id)", bat)) <= 1
        thaw = page.evaluate("""id=>{
            G21.hold(true); G21.endTurn();
            const skipped=G21.G.queue.some(e=>e.k==='frozenSkip' && e.id===id);
            for(let i=0;i<2000 && G21.G.busy;i++) {
                G21.step(1,.02);
                if(G21.G.cur?.e.k==='frozenSkip' && Math.abs(measure(id))>1)
                    throw Error('凍結した手番中に浮いた');
            }
            const u=G21.S.unitById(G21.state(),id);
            return {skipped, flying:G21.S.fly(u), gap:measure(id)};
        }""", bat)
        assert thaw["skipped"] and thaw["flying"] and thaw["gap"] > 2, thaw
        browser.close()
        print("PASS 平地の凍結・8方向×4倍率・再開・解凍・水・谷・段差")


if __name__ == "__main__":
    main()
