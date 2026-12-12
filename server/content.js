import { matchPaths } from '../src/fb/routes.js'

const text = value => typeof value === 'string' ? value.trim() : ''
const plain = value => text(value).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g,' ').trim()
const number = value => Number.isSafeInteger(value) && value >= 0 ? value : null
function list(data) {
  if (data == null) return []
  if (!Array.isArray(data)) throw new Error('Invalid list')
  return data.filter(Boolean)
}

function notices(data) {
  return list(data).map(item => ({
    id: String(item.id), title: plain(item.ti), body: plain(item.co), published: number(item.pt),
  })).filter(item => item.title || item.body)
}

function dictionary(data, type) {
  return Object.fromEntries(list(data).filter(row =>
    row.libraryType === type && number(row.id) !== null && text(row.text)
  ).map(row => [row.id, text(row.text)]))
}

// Keep fields such as account identifiers, redirect URLs and video sources off the homepage.
export function publicContent(path, data) {
  switch (path) {
    case matchPaths.balance: {
      const currencyId = number(data?.currencyId)
      const amount = data?.bl ?? list(data?.cbs).find(row => row.cid === currencyId)?.bl
      if (!currencyId || !['string','number'].includes(typeof amount) || !/^-?\d+(\.\d+)?$/.test(String(amount))) throw new Error('Invalid balance')
      return { amount:String(amount), currencyId }
    }
    case matchPaths.theme:
      return { accent: /^#[a-f0-9]{6}$/i.test(data?.ac) ? data.ac : '', background:text(data?.hurl) }
    case matchPaths.dictionary:
      return { sports:dictionary(data,1), markets:dictionary(data,7), periods:dictionary(data,10) }
    case matchPaths.banners:
      return { banners:list(data).map(b => ({
        id:number(b.mid), image:text(b.img?.src), description:text(b.desc), league:text(b.lnm),
        name:text(b.mnm), start:number(b.bt), teams:list(b.tms).map(t => text(t.na)).filter(Boolean),
      })) }
    case matchPaths.headlines:
      return { notices:notices(data) }
    case matchPaths.notices: {
      const rows = notices(data?.records)
      const more = data?.totalType || !Number.isInteger(data?.total)
        ? rows.length === 15 : data.current * data.size < data.total
      return { notices:rows, more }
    }
    case matchPaths.recommendations: {
      const records = list(data).slice(0,20).map(({id,sid,bt,lg,ts,ms,ss,ty,nm,nsg,mc,mg,tps}) =>
        ({id,sid,bt,lg,ts,ms,ss,ty,nm,nsg,mc,mg,tps}))
      return { records, total:records.length, more:false }
    }
    case matchPaths.markets:
      return { groups:list(data) }
    case matchPaths.tips:
      return { tips:list(data).flatMap(row => list(row.ops).map(item => ({
        id:number(row.mid), name:text(item.nm), selection:text(item.op?.na) || text(item.op?.nm),
        reason:plain(item.desc),
      }))) }
  }
}
