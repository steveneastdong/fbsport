import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable, Writable } from 'node:stream'
import { finished } from 'node:stream/promises'
import { createGateway } from '../server/fb.js'
import { mediaFor } from '../src/fb/media.js'
import { matchPaths } from '../src/fb/routes.js'

const referer = 'https://client.example.org/watch/'
const player = 'https://player.on8on8.com/live/index.html?match=21#live'
const base = 'https://live.vivo155.com'
const url = base + '/match/hd.m3u8?signature=test'
const config = {
  FB_API_MODE:'h5', FB_H5_API_ORIGIN:'https://feed.example.org', FB_H5_TOKEN:'session-test',
}
function setup(serve, env=config, stream={have:true,m3u8HD:url,web:player}) {
  const calls = []
  const gateway = createGateway(env, async (target,options) => {
    if (target.startsWith(config.FB_H5_API_ORIGIN)) {
      assert.equal(options.headers.Referer,undefined)
      return Response.json({code:0,data:{id:21,vs:stream}})
    }
    calls.push({target,...options})
    return serve(target,options)
  })
  async function request(path, method='GET', headers={}) {
    const req = Readable.from([Buffer.from(JSON.stringify({lang:'CMN',id:21}))])
    req.url = path
    req.method = method
    req.headers = {host:'127.0.0.1:5190','x-h5-client':'fb','content-type':'application/json',
      cookie:'local',authorization:'browser',referer:'https://other.example/', ...headers}
    const chunks = []
    const res = new Writable({write(chunk,_,cb) { chunks.push(chunk); cb() }})
    res.statusCode = 200
    const returned = {}
    res.setHeader = (name,value) => { returned[name.toLowerCase()] = value }
    res.removeHeader = name => { delete returned[name.toLowerCase()] }
    await gateway(req,res,assert.fail)
    await finished(res)
    return {status:res.statusCode,headers:returned,body:Buffer.concat(chunks).toString()}
  }
  async function detail() {
    const result = await request(matchPaths.detail,'POST')
    const row = JSON.parse(result.body).records[0]
    return mediaFor(row)[0].url
  }
  return {calls,gateway,detail,request}
}

test('HTTP and WebSocket detail share stable HLS URLs, other embeds stay intact', async () => {
  const {gateway,detail,calls} = setup(assert.fail)
  const path = await detail()
  assert.match(path,/^\/media\/hls\/[\w-]{24}\.m3u8$/)
  const page = await gateway.livePage({kind:'detail',id:21,lang:'CMN'})
  assert.deepEqual(mediaFor(page.records[0]).map(s=>s.url),[path,player])
  assert.equal(calls.length,0)
  assert.equal(await setup(assert.fail,{...config,FB_H5_MEDIA_REFERER:''}).detail(),url)
})

test('only the vs.web origin reaches master, variant, URI attributes and byte-range segments', async () => {
  const {detail,request,calls} = setup(target => {
    if (target === url) return new Response('#EXTM3U\r\n#EXT-X-STREAM-INF:BANDWIDTH=10\r\nsub/level?token=test\r\n')
    if (target === base+'/match/sub/level?token=test') return new Response(
      '#EXTM3U\n#EXT-X-MAP:URI="../init.mp4"\n#EXT-X-KEY:METHOD=AES-128,URI="/key"\n#EXTINF:2,\nclip.ts?sig=a%2Bb\n')
    return new Response('sample',{status:206,headers:{'Content-Range':'bytes 0-5/8','Content-Type':'video/mp2t'}})
  },{...config,FB_H5_MEDIA_REFERER:'web'})
  const master = await request(await detail())
  assert.equal(master.headers['content-type'],'application/vnd.apple.mpegurl')
  const variant = await request(master.body.trim().split('\n').at(-1))
  assert.doesNotMatch(master.body + variant.body,/signature|token|sig=|vivo155/)
  const links = [...variant.body.matchAll(/\/media\/hls\/[\w-]+\.bin/g)].map(m=>m[0])
  assert.equal(links.length,3)
  for (const link of links) {
    const segment = await request(link,'GET',{range:'bytes=0-5'})
    assert.equal(segment.status,206)
    assert.equal(segment.headers['content-range'],'bytes 0-5/8')
    assert.equal(segment.body,'sample')
  }
  assert.deepEqual(calls.map(c=>c.target),[url,base+'/match/sub/level?token=test',base+'/match/init.mp4',base+'/key',base+'/match/sub/clip.ts?sig=a%2Bb'])
  for (const call of calls) {
    assert.deepEqual(call.headers,{Referer:'https://player.on8on8.com/','Accept-Encoding':'identity',...(call.target.includes('token=') || call.target===url ? {} : {Range:'bytes=0-5'})})
    assert.equal(call.redirect,'error')
  }
})

test('SD and HD use the player origin by default and retain their local paths on signature refresh', async () => {
  const stream = {have:true,m3u8SD:base+'/sd.m3u8',m3u8HD:url,web:player}
  const {gateway,request,calls} = setup(()=>new Response('#EXTM3U\n'),config,stream)
  const sources = async lang => mediaFor((await gateway.livePage({kind:'detail',id:21,lang})).records[0])
    .filter(s=>s.kind==='video').map(s=>s.url)
  const paths = await sources('ENG')
  assert.equal(new Set(paths).size,2)
  stream.m3u8SD += '?signature=new'
  stream.m3u8HD += '2'
  stream.web = 'https://player.on8on8.com/another?session=new'
  assert.deepEqual(await sources('VIE'),paths)
  for (const path of paths) await request(path)
  assert.deepEqual(calls.map(c=>c.target),[stream.m3u8SD,stream.m3u8HD])
  for (const call of calls) assert.equal(call.headers.Referer,'https://player.on8on8.com/')
})

test('missing or untrusted web cannot set a Referer, and an explicit HTTPS override still works', async () => {
  for (const web of [undefined,'broken','http://player.on8on8.com/','https://player.on8on8.com.other.example/','https://user@player.on8on8.com/']) {
    const {detail} = setup(assert.fail,config,{have:true,m3u8HD:url,web})
    assert.equal(await detail(),url)
  }
  const {detail,request,calls} = setup(()=>new Response('#EXTM3U\n'),{...config,FB_H5_MEDIA_REFERER:referer+'#/bet'})
  await request(await detail())
  assert.equal(calls[0].headers.Referer,referer)
})

test('media proxy refuses unregistered targets, foreign clients, unsupported methods and external child hosts', async () => {
  const {detail,calls,request} = setup(()=>new Response('#EXTM3U\n#EXTINF:3,\nhttps://other.example/clip.ts'))
  const path = await detail()
  assert.equal((await request('/media/hls/other.m3u8?url=https://other.example/')).status,404)
  assert.equal((await request(path,'POST')).status,405)
  assert.equal((await request(path,'GET',{origin:'https://other.example'})).status,403)
  assert.equal((await request(path,'GET',{'sec-fetch-site':'cross-site'})).status,403)
  assert.equal(calls.length,0)
  assert.equal((await request(path)).status,502)
  assert.equal(calls.length,1)
})

test('a media denial preserves the status without exposing the upstream body or invalidating the H5 session', async () => {
  const {detail,request} = setup(()=>new Response('private',{status:403}))
  const path = await detail()
  const response = await request(path)
  assert.equal(response.status,403)
  assert.equal(response.body,'')
  assert.equal(await detail(),path)
})
