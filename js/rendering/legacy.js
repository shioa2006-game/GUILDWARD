/* v0.8の可変カメラ・画像キャッシュは、この対照アダプターだけが扱う。 */
(function (R) {
  'use strict';
  const sec={bg:{sky:true,top:'#192942',mid:'#344965',bot:'#222538'}};
  let built=false, oldCache='';
  function draw(ctx,view,cam,sprites,revision,selected) {
    if (!built) {SPR21.build();built=true;}
    const st=view.st;
    const old=R21; old.rot=cam.k/2;
    const raw=old.rawProj(st,cam.cx,cam.cy,0);
    old.cam={x:raw[0]+320-cam.tx,y:raw[1]+180-cam.ty};
    const key=revision+'/'+cam.k;
    if (key!==oldCache) {old.resetCache(st);oldCache=key;}
    const disp={}, odisp={};
    for (const {e,frame} of sprites) {
      if (e.team) {
        const sd=old.sdir(S21.faceTo(0,0,Math.sin(e.heading*Math.PI/4),Math.cos(e.heading*Math.PI/4),e.face));
        disp[e.id]={...e,sd,pose:e.motion==='attack'?'act':e.motion==='walk'?(frame%2?'walk1':'walk2'):'idle',ring:e.id===selected?'#ffe394':null};
      } else odisp[e.id]=e;
    }
    old.draw(ctx,{st,sec,disp,odisp},view.clock/1000);
    return [...R21.objRects,...R21.unitRects];
  }
  function backdrop(ctx,view,cam) {
    const old=R21.cam;
    R21.cam={x:320-cam.tx,y:180-cam.ty};
    try {R21.drawBackdrop(ctx,sec,view.clock/1000);}
    finally {R21.cam=old;}
  }
  R.legacy={draw,backdrop};
})(GWRender);
