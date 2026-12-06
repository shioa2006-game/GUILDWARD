/* 同じ描画リストから床面・画像・胴体の入力情報を作る。 */
(function (R) {
  'use strict';
  const S=S21;
  const heights={riko:24,gard:29,tobi:27,wolf:14,crate:9,boulder:11,pillar:24,beam:8,chest:9};
  function polygon(ctx, points, color, edge) {
    ctx.beginPath(); points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.closePath();
    if (color) {ctx.fillStyle=color;ctx.fill();}
    if (edge) {ctx.lineWidth=1;ctx.strokeStyle=edge;ctx.stroke();}
  }
  function bounds(pts) {
    const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs)+1,Math.max(...ys)-Math.min(...ys)+1];
  }
  function overlap([x,y,w,h],[a,b,c,d]) {return x<a+c && a<x+w && y<b+d && b<y+h;}
  function spriteBox([x,y],clip,factor) {
    const [w,h]=clip.cell, [ax,ay]=clip.anchor;
    const left=Math.round(x-ax*factor), top=Math.round(y-ay*factor);
    return [left,top,Math.round(x+(w-ax)*factor)-left,Math.round(y+(h-ay)*factor)-top];
  }
  function label(ctx,s,x,y,color) {
    ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.lineWidth=2.5;
    ctx.strokeStyle='#17202a';ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);
  }
  function renderer(canvas, lib, adapter) {
    const ctx=canvas.getContext('2d');
    const mask=document.createElement('canvas'); mask.width=192; mask.height=128;
    const mc=mask.getContext('2d');
    const ground=document.createElement('canvas'), tint=document.createElement('canvas');
    ground.width=canvas.width; ground.height=canvas.height;
    const gc=ground.getContext('2d'),tc=tint.getContext('2d');
    let frameId=0,groundKey,terrainList=[];
    function draw(view, cam, options) {
      const {st}=view, {scale,selected,legacy,debug,game}=options;
      const zoom=cam.zoom;
      const list=[], hits=[], sprites=[], overlays=[];
      const depth=(x,y)=>Math.round(1e5*(-x*cam.s+y*cam.c));
      const add=(x,y,z,layer,data)=>list.push({d:depth(x,y),z,layer,...data});
      const P=(x,y,z)=>R.project(cam,x,y,z);
      const face=(x,y,z)=>R.tile(cam,x,y,z);
      const gridHit=(x,y,z,poly)=>({type:'floor',id:'@'+x+','+y,x,y,z,poly});
      const key=game && [st.sec,cam.k,cam.tx,cam.ty,zoom,st.h.join(','),st.t.join('')].join('|');
      const reuse=game && key===groundKey;
      if(reuse)list.push(...terrainList);
      else for (let y=0;y<st.H;y++) for (let x=0;x<st.W;x++) {
        const i=S.idx(st,x,y), z=st.h[i], top=face(x,y,z), planes=[], shapes=[];
        if (st.t[i]==='v') continue;
        const edges=[[0,-1,0,1],[1,0,1,2],[0,1,2,3],[-1,0,3,0]];
        for (const [dx,dy,a,b] of edges) {
          if (-dx*cam.s+dy*cam.c<1e-6) continue;
          const nx=x+dx,ny=y+dy, j=S.idx(st,nx,ny);
          const low=S.inside(st,nx,ny)&&st.t[j]!=='v'?st.h[j]:-2;
          if (low>=z) continue;
          const bottom=face(x,y,low), poly=[top[a],top[b],bottom[b],bottom[a]];
          planes.push([poly,game ? game.wall(st,i,dx,dy) : dx?'#535b59':'#6a7067']); shapes.push(gridHit(x,y,z,poly));
        }
        const palette=['#a6ac92','#a1a88d','#aab198','#9ea68d'];
        const col=game ? game.floor(st,i) : palette[(x*7+y*3+x*y)%4];
        planes.push([top,col]);shapes.push(gridHit(x,y,z,top));
        const pos=P(x,y,z);
        add(x,y,z,-2,{id:'floor:'+i,terrain:true,i,top,pos,box:bounds(planes.flatMap(p=>p[0])),hits:shapes,paint(c){
          for (const [poly,color] of planes) {
            polygon(c,poly,color,game ? color : '#636d61');
            if(game && poly!==top)game.cliff(c,poly,zoom,i);
          }
          if (game) { game.tile(c,st,i,top,pos,cam,view); return; }
          c.fillStyle='#89947e'; c.fillRect(Math.round(pos[0]-4*zoom),Math.round(pos[1]+zoom),Math.max(1,Math.round(3*zoom)),Math.max(1,Math.round(zoom)));
          if (options.reach?.has(i)) polygon(c,top,'rgba(112,202,190,.16)');
        }});
      }
      for (const e of [...st.objs,...st.units]) {
        if (e.gone || (e.ko && e.team==='e' && e.alpha===undefined)) continue;
        const clip=lib.clip(e.k,e.motion,e.asset || options.appearances?.[e.k]);
        if (!clip && game) { game.extra(e,view,cam,add); continue; }
        if (!clip) continue;
        const factor=(e.spriteScale ?? (e.team==='h'?scale:1))*zoom, pos=P(e.x,e.y,e.z);
        const row=R.imageRow(cam.k,e.heading), frame=e.frame ?? R.frameAt(clip,e.ms);
        const bodyPos=game ? game.spritePosition(e,clip,row,pos,factor) : pos;
        const [w,h]=clip.cell, box=spriteBox(bodyPos,clip,factor);
        if (mask.width<box[2]) mask.width=box[2];
        if (mask.height<box[3]) mask.height=box[3];
        const [x0,y0]=pos, wide=(e.team?e.k==='wolf'?8:5.5:8)*factor, high=(clip.pickHeight ?? heights[e.k] ?? 16)*factor;
        const rect=game ? game.rect(e,clip,bodyPos,box,factor,row) : [x0-wide,y0-high,wide*2,high+2*factor];
        const itemHits=[], type=e.team?'unit':'object';
        if (game && e.support) {
          for (const [x,y,z] of e.support) itemHits.push(gridHit(x,y,z,face(x,y,z)));
        } else if (e.k==='crate' || e.k==='beam') {
          const z=e.z+(e.rh||1); itemHits.push(gridHit(e.x,e.y,z,face(e.x,e.y,z)));
        }
        if (rect) itemHits.push({type,id:e.id,x:e.x,y:e.y,z:e.z,rect});
        const im=game ? lib.image(e.asset,e.motion) : lib.images.get(clip.png);
        function image(c) {
          if (im) c.drawImage(im,(clip.static?row:frame)*w,(clip.static?0:row)*h,w,h,...box);
          else if (!game) {c.fillStyle='#d58688';c.fillRect(...rect);label(c,'?',x0,y0-3,'white');}
        }
        const sprite={id:e.id,e,clip,row,frame,pos,bodyPos,box,rect,hits:itemHits,image,paint(c) {
          if (e.team) {
            const [rx,ry]=game?game.shadow(e):[7,3];
            c.fillStyle='rgba(28,31,32,.28)';c.beginPath();c.ellipse(x0,y0,rx*factor,ry*factor,0,0,7);c.fill();
            if (e.id===selected || e.ring) polygon(c,face(e.x,e.y,e.z),null,e.ring || '#ffe394');
          }
          c.save();c.globalAlpha=e.alpha ?? (e.ko ? .52 : 1);image(c);
          if (game && im && (e.flash || e.frozen)) {
            const [x,y,width,height]=box;
            if(tint.width<width)tint.width=width;
            if(tint.height<height)tint.height=height;
            tc.clearRect(0,0,width,height);tc.save();tc.translate(-x,-y);tc.imageSmoothingEnabled=false;
            image(tc);tc.globalCompositeOperation='source-in';tc.fillStyle=e.flash?'white':'#aeeafa';
            tc.fillRect(...box);tc.restore();c.save();c.globalAlpha*=.57;
            c.drawImage(tint,0,0,width,height,x,y,width,height);c.restore();
          }
          if (game) game.decorate(c,e,clip,cam,view);
          c.restore();
        }};
        sprites.push(sprite);
        add(e.x,e.y,e.z,e.team?2:1,sprite);
      }
      for (const fx of view.fx) {
        if (fx.type==='damage' || fx.type==='reward') {overlays.push(fx);continue;}
        const [x,y,z]=fx.pos, [px,py]=P(x,y,z), p=fx.p;
        const radius=Math.ceil(26*zoom);
        add(x,y,z,3,{id:fx.type,box:[Math.round(px)-radius,Math.round(py)-radius,2*radius,2*radius],paint(c) {
          c.save();c.translate(Math.round(px),Math.round(py));c.scale(zoom,zoom);
          if (fx.type==='arrow') {
            const a=P(...fx.from), b=P(...fx.to), ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
            c.save();c.rotate(ang);
            c.fillStyle='#5c3427';c.fillRect(-10,0,10,2);c.fillStyle='#fff0c1';c.fillRect(-2,-1,3,3);c.restore();
          } else if (fx.type==='water') {
            c.fillStyle='#5fafd1';c.fillRect(-3,-2,6,4);c.fillStyle='#d9f8ff';c.fillRect(-1,-2,3,1);
          } else if (fx.type==='bomb') {c.fillStyle='#22283c';c.fillRect(-3,-3,6,6);c.fillStyle='#aaa9da';c.fillRect(-2,-2,2,2);}
          else {
            const dust=fx.type==='dust', radius=(dust?10:22)*Math.sin(Math.PI*p);
            c.save();c.globalAlpha=.9*(1-p);c.fillStyle=dust?'#d7d0bc':'#ffbb61';
            for(let j=0;j<10;j++) {const a=j*Math.PI/5;c.fillRect(Math.round(Math.cos(a)*radius)-2,Math.round(Math.sin(a)*radius*.66)-2,4,4);}
            c.restore();
          }
          c.restore();
        }});
      }
      list.sort((a,b)=>a.d-b.d || a.z-b.z || a.layer-b.layer || a.id.localeCompare(b.id));
      ctx.imageSmoothingEnabled=false;
      let oldRects;
      if (legacy) {
        oldRects=adapter.draw(ctx,view,cam,sprites,options.revision,selected);
        for (const item of list) if (!item.hits) item.paint(ctx);
      } else {
        if (adapter) adapter.backdrop(ctx,view,cam);
        else {ctx.fillStyle='#24354b';ctx.fillRect(0,0,canvas.width,canvas.height);}
        const terrain=reuse?terrainList:list.filter(it=>it.terrain);
        if(game){
          if(!reuse){
            gc.clearRect(0,0,ground.width,ground.height);gc.imageSmoothingEnabled=false;
            terrain.forEach(it=>it.paint(gc));terrainList=terrain;groundKey=key;
          }
          ctx.drawImage(ground,0,0);
          for(const it of terrain)game.surfaceFx(ctx,st,it.i,it.top,it.pos,cam,view);
        }else terrain.forEach(it=>it.paint(ctx));
        // 同高の地面は、別マスへ張り出した足や武器よりも下にある。
        // 高い前景の実際の面だけで、その背後の画像をくり抜く。
        for (const it of list) {
          if (it.terrain) continue;
          const faces=terrain.filter(f=>f.d>it.d && f.z>it.z && overlap(f.box,it.box));
          if (!faces.length) {it.paint(ctx);continue;}
          const [x,y,w,h]=it.box;
          if (mask.width<w) mask.width=w;
          if (mask.height<h) mask.height=h;
          mc.clearRect(0,0,mask.width,mask.height);mc.save();mc.translate(-x,-y);mc.imageSmoothingEnabled=false;
          it.paint(mc);mc.globalCompositeOperation='destination-out';
          faces.forEach(f=>game ? f.hits.forEach(h=>polygon(mc,h.poly,'black')) : f.paint(mc));mc.restore();
          ctx.drawImage(mask,0,0,w,h,x,y,w,h);
        }
      }
      for (const item of list) if (item.hits) hits.push(...item.hits);
      if (legacy) {
        for (let i=hits.length-1;i>=0;i--) if (hits[i].rect) hits.splice(i,1);
        for (const q of oldRects) {
          const e=view.byId[q.id]; if (e) hits.push({id:q.id,type:e.team?'unit':'object',x:e.x,y:e.y,z:e.z,rect:[q.x,q.y,q.w,q.h]});
        }
      }
      if (!legacy && !game) for (const s of sprites) {
        if (!s.e.team || !(s.e.flash || s.e.frozen)) continue;
        const [x,y,w,h]=s.box;
        mc.clearRect(0,0,mask.width,mask.height); mc.save();mc.translate(-x,-y);mc.imageSmoothingEnabled=false;
        s.image(mc);
        mc.globalCompositeOperation='source-in';mc.fillStyle=s.e.flash?'white':'#aeeafa';mc.fillRect(...s.box);mc.restore();
        ctx.globalAlpha=.63;ctx.drawImage(mask,0,0,w,h,x,y,w,h);ctx.globalAlpha=1;
      }
      for (const s of sprites) {
        const {e,pos}=s;
        if (!game && e.team && (e.id===selected || e.team==='e' || e.ko || e.flash)) {
          const bodyHeight=legacy?18:heights[e.k]*(e.team==='h'?scale:1);
          const width=Math.max(8,Math.round(14*Math.min(zoom,1)));
          const y=Math.round(pos[1]-bodyHeight*zoom)-4,x=Math.round(pos[0]-width/2);
          ctx.fillStyle='#2b3136';ctx.fillRect(x-1,y-1,width+2,4);ctx.fillStyle=e.team==='e'?'#e59482':'#a9e5c2';
          ctx.fillRect(x,y,Math.ceil(width*e.hp/e.mhp),2);
          if (e.ko || e.frozen) label(ctx,e.ko?'×':'凍',pos[0],y-2,'#f2d8bd');
        }
        if (debug) {
          if (!legacy && e.id===selected) {
            const [x,y,w,h]=s.box;
            mc.clearRect(0,0,mask.width,mask.height);mc.save();mc.translate(-x,-y);
            for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              mc.save();mc.translate(dx,dy);s.image(mc);mc.restore();
            }
            mc.globalCompositeOperation='destination-out';s.image(mc);
            mc.globalCompositeOperation='source-in';mc.fillStyle='#eb9bcc';mc.fillRect(...s.box);
            mc.restore();ctx.drawImage(mask,0,0,w,h,x,y,w,h);
          }
          ctx.strokeStyle='#b58ceb';ctx.strokeRect(...s.box);ctx.strokeStyle='#75dfd5';ctx.strokeRect(...s.rect);
          ctx.fillStyle='#ff9d5c';ctx.fillRect(Math.round(pos[0])-1,Math.round(pos[1])-1,3,3);
          polygon(ctx,face(e.x,e.y,e.z),null,'#dfc482');
        }
      }
      for (const fx of overlays) {
        const e=view.byId[fx.id], p=fx.pos || [e.x,e.y,e.z];
        const [x,y]=P(...p);label(ctx,fx.type==='reward'?'銀貨 +'+fx.n:'−'+fx.n,x,y-18*zoom-fx.p*12,'#fff0a2');
      }
      if (debug) for (const m of view.markers) {
        const [x,y]=P(...m.point);ctx.fillStyle=m.key.startsWith('handoff')?'#6feaff':'#ff6958';ctx.fillRect(x-2,y-2,4,4);
      }
      return {frameId:++frameId,stateRevision:options.revision,camera:cam,hits,sprites,drawOrder:list.map(i=>i.id)};
    }
    return {draw,ctx};
  }
  Object.assign(R,{renderer,polygon,label,spriteBox});
})(GWRender);
