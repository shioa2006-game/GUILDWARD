// 実証の決まり（c3-rules.js）を読みこんだままで、本編の規則テストを走らせる。
// 「Lab のページを開いていても、第三章の印（def.c3）のない地図は v0.10 と同じに動く」を確かめる。
// 使い方：node tools/chapter3-lab/c3_regress.js
const S = require('../../js/sim.js');
require('./c3-rules.js')(S);
console.log('拡張点：' + Object.keys(S.EXT).join(', '));
require('../rules_test.js');
