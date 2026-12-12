import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Readable } from 'node:stream'
import { createGateway, signedPost } from '../server/fb.js'
import { carouselSlides, currencyName, firstMarkets } from '../src/fb/content.js'
import { dateAt, kickoff, markets, image, normalizeEvent, readFeed, readPage, readEventPages } from '../src/fb/events.js'

import { groupEventsByLeague, groupLeagues, merchantClock, sportsFor } from '../src/fb/board.js'

const config = { FB_MERCHANT_ID: 'unit', FB_MERCHANT_API_SECRET: 'test-only' }
const event = {
  id: 1234, sid: 3, ms: 5, ss: 1, bt: 1800000000000, lg: { na: 'League' },
  ts: [{na:'North'}, {na:'South'}],
  nsg: [{pe: 3002, tyg:5, sc:[12,9]}, {pe:3001,tyg:5,sc:[30,28]}],
  mg: [{ nm:'Winner', gid:'a', mks:[
    {id:1, ss:1, op:[{nm:'N',od:1.88},{nm:'S',od:-1}]},
    {id:2, ss:0, op:[{nm:'X',od:3}]},
    {id:3, ss:-1, op:[{nm:'Y',od:4}]},
  ] }],
}

function gatewayFetch(transport, env = config) {
  const gateway = createGateway(env, transport)
  return async (url, options) => {
    const res = {
      statusCode: 200, setHeader() {}, removeHeader() {},
      end(body) { this.body = body },
    }
    const req = Readable.from([Buffer.from(options.body ?? '')])
    req.url = url
    req.method = options.method ?? 'GET'
    req.headers = { host:'127.0.0.1:5190', ...Object.fromEntries(new Headers(options.headers)) }
    await gateway(req, res, assert.fail)
    return new Response(res.body, { status: res.statusCode })
  }
}
const ok = data => Response.json({code:0, success:true, data})
const params = { kind:'list', lang:'ZHO', type:1, sport:3 }

test('all three local match operations POST JSON without query strings or kind', async () => {
  const requests = []
  const capture = async (url, options) => {
    requests.push([url, JSON.parse(options.body)])
    assert.equal(options.method, 'POST')
    assert.deepEqual(options.headers, { 'X-H5-Client': 'fb', 'Content-Type': 'application/json' })
    return Response.json({ records: [], total: 0, more: false })
  }
  await readPage({...params,page:2},undefined,capture)
  await readPage({kind:'detail',lang:'CMN',id:1234},undefined,capture)
  await readPage({kind:'results',lang:'ENG',sport:1,start:1797048000000},undefined,capture)
  assert.deepEqual(requests, [
    ['/api/v1/match/getList', {lang:'ZHO',type:1,sport:3,page:2}],
    ['/api/v1/match/getMatchDetail', {lang:'CMN',id:1234}],
    ['/api/v1/match/matchResultPage', {lang:'ENG',sport:1,start:1797048000000}],
  ])
})

test('FB request uses sorted JSON, preserves array order and signs the actual POST body', () => {
  const req = signedPost({z:[{b:1,a:2},3],a:'CMN'}, 'unit', 'test-only', 1234567890)
  const expected = '{"a":"CMN","z":[{"a":2,"b":1},3]}'
  assert.equal(req.body, expected)
  assert.equal(req.method,'POST')
  assert.equal(req.headers.merchantId,'unit')
  assert.equal(req.headers.timestamp,'1234567890')
  assert.equal(req.headers.sign, createHash('md5').update(expected+'.unit.1234567890.test-only').digest('hex'))
})

test('browser to gateway to FB stub: filter, page, cache, normalize scores and suspended lines', async () => {
  let calls = 0
  const client = gatewayFetch(async (url,req) => {
    calls++
    assert.equal(url, 'https://sptapi.server.st-newsports.com/fb/data/api/v2/match/page')
    assert.deepEqual(JSON.parse(req.body), { current:1, size:50, sportTypes:[1,2], type:1, sportId:3, languageType:'ZHO', oddsType:1, orderBy:0 })
    return ok({ records:[event], total:51 })
  })
  const [page] = await Promise.all([readPage(params,undefined,client),readPage(params,undefined,client)])
  assert.equal(calls,1)
  assert.equal(page.more,true)
  assert.equal(page.rows[0].sportId,2)
  assert.deepEqual(page.rows[0].score,[30,28])
  assert.deepEqual(page.rows[0].markets[0].lines.flatMap(line=>line.options.map(o=>o.odds)),[1.88,null,null])
  assert.equal(normalizeEvent({...event,ss:2}).markets[0].lines[0].options[0].odds,null)
  assert.equal(normalizeEvent({...event,ms:3}),null)
  assert.equal(normalizeEvent({...event,nsg:[]}).score,undefined)
})

test('missing credentials, unknown endpoints and invalid filters never contact FB', async () => {
  let calls = 0
  const stub = () => { calls++; throw Error() }
  await assert.rejects(readPage(params,undefined,gatewayFetch(stub,{})), /credentials missing/)
  for (const change of [{kind:'user'}, {lang:'none'}, {type:999}, {page:0}, {sport:'3.3'}, {type:[1]}]) {
    await assert.rejects(readPage({...params,...change},undefined,gatewayFetch(stub)), /unavailable/)
  }
  assert.equal(calls,0)
})
test('upstream rejection is redacted and a retry can succeed', async () => {
  let count = 0
  const client = gatewayFetch(async () => count++ ? ok({records:[], total:0}) :
    Response.json({code:123, message:'private test error'}))
  await assert.rejects(readPage(params,undefined,client),e=>e.code === 123 && e.stopPolling && !e.message.includes('private'))
  assert.deepEqual((await readPage(params,undefined,client)).rows,[])
})
test('detail supports outright without teams, and optional currency',async () => {
  const client = gatewayFetch(async (_, req) => {
    const body = JSON.parse(req.body)
    assert.equal(body.currencyId,9)
    assert.deepEqual(body.matchIds,[1234])
    return ok({total:1,records:[{...event,ty:1,ms:4,ts:[],nm:'Championship',mg:[]}]})
  },{...config,FB_CURRENCY_ID:'9'})
  const page = await readPage({kind:'detail',lang:'CMN',id:1234},undefined,client)
  assert.equal(page.rows[0].home,'Championship')
})
test('results join completed fixtures to scores, skipping cancelled and upcoming fixtures', async () => {
  const start = Date.now() - 86400000
  const client = gatewayFetch(async (url,req) => {
    const body = JSON.parse(req.body)
    if (url.endsWith('/match/list')) {
      assert.deepEqual(body,{sportIds:[3],beginTime:start,endTime:start+86399999})
      return ok([{id:2,matchStatus:4},{id:1234,matchStatus:0},{id:4,matchStatus:3}])
    }
    assert.ok(url.endsWith('/matchWithScores/page'))
    assert.deepEqual(body.ids,[1234])
    return ok({records:[{...event,ms:0}]})
  })
  const {rows} = await readPage({kind:'results',lang:'ENG',sport:3,start},undefined,client)
  assert.equal(rows[0].status,'finished')
  assert.equal(rows[0].markets.length,0)
})

test('FB date picker and kickoff labels share the same UTC-4 day boundary', () => {
  const midnight = Date.parse('2027-01-01T04:00:00Z')
  assert.equal(dateAt(midnight - 1), '2026-12-31')
  assert.equal(kickoff(midnight - 1), '12-31 23:59')
  assert.equal(dateAt(midnight), '2027-01-01')
  assert.equal(kickoff(midnight), '01-01 00:00')
})

const h5 = {
  FB_API_MODE: 'h5',
  FB_H5_API_ORIGIN: 'https://app.server.st-newsports.com',
  FB_H5_TOKEN: 'offline-fixture',
}

const post = {
  method:'POST', headers:{'X-H5-Client':'fb','Content-Type':'application/json; charset=utf-8'},
  body:JSON.stringify({lang:'CMN',type:1}),
}

test('gateway rejects GET, non-JSON, malformed and oversized bodies before forwarding', async () => {
  let calls = 0
  const client = gatewayFetch(() => { calls++ }, h5)
  const path = '/api/v1/match/getList?lang=CMN&type=1'
  assert.equal((await client(path, {headers:post.headers})).status,405)
  assert.equal((await client(path, {...post, headers:{'X-H5-Client':'fb'}})).status,415)
  for (const body of ['', '{', '[]', 'null', '{}']) {
    assert.equal((await client(path, {...post,body})).status,400)
  }
  assert.equal((await client(path, {...post,body:' '.repeat(65537)})).status,413)
  assert.equal(calls,0)
})

test('only exact allowlisted paths reach FB and query parameters cannot override the route', async () => {
  const calls = []
  const client = gatewayFetch(async url => {
    calls.push(url)
    return ok({records:[],total:0})
  }, h5)
  const prefix = '/api/v1/match/'
  for (const path of ['unknown', 'getList/extra', 'getListBackup']) {
    const res = await client(prefix + path,post)
    assert.equal(res.status,404)
  }
  const list = await client(prefix + 'getList?kind=detail&id=1234',post)
  assert.equal(list.status,200)
  assert.deepEqual(calls,[h5.FB_H5_API_ORIGIN + '/v1/match/getList'])
})

test('H5 session works without a merchant key and can read lists, details and results', async () => {
  const calls = []
  const client = gatewayFetch(async (url, options) => {
    const body = JSON.parse(options.body)
    calls.push(url)
    assert.equal(options.headers.Authorization, h5.FB_H5_TOKEN)
    assert.equal(options.headers.sign, undefined)
    assert.equal(options.headers.merchantId, undefined)
    assert.equal(options.redirect, 'error')
    assert.equal(options.method, 'POST')
    assert.equal(body.languageType, 'ZHO')
    if (url.endsWith('/getMatchDetail')) {
      assert.deepEqual(body, { matchId:1234, languageType:'ZHO', oddsType:1 })
      return ok(event)
    }
    if (url.endsWith('/matchResultPage')) {
      assert.equal(body.matchType,2)
      assert.equal(body.endTime - body.beginTime,86399999)
      return ok({records:[{...event,ms:0}],total:1})
    }
    assert.equal(body.type,1)
    assert.equal(body.orderBy,1)
    assert.equal(body.sportId,3)
    assert.equal(body.isPC,undefined)
    return ok({records:[event],total:1})
  },h5)
  for (const query of [params,{kind:'detail',id:1234},{kind:'results',sport:3,start:Date.now()-86400000}]) {
    const result = await readPage({...query,lang:'ZHO'}, undefined, client)
    assert.equal(result.rows[0].id,1234)
    assert.ok(!JSON.stringify(result).includes(h5.FB_H5_TOKEN))
  }
  assert.deepEqual(calls, ['getList','getMatchDetail','matchResultPage'].map(path=>h5.FB_H5_API_ORIGIN+'/v1/match/'+path))
})

test('H5 refuses missing credentials and invalid service addresses without a network call', async () => {
  let calls = 0
  for (const config of [{FB_H5_TOKEN:''}, {FB_H5_API_ORIGIN:'http://localhost'}, ...['https://app.example.org/path','https://user@app.example.org','https://127.0.0.1','https://app.example.org?to=other','https://app.example.org:8888'].map(FB_H5_API_ORIGIN => ({FB_H5_API_ORIGIN}))]) {
    const client = gatewayFetch(()=>{ calls++ },{...h5,...config})
    await assert.rejects(readPage(params,undefined,client),e=>e.stopPolling && e.message === 'H5 session missing')
  }
  assert.equal(calls,0)
})

test('H5 stops polling and drops previously cached data after a session rejection', async () => {
  for (const reject of [()=>new Response('',{status:401}),()=>Response.json({code:3}),()=>Response.json({code:5004})]) {
    let calls = 0
    const client = gatewayFetch(()=>++calls === 1 ? ok({records:[event],total:1}) : reject(), h5)
    await readPage(params,undefined,client)
    for (const page of [2,1,3]) {
      await assert.rejects(readPage({...params,page},undefined,client),e=>e.stopPolling && e.message === 'H5 session rejected')
    }
    assert.equal(calls,2)
  }
})

test('H5 uses only the configured HTTPS origin and paginates an unpaged outright response', async () => {
  let calls = 0
  const client = gatewayFetch(async (url, options) => {
    calls++
    assert.equal(url,'https://api.partner.example/v1/match/getList')
    assert.equal(JSON.parse(options.body).current, 1)
    assert.equal(options.redirect,'error')
    const records = Array.from({length:157}, (_,i)=>({...event,id:i+1,ty:1,ts:[],mg:[],ms:4}))
    return ok({records, total:157, current:1, size:157, pageTotal:1})
  },{...h5,FB_H5_API_ORIGIN:'https://api.partner.example/'})
  const ids = []
  for (let page=1;page<=4;page++) {
    const response = await readPage({kind:'list',lang:'CMN',type:7,page,origin:'https://other.example'},undefined,client)
    assert.equal(response.more,page<4)
    assert.equal(response.rows.length,page===4 ? 7 : 50)
    ids.push(...response.rows.map(m=>m.id))
  }
  assert.equal(calls,1)
  assert.equal(new Set(ids).size,157)
})

test('H5 still honors upstream pagination when the outright list is paged', async () => {
  const client = gatewayFetch(async (_, options) => {
    const page = JSON.parse(options.body).current
    return ok({records:[{...event, id:page}],total:51,size:50,current:page,pageTotal:2})
  },h5)
  const response = await readPage({kind:'list',lang:'ENG',type:7,page:2},undefined,client)
  assert.equal(response.rows[0].id,2)
  assert.equal(response.more,false)
})

test('H5 results skip pages with no finished events, resume at the next page and deduplicate', async () => {
  const pages = []
  const client = gatewayFetch(async (_,req) => {
    const {current} = JSON.parse(req.body)
    pages.push(current)
    const records = [[event,{...event,ms:4}], [{...event, ms:0}], [{...event,ms:0}], [{...event,ms:0,id:1235}]]
    return ok({records:records[current-1], total:160})
  },h5)
  const params = {kind:'results',lang:'CMN',sport:1,start:Date.now()-86400000}
  const signal = new AbortController().signal
  const first = await readEventPages(params,signal,1,false,[],client)
  assert.equal(first.page,2)
  assert.equal(first.rows.length,1)
  const next = await readEventPages(params,signal,first.page,true,first.rows,client)
  assert.deepEqual(next.rows.map(m=>m.id),[1234,1235])
  assert.equal(next.more,false)
  assert.deepEqual(pages,[1,2,3,4])
})

test('H5 esports outright without opposing teams and HTTPS provider badges', () => {
  const m = normalizeEvent({...event,ty:5,ts:[],nm:'League final',lg:{na:'League',lurl:'https://s.312977.com/league.png'}})
  assert.equal(m.outright,true)
  assert.equal(m.home,'League final')
  assert.equal(m.leagueLogo,'https://s.312977.com/league.png')
  assert.equal(normalizeEvent({...event,lg:{na:'League',lurl:'https://example.org/image.png'}}).leagueLogo,'')
})

test('merchant config exposes only the supported sports, status and timezone', async () => {
  const client = gatewayFetch(async (url, options) => {
    assert.equal(url,h5.FB_H5_API_ORIGIN + '/v1/merchant/detail')
    assert.deepEqual(JSON.parse(options.body), {languageType:'CMN'})
    return ok({st:1,tmz:'Etc/GMT-7',sss:[3,1,181,1020,null],oss:[1],private:'hidden'})
  },h5)
  const info = await readFeed({kind:'merchant',lang:'CMN'},undefined,client)
  assert.deepEqual(info, {h5:true,disabled:false,timezone:'Etc/GMT-7',sports:[3,1,181,1020],outrights:[1]})
  const catalog = [{id:1},{id:2},{id:3}]
  assert.deepEqual(sportsFor(catalog,info,'1').map(s=>s.sid),info.sports)
  assert.deepEqual(sportsFor(catalog,info,'7').map(s=>s.sid),[1])
  const midnight = Date.parse('2026-12-12T17:00:00Z')
  const clock = merchantClock(info.timezone)
  assert.equal(clock(midnight-1).date,'12-12')
  assert.deepEqual(clock(midnight),{date:'12-13',time:'00:00',zone:'UTC+7'})
  assert.deepEqual(await readFeed({kind:'merchant',lang:'CMN'},undefined,gatewayFetch(assert.fail)),{h5:false})
})

test('stats include full tab and sport totals, zero counts and clickable hot league IDs', async () => {
  const client = gatewayFetch(async (url, req) => {
    assert.ok(url.endsWith('/v1/match/statistical'))
    assert.deepEqual(JSON.parse(req.body),{languageType:'ENG',sportTypes:[2],typeForLeagueStat:2,allLeague:false})
    return ok({tc:250,sl:[{ty:2,tc:126,ssl:[{sid:164,c:126},{sid:165,c:0}]}],
      hls:[{id:555,na:'Cup',sid:164,mt:70}]})
  },h5)
  assert.deepEqual(await readFeed({kind:'stats',type:2,esports:1,lang:'ENG'},undefined,client),{
    total:250,tabs:[{type:2,count:126,sports:{164:126,165:0}}],hot:[{id:555,name:'Cup',sid:164,count:70}],
  })
})

test('sparse early dates and league IDs reach both league lookup and paginated list filters', async () => {
  const start = (Math.floor(Date.now()/86400000)+80)*86400000 + 17*3600000
  const client = gatewayFetch(async (url, req) => {
    const body = JSON.parse(req.body)
    if (url.endsWith('/matchCount')) {
      assert.deepEqual(body,{sportId:1,days:30})
      return ok({dl:[{bt:start,c:628}]})
    }
    assert.equal(body.sportId,1)
    assert.equal(body.type,4)
    assert.equal(body.beginTime,start)
    assert.equal(body.endTime,start+86399999)
    if (url.endsWith('/getOnSaleLeagues')) {
      return ok([{sid:1,id:123,na:'Cup',mt:500},{sid:1,id:234,na:'Cup',mt:128}])
    }
    assert.ok(url.endsWith('/getList'))
    assert.deepEqual(body.leagueIds,[234])
    assert.equal(body.current,2)
    return ok({total:128,records:[event]})
  },h5)
  const scope = {lang:'CMN',sport:1,type:4}
  const {days} = await readFeed({...scope,kind:'days'},undefined,client)
  assert.deepEqual(days,[{start,count:628}])
  const {leagues} = await readFeed({...scope,kind:'leagues',day:start},undefined,client)
  const groups = groupLeagues(leagues,[{sid:1,name:'Soccer'}])
  assert.deepEqual(groups[0].leagues.map(l=>l.key),[123,234])
  const page = await readPage({...scope,kind:'list',day:start,page:2,leagueIds:[234]},undefined,client)
  assert.equal(page.total,128)
  assert.equal(page.more,true)
})

test('all-sports early calendar reads seven daily totals without assuming a particular sport is active', async () => {
  const client = gatewayFetch(async (url, req) => {
    if (url.endsWith('/merchant/detail')) return ok({tmz:'Etc/GMT-7'})
    assert.ok(url.endsWith('/getList'))
    const body = JSON.parse(req.body)
    assert.deepEqual(body.sportTypes,[1,2])
    assert.equal(body.sportId,undefined)
    assert.equal(body.size,1)
    assert.equal(body.beginTime % 86400000,17*3600000)
    return ok({total:1912})
  },h5)
  const {days} = await readFeed({kind:'days',lang:'CMN'},undefined,client)
  assert.equal(days.length,7)
  assert.equal(days[6].start-days[0].start,6*86400000)
  assert.equal(days[0].count,1912)
})

test('global search ignores local filters and pages a single response, parlay uses type 2', async () => {
  let searches = 0
  const client = gatewayFetch(async (url,req) => {
    const body = JSON.parse(req.body)
    if (url.endsWith('/queryMatchByRecommend')) {
      searches++
      assert.deepEqual(body,{languageType:'ZHO',recommend:'Cup',oddsType:1,orderBy:0})
      return ok(Array.from({length:53},(_,i)=>({...event,id:i+1})))
    }
    assert.equal(body.type,2)
    return ok({total:1,records:[event]})
  },h5)
  const search = {...params,kind:'search',keyword:' Cup ',leagueIds:[555]}
  assert.equal((await readPage(search,undefined,client)).more,true)
  const page = await readPage({...search,page:2},undefined,client)
  assert.deepEqual(page.rows.map(r=>r.id),[51,52,53])
  assert.equal(searches,1)
  assert.equal((await readPage({...params,type:2},undefined,client)).rows.length,1)
})

test('invalid search, dates, league identifiers and unknown merchant routes do not reach FB', async () => {
  let calls = 0
  const client = gatewayFetch(()=>{calls++},h5)
  for (const change of [{kind:'search',keyword:'  '},{kind:'search',keyword:'a'.repeat(81)},
    {day:Date.now()},{type:4,day:1},{orderBy:9},{leagueIds:[]},{leagueIds:[null]},{leagueIds:[{}]},{kind:'days',sport:0}]) {
    await assert.rejects(readFeed({...params,...change},undefined,client),/unavailable/)
  }
  assert.equal((await client('/api/v1/merchant/other',post)).status,404)
  assert.equal(calls,0)
})

test('league order groups interleaved and paged events once without merging namesakes', async () => {
  const fixture = (id,leagueId,sid=3) => ({...event,id,sid,lg:{id:leagueId,na:'Cup'}})
  const client = gatewayFetch(async (url,req) => {
    const {current,orderBy} = JSON.parse(req.body)
    assert.ok(url.endsWith('/getList'))
    assert.equal(orderBy,1)
    return ok({total:54,records:current === 1
      ? [fixture(1,99),fixture(2,10),fixture(3,99)]
      : [fixture(3,99),fixture(4,99),fixture(5,99,1),fixture(6),fixture(7)]})
  },h5)
  const page = await readEventPages({...params,orderBy:1},new AbortController().signal,1,true,[],client)
  const sections = groupEventsByLeague(page.rows)
  assert.deepEqual(sections.map(s=>s.events.map(m=>m.id)), [[1,3,4],[2],[5],[6,7]])
  assert.deepEqual(groupEventsByLeague(page.rows.filter(m=>m.id===4))[0].events.map(m=>m.id),[4])
})

test('H5 recommendations and banner fallback only expose usable matches and trusted images', async () => {
  const client = gatewayFetch(async (url,req) => {
    const body = JSON.parse(req.body)
    assert.equal(req.method, 'POST')
    if (url.endsWith('/getBannerMatchList')) {
      assert.deepEqual(body,{languageType:'CMN',platform:2})
      return ok([{mid:1234,tms:event.ts,img:{src:'https://outside.example/icon',lk:'https://outside.example'}}])
    }
    assert.ok(url.endsWith('/recommendMatchList'))
    assert.deepEqual(body,{languageType:'CMN',size:20,random:false,oddsType:1})
    return ok([{...event,vd:{private:true}}, {...event,id:5,ms:0}])
  },h5)
  const {banners} = await readFeed({kind:'banners',lang:'CMN'},undefined,client)
  const rec = await readFeed({kind:'recommendations',lang:'CMN'},undefined,client)
  assert.equal(rec.records[0].vd,undefined)
  assert.equal(rec.more,false)
  assert.equal(carouselSlides(banners,rec.records)[0].image,'')
  assert.equal(carouselSlides(banners,rec.records)[0].title,'North  vs  South')
  assert.deepEqual(carouselSlides([],rec.records).map(s=>s.id),[1234])
  assert.deepEqual(carouselSlides([],[]),[])
  assert.equal((await readPage({kind:'recommendations',lang:'CMN'},undefined,client)).rows.length,1)
})

test('headlines and paged notices use sport and language filters and plain text', async () => {
  const row = {id:'88',ti:'News',co:'First<br/><b>Second</b>',pt:1800000000000}
  const client = gatewayFetch(async (url,req) => {
    const body = JSON.parse(req.body)
    assert.deepEqual(body.sportTypes,[1,2])
    assert.equal(body.languageType,'ENG')
    if (url.endsWith('/bulletin/listTop')) return ok([row])
    assert.ok(url.endsWith('/bulletin/listPage'))
    assert.equal(body.size,15)
    return ok({current:body.current,size:15,total:16,records:[row]})
  },h5)
  const top = await readFeed({kind:'headlines',lang:'ENG'},undefined,client)
  assert.equal(top.notices[0].body,'First\nSecond')
  for (const page of [1,2]) {
    const response = await readFeed({kind:'notices',page,lang:'ENG'},undefined,client)
    assert.equal(response.more,page===1)
    assert.deepEqual(response.notices,top.notices)
  }
})

test('balance only returns currency and exact amount, with no cache or account data', async () => {
  let calls = 0
  const client = gatewayFetch(async (url,req) => {
    assert.ok(url.endsWith('/v1/user/base'))
    assert.deepEqual(JSON.parse(req.body),{languageType:'ENG'})
    return ok({uid:'private',currencyId:2,cbs:[{cid:1,bl:'20'},{cid:2,bl:++calls+'.0010'}]})
  },h5)
  for (const amount of ['1.0010','2.0010']) {
    const value = await readFeed({kind:'balance',lang:'ENG',uid:'other'},undefined,client)
    assert.deepEqual(value,{currencyId:2,amount})
    assert.equal(currencyName(value.currencyId),'USD')
  }
  assert.equal(currencyName(200),'USDT')
  assert.equal(currencyName(1000),'#1000')
  const invalid = gatewayFetch(async()=>ok({currencyId:2,bl:null}),h5)
  await assert.rejects(readFeed({kind:'balance',lang:'ENG'},undefined,invalid),/unavailable/)
})

test('theme and static dictionaries use their exact paths, without forwarding arbitrary markup',async () => {
  const client = gatewayFetch(async (url,req) => {
    assert.equal(req.headers.Authorization,h5.FB_H5_TOKEN)
    if (url.endsWith('/v1/sport/theme')) return ok({ac:'url(untrusted)',hurl:'javascript:bad'})
    assert.equal(url,h5.FB_H5_API_ORIGIN+'/language/static/list')
    return ok([{libraryType:1,id:1,text:'足球'},{libraryType:7,id:1007,text:'大小'},
      {libraryType:10,id:1002,text:'上半场'},{libraryType:4,id:1,text:'ignored'}])
  },h5)
  const theme = await readFeed({kind:'theme',lang:'CMN'},undefined,client)
  assert.equal(theme.accent,'')
  assert.equal(image(theme.background),'')
  assert.deepEqual(await readFeed({kind:'dictionary',lang:'CMN'},undefined,client),
    {sports:{1:'足球'},markets:{1007:'大小'},periods:{1002:'上半场'}})
})

test('tagged markets respect suspended events and tips only request the current match', async () => {
  const client = gatewayFetch(async (url,req) => {
    const body = JSON.parse(req.body)
    if (url.endsWith('/listMarketGroup')) {
      assert.deepEqual(body,{languageType:'CMN',matchId:1234,tag:'cs',oddsType:1})
      return ok(event.mg)
    }
    assert.ok(url.endsWith('/match/tips'))
    assert.deepEqual(body,{languageType:'CMN',matchIds:[1234],onlyOneMarket:false,oddsType:1})
    return ok([{mid:1234,ops:[{nm:'Market',op:{na:'Team'},desc:'Sample <span>15</span>'}]}])
  },h5)
  const query = {lang:'CMN',id:1234}
  const response = await readFeed({...query,kind:'markets',tag:'cs'},undefined,client)
  assert.equal(markets({mg:response.groups,ss:2})[0].lines[0].options[0].odds,null)
  const detail = normalizeEvent({...event,mg:[{...event.mg[0],tps:['h','p']}]},'detail')
  assert.deepEqual(detail.tags,['h','p'])
  assert.deepEqual(detail.markets[0].tags,detail.tags)
  assert.deepEqual((await readFeed({...query,kind:'tips'},undefined,client)).tips,
    [{id:1234,name:'Market',selection:'Team',reason:'Sample 15'}])
  const football = {sid:1,markets:[{type:1000,period:1002},...[1000,1005,1007].map(type=>({type,period:1001}))]}
  assert.deepEqual(firstMarkets(football).map(g=>g.type),[1000,1007,1005])
})

test('invalid tags and ids, unlisted user paths and merchant signing mode cannot query H5 content',async () => {
  let calls = 0
  const stub = ()=>{ calls++ }
  const client = gatewayFetch(stub,h5)
  for (const tag of ['__proto__','bad',null,['cs']]) {
    await assert.rejects(readFeed({kind:'markets',id:12,tag,lang:'CMN'},undefined,client),/unavailable/)
  }
  assert.equal((await client('/api/v1/user/other',post)).status,404)
  await assert.rejects(readFeed({kind:'tips',id:-1,lang:'CMN'},undefined,client),/unavailable/)
  await assert.rejects(readFeed({kind:'balance',lang:'CMN'},undefined,gatewayFetch(stub)),/unavailable/)
  assert.equal(calls,0)
})
