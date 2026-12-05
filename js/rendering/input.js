/* プランと予告の所有者は表示フレーム。クリック時の再投影は禁止。 */
(function (R) {
  'use strict';
  function directions(cam, xyz, delta, dirs) {
    const [x,y,z]=xyz, origin=R.project(cam,x,y,z);
    return dirs.map(([dx,dy],dir)=>{
      const tip=R.project(cam,x+dx,y+dy,z), vx=tip[0]-origin[0],vy=tip[1]-origin[1];
      return {dir,tip,score:(vx*delta[0]+vy*delta[1])/Math.hypot(vx,vy)};
    }).sort((a,b)=>b.score-a.score || a.dir-b.dir);
  }
  function planner(S) {
    let cache=new Map(), version=-1;
    function plan(st,rev,hero,intent) {
      if (version!==rev) {cache.clear(); version=rev;}
      const key=JSON.stringify([hero,intent]);
      if (!cache.has(key)) {
        const p=S.plan(st,hero,intent);
        cache.set(key,{plan:p,preview:p.ok?S.preview(st,p):null});
      }
      return cache.get(key);
    }
    function inspect(st,frame,point,hero,verb,preferred,dirOverride) {
      const list=R.candidates(frame,point);
      const body=list.filter(h=>h.type!=='floor'), floor=list.filter(h=>h.type==='floor');
      const candidates=[...body,...floor];
      if (!candidates.length) return null;
      const target=candidates.find(h=>h.id===preferred) || candidates[0];
      const {x,y,id}=target;
      const item=S.unitById(st,id)||S.objById(st,id);
      const base={frameId:frame.frameId,stateRevision:frame.stateRevision,camera:frame.camera,hero,verb,point:[...point],target,candidates};
      if (item?.team==='h' && id!==hero && verb!=='blast') return {...base,select:id};
      let intent={k:'move',x,y};
      if (verb==='shoot' && item?.team==='e') intent={k:'shoot',ref:{u:id}};
      else if (verb==='blast') intent={k:'blast',x,y};
      else if (verb==='push' && item && item.id!==hero) {
        const ref=item.team?{u:id}:{o:id}, cam=frame.camera;
        const origin=R.project(cam,x,y,target.z);
        const center=target.rect ? [origin[0],target.rect[1]+target.rect[3]/2] : origin;
        const delta=point.map((v,i)=>v-center[i]);
        const choices=directions(cam,[x,y,target.z],delta,S.DIRS).map(choice=>{
          const result=plan(st,frame.stateRevision,hero,{k:'push',ref,dir:choice.dir});
          return {...choice,ok:result.plan.ok};
        });
        const legal=choices.filter(c=>c.ok);
        const dir=dirOverride ?? legal[0]?.dir ?? 0;
        intent={k:'push',ref,dir}; base.directions=choices;
      } else if (verb!=='move') return {...base,why:'この行動の対象を選んでください'};
      return {...base,intent,...plan(st,frame.stateRevision,hero,intent)};
    }
    function current(shown,rev,hero,verb) {
      return shown && shown.stateRevision===rev && shown.hero===hero && shown.verb===verb;
    }
    return {inspect,current};
  }
  function highlight(c, frame, st, h) {
    if (!h) return;
    const cam=frame.camera, t=h.target, sf=S21.surface(st,t.x,t.y);
    const z=sf.void?t.z:sf.z;
    R.polygon(c,R.tile(cam,t.x,t.y,z),'rgba(253,220,143,.19)','#ffde99');
    if (t.rect) {
      const [x,y,w,height]=t.rect;
      c.strokeStyle='#ffdc8f';c.lineWidth=1;
      for (const [sx,sy,dx,dy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+height,1,-1],[x+w,y+height,-1,-1]]) {
        c.beginPath();c.moveTo(sx+3*dx,sy);c.lineTo(sx,sy);c.lineTo(sx,sy+3*dy);c.stroke();
      }
    }
    if (h.plan?.ok) {
      c.strokeStyle='#ffeeaf';c.lineWidth=1.4;c.setLineDash([2,2]);c.beginPath();
      for (const [i,step] of h.plan.path.entries()) {
        const x=step%st.W,y=Math.floor(step/st.W), p=R.project(cam,x,y,S21.surface(st,x,y).z);
        if (i) c.lineTo(...p);else c.moveTo(...p);
      }
      c.stroke();c.setLineDash([]);
      if (h.intent.k==='shoot' || h.intent.k==='blast') {
        const [x,y]=h.plan.stand;
        const a=R.project(cam,x,y,S21.surface(st,x,y).z+1.5), b=R.project(cam,t.x,t.y,t.z+1);
        c.strokeStyle=h.intent.k==='shoot'?'#f6dea7':'#f4ab83';c.setLineDash([3,3]);
        c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();c.setLineDash([]);
      }
      for (const pos of Object.values(h.preview.moves)) if (S21.inside(st,pos[0],pos[1]))
        R.polygon(c,R.tile(cam,...pos),null,'#ffa888');
      const beam=h.preview.evs.find(e=>e.k==='topple');
      if (beam) for(const b of beam.beams) R.polygon(c,R.tile(cam,b.x,b.y,b.z+1),null,'#a2eded');
    }
    if (h.directions) for (const d of h.directions) {
      const o=R.project(cam,t.x,t.y,t.z+1),p=R.project(cam,t.x+S21.DIRS[d.dir][0],t.y+S21.DIRS[d.dir][1],t.z+1);
      const a=Math.atan2(p[1]-o[1],p[0]-o[0]);c.save();c.translate(...p);c.rotate(a);
      R.polygon(c,[[3,0],[-4,-3],[-4,3]],d.dir===h.intent.dir?'#ffda7b':d.ok?'#a6c8c1':'#536268');c.restore();
    }
  }
  Object.assign(R,{planner,highlight,directions});
})(GWRender);
