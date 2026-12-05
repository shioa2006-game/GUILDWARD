/* 一手の確定結果から作る、シーク可能な表示専用タイムライン。 */
(function (R) {
  'use strict';
  const xyz = e => [e.x,e.y,e.z];
  const mix = (a,b,p) => a.map((v,i)=>v+(b[i]-v)*p);
  const lengths = (a,b) => Math.hypot(b[0]-a[0], b[1]-a[1]);
  function flight(origin, target, h, marker, scale) {
    const start=R.modelPoint(origin,h,marker.handoff_model_xyz,scale);
    const dx=target[0]-origin[0], dy=target[1]-origin[1];
    // 焼込先端が着弾面に達していたら、逆走するゲーム弾を作らない。
    const passed=(start[0]-origin[0])*dx+(start[1]-origin[1])*dy >= dx*dx+dy*dy;
    return {start,passed};
  }
  function timeline(before, after, events, lib, scale = 1) {
    const tracks=[], marks=new Set([0]), roots=new Map(), sounds=[];
    const entities=[...before.units,...before.objs];
    for (const e of entities) roots.set(e.id,xyz(e));
    const kind=id=>entities.find(e=>e.id===id)?.k;
    let end=0, attack=null;
    function add(type, start, duration, data) {
      const tr={type,start,end:start+duration,...data};
      tracks.push(tr); marks.add(start); marks.add(tr.end); end=Math.max(end,tr.end);
      if (tr.clip && type!=='path') {
        let t=start;
        for (const d of tr.clip.durations) { t+=d; if (t<=tr.end) marks.add(t); }
      }
      return tr;
    }
    function schedule(ev,t) {
      const id=ev.id || ev.ref?.u || ev.ref?.o || ev.o;
      if (ev.k==='group') {
        return Math.max(t,...ev.evs.map(child=>schedule(child,t+(child.atCell||0)*145)));
      }
      if (ev.k==='walk' || ev.k==='slide' || ev.k==='fall') {
        const path=ev.path || [ev.from,ev.to];
        if (path.length<2) return t;
        const step=ev.k==='walk'?350:145, clip=lib.clip(kind(id),ev.k==='walk'?'walk':'roll');
        const dist=[0];
        for (let i=1;i<path.length;i++) dist.push(dist[i-1]+lengths(path[i-1],path[i]));
        const tr=add('path',t,(path.length-1)*step,{id,path,dist,step,walk:ev.k==='walk',roll:ev.roll,clip});
        // 1コマ送りの境界も、実際の距離駆動モーションから求める。
        if ((tr.walk || tr.roll) && clip) {
          const stride=(tr.walk?clip.suggested_forward_per_frame_model_units:2*Math.PI*clip.radius/clip.durations.length)/14;
          for (let i=1;i<dist.length;i++) {
            for (let d=(Math.floor(dist[i-1]/stride)+1)*stride;d<dist[i];d+=stride)
              marks.add(t+(i-1+(d-dist[i-1])/(dist[i]-dist[i-1]))*step);
          }
        }
        roots.set(id,path.at(-1)); return tr.end;
      }
      if (ev.k==='act' || ev.k==='eatk') {
        t=Math.max(t,attack?.end || 0);
        const origin=roots.get(id), to=ev.to || [ev.tx,ev.ty,ev.tz];
        const h=ev.dir!==undefined?R.faces[ev.dir]:R.direction(to[0]-origin[0],to[1]-origin[1]);
        const clip=lib.clip(kind(id),'attack');
        if (!clip) return t;
        const marker=clip.events[0];
        attack=add('attack',t,clip.total,{id,origin,to,h,clip,marker});
        marks.add(t+marker.time_ms);
        sounds.push({at:t+marker.time_ms,key:{arrow_release:'arrow',bomb_release:'whoosh',hammer_impact:'push',bite_impact:'grunt'}[marker.name]});
        return t+(marker.handoff_time_ms ?? marker.time_ms);
      }
      if (ev.k==='arrow' || ev.k==='bomb') {
        const to=ev.to.slice();
        if (ev.k==='arrow') to[2]+=1.3;
        const {passed,start}=flight(attack.origin,to,attack.h,attack.marker,scale);
        const duration=passed?0:Math.max(100,Math.min(330,70*lengths(start,to)));
        return add(ev.k,t,duration,{attack,to,passed}).end;
      }
      if (ev.k==='topple') {
        const clip=lib.clip('pillar','topple');
        return add('topple',t,clip.total,{id,clip,ev}).end;
      }
      if (ev.k==='collect') {
        const clip=lib.clip('chest','opening');
        sounds.push({at:t,key:'chest'});
        return add('opening',t,clip.total,{id,clip,ev}).end;
      }
      if (ev.k==='dmg' || ev.k==='boom' || ev.k==='ko') {
        sounds.push({at:t,key:ev.k==='dmg'?'hit':ev.k});
        add(ev.k,t,ev.k==='boom'?300:240,{id,ev}); return t;
      }
      if (['lost','break','sink','shatter'].includes(ev.k)) add('remove',t,0,{id});
      return t;
    }
    let cursor=0;
    for (const e of events) cursor=schedule(e,cursor);
    return {before,after,tracks,end,marks:[...marks].sort((a,b)=>a-b),sounds:sounds.sort((a,b)=>a.at-b.at)};
  }
  function sample(state, seq, time, clock, scale, lib) {
    const active=seq && time<seq.end;
    const base=active?seq.before:state;
    const units=base.units.map(e=>({...e})), objs=base.objs.map(e=>({...e}));
    const byId=Object.fromEntries([...units,...objs].map(e=>[e.id,e]));
    const view={st:{...base,units,objs},byId,fx:[],markers:[],clock};
    for (const e of [...units,...objs]) {
      e.heading=e.team?R.faces[e.face]:R.faces[e.dir]??0;
      e.motion=e.team?(e.ko || e.frozen?'idle':'breathe'):e.k==='beam'?'beam':e.open?'open':'idle';
      e.ms=clock;
    }
    if (!active) return view;
    for (const tr of seq.tracks) {
      if (time<tr.start) continue;
      const e=byId[tr.id], ms=time-tr.start, live=time<tr.end;
      switch (tr.type) {
      case 'path': {
        const path=tr.path, step=Math.min(path.length-2,Math.floor(ms/tr.step));
        const p=Math.min(1,ms/tr.step-step), a=path[step], b=path[step+1];
        [e.x,e.y,e.z]=mix(a,b,p);
        if (lengths(a,b)>0) e.heading=R.direction(b[0]-a[0],b[1]-a[1]);
        if (live && tr.clip && (tr.walk || tr.roll)) {
          const distance=tr.dist[step]+lengths(a,b)*p;
          const phase=tr.walk?14*distance/tr.clip.suggested_forward_per_frame_model_units:
            14*distance/tr.clip.radius/(2*Math.PI)*tr.clip.durations.length;
          e.motion=tr.walk?'walk':'roll'; e.frame=R.mod(Math.floor(phase),tr.clip.durations.length);
          if (tr.walk && tr.end-time<42) {
            const stance=tr.clip.contact.inclusive_stance_cyclic;
            const planted=stance.L.filter(i=>stance.R.includes(i));
            if (planted.length) e.frame=planted.reduce((a,b)=>Math.abs(a-e.frame)<=Math.abs(b-e.frame)?a:b);
          }
        }
        break;
      }
      case 'attack':
        if (live) {
          e.heading=tr.h; e.motion='attack'; e.ms=ms; delete e.frame;
          const actorScale=e.team==='h'?scale:1;
          for (const key of ['position_model_xyz','handoff_model_xyz']) if (tr.marker[key])
            view.markers.push({key,point:R.modelPoint(tr.origin,tr.h,tr.marker[key],actorScale)});
          if (ms>=tr.marker.time_ms && ms<tr.marker.time_ms+65 && !tr.marker.handoff_model_xyz)
            view.fx.push({type:'spark',pos:R.modelPoint(tr.origin,tr.h,tr.marker.position_model_xyz,actorScale),p:(ms-tr.marker.time_ms)/65});
        } else e.heading=R.faces[seq.after.units.find(u=>u.id===e.id).face];
        break;
      case 'arrow': case 'bomb':
        if (live) {
          const a=tr.attack, {start,passed}=flight(a.origin,tr.to,a.h,a.marker,scale);
          if (passed) break;
          const p=ms/(tr.end-tr.start), pos=mix(start,tr.to,p);
          if (tr.type==='bomb') pos[2]+=1.3*4*p*(1-p);
          view.fx.push({type:tr.type,pos,p,to:tr.to,from:start});
        }
        break;
      case 'dmg':
        e.hp=tr.ev.hp;
        if (live) { e.flash=true; view.fx.push({type:'damage',id:e.id,n:tr.ev.n,p:ms/240}); }
        break;
      case 'ko':
        e.ko=true; e.motion='idle'; e.alpha=e.team==='e'?Math.max(0,1-ms/240):.52;
        if (e.team==='e' && !live) e.gone=true;
        break;
      case 'remove': e.gone=true; break;
      case 'boom':
        if (live) view.fx.push({type:'boom',pos:xyz(tr.ev),p:ms/300});
        break;
      case 'opening':
        e.motion=live?'opening':tr.clip.next; e.ms=ms; e.open=true;
        if (live) view.fx.push({type:'reward',pos:xyz(e),n:tr.ev.coins,p:ms/tr.clip.total});
        break;
      case 'topple': {
        const n=tr.ev.beams.length, f=R.frameAt(tr.clip,ms);
        const beyond=n<3 && tr.clip.bounds_xyz_by_frame[f][1][1]>7+n*14+.01;
        e.heading=R.faces[tr.ev.dir]; e.motion='topple'; e.ms=ms;
        if (n===3 && f===tr.clip.durations.length-1) e.motion=tr.clip.next;
        // 短い柱は衝突後に砕ける。切り替え先をsimの梁セルに限定する。
        if (!live || beyond) {
          const contact=tr.clip.bounds_xyz_by_frame.findIndex(b=>b[1][1]>7+n*14+.01);
          const hitTime=tr.clip.durations.slice(0,contact).reduce((a,b)=>a+b,0);
          const fade=live?Math.min(1,(ms-hitTime)/140):1;
          e.gone=fade>=1;e.frame=Math.max(0,contact-1);e.alpha=1-fade;
          for (const b of tr.ev.beams) {
            const beam={...b,heading:e.heading,motion:'beam',ms:0,alpha:fade};
            objs.push(beam); byId[b.id]=beam;
          }
          if (live) view.fx.push({type:'dust',pos:R.modelPoint(xyz(e),e.heading,[0,7+n*14,6]),p:(ms-hitTime)/(tr.clip.total-hitTime)});
        }
        break;
      }
      }
    }
    return view;
  }
  Object.assign(R,{timeline,sample,flight});
})(GWRender);
