(async function () {
  'use strict';
  const started=performance.now(), $=id=>document.getElementById(id), S=S21, R=GWRender;
  const board=$('board');
  const lib=R.library({...GW30,clips:{...GW30.clips,chest_original:GWChestOriginal,boulder_original:GWBoulderOriginal}});
  const render=R.renderer(board,lib,R.legacy), input=R.planner(S);
  const party=['riko','gard','tobi'], verbs={riko:'shoot',gard:'push',tobi:'blast'};
  const names={move:'移動',shoot:'射る',push:'押す',blast:'発破'};
  const diagnostics={samples:[],log:[],loadMs:0,ticks:0};
  let st,hero,verb,rev=0,seq=null,elapsed=0,clock=0,paused=false,frame,view,shown=null;
  let point=null,preferred=null,pinned=null,drag=null,orbit=null,k=0,tx=320,ty=192,travel=null,shakeAt=-1e9;
  let zoom=1, wheelDelta=0;
  let history=[],reach,threats=[],phaseHover=false,last=performance.now(),result='',notice='',lastUI='',pendingResult='';
  const size=()=>Number($('size').value);
  const busy=()=>seq && elapsed<seq.end;
  const actor=()=>S.unitById(st,hero);
  const name=e=>e?.team?S.info(e).name:e?({beam:'梁',chest:'宝箱'}[e.k] || S.objName(e)):'床';
  const pushOption=()=> $('dir').value===''?null:Number($('dir').value);
  function clearTarget() {preferred=pinned=point=shown=null;}
  function choose(id,action) {
    hero=id;verb=action;orbit=null;clearTarget();
    reach=S.reach(st,actor(),{max:st.mode==='combat'?actor().mv:999,ignoreUnits:st.mode!=='combat',linkCost:st.mode==='combat'?2:1});
    threats=st.mode==='combat' && !st.lost?S.intents(st):[];
    $('actions').replaceChildren();
    for(const v of ['move',verbs[id]]) {
      const b=document.createElement('button');b.textContent=names[v];b.dataset.verb=v;
      b.setAttribute('aria-pressed',v===verb);b.onclick=()=>{choose(hero,v);draw();};$('actions').append(b);
    }
    $('direction').hidden=verb!=='push';
    lastUI='';
  }
  function reset() {
    const key=$('scene').value, variant=Number($('variant').value);
    const init=GWScenes.create(key,variant);
    st=init.st;rev++;history=[];seq=null;elapsed=clock=0;paused=false;k=0;tx=320;ty=192;travel=null;shakeAt=-1e9;
    result=pendingResult=notice='';$('dir').value=init.verb==='push'?'0':'';
    $('sceneTitle').textContent=GWScenes.cases[key][0];$('hint').textContent=GWScenes.cases[key][2];
    choose(init.hero,init.verb);draw();
  }
  function scene() {
    $('variant').replaceChildren(...GWScenes.cases[$('scene').value][3].map((s,i)=>new Option(s,i)));
    reset();
  }
  function currentCam(now) {
    if (travel) {
      const p=Math.min(1,(now-travel.at)/2000), eased=p*p*(3-2*p);
      tx=travel.x+travel.dx*eased;ty=travel.y+travel.dy*eased;
      if (p===1) travel=null;
    }
    const shake=Math.max(0,1-(now-shakeAt)/1200)*3;
    return R.camera(st,k,tx+shake*Math.sin(now/31),ty+shake*Math.cos(now/23),zoom);
  }
  function setZoom(value, anchor=[board.width/2,board.height/2], hover=false) {
    const next=Math.max(.5,Math.min(2,value));
    if (next===zoom) return;
    // 直前に表示した原点（揺れ・送りを含む）から、指定した画素の投影位置を保存する。
    const cam=frame.camera, ratio=next/zoom, now=performance.now();
    const live=currentCam(now);
    tx=anchor[0]+(cam.tx-anchor[0])*ratio-(live.tx-tx);
    ty=anchor[1]+(cam.ty-anchor[1])*ratio-(live.ty-ty);
    zoom=next;travel=orbit=null;drag=null;clearTarget();
    if (hover) {
      point=anchor;
      const z=R.candidates(frame,anchor)[0]?.z ?? 0;
      orbit={world:[...R.inverse(cam,...anchor,z),z],screen:anchor};
    }
    $('zoomLevel').value=Math.round(zoom*100)+'%';
    $('zoomIn').disabled=zoom===2;$('zoomOut').disabled=zoom===.5;
    $('zoomReset').disabled=zoom===1;
    draw(now);
  }
  function turnTo(bearing) {
    const target=pinned?.target || view.byId[hero], c=currentCam(performance.now());
    if (!orbit || pinned) {
      let world=[target.x,target.y,target.z],screen=R.project(c,...world);
      if (screen[0]<24 || screen[0]>616 || screen[1]<32 || screen[1]>336) {
        screen=[320,180];world=[...R.inverse(c,...screen,0),0];
      }
      orbit={world,screen};
    }
    k=R.mod(bearing);
    const origin=R.camera(st,k,0,0,zoom),next=R.project(origin,...orbit.world);
    tx=orbit.screen[0]-next[0];ty=orbit.screen[1]-next[1];
    travel=drag=null;clearTarget();draw();
  }
  function rotate(delta) {turnTo(k+delta*($('mode').value==='B'?1:2));}
  function tour() {
    orbit=null;
    const p=R.project(R.camera(st,k,tx,ty,zoom),actor().x,actor().y,actor().z);
    travel={at:performance.now(),x:tx,y:ty,dx:320-p[0],dy:192-p[1]};
    if (Math.abs(travel.dx)+Math.abs(travel.dy)<4) travel.dx=18;
  }
  function changes(before, events) {
    const flat=events.flatMap(e=>e.k==='group'?e.evs:[e]);
    const ch=flat.find(e=>e.k==='collect'), top=flat.find(e=>e.k==='topple');
    if (ch) return '宝箱を開いた　銀貨 ＋'+ch.coins;
    if (top) return '石柱が倒れた　渡れる梁 '+top.beams.length+' 区画';
    const cap=flat.filter(e=>e.k==='caption').at(-1);
    if (cap) return cap.text;
    const dmg=flat.filter(e=>e.k==='dmg').map(e=>name(S.unitById(before,e.id))+' −'+e.n);
    return dmg.join(' / ') || (events.some(e=>e.k==='phase')?'敵の手番が終了しました':'移動しました');
  }
  function perform(action, proof) {
    const before=S.clone(st), rec={st:before,hero,verb};
    const evs=action(); history.push(rec);
    seq=R.timeline(before,st,evs,lib,size());elapsed=0;rev++;
    pendingResult=changes(before,evs);result='';notice='';
    if (proof) {
      const target=proof.target.id;
      const ref=proof.intent.ref?.u || proof.intent.ref?.o;
      const record={frameId:proof.frameId,stateRevision:proof.stateRevision,camera:proof.camera,
        point:proof.point,candidates:proof.candidates.map(c=>c.id),hero,intent:proof.intent,previewTarget:target,
        appliedTarget:ref || [proof.intent.x,proof.intent.y],damage:proof.preview.dmg,
        hitIds:seq.tracks.filter(t=>t.type==='dmg').map(t=>t.id),
        hpBefore:before.units.map(e=>[e.id,e.hp]),hpAfter:st.units.map(e=>[e.id,e.hp])};
      diagnostics.log.push(record); if (diagnostics.log.length>100) diagnostics.log.shift();
    }
    choose(hero,verb);
    const p=R.project(currentCam(performance.now()),actor().x,actor().y,actor().z);
    if (p[0]<48 || p[0]>592 || p[1]<56 || p[1]>326) tour();
    draw();
  }
  function commit(proof) {
    if (busy() || st.lost || !input.current(proof,rev,hero,verb)) return;
    if (proof.select) {choose(proof.select,'move');draw();return;}
    if (!proof.plan?.ok) return;
    perform(()=>S.apply(st,proof.plan),proof);
  }
  function undo() {
    const rec=history.pop();if (!rec) return;
    st=rec.st;rev++;seq=null;elapsed=0;pendingResult='';result='一手戻しました';notice='';
    choose(rec.hero,rec.verb);draw();
  }
  function textPreview(h) {
    if (busy()) return paused?'演出を一時停止中':'演出を再生中';
    if (st.lost) return '戦闘終了　Undo またはやり直すを選んでください';
    if (phaseHover && st.mode==='combat') {
      const hp=threats.heroes || {};
      const changes=S.heroes(st).filter(u=>hp[u.id] && u.hp!==hp[u.id].hp);
      return '敵の手番　'+(changes.map(u=>name(u)+' HP '+u.hp+' → '+hp[u.id].hp).join('　') || '予測被害なし');
    }
    if (!h) return notice || (verb==='move'?'仲間か移動先を選んでください':'対象を指して'+names[verb]+'位置を確認');
    if (h.select) {const u=S.unitById(st,h.select);return name(u)+'を操作　HP '+u.hp+' / '+u.mhp;}
    if (!h.plan?.ok) return h.why || h.plan?.why;
    const e=view.byId[h.target.id], pv=h.preview;
    let s=(e?name(e)+' ':'')+'('+h.target.x+', '+h.target.y+')　'+names[h.intent.k];
    if (h.intent.k==='push') s+=' '+['東','南','西','北'][h.intent.dir];
    if (h.plan.cost) s+='　'+h.plan.cost+'歩';
    const dmg=Object.entries(pv.dmg).map(([id,n])=>{const u=S.unitById(st,id);return name(u)+' HP '+u.hp+' → '+Math.max(0,u.hp-n);});
    const threat=threats.find(t=>t.id===h.target.id && t.target);
    if (threat) dmg.push('敵手番の狙い　'+name(S.unitById(st,threat.target))+' −'+threat.dmg);
    return [s,...dmg].join('　');
  }
  function draw(now=performance.now()) {
    if (!st) return;
    const start=performance.now();
    view=R.sample(st,seq,elapsed,clock,size(),lib);
    frame=render.draw(view,currentCam(now),{scale:size(),selected:hero,legacy:$('mode').value==='A',
      appearances:$('mode').value==='A'?undefined:{chest:$('chestShape').value,boulder:$('boulderShape').value},
      debug:$('debug').checked,revision:rev,reach:verb==='move' && st.mode==='combat' && !busy()?reach:null});
    shown=null;
    if (!busy() && !st.lost) {
      const held=drag?.proof || pinned;
      if (held && input.current(held,rev,hero,verb)) {
        const target=frame.hits.findLast(h=>h.id===held.target.id && h.type===held.target.type);
        if (target) shown={...held,target,frameId:frame.frameId,camera:frame.camera};
      }
      else if (point) shown=input.inspect(st,frame,point,hero,verb,preferred,pushOption());
      if (preferred && shown && !shown.candidates.some(c=>c.id===preferred)) preferred=null;
      R.highlight(render.ctx,frame,st,shown);
    }
    frame.displayedIntent=shown;
    const pv=textPreview(shown);
    $('nextTarget').hidden=!(shown?.candidates.length>1);
    if ($('preview').textContent!==pv) $('preview').textContent=pv;
    $('confirm').disabled=!shown?.plan?.ok;
    const stateUI=[rev,hero,verb,k,busy()?1:0,paused,history.length,st.mode,result,notice].join('|');
    if (stateUI!==lastUI) {
      lastUI=stateUI;
      $('phase').textContent=view.st.mode==='combat'?'戦闘　手番 '+view.st.turn:'探索';
      $('bearing').textContent='視点 '+(k+1)+' / 8　'+k*45+'°';
      $('result').textContent=result;$('pause').textContent=paused?'再生':'一時停止';
      $('end').disabled=!!busy() || st.mode!=='combat' || !!st.lost;
      $('undo').disabled=!history.length;$('skip').disabled=!busy();
      for(const b of $('party').children) {b.disabled=!!busy() || S.unitById(st,b.dataset.id).ko;b.setAttribute('aria-pressed',b.dataset.id===hero);}
      for(const b of $('actions').children) b.disabled=!!busy();
    }
    for (const b of $('party').children) {
      const u=view.byId[b.dataset.id];const text=u.ko?'戦闘不能':u.hp+' / '+u.mhp;
      if (b.lastChild.textContent!==text) b.lastChild.textContent=text;
    }
    if ($('inspector').open) {
      const s=frame.sprites.find(s=>s.id===(shown?.target.id || hero)) || frame.sprites.find(s=>s.id===hero);
      const fmt=n=>Number(n.toFixed(2));
      const samples=diagnostics.samples.slice(-90).map(q=>q.draw).sort((a,b)=>a-b);
      $('readout').textContent=[
        'frame '+frame.frameId+'　revision '+rev+'　k '+k+'　θ '+(-(1+k)*45)+'°',
        s?s.id+'　XYZ '+[s.e.x,s.e.y,s.e.z].map(fmt)+'　h '+s.e.heading+' → '+R.dirs[s.row]+'　'+s.e.motion+' #'+s.frame+'　'+Math.round(s.e.ms)+' ms':'',
        s?'アンカー '+s.clip.anchor+'　支持面 z '+S.surface(view.st,Math.round(s.e.x),Math.round(s.e.y)).z+'　画像セル '+s.clip.cell:'',
        view.markers.map(m=>m.key+' '+m.point.map(fmt)).join('　'),
        '候補 '+(shown?.candidates.map(c=>c.id).join(' / ')||'—')+'　確定 '+JSON.stringify(diagnostics.log.at(-1)?.appliedTarget ?? '—'),
        '描画順 '+frame.drawOrder.filter(id=>!id.startsWith('floor:')).join(' → '),
        '予告 '+JSON.stringify(shown?.intent||null)+'　立ち位置 '+(shown?.plan?.stand || '—'),
        '敵の意図 '+threats.map(t=>t.id+' → '+(t.target||'移動')+' '+(t.dmg||0)).join(' / '),
        '描画 p50 / p95 '+[.5,.95].map(p=>fmt(samples[Math.floor(samples.length*p)]||0)).join(' / ')+' ms　'+Math.round(1000/(diagnostics.samples.at(-1)?.dt||16.7))+' FPS',
        '橙＝足元　黄＝占有床　紫＝画像セル　桃＝選択者の不透明輪郭　緑＝胴体　赤＝発動　水色＝引き継ぎ'
      ].join('\n');
    }
    diagnostics.draw=performance.now()-start;
  }
  function tick(now) {
    const dt=Math.max(0,now-last);last=now;
    if (!paused) {
      const delta=dt*Number($('speed').value);clock+=delta;
      if (busy()) {
        const prev=elapsed;elapsed=Math.min(seq.end,elapsed+delta);
        if ($('sound').checked) for (const cue of seq.sounds) {
          if ((cue.at>prev || cue.at===0 && prev===0 && elapsed>0) && cue.at<=elapsed) A21.sfx(cue.key);
        }
      }
    }
    if (!busy() && pendingResult) {result=pendingResult;pendingResult='';}
    draw(now);diagnostics.samples.push({draw:diagnostics.draw,dt,id:++diagnostics.ticks});
    if(diagnostics.samples.length>600) diagnostics.samples.shift();
    requestAnimationFrame(tick);
  }
  function cycle(delta) {
    if (!shown?.candidates.length) return;
    const ids=shown.candidates.map(h=>h.id);preferred=ids[R.mod(ids.indexOf(shown.target.id)+delta,ids.length)];
    point=shown.point;pinned=null;draw();
  }
  function pointer(e) {
    const b=board.getBoundingClientRect();return [(e.clientX-b.left)*board.width/b.width,(e.clientY-b.top)*board.height/b.height];
  }
  board.addEventListener('wheel',e=>{
    if (e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?board.height:1);
    if (dy*wheelDelta<0) wheelDelta=0;
    wheelDelta+=dy;
    if (Math.abs(wheelDelta)>=32) {setZoom(zoom-.25*Math.sign(wheelDelta),pointer(e),true);wheelDelta=0;}
  },{passive:false});
  board.onpointermove=e=>{
    if (!e.isPrimary) return;
    const p=pointer(e);
    if(drag) {
      if (Math.hypot(p[0]-drag.p[0],p[1]-drag.p[1])>3) drag.pan=true;
      if (drag.pan) {tx=drag.x+p[0]-drag.p[0];ty=drag.y+p[1]-drag.p[1];travel=orbit=null;clearTarget();draw();}
    } else {point=p;pinned=null;notice='';draw();}
  };
  board.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    const p=pointer(e);
    const matching=shown && Math.hypot(shown.point[0]-p[0],shown.point[1]-p[1])<1;
    drag={p,x:tx,y:ty,proof:matching?shown:null,pan:false};board.setPointerCapture(e.pointerId);
    if (!matching) {pinned=null;point=p;preferred=null;draw();}
  };
  board.onpointerup=e=>{
    if(!e.isPrimary || !drag) return;
    const d=drag;drag=null;
    if(d.pan || busy()) return;
    if(d.proof) commit(d.proof);
    else if(shown) {pinned=shown;notice='予告を確認して実行';}
  };
  board.onpointercancel=e=>{if(e.isPrimary) drag=null;};
  board.onpointerleave=()=>{if(!drag && shown){pinned=shown;}};
  $('scene').onchange=scene;$('variant').onchange=reset;$('reset').onclick=reset;
  $('left').onclick=()=>rotate(-1);$('right').onclick=()=>rotate(1);
  $('zoomOut').onclick=()=>setZoom(zoom-.25);$('zoomIn').onclick=()=>setZoom(zoom+.25);
  $('zoomReset').onclick=()=>setZoom(1);$('zoomReset').disabled=true;
  $('home').onclick=()=>{k=0;tx=320;ty=192;travel=orbit=drag=null;shakeAt=-1e9;clearTarget();draw();};
  $('mode').onchange=()=>{
    for (const id of ['size','chestShape','boulderShape']) $(id).disabled=$('mode').value==='A';
    if ($('mode').value!=='B' && k%2) turnTo(k-1);
    else {orbit=null;clearTarget();draw();}
  };
  for (const id of ['size','chestShape','boulderShape']) $(id).onchange=()=>{clearTarget();draw();};
  $('pause').onclick=()=>{paused=!paused;draw();};
  $('step').onclick=()=>{paused=true;
    let delta=1000/60;
    if(busy()) delta=(seq.marks.find(t=>t>elapsed+.001)??seq.end)-elapsed;
    else {const s=frame.sprites.find(s=>s.id===hero);if(s){let boundary=0;const phase=R.mod(clock,s.clip.total);for(const d of s.clip.durations){boundary+=d;if(boundary>phase+.001){delta=boundary-phase;break;}}}}
    clock+=delta;if(busy()) elapsed=Math.min(seq.end,elapsed+delta);draw();};
  $('skip').onclick=()=>{if(busy()){clock+=seq.end-elapsed;elapsed=seq.end;draw();}};
  $('confirm').onclick=()=>commit(shown);$('undo').onclick=undo;
  $('sound').onchange=()=>{if($('sound').checked) A21.init();A21.setOn($('sound').checked);};
  $('dir').onchange=()=>{if(shown) point=shown.point;pinned=null;draw();};
  $('nextTarget').onclick=$('cycle').onclick=()=>cycle(1);$('follow').onclick=tour;$('shake').onclick=()=>{shakeAt=performance.now();};
  $('end').onclick=()=>{if(!busy() && st.mode==='combat' && !st.lost) perform(()=>S.endPlayerPhase(st));};
  $('end').onpointerenter=$('end').onfocus=()=>{phaseHover=true;};
  $('end').onpointerleave=$('end').onblur=()=>{phaseHover=false;};
  document.addEventListener('keydown',e=>{
    if (e.target.tagName==='SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    const key=e.key.toLowerCase(), fn={q:()=>rotate(-1),e:()=>rotate(1),home:()=>$('home').click(),
      f:()=>cycle(e.shiftKey?-1:1),z:undo,escape:()=>{clearTarget();draw();}}[key];
    if (fn){e.preventDefault();fn();}
  });
  const errors=await lib.load('../../assets/spritestack/gw30/');
  if(errors.length){$('errors').hidden=false;$('errors').textContent='画像の読み込み失敗\n'+errors.join('\n');}
  for (const id of party) {
    const b=document.createElement('button'), portrait=document.createElement('canvas');portrait.width=36;portrait.height=38;
    const c=lib.clip(id,'idle'),im=lib.images.get(c.png);
    if(im) portrait.getContext('2d').drawImage(im,7*c.cell[0],0,...c.cell,18-c.anchor[0],34-c.anchor[1],...c.cell);
    b.className='member';b.dataset.id=id;b.append(portrait,S.HERO[id].name,document.createElement('span'));
    b.onclick=()=>{choose(id,'move');
      const p=R.project(frame.camera,actor().x,actor().y,actor().z);
      if(p[0]<24 || p[0]>616 || p[1]<32 || p[1]>336) tour();
      draw();};$('party').append(b);
  }
  for (const [id,val] of Object.entries(GWScenes.cases)) $('scene').add(new Option(val[0],id));
  const initialScene=new URLSearchParams(location.search).get('scene');
  if (Object.hasOwn(GWScenes.cases,initialScene)) $('scene').value=initialScene;
  scene();diagnostics.loadMs=performance.now()-started;diagnostics.readyMs=performance.now();
  // 検証側は表示フレームを読む。ゲーム操作は通常のUIだけから行う。
  if (new URLSearchParams(location.search).has('test')) window.labProbe=()=>({st,frame,shown,view,seq,elapsed,clock,diagnostics});
  last=performance.now();requestAnimationFrame(tick);
})().catch(err=>{const box=document.getElementById('errors');box.hidden=false;box.textContent=String(err.stack||err);throw err;});
