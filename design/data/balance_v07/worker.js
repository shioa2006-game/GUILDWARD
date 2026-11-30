// GUILDWARD 戦闘バランス研究：一つのモデルを読んで、送られてきた仕事（依頼・編成・装備・方針）を順に通す（balance_check.js が子プロセスとして動かす）
'use strict';
const L = require('./lib.js');
const { MODELS } = require('./balance_models.js');
const modelId = process.argv[2];
const model = MODELS[modelId];
if (!model) { console.error('モデルがない：' + modelId); process.exit(2); }
L.load(model);
process.on('message', (job) => {
  if (job === 'bye') process.exit(0);
  const t0 = Date.now();
  let r;
  try { r = L.runMission(job.id, job.pk, job.o || {}); }
  catch (e) { r = { model: modelId, id: job.id, pk: job.pk, g: (job.o || {}).g, policy: (job.o || {}).policy, tag: (job.o || {}).tag || '', ok: false, why: 'error:' + e.message, error: (e.stack || '').split('\n').slice(0, 4).join(' | ') }; }
  r.ms = Date.now() - t0;
  r.job = job.n;
  process.send(r);
});
process.send({ ready: true });
