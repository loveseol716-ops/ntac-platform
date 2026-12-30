import {strict as assert} from 'node:assert'
import {period,shift,score,total,pace} from '../web/src/runMetrics.mjs'
const today='2027-01-01',week='2026-12-28'
assert.equal(shift(week,6),'2027-01-03')
assert.equal(period(today,week,'주').end,'2027-01-03')
assert.equal(period(today,week,'월',-1).start,'2026-12-01')
assert.equal(period(today,week,'년',-1).end,'2026-12-31')
assert.equal(period('2028-02-29',week,'월').chunks.at(-1)[1],'2028-02-29')
const t=total([{day:week,meters:1000,seconds:240},{day:today,meters:4000,seconds:1260},{day:'2027-01-04',meters:1000,seconds:400}],week,shift(week,6))
assert.equal(pace(t),'5:00')
assert.equal(score(t,{runs:4,meters:5000}),50)
assert.equal(score(t,{runs:1}),100)
assert.equal(score(t,{meters:10000}),50)
assert.equal(score(t,{}),null)
assert.equal(pace({meters:0}),'—')
console.log('11 running metrics checks passed')