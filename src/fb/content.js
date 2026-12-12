import { image, normalizeEvent } from './events.js'

// Provider currency IDs are independent of language and merchant timezone.
const fiat = 'CNY USD EUR GBP HKD TWD MYR SGD THB VND KRW JPY PHP IDR INR AUD MMK COP TZS NGN ZMW BRL MXN RUB EGP PEN BOB PKR BDT UGX ETB ZAR HNL CDF TRY IRR GHS KES ILS CLP KZT KGS TJS TMT UZS LAK BND CAD NZD'.split(' ')
const other = 'PLN ARS KHR NIO ZWL IMP LKR XOF NPR PGK SAR AED KWD QAR XAF BYN MNT'.split(' ')
const crypto = ['USDT','BTC','ETH','LTC','DOGE','BCH']
export function currencyName(id) {
  return fiat[id-1] || other[id-59] || crypto[id-200] || '#' + id
}

export function carouselSlides(banners, records) {
  const featured = (banners || []).map(b => ({
    ...b, image:image(b.image), title:b.teams.join('  vs  ') || b.name || b.description,
  })).filter(b => b.image || b.title)
  if (featured.length) return featured
  return (records || []).map(row => normalizeEvent(row)).filter(Boolean).map(m => ({
    id:m.id, title:[m.home,m.away].filter(Boolean).join('  vs  '), league:m.league,
    image:'', start:m.startTime, recommended:true,
  }))
}

export function firstMarkets(event) {
  // A football list often interleaves full-time and first-half lines.
  const groups = event.markets
  if (event.sid !== 1) return groups.slice(0,1)
  const full = [1000,1007,1005].map(type => groups.find(g => g.type === type && g.period === 1001)).filter(Boolean)
  return full
}
