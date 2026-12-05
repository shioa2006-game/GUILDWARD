/* 正式便のID解決と場面別の画像所有権。シートの座標は制作倍率適用済み。 */
(function (R, pack) {
  'use strict';
  const aliases = new Map();
  for (const [id, asset] of Object.entries(pack.assets))
    for (const key of asset.ids) if (!aliases.has(key)) aliases.set(key, id);
  function resolve(e) {
    if (e.k === 'miner') return e.id==='m2' || e.id==='dan' ? 'dan' : 'miner';
    if (e.k === 'boar') return e.furOff ? 'boarbare' : 'boar';
    if (e.k === 'rubble' && e.snow) return 'snowball';
    return aliases.get(e.k + '.' + e.sub) || aliases.get(e.k) || (pack.assets[e.k] && e.k);
  }
  const entries = new Map(), portraits = new Map(), errors = new Map();
  const pending=[];
  let decoding=0;
  function pump(){
    while(decoding<6 && pending.length){
      const {rec,path,finish}=pending.shift();
      if(entries.get(path)!==rec){finish();continue;}
      decoding++;
      const start=performance.now();
      rec.im.src='assets/spritestack/gw30-v1/'+path;
      let timer;
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('読み込みがタイムアウトしました')),15000);});
      Promise.race([rec.im.decode(),timeout]).then(()=>{
        if (entries.get(path)!==rec) return;
        rec.ready=true;rec.ms=performance.now()-start;
        errors.delete(path);
      }).catch(err=>{
        if (entries.get(path)!==rec) return;
        rec.im.removeAttribute('src');
        const msg=rec.id+'/'+rec.name+' '+err.message;
        errors.set(path,msg);console.error(msg);
      }).finally(()=>{clearTimeout(timer);decoding--;rec.finished=true;finish();pump();});
    }
  }
  function image(id, name) {
    const c = pack.assets[id]?.clips[name];
    if (!c) return;
    let rec = entries.get(c.png);
    if (!rec) {
      const im = new Image();
      rec = {id, name, im, ready:false};
      entries.set(c.png, rec);
      rec.promise=new Promise(finish=>pending.push({rec,path:c.png,finish}));
      pump();
    }
    return rec.ready ? rec.im : null;
  }
  let scene;
  function prepare(st, force=false) {
    if (!force && scene === st.sec) return;
    scene = st.sec;
    const ids = new Set([...st.units, ...st.objs, ...(st.hidden || []),
      ...(st.waves || []).flatMap(w => w.units)].map(resolve).filter(Boolean));
    if (ids.has('boar')) ids.add('boarbare');
    if (ids.has('cracked_rock')) ids.add('rock_rubble');
    if (ids.has('sena') || ids.has('hanging_icicle') || ids.has('icegolem')) ids.add('ice_pillar');
    for (const [key, entry] of entries) if (!ids.has(entry.id) || entry.finished && !entry.ready) { entries.delete(key); errors.delete(key); }
    portraits.clear();
    for (const id of ids) for (const name of Object.keys(pack.assets[id].clips)) image(id, name);
  }
  function failed() {
    return [...entries.values()].find(r=>r.finished && !r.ready);
  }
  function portrait(kind, dir) {
    const id = resolve({k:kind});
    const c = pack.assets[id]?.clips.idle;
    if (!c) return null;
    // 会話の立ち絵は正面（S）。向き指定のある画像は従来の4方向に対応する。
    const row = dir === undefined ? 0 : R.mod(1 + dir * 2);
    const key = id + '/' + row;
    if (portraits.has(key)) return portraits.get(key);
    const im = image(id, 'idle');
    if (!im) return null;
    const [w,h] = c.cell;
    const cv = document.createElement('canvas');
    const [l,t,r,b]=c.portraits[row];
    cv.width=r-l;cv.height=b-t;
    cv.getContext('2d').drawImage(im,row*w+l,t,cv.width,cv.height,0,0,cv.width,cv.height);
    // 透明余白を切った後も、元の足元アンカーを基準に人物を配置できるようにする。
    const result = {c:cv, w:cv.width, h:cv.height, footX:c.anchor[0]-l, footY:c.anchor[1]-t};
    portraits.set(key,result);
    return result;
  }
  function missing(id,name){
    const key=id+'/'+name;
    if(!errors.has(key)){errors.set(key,key+' の正式クリップがありません');console.error(errors.get(key));}
  }
  function stats() {
    const loaded = [...entries.values()].filter(r => r.ready);
    return {scene, requested:entries.size, decoded:loaded.length, portraits:portraits.size,
      rgba:loaded.reduce((n,r) => n + r.im.naturalWidth*r.im.naturalHeight*4,0),
      decodeMaxMs:Math.max(0,...loaded.map(r=>r.ms)), errors:[...errors.values()]};
  }
  R.assets = {resolve, image, prepare, portrait, stats, missing, failed, loading:()=>pending.length+decoding,
    error:()=>errors.size?[...errors.values()][0]:null, clip:(id,name)=>pack.assets[id]?.clips[name],
    data:id=>pack.assets[id], ready:()=>Promise.all([...entries.values()].map(r=>r.promise))};
})(GWRender, GWAssets);
