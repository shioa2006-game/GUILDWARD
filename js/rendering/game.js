/* 本編の表示アダプター。シミュレーションの座標・イベントを表示リストへ写す。 */
(function (R, W, S) {
  'use strict';
  const A=R.assets, textures=new Map();
  // kind は現在の盤面の種別。雪玉が雪山になると rubble、折れた氷柱は iceblock に変わる。
  const smallProps=new Set(['boulder','chest','crack','icicle','anchor','target','door','lever','crystal',
    'statue','chime','icepillar','snowball','deco','wagon','torch','den','setbomb']);
  W.spriteScale=function(kind) {
    const enemy=S.ENEMY[kind];
    return (enemy && !enemy.big) || smallProps.has(kind) ? 0.85 : 1;
  };
  const library={clip:(kind,motion,id)=>A.clip(id,motion), image:A.image};
  const floors={r:'#335c80',f:'#747990',g:'#648255',d:'#9a7756',p:'#996f49',m:'#aca8b4',
    x:'#555264',i:'#a0daeb',c:'#956948',w:'#457699',k:'#585769',s:'#b09770',n:'#dce6ef'};
  // 崖の天面から取付点まで張り出す氷棚。氷の歯が落ちた後も棚は崖に残る。
  function addIceShelf(e,cam,add) {
    const [cx,cy,cz]=e.root, dx=e.x-cx, dy=e.y-cy, length=Math.hypot(dx,dy);
    const point=(along,across,depth)=>R.project(cam,
      cx+along*dx-across*dy/length, cy+along*dy+across*dx/length,
      cz+(e.z-cz)*along-depth).map(Math.round);
    const rim=[[.04,-.40],[.24,-.53],[.70,-.32],[1,-.20],[1,.21],[.65,.38],[.18,.46]];
    const top=rim.map(([u,v])=>point(u,v,0));
    const base=rim.map(([u,v])=>point(u,v,.85-.45*u));
    const xs=top.map(p=>p[0]), ys=top.concat(base).map(p=>p[1]);
    const left=Math.min(...xs)-1, upper=Math.min(...ys)-1;
    add((cx+e.x)/2,(cy+e.y)/2,(cz+e.z)/2,0,{id:e.id,
      box:[left,upper,Math.max(...xs)-left+2,Math.max(...ys)-upper+2],paint(c){
        for(let i=0;i<rim.length;i++){
          const j=(i+1)%rim.length;
          if(top[j][0]>=top[i][0])continue; // 手前を向いた縁だけ
          R.polygon(c,[top[i],top[j],base[j],base[i]],'#83b5c9','#587e95');
        }
        R.polygon(c,top,'#cce9f1','#789eaf');
        R.polygon(c,[top[0],top[1],top[2],point(.48,-.12,0)],'#eff8fa');
        R.polygon(c,[top[6],point(.42,.12,0),top[4],top[5]],'#b5dbe8');
      }});
  }
  const game={
    floor:(st,i)=>floors[st.t[i]] || floors.f,
    wall:(st,i,dx)=>st.t[i]==='i'?(dx?'#638fa9':'#82afc4'):(dx?'#525263':'#686775'),
    cliff(c,poly,zoom,seed) {
      const [a,b,,d]=poly,steps=Math.round((d[1]-a[1])/(8*zoom));
      c.save();c.lineWidth=Math.max(1,zoom*.7);
      for(let j=0;j<steps;j++){
        const dy=j*8*zoom, f=((seed+j)%2?.32:.71);
        const x=Math.round(a[0]+(b[0]-a[0])*f),y=Math.round(a[1]+(b[1]-a[1])*f+dy);
        c.strokeStyle='rgba(39,38,58,.26)';c.beginPath();c.moveTo(x,y+zoom);c.lineTo(x-zoom,y+5*zoom);c.stroke();
        if(j){c.beginPath();c.moveTo(a[0],a[1]+dy);c.lineTo(b[0],b[1]+dy);c.stroke();}
      }
      c.restore();
    },
    tile(c,st,i,poly,pos,cam,view) {
      const type=st.t[i], x=i%st.W,y=Math.floor(i/st.W);
      const key=type+'/'+(i%4)+'/'+Math.min(st.h[i],8);
      if (!textures.has(key)) textures.set(key,W.texture(i%4,1,st.h[i],type,0,0));
      const tex=textures.get(key);
      const [a,b,d]=[poly[0],poly[1],poly[3]];
      // 従来の床テクスチャの3頂点 (16,0), (32,8), (0,8).
      const xx=(b[0]-d[0])/32, xy=(b[1]-d[1])/32;
      c.save();c.transform(xx,xy,(b[0]+d[0]-2*a[0])/16,(b[1]+d[1]-2*a[1])/16,a[0]-16*xx,a[1]-16*xy);
      c.drawImage(tex,0,0);c.restore();
    },
    surfaceFx(c,st,i,poly,pos,cam,view) {
      const type=st.t[i];
      if ('wr'.includes(type)) {
        const phase=view.clock/650 + i;
        c.fillStyle=type==='r'?'#9dc8dc':'#76a4be';
        c.fillRect(Math.round(pos[0]+Math.sin(phase)*3*cam.zoom),Math.round(pos[1]),4*cam.zoom,cam.zoom);
      }
      const tint=view.tint?.[i];
      if (tint) {c.save();c.globalAlpha=tint.a;R.polygon(c,poly,tint.c);c.restore();}
    },
    spritePosition(e,clip,row,pos,scale) {
      if (!e.frozen || !S.ENEMY[e.k]?.fly || !clip.static) return pos;
      // 飛行高度は絵に含まれる。向き別の不透明画素の下端を地面の原点へ下ろす。
      const gap = clip.anchor[1] - clip.portraits[row][3];
      return [pos[0], pos[1] + gap * scale * (e.freezeLanding ?? 1)];
    },
    shadow(e){
      const data=A.data(e.asset),r=data.clips.idle.geometry?.shadow_radii_xy;
      if(r)return r;
      const w=data.dimensions?.[0];
      return w ? [Math.min(16,w*.46),Math.min(8,w*.23)] : [6,3];
    },
    rect(e,clip,[x,y],box,z,row) {
      if (e.team) {
        const idle=A.clip(e.asset,'idle'),g=idle.geometry || {},size=A.data(e.asset).dimensions;
        const w=Math.min(11,Math.max(4,g.body_half_width || (size?size[0]/2:6)))*z;
        const h=(g.body_height || size?.[2] || idle.anchor[1]*.78)*z;
        const lift=(idle.altitude?.body_center_z || 0)*z*.55;
        return [x-w,y-h-lift,2*w,h+z];
      }
      if (e.hidden || e.open || e.hit || e.done || e.rung || e.lit ||
          !['crate','block','iceblock','boulder','snowball','pillar','chest','target','anchor','crack',
          'crystal','lever','icicle','chime'].includes(e.k) &&
          !(W.hubPick && ['counter','board','shelf','anvil','desk','hearth'].includes(e.sub))) return null;
      if (e.k==='icicle') {
        if(e.motion!=='idle')return null;
        const [l,t,r,b]=clip.portraits[row], sx=box[2]/clip.cell[0], sy=box[3]/clip.cell[1];
        return [box[0]+l*sx,box[1]+t*sy,(r-l)*sx,(b-t)*sy];
      }
      const w=Math.min(10,clip.cell[0]*0.30)*z,h=Math.max(5,clip.anchor[1]-3)*z;
      return [x-w,y-h,w*2,h+z];
    },
    extra(e,view,cam,add) {
      if(e.k==='iceShelf'){addIceShelf(e,cam,add);return;}
      if(e.team || e.asset){A.missing(e.asset || e.k,e.motion);return;}
      const st=view.st,t=view.clock/1000;
      const [x,y,z]=[e.x,e.y,e.z || 0], [px,py]=R.project(cam,x,y,z);
      add(x,y,z,e.k==='plate'?-1:1,{id:e.id,box:[px-60,py-96,120,132],paint(c){
        if (e.k==='fall') {
          const p=R.project(cam,e.bx,e.by,e.bz);
          const size=cam.zoom;
          c.save();c.strokeStyle=e.frozen?'#bbeafa':'#77b1d8';c.lineWidth=9*size;
          c.beginPath();c.moveTo(px,py);c.lineTo(...p);c.stroke();
          c.strokeStyle=e.frozen?'#effbff':'#c3e0ef';c.lineWidth=2*size;
          c.setLineDash([3*size,5*size]);c.lineDashOffset=e.frozen?0:-t*18;c.stroke();c.restore();
        } else if(e.k==='plate'){
          const poly=R.tile(cam,x,y,z).map(q=>q.map((v,j)=>v*.74+[px,py][j]*.26));
          R.polygon(c,poly,e.done?'#5e7e76':'#696977',e.done?'#a8e9ca':'#b8a67e');
        } else {
          // 壁の松明は炎を取り付けた高さを支点にする。地面の物は底面から縮める。
          const [ax,ay]=e.k==='torch' ? R.project(cam,x,y,z+(e.fz||2)) : [px,py];
          const size=cam.zoom*e.spriteScale;
          c.save();c.translate(ax,ay);c.scale(size,size);c.translate(-ax,-ay);
          W.proceduralObject(c,st,e,t,e,true);c.restore();}
      }});
    },
    decorate(c,e,clip,cam,view) {
      const size=cam.zoom*e.spriteScale, t=view.clock/1000;
      const at=name=>{
        const xyz=clip.placement?.points_xyz?.[name];
        return xyz && R.project(cam,...R.modelPoint([e.x,e.y,e.z],e.heading,xyz,e.spriteScale,A.data(e.asset).gain));
      };
      const dot=(key,color,w,h)=>{const p=at(key);if (!p) return;c.fillStyle=color;
        c.fillRect(Math.round(p[0]-w*size/2),Math.round(p[1]-h*size/2),Math.max(1,w*size),Math.max(1,h*size));};
      if (e.lamps) e.lamps.forEach((flag,i)=>dot('lamp'+e.lamps.length+'_'+(i+1),
        view.st.flags[flag]?(S.HERO[view.st.runeBy?.[flag]]?.color || '#c3f6ff'):'#292835',3,3));
      if (e.sub==='banner') for(let i=1;i<=W.rankStar;i++) {
        dot('star_'+i,'#ffdd81',3,1);dot('star_'+i,'#ffdd81',1,3);
      }
      if (e.sub==='board' && W.boardGlow) dot('fresh_glow','#ffeaa0',2,2);
      if (e.sub==='hearth') dot('fire',Math.sin(t*9)>0?'#ffb956':'#ea8454',5,4+Math.sin(t*12));
      if (e.sub==='anvil' && Math.sin(t*4)>.82) dot('spark','#ffe29e',2,2);
      if (e.sub==='shelf') {
        const ids=W.trophies || [],cols=ids.length<=6?2:ids.length<=9?3:4;
        ids.forEach((id,i)=>{const p=at('slots'+cols+'_'+(i+1));if(!p)return;
          c.save();c.translate(...p);c.scale(size*.58,size*.58);W.drawTrophy(c,id,0,-2,t);c.restore();});
      }
      if (e.support && view.tint) for(const [x,y,z] of e.support) {
        const tint=view.tint[S.idx(view.st,x,y)];
        if (tint){c.save();c.globalAlpha=tint.a;R.polygon(c,R.tile(cam,x,y,z),tint.c);c.restore();}
      }
    }
  };
  function stateClip(st,e) {
    if (e.motion) return e.motion;
    if (e.team) {
      if (e.flipped) return e.k==='boar'?'dizzy':'overturned';
      if (e.k==='boar' && Number.isInteger(e.aim) && e.aim>=0) return 'aim';
      return e.ko || e.frozen || !A.clip(e.asset,'breathe') ? 'idle' : 'breathe';
    }
    switch(e.k) {
    case 'beam': return 'beam';
    case 'iceblock': return 'broken';
    case 'rubble': return e.snow?'mound':e.rh===2?'high':'idle';
    case 'crack': return e.h===3?'high':'idle';
    case 'chest': return e.open?'open':'idle';
    case 'door': return (e.open?'open':'idle')+(e.lamps?'':'3');
    case 'target': return e.hit?'hit':'idle';
    case 'crystal': return e.lit?'lit':'idle';
    case 'lever': return e.done || e.leverOn?'pulled':'idle';
    case 'chime': return e.rung?'rung':'idle';
    case 'bridge': return e.down?'lowered':'idle';
    case 'snowball': return e.sz>1?'size'+e.sz:'idle';
    case 'anchor': return 'freestanding';
    }
    switch(e.sub) {
    case 'shelf': return 'empty';
    case 'board': return W.boardNotes===3 ? 'idle' : 'notes'+W.boardNotes;
    case 'granary': return st.raid && st.raid.sacks<3?'sacks'+st.raid.sacks:'idle';
    case 'windmill': {const n=S.runeCount(st);return n>=st.obj.need?'full_turn':n?'turn':'idle';}
    default:return 'idle';
    }
  }
  // 底面以外で固定する物は、縮小で失う取付点までの距離だけ描画原点を戻す。
  function pinSocket(e,name) {
    const xyz=A.clip(e.asset,'idle').placement.points_xyz[name];
    [e.x,e.y,e.z]=R.modelPoint([e.x,e.y,e.z],e.heading,xyz,1-e.spriteScale,A.data(e.asset).gain);
  }
  function entity(st,source,d,t) {
    const e={...source,...d};
    e.asset=A.resolve(e);
    e.spriteScale=W.spriteScale(e.k);
    e.heading=e.heading ?? R.faces[e.face ?? e.dir] ?? 0;
    e.ms=e.ms ?? t*1000;
    if(e.k==='icicle' && e.motion!=='falling'){
      const shelf=D21.map(st.sec)?.iceShelves?.[e.id];
      if(shelf)e.z+=shelf.lift;
      pinSocket(e,'mount');
    }
    if(e.sub==='banner' && st.sec==='hub') { e.y-=.48;e.z+=2.5;pinSocket(e,'rod'); }
    if(e.sub==='hearth' && st.sec==='hub'){
      // 西壁の内面に暖炉の背を合わせ、炉口を広間（東）へ向ける。
      const backY=A.clip(e.asset,'idle').bounds_xyz_by_frame[0][0][1];
      e.heading=R.direction(1,0);
      e.x=source.x-.5-backY*e.spriteScale/14;
    }
    if(e.k==='anchor' && !e.motion){
      // 輪の背板を隣接する壁面に合わせる。作用する升は元のsim座標。
      const wall=S.DIRS.find(([dx,dy])=>{
        const x=e.x+dx,y=e.y+dy,i=S.idx(st,x,y);
        return S.inside(st,x,y) && st.t[i]==='x' && st.h[i]>=e.z+2;
      });
      if(wall){
        const [dx,dy]=wall;
        e.heading=R.direction(-dx,-dy);e.x+=dx/2;e.y+=dy/2;e.motion='idle';
        pinSocket(e,'mount');
      }
    }
    if(e.k==='bridge'){
      const [x,y]=e.hinge || e.cells[0], [a,b]=e.cells[0];
      e.x=(x+a)/2;e.y=(y+b)/2;e.heading=R.direction(a-x,b-y);
      if(e.down && e.motion!=='lowering')e.support=e.cells.map(([cx,cy])=>[cx,cy,e.z]);
    } else if(['crate','block','iceblock','beam','rubble'].includes(e.k)) e.support=[[e.x,e.y,e.z+(e.rh||1)]];
    e.motion=stateClip(st,e);
    return e;
  }
  W.socket=function(st,o,name,d) {
    if(!o)return null;
    const e=entity(st,o,d,0),p=A.clip(e.asset,e.motion)?.placement?.points_xyz?.[name];
    return p ? R.modelPoint([e.x,e.y,e.z],e.heading,p,e.spriteScale,A.data(e.asset).gain) : null;
  };
  let board, previousSt;
  W.baseZoom=()=>1;
  Object.assign(W,{k:0,zoom:W.baseZoom(),revision:0,unitRects:[],objRects:[]});
  W.cameraFor=(st,raw=false)=>R.camera(st,W.k,raw?0:Math.round(W.LW/2-W.cam.x),raw?0:Math.round(W.LH/2-W.cam.y),W.zoom);
  W.draw=function(ctx,view,t) {
    const st=view.st;
    W.time=t;
    if(previousSt!==st.sec){textures.clear();previousSt=st.sec;}
    A.prepare(st);
    const units=st.units.map(u=>entity(st,u,view.disp?.[u.id],t));
    const objects=st.objs.filter(o=>!o.hidden && o.id!=='counter2').map(o=>entity(st,o,view.odisp?.[o.id],t));
    const objs=objects.filter(o=>!o.hide);
    const shelves=D21.map(st.sec)?.iceShelves;
    if(shelves)for(const [id,shelf] of Object.entries(shelves)){
      const o=S.objById(st,id);
      if(!o)continue;
      const [x,y,z]=W.socket(st,o,'mount'), [cx,cy]=shelf.cliff;
      objs.push({id:id+'-shelf',k:'iceShelf',x,y,z:z+.7,root:[cx,cy,st.h[S.idx(st,cx,cy)]+.12]});
    }
    if(st.setBomb)objs.push(entity(st,{...st.setBomb,id:'setbomb',k:'setbomb'},null,t));
    for(const e of view.beams || [])objs.push(entity(st,e,null,t));
    const drawView={...view,st:{...st,units,objs},fx:view.projectiles || [],clock:t*1000};
    const cam=W.cameraFor(st);
    W.displayCamera=cam;
    board ||= R.renderer(ctx.canvas,library,{backdrop:(c,v)=>W.drawBackdrop(c,v.sec,v.clock/1000)});
    W.frame=board.draw(drawView,cam,{game,scale:1,revision:W.revision});
    W.frame.sec=st.sec;
    W.frame.projectiles=drawView.fx;
    W.frame.textureCount=textures.size;
    W.unitRects=[];W.objRects=[];
    for(const h of W.frame.hits) if(h.rect){
      const [x,y,w,height]=h.rect;
      (h.type==='unit'?W.unitRects:W.objRects).push({id:h.id,x,y,w,h:height});
    }
    if(W.hubPick) {
      const counter=W.frame.sprites.find(s=>s.id==='counter1')?.e;
      if(counter && st.objs.some(o=>o.id==='counter2')){
        const size=cam.zoom*counter.spriteScale;
        const point=R.modelPoint([counter.x,counter.y,counter.z],counter.heading,[14,0,8],counter.spriteScale);
        const [x,y]=R.project(cam,...point);
        W.objRects.push({id:'counter2',x:x-8*size,y:y-6*size,w:16*size,h:12*size});
      }
    }
  };
  W.pick=function(st,x,y) {
    if(W.frame?.sec!==st.sec)return null;
    const hits=R.candidates(W.frame,[x,y]).filter(h=>h.type==='floor');
    const h=hits.find(h=>st.t[S.idx(st,h.x,h.y)]!=='x') || hits[0];
    return h?[h.x,h.y]:null;
  };
  function ghost(c,st,o,d,t){
    const e=entity(st,o,d,t),clip=A.clip(e.asset,e.motion);
    if(!clip)return;
    const im=A.image(e.asset,e.motion);if(!im)return;
    const cam=W.frame.camera,row=R.imageRow(cam.k,e.heading),f=e.frame??R.frameAt(clip,e.ms);
    const scale=cam.zoom*e.spriteScale;
    const pos=game.spritePosition(e,clip,row,R.project(cam,e.x,e.y,e.z),scale);
    const box=R.spriteBox(pos,clip,scale),[w,h]=clip.cell;
    c.save();c.globalAlpha*=d.alpha??1;c.drawImage(im,(clip.static?row:f)*w,(clip.static?0:row)*h,w,h,
      ...box);c.restore();
  }
  W.drawUnit=(c,st,u,d,t)=>ghost(c,st,u,d,t);
  W.drawObj=(c,st,o,t,d)=>ghost(c,st,o,d||o,t);
  W.shape=(c,x,y,size,color,line)=>{
    const cam=W.frame?.camera;if(!cam)return;
    const center=R.project(cam,0,0,0);
    const poly=R.tile(cam,0,0,0).map(p=>[x+(p[0]-center[0])*size/16,y+(p[1]-center[1])*size/16]);
    R.polygon(c,poly,line?null:color,line?color:null);
  };
  W.diamond=(...args)=>W.shape(...args,false);
  W.diamondLine=(...args)=>W.shape(...args,true);
})(GWRender,R21,S21);
