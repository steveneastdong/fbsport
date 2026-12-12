const day = 86400000
const text = value => typeof value === 'string' ? value.trim() : ''
const amount = value => typeof value === 'number' || typeof value === 'string'
  ? (/^-?\d+(\.\d+)?$/.test(String(value)) ? String(value) : null) : null

export async function orderHistory(params, current, request, invalid) {
  const { settled, days = 7, countOnly = false } = params
  if (typeof settled !== 'boolean' || typeof countOnly !== 'boolean' ||
    ![1,7,30].includes(days) || (countOnly && settled)) invalid()
  const size = countOnly ? 1 : 15
  const endTime = Date.now()
  const data = await request({
    languageType:params.lang, current, size, isSettled:settled,
    ...(settled && { timeType:2, startTime:endTime - days * day + 1, endTime }),
  })
  if (!Number.isSafeInteger(data?.total) || data.total < 0 || !Array.isArray(data.records)) throw Error('Invalid orders')
  const approximate = [1,2].includes(data.totalType)
  if (countOnly) return { total:data.total, approximate }
  const orders = data.records.map(row => ({
    id:String(row.id), currencyId:row.cid, status:row.st, created:row.cte, settled:row.stm,
    stake:amount(row.sat), net:amount(row.uwl), reason:text(row.rjs),
    selections:(row.ops || []).map(op => ({
      title:text(op.mn) || (op.te || []).map(t=>text(t.na)).join(' vs '),
      league:text(op.ln), market:text(op.mgn), selection:text(op.onm) || text(op.on), odds:amount(op.od),
    })),
  }))
  return {orders, total:data.total, approximate, more:approximate ? orders.length === size : current * size < data.total}
}
