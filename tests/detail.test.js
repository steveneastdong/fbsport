import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeEvent } from '../src/fb/events.js'
import { detailMarket, detailTabs, leagueMatches } from '../src/fb/detail.js'

const fixture = {
  id: 10, sid: 1, ms: 5, ss: 1, bt: 1800000000000,
  lg: { id: 123, na: 'League' }, ts: [{na:'North'}, {na:'South'}],
}
const detail = fields => normalizeEvent({...fixture,...fields},'detail')
const line = (id, options, extra) => ({
  id, ss:1, op:options.map(([ty,nm,od]) => ({ty,nm,od})), ...extra,
})

test('one group can appear in multiple categories without losing its period or stable key', () => {
  const m = detail({ mg:[
    { gid:'main', mty:1000, pe:1001, tps:['p','h'], nm:'让球',
      mks:[line(1,[[2,'+0/0.5',1.96],[1,'-0/0.5',1.85]],{li:'-0.25'})] },
    { gid:'half', mty:1000, pe:1002, tps:['p','f','h'], nm:'让球-上半场',
      mks:[line(2,[[1,'-1',2],[2,'+1',1.76]])] },
  ] })
  const tabs = detailTabs(m,true)
  assert.deepEqual(tabs.map(t=>t.key),['all','hot','hcpou','half','tips'])
  assert.deepEqual(m.markets.filter(g=>g.tags.includes(tabs[3].tag)).map(g=>g.id),['half'])
  assert.deepEqual(m.markets.map(g=>detailMarket(m,g).id),['main','half'])
  const market = detailMarket(m,m.markets[0])
  assert.deepEqual(market.headings,['North','South'])
  assert.deepEqual(market.lines[0].sels.map(s=>[s.display,s.odds]),[['-0/0.5',1.85],['+0/0.5',1.96]])
  assert.equal(market.lines[0].caption,'')
})

test('three-way prices align with headings even when missing a draw, suspension locks every selection', () => {
  const mg = [{mty:1005, pe:1001, mks:[line(1,[[2,'客',3.9],[1,'主',1.7]])]}]
  const m = detail({mg})
  const win = detailMarket(m,m.markets[0],{markets:{1005:'Winner'}})
  assert.equal(win.name,'Winner')
  assert.deepEqual(win.headings,['North','Draw','South'])
  assert.deepEqual(win.lines[0].sels.map(s=>s.odds),[1.7,null,3.9])
  const suspended = detail({mg,ss:2})
  assert.ok(detailMarket(suspended,suspended.markets[0]).lines[0].sels.every(s=>s.odds===null))
})

test('score grids, player props and multi-option groups retain all their labels', () => {
  const m = detail({mg:[
    { mty:1192, tps:['cs'], mks:[line(1,[[388,'2:0',1.3]]),line(2,[[388,'2-1',1.5]])] },
    { mty:1076, tps:['pa'], mks:[line(3,[[8,'Player A',3]]),line(4,[[8,'Player B',4]])] },
    { mty:1102, tps:['s'], mks:[line(5,Array.from({length:9},(_,i)=>[311+i,String(i),2+i]))] },
  ]})
  const [score,players,goals] = m.markets.map(g=>detailMarket(m,g))
  assert.equal(score.group,'cs')
  assert.deepEqual(score.lines[0].sels.map(s=>s.name),['2-0','2-1'])
  assert.deepEqual(players.lines.map(l=>l.sels[0].display),['Player A','Player B'])
  assert.equal(goals.cols,3)
  assert.equal(goals.lines[0].sels.length,9)
})

test('basketball periods exclude the half aggregate and set sports show sets won separately', () => {
  const stats = (pe,sc,tyg=5) => ({pe,sc,tyg})
  const basketball = detail({sid:3, tps:['h'], nsg:[
    stats(3001,[29,32]), stats(3003,[29,32]), stats(3005,[13,22]), stats(3006,[16,10]),
  ]})
  assert.equal(detailTabs(basketball,true).find(t=>t.key==='hcpou').label,'Point Handicap & O/U')
  assert.deepEqual(basketball.periods,[{label:'Q1',score:[13,22]},{label:'Q2',score:[16,10]}])
  const tennis = detail({sid:5,nsg:[stats(5001,[1,0]),stats(5001,[8,3],5556),stats(5002,[6,3],5556),stats(5003,[2,0],5556)]})
  assert.deepEqual(tennis.score,[1,0])
  assert.deepEqual(tennis.periods.map(p=>p.score),[[6,3],[2,0]])
  assert.deepEqual(detail({nsg:[stats(1002,[2,0]),stats(1007,[1,0])]}).periods,[{label:'1st Half',score:[2,0]}])
})

test('league menu replaces a cached match with the live one and excludes namesakes, other sports and outrights', () => {
  const m = detail({})
  const list = [ {...m,id:11,startTime:1}, {...m,score:[0,0]}, {...m,id:12,sid:3},
    {...m,id:13,leagueId:456}, {...m,id:14,outright:true}, {...m,id:15,status:'finished'} ]
  const siblings = leagueMatches(m,list)
  assert.deepEqual(siblings.map(r=>r.id),[11,10])
  assert.equal(siblings[1],m)
  assert.deepEqual(leagueMatches({...m,outright:true},list),[])
})

test('merchant and outright views omit H5-only tabs, and unknown tag names are not exposed', () => {
  const m = detail({tps:['c','unknown','constructor']})
  assert.deepEqual(detailTabs(m,false).map(t=>t.key),['all'])
  assert.deepEqual(detailTabs(m,true).map(t=>t.key),['all','corners','tips'])
  assert.deepEqual(detailTabs({...m,outright:true},true).map(t=>t.key),['all'])
})
