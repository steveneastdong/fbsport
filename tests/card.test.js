import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeEvent } from '../src/fb/events.js'
import { toCard, toScoreGrid } from '../src/fb/card.js'

const event = {
  id: 45, ms: 5, ss: 1, sid: 1, bt: 1800000000000, tms: 108,
  lg: { na: 'League' }, ts: [{ na: 'North' }, { na: 'South' }],
  mc: { pe: 1002 }, nsg: [{ pe: 1001, tyg: 5, sc: [1,0] }, { pe: 1002, tyg: 5, sc: [1,0] }],
}
const line = (id, op, other) => ({ id, ss: 1, op: op.map(([ty,nm,od]) => ({ ty,nm,od })), ...other })
const handicap = [[2,'+0.5/1',2.25], [1,'-0.5/1',1.64]]
const total = [[5,'小 4/4.5',1.68], [4,'大 4/4.5',2.04]]

test('home card aligns full-time prices by type even with interleaved halves and reversed selections', () => {
  const mg = [
    { mty: 1000, pe: 1002, mks: [line(1,handicap)] },
    { mty: 1007, pe: 1001, mks: [line(2,total)] },
    { mty: 1000, pe: 1001, mks: [line(3,handicap,{mbl:2}), line(4,handicap,{mbl:1})] },
    { mty: 1005, pe: 1001, mks: [line(5,[[2,'客',4], [3,'和',3], [1,'主',2]])] },
  ]
  const card = toCard(normalizeEvent({...event,mg}), '上半场 30:08')
  assert.equal(card.marketCount,108)
  assert.equal(card.halfScore,null)
  assert.deepEqual(card.score,[1,0])
  assert.deepEqual(card.markets.map(m => m.id),['hcp','ou','1x2'])
  const [hcp,ou,win] = card.markets
  assert.deepEqual(hcp.lines.map(l => l.sels[0].id),['4:1','3:1'])
  assert.deepEqual(hcp.lines[0].sels.map(s => s.display),['-0.5/1','+0.5/1'])
  assert.deepEqual(ou.lines[0].sels.map(s => s.display),['大 4/4.5','小 4/4.5'])
  assert.deepEqual(win.lines[0].sels.map(s => s.odds),[2,3,4])
})

test('unavailable prices stay locked in place and a half-time market cannot replace a full-time market', () => {
  const mg = [
    { mty: 1000, pe: 1002, mks: [line(1,handicap)] },
    { mty: 1007, pe: 1001, mks: [line(2,total.slice(0,1)), line(3,total,{ss:0})] },
  ]
  const card = toCard(normalizeEvent({...event,mg}))
  assert.deepEqual(card.markets.map(m => m.id),['ou'])
  const [main,extra] = card.markets[0].lines
  assert.equal(main.sels[0],null)
  assert.equal(main.sels[1].odds,1.68)
  assert.deepEqual(extra.sels.map(s => s.odds),[null,null])
  const suspended = toCard(normalizeEvent({...event,ss:2,mg}))
  assert.equal(suspended.locked,true)
  assert.equal(suspended.markets[0].lines[0].sels[1].odds,null)
  assert.deepEqual(toCard(normalizeEvent({...event,mg:mg.slice(0,1)})).markets,[])
})

test('basketball prices separate full-game spreads, totals, moneyline and odd/even', () => {
  const mg = [
    { mty: 3002, pe: 3002, mks: [line(1,handicap)] },
    { mty: 3002, pe: 3001, mks: [line(2,handicap,{li:'-0.75'})] },
    { mty: 3003, pe: 3001, mks: [line(3,total)] },
    { mty: 3004, pe: 3001, mks: [line(4,[[1,'主',1.3],[2,'客',3.1]])] },
    { mty: 3005, pe: 3001, mks: [line(5,[[6,'双',1.8],[7,'单',1.9]])] },
  ]
  const card = toCard(normalizeEvent({...event,sid:3,mg}))
  assert.deepEqual(card.markets.map(m => m.id),['hcp','ou','ml','oe'])
  assert.equal(card.markets[0].lines[0].sels[0].id,'2:1')
  assert.deepEqual(card.markets[3].lines[0].sels.map(s=>s.odds),[1.9,1.8])
})

test('correct score grid combines separate lines and keeps other outcomes without mistaking time intervals for scores', () => {
  const mg = [
    { mty: 1188, pe: 1001, mks: [line(10,[[1,'2:1',4]]),line(11,[[1,'1-1',3]]),line(12,[[1,'其他',7]])] },
    { mty: 1100, pe: 1001, tps:['t'], mks: [line(14,[[1,'1-15',2]])] },
  ]
  const [scores,intervals] = normalizeEvent({...event,mg}).markets
  assert.deepEqual(toScoreGrid(scores).lines[0].sels.map(s=>s.name),['2-1','1-1','其他'])
  assert.equal(toScoreGrid(intervals),null)
})
