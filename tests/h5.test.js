import test from 'node:test'
import assert from 'node:assert/strict'
import { dayStart, dateKey, recordMatches } from '../src/utils/calendar.js'
import { dayCounts, leagueGroups } from '../src/utils/fixtures.js'
import { footballOutcome, homeHistory, getStatic, makeMatch, quote, resolve, statusOf, updateMatch, windowIds } from '../src/mock/engine.js'
import { getFootballRound, resolveSelection, virtualResults } from '../src/mock/virtual.js'

const now = new Date(2026, 11, 12, 18, 10).getTime()
const id = windowIds(now).find(id => getStatic(id).sportId === 1 && getStatic(id).startTime > now + 120000)
const fixture = getStatic(id)

test('local midnight and year boundary', () => {
  const last = new Date(2026, 11, 31, 23, 59).getTime()
  assert.equal(dateKey(dayStart(last, 1)), '2027-01-01')
  assert.equal(statusOf({startTime: last+30000},{status:'pre'},last),'today')
  assert.equal(statusOf({startTime: last+60000},{status:'pre'},last),'early')
  assert.equal(statusOf({}, {status:'live'}, last),'live')
})
test('filter groups disambiguate equal league names, dates are ordered', () => {
  const rows = [1,2,1].map((sportId,i) => ({sportId, league:'L', startTime: dayStart(now, i === 0 ? 2 : 1)}))
  const groups = leagueGroups(rows,[{id:1},{id:2}])
  assert.deepEqual(groups.map(g=>g.leagues[0].count), [2,1])
  assert.notEqual(groups[0].leagues[0].key, groups[1].leagues[0].key)
  assert.deepEqual(dayCounts(rows,dateKey), [['2026-12-13',2],['2026-12-14',1]])
})
test('settlement date is preferred, older records fall back to creation date', () => {
  const row = {status:'settled',createdAt:dayStart(now,-4),settledAt:dayStart(now)-1}
  const includes = period => recordMatches(row,'settled',period,true,now)
  assert.equal(includes(1),false)
  assert.equal(includes(-1),true)
  delete row.settledAt
  assert.equal(includes(-1),false)
  assert.equal(includes(7),true)
  row.createdAt = dayStart(now,-7)
  assert.equal(includes(7),false)
  assert.equal(includes(30),true)
})
test('reservations and filled orders never share a filter', () => {
  for (const status of ['reserved','reserve_expired','reserve_failed','reserve_cancelled','confirmed','settled']) {
    assert.equal(recordMatches({status},'reserve',1,true,now), status === 'reserved')
    assert.equal(recordMatches({status},'reserve',1,false,now), status.startsWith('reserve_'))
  }
})
test('football outcomes distinguish exact, inverse, handicap, combined and overflow scores', () => {
  assert.equal(footballOutcome('cs','other','score',4,4),false)
  assert.equal(footballOutcome('cs','other','score',5,2),true)
  assert.equal(footballOutcome('highcs','5-2','score',5,2),true)
  assert.equal(footballOutcome('anti','1-2','score',1,2),false)
  assert.equal(footballOutcome('anti','1-2','score',2,1),true)
  assert.equal(footballOutcome('homeExact','_','3+',3,0),true)
  assert.equal(footballOutcome('awayExact','_','2',1,3),false)
  assert.equal(footballOutcome('threeWay','-1','draw',2,1),true)
  assert.equal(footballOutcome('winBoth','_','draw/no',0,0),true)
  assert.equal(footballOutcome('winBoth','_','away/yes',1,2),true)
})
test('card count matches details and new prices match quotes and final settlement', () => {
  const m = makeMatch(id, now)
  const [h,a] = fixture.goals.reduce((r,g) => {r[g.side]++;return r}, [0,0])
  for (const k of ['cs','anti','highcs','homeExact','awayExact','threeWay','winBoth']) {
    const market = m.markets.find(mk=>mk.id===k)
    assert.ok(market)
    for (const s of market.lines.flatMap(l=>l.sels)) {
      assert.equal(quote(s.id, now).odds, s.odds)
      assert.equal(resolve(s.id,now), null)
      const [,mk,param,side] = s.id.split(':')
      assert.equal(resolve(s.id,fixture.endTime+1),footballOutcome(mk,param,side,h,a)?'win':'lose')
    }
  }
  for(const time of [now,fixture.startTime+1000,fixture.endTime-3000]) {
    updateMatch(m,time,true)
    assert.equal(m.marketCount, m.markets.length)
  }
})
test('home sample contains only settled past matches for the same team', () => {
  const history = homeHistory(id,now)
  assert.equal(history.length,10)
  assert.ok(history.every(row => row.time <= now && getStatic(row.id).home === fixture.home))
})
test('VR half time settles on the half score, historical pages exclude unfinished events', () => {
  const m = getFootballRound(3, 9951234)[0]
  const [h,a] = m.halfFinal
  const win = h > a ? 0 : h === a ? 1 : 2
  const selections = m.markets.find(mk=>mk.id==='1x21h').lines[0].sels
  selections.forEach((s,i) => {
    assert.equal(resolveSelection(s.id, m.kickoff), null)
    assert.equal(resolveSelection(s.id, m.endAt), i === win ? 'win':'lose')
  })
  for (const type of ['football','horse','dog']) {
    const events = virtualResults(type,dayStart(now),now,()=>true,23)
    assert.equal(events.length,23)
    assert.ok(events.every(m=>m.endAt>=dayStart(now) && m.endAt<=now))
  }
})

test('expanded esports schedule keeps previous league indexes and match IDs unique', () => {
  const ids = windowIds(now)
  assert.equal(new Set(ids).size, ids.length)
  const matches = ids.map(getStatic)
  assert.equal(matches.find(m => m.gi === 43).league, 'Football Specials')
  for (let game = 101; game <= 110; game++) {
    const fixture = matches.find(m => m.sportId === game)
    assert.ok(fixture)
    assert.ok(makeMatch(fixture.id, now).markets.some(m => m.id === 'ml'))
  }
})

test('traditional UI terms preserve translation keys and interpolation', async () => {
  const { traditional } = await import('../src/i18n/traditional.js')
  const source = { 'All games': '全部游戏', sections: ['联赛筛选', '近{n}场'] }
  assert.deepEqual(traditional(source), { 'All games': '全部遊戲', sections: ['聯賽篩選', '近{n}場'] })
  assert.equal(source['All games'], '全部游戏')
})

test('simulated single retains its odds format and can only be settled once', async t => {
  const { createPinia, setActivePinia } = await import('pinia')
  const { useAppStore } = await import('../src/stores/app.js')
  setActivePinia(createPinia())
  let clock = now
  t.mock.method(Date, 'now', () => clock)
  const store = useAppStore()
  t.mock.method(store, 'persist', () => {})
  t.mock.method(store, 'showToast', () => {})
  store.records = []
  store.settings.oddsFormat = 'hk'
  const selection = store.matchById(id).markets.find(m => m.id === 'winBoth').lines[0].sels[0]
  const balance = store.balance
  store.toggleSelection(id, selection.id)
  store.slip[0].stake = '10'
  assert.ok(store.placeBets('single').ok)
  assert.equal(store.placeBets('single').ok, false)
  assert.equal(store.balance, balance - 10)
  store.settings.oddsFormat = 'eu'
  clock = fixture.endTime + 1
  store.settleBets()
  const record = store.records[0]
  assert.equal(record.status, 'settled')
  assert.equal(record.oddsFormat, 'hk')
  assert.equal(record.settledAt, clock)
  assert.equal(record.result, resolve(selection.id,clock))
  store.settleBets()
  assert.equal(store.balance, Math.round((balance - 10 + record.payout)*100)/100)
})

test('cached pre-match prices agree with a full recalculation through kickoff', () => {
  const seen = new Set()
  const prices = m => m.markets.flatMap(mk => mk.lines.flatMap(line => line.sels.map(s => [s.id, s.odds, !!s.closed])))
  for (const matchId of windowIds(now)) {
    const fixture = getStatic(matchId)
    if (seen.has(fixture.sportId) || fixture.startTime < now + 90000) continue
    seen.add(fixture.sportId)
    const m = makeMatch(matchId, now)
    for (const time of [now + 3000, now + 60000, fixture.startTime + 3000]) {
      updateMatch(m, time, true)
      const fresh = makeMatch(matchId, time)
      assert.equal(m.status, fresh.status)
      assert.deepEqual(prices(m), prices(fresh))
    }
  }
  assert.ok(seen.size > 40)
})
