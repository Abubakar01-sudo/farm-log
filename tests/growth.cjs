const assert=require('node:assert/strict'),fs=require('node:fs');
const growth=new Function(fs.readFileSync(__dirname+'/../growth.js','utf8')+';return Growth')();
const batch={status:'active',live:100,initial:100,placement_g:40,placed:'2026-11-17',
  last_log:'2026-12-15',logged:28,weights:[['2026-12-15',1800],['2026-12-08',1310]],
  market_target_g:2500,market_day:'2026-12-23',feed:352,sold_kg:0,fcr_limit:1.8};
const check=(values={},now='2026-12-15')=>growth.analyze({...batch,...values},now);
const a=check();
assert.equal(a.fcr,2);assert.equal(a.eta,'2026-12-25');assert.equal(a.weight,2360);
assert(a.alerts.some(m=>m.includes('2 day'))&&a.alerts.some(m=>m.includes('FCR')));
assert.equal(check({logged:27}).fcr,undefined);
assert.equal(check({first_log:batch.placed}).fcr,undefined);
assert.equal(check({fcr_limit:2}).alerts.length,1);
assert.equal(check({unweighed:1}).fcr,undefined);
assert.equal(check({market_day:null,market_target_g:null}).weight,2290);
assert.equal(check({market_target_g:1800}).eta,batch.last_log);
assert.equal(check({market_target_g:4500}).eta,undefined);
assert.equal(check({market_day:'2027-01-15'}).weight,2290);
assert.equal(check({weights:[]}).weight,undefined);
assert.equal(check({weights:batch.weights.slice(0,1)}).eta,undefined);
assert.equal(check({last_sale:'2026-12-10'}).weight,undefined);
assert.equal(check({last_sale:'2026-12-16'}).eta,undefined);
assert.equal(check({weights:[['2026-12-15',1200],['2026-12-08',1310]]}).weight,undefined);
assert.equal(check({},'2026-12-23').weight,undefined);
assert.equal(check({live:0}).rows.length,0);
assert.equal(check({status:'closed'}).alerts.length,0);
assert(growth.matches('What is my broiler FCR?'));assert(!growth.matches('What did I spend on layers?'));
console.log('PASS growth, feed warnings, dates, partial sales, stale/missing data and AI routing');
