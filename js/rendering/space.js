/* gw30 の座標・画像・判定。DOMやゲームの進行状態を持たない。 */
(function (root) {
  'use strict';
  const L = 16 * Math.SQRT2;
  const mod = (n, m = 8) => (n % m + m) % m;
  const faces = [2, 0, 6, 4];
  const dirs = ['S','SW','W','NW','N','NE','E','SE'];
  function camera(st, k, tx = 320, ty = 192, zoom = 1) {
    const theta = -(1 + k) * Math.PI / 4;
    return {k, tx, ty, zoom, c: Math.cos(theta), s: Math.sin(theta), cx:(st.W-1)/2, cy:(st.H-1)/2};
  }
  function project(cam, x, y, z = 0) {
    const a = x-cam.cx, b = y-cam.cy;
    return [cam.tx + cam.zoom*L*(a*cam.c+b*cam.s), cam.ty + cam.zoom*(L/2*(-a*cam.s+b*cam.c)-8*z)];
  }
  function inverse(cam, px, py, z) {
    const r = (px-cam.tx)/(cam.zoom*L), d = ((py-cam.ty)/cam.zoom+8*z)/(L/2);
    return [cam.cx+r*cam.c-d*cam.s, cam.cy+r*cam.s+d*cam.c];
  }
  function direction(dx, dy, fallback = 0) {
    return dx || dy ? mod(Math.round(Math.atan2(dx,dy)*4/Math.PI)) : fallback;
  }
  function modelPoint(origin, h, xyz, scale = 1, sourceZ = 1) {
    const a = -h*Math.PI/4, [x,y,z] = xyz;
    return [origin[0]+scale*(x*Math.cos(a)-y*Math.sin(a))/14,
      origin[1]+scale*(x*Math.sin(a)+y*Math.cos(a))/14, origin[2]+scale*sourceZ*z/8];
  }
  const imageRow = (k,h) => mod(1+k-h);
  function frameAt(clip, ms) {
    let t = clip.loop ? mod(ms, clip.total) : Math.max(0,ms);
    for (let i=0; i<clip.durations.length-1; i++) {
      if (t < clip.durations[i]) return i;
      t -= clip.durations[i];
    }
    return clip.durations.length-1;
  }
  function tile(cam, x, y, z) {
    return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([dx,dy]) =>
      project(cam,x+dx,y+dy,z).map(Math.round));
  }
  function contains(poly, px, py) {
    let inside = false;
    for (let i=0,j=poly.length-1; i<poly.length; j=i++) {
      const [x,y]=poly[i], [a,b]=poly[j];
      if ((y>py)!==(b>py) && px<(a-x)*(py-y)/(b-y)+x) inside=!inside;
    }
    return inside;
  }
  function candidates(frame, point) {
    if (!point) return [];
    const [x,y]=point, result=[], ids=new Set();
    for (let i=frame.hits.length-1;i>=0;i--) {
      const hit=frame.hits[i], b=hit.rect;
      if (ids.has(hit.id)) continue;
      if (b ? x>=b[0] && x<b[0]+b[2] && y>=b[1] && y<b[1]+b[3] : contains(hit.poly,x,y)) {
        ids.add(hit.id); result.push(hit);
      }
    }
    return result;
  }
  function library(pack) {
    const mapping = {};
    for (const [id, asset] of Object.entries(pack.manifest.assets)) {
      for (const k of asset.game_ids) mapping[k]=id;
    }
    const images = new Map();
    const clip=(kind, motion, assetId=mapping[kind])=>pack.clips[assetId]?.[motion];
    async function load(base) {
      const errors=[];
      await Promise.all(Object.entries(pack.clips).flatMap(([id, clips])=>Object.values(clips).map(async c=>{
        const im=new Image();
        im.src=base+c.png;
        try { await im.decode(); images.set(c.png,im); }
        catch (err) { errors.push(id+' / '+c.png+' — '+err.message); }
      })));
      return errors;
    }
    return {clip, images, load};
  }
  root.GWRender={camera, project, inverse, modelPoint, direction, faces, dirs, imageRow, frameAt,
    tile, contains, candidates, mod, library};
})(globalThis);
