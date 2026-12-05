/* 正式便のID解決と場面別の画像所有権。シートの座標は制作倍率適用済み。 */
(function (R, pack) {
  'use strict';
  const aliases = new Map();
  for (const [id, asset] of Object.entries(pack.assets))
    for (const key of asset.ids) if (!aliases.has(key)) aliases.set(key, id);
  function resolve(e) {
    if (e.k === 'miner' && (e.id === 'm2' || e.id === 'dan')) return 'dan';
    if (e.k === 'boar') return e.furOff ? 'boarbare' : 'boar';
    if (e.k === 'rubble' && e.snow) return 'snowball';
    return aliases.get(e.k + '.' + e.sub) || aliases.get(e.k) || (pack.assets[e.k] && e.k);
  }
  const entries = new Map(), portraits = new Map(), errors = new Map();
  function image(id, name) {
    const c = pack.assets[id]?.clips[name];
    if (!c) return;
    let rec = entries.get(c.png);
    if (!rec) {
      const im = new Image();
      rec = {id, name, im, ready:false};
      entries.set(c.png, rec);
      im.src = 'assets/spritestack/gw30-v1/' + c.png;
      const start = performance.now();
      rec.promise = im.decode().then(() => {
        rec.ready = true;
        rec.ms = performance.now() - start;
      }, err => {
        const msg = id + '/' + name + ' ' + err.message;
        errors.set(c.png, msg);
        console.error(msg);
      });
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
    for (const [key, entry] of entries) if (!ids.has(entry.id)) entries.delete(key);
    portraits.clear();
    for (const id of ids) for (const name of Object.keys(pack.assets[id].clips)) image(id, name);
  }
  function portrait(kind, dir = 0) {
    const id = resolve({k:kind});
    const c = pack.assets[id]?.clips.idle;
    if (!c) return null;
    const key = id + '/' + dir;
    if (portraits.has(key)) return portraits.get(key);
    const im = image(id, 'idle');
    if (!im) return null;
    const [w,h] = c.cell;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(im, R.mod(1 + dir * 2) * w, 0, w, h, 0, 0, w, h);
    const result = {c:cv,w,h};
    portraits.set(key,result);
    return result;
  }
  function stats() {
    const loaded = [...entries.values()].filter(r => r.ready);
    return {scene, requested:entries.size, decoded:loaded.length, portraits:portraits.size,
      rgba:loaded.reduce((n,r) => n + r.im.naturalWidth*r.im.naturalHeight*4,0),
      decodeMaxMs:Math.max(0,...loaded.map(r=>r.ms)), errors:[...errors.values()]};
  }
  R.assets = {resolve, image, prepare, portrait, stats, clip:(id,name)=>pack.assets[id]?.clips[name],
    data:id=>pack.assets[id], ready:()=>Promise.all([...entries.values()].map(r=>r.promise))};
})(GWRender, GWAssets);
