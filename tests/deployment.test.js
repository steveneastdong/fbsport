import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Writable } from 'node:stream'
import { createDeployment } from '../server/deployment.js'
import { matchPaths } from '../src/fb/routes.js'
import { mediaFor } from '../src/fb/media.js'

const env = {
  FB_ACCESS_PASSWORD:randomBytes(24).toString('base64url'), FB_API_MODE:'h5',
  FB_H5_TOKEN:'test-session', FB_H5_API_ORIGIN:'https://fb.example.org',
}
const client = {host:'sports.example.org',origin:'https://sports.example.org',
  'x-h5-client':'fb','content-type':'application/json'}
const params = {lang:'CMN',type:1}
const login = {password:env.FB_ACCESS_PASSWORD}
const success = data => Response.json({code:0,data})

async function request(app, url, body, cookie, headers={}) {
  const req = {method:body ? 'POST':'GET',url,body,headers:{...client,cookie,...headers}}
  const res = Object.assign(new Writable({
    write(chunk, _, callback) { this.body += chunk.toString(); callback() },
  }), {
    statusCode:200,headers:{},body:'',
    setHeader(k,v) { this.headers[k.toLowerCase()] = v },
    removeHeader(k) { delete this.headers[k.toLowerCase()] },
  })
  await app.handle(req,res)
  res.cookie = res.headers['set-cookie']?.split(';')[0]
  return res
}

test('all production routes fail closed before any upstream fetch', async () => {
  let calls = 0
  const app = createDeployment(env, () => { calls++ })
  for (const path of Object.values(matchPaths)) {
    const res = await request(app,path,params)
    assert.equal(res.statusCode, path === matchPaths.profile ? 404 : 401)
    assert.match(res.headers['cache-control'],/no-store/)
  }
  assert.equal((await request(app,'/media/hls/missing.m3u8')).statusCode,403)
  assert.equal((await request(app,'/api/gateway?route=api/v1/match/getList',params)).statusCode,401)
  assert.equal(app.authorized(client),false)
  assert.equal((await request(app,'/api/access',{password:'wrong'})).statusCode,401)
  assert.equal((await request(app,'/api/access',login,null,{origin:'https://evil.example.org'})).statusCode,403)
  assert.equal((await request(app,'/api/access',login,null,{'x-h5-client':''})).statusCode,403)
  const missing = createDeployment({...env,FB_ACCESS_PASSWORD:''},assert.fail)
  assert.equal((await request(missing,'/api/access',login)).statusCode,503)
  assert.equal(missing.authorized(client),false)
  assert.equal(calls,0)
})

test('session is host-bound, expires, and works on another instance without leaking cookies to FB', async t => {
  t.mock.timers.enable({apis:['Date'],now:Date.now()})
  const app = createDeployment(env,assert.fail)
  const session = await request(app,'/api/gateway?route=api/access',JSON.stringify(login))
  assert.equal(session.statusCode,204)
  assert.match(session.headers['set-cookie'],/^__Host-fbsport=.+; Secure; HttpOnly; SameSite=Strict; Path=\/; Max-Age=43200$/)
  const {cookie} = session
  const other = createDeployment(env, async (url,options) => {
    assert.equal(url,env.FB_H5_API_ORIGIN+'/v1/match/getList')
    assert.equal(options.headers.Authorization,env.FB_H5_TOKEN)
    assert.equal(options.headers.cookie,undefined)
    return success({total:0,records:[]})
  })
  assert.ok(other.authorized({...client,cookie}))
  assert.ok(!other.authorized({...client,cookie,host:'copy.example.org',origin:'https://copy.example.org'}))
  assert.ok(!other.authorized({...client,cookie,origin:'https://other.example.org'}))
  assert.equal((await request(other,matchPaths.list,params,cookie+'x')).statusCode,401)
  assert.equal((await request(other,matchPaths.list,params,cookie,{origin:undefined})).statusCode,403)
  assert.equal((await request(other,matchPaths.list,{...params,q:'x'.repeat(65536)},cookie)).statusCode,413)
  assert.equal((await request(other,'/api/gateway?route=api/v1/match/getList',params,cookie)).statusCode,200)
  assert.equal((await request(other,'/api/access',{logout:true},cookie)).cookie,'__Host-fbsport=')
  const rotated = createDeployment({...env,FB_ACCESS_PASSWORD:env.FB_ACCESS_PASSWORD+'new'},assert.fail)
  assert.ok(!rotated.authorized({...client,cookie}))
  t.mock.timers.tick(43200000)
  assert.ok(!other.authorized({...client,cookie}))
  assert.equal((await request(other,matchPaths.list,params,cookie)).statusCode,401)
})

test('production master, variant and segment links survive cold starts and require a valid session', async () => {
  const video = 'https://live.vivo155.com'
  const match = {id:21,vs:{have:true,web:'https://player.on8on8.com/live/index.html',m3u8HD:video+'/master.m3u8?private=1'}}
  const calls = []
  const fresh = () => createDeployment(env,async (url,options) => {
    calls.push(url)
    if (url.startsWith(env.FB_H5_API_ORIGIN)) return success(match)
    assert.equal(options.headers.Referer,'https://player.on8on8.com/')
    assert.equal(options.headers.Authorization,undefined)
    if (url.includes('master')) return new Response('#EXTM3U\nvariant.m3u8?private=2')
    if (url.includes('variant')) return new Response('#EXTM3U\nvideo.ts?private=3')
    return new Response('segment bytes')
  })
  const {cookie} = await request(fresh(),'/api/access',login)
  const details = await request(fresh(),matchPaths.detail,{lang:'CMN',id:21},cookie)
  const path = mediaFor(JSON.parse(details.body).records[0])[0].url
  const pushed = await fresh().livePage({kind:'detail',lang:'CMN',id:21})
  assert.equal(mediaFor(pushed.records[0])[0].url,path)
  assert.match(path,/^\/media\/hls\//)
  const get = url => request(fresh(),url,undefined,cookie,{origin:undefined})
  const master = await get(path)
  const variant = master.body.split('\n')[1]
  const segment = (await get(variant)).body.split('\n')[1]
  for (const url of [path,variant,segment]) {
    assert.doesNotMatch(url,/private|live\.vivo155\.com/)
    assert.equal((await request(fresh(),url)).statusCode,403)
    assert.equal((await get(url.replace('/hls/','/hls/x'))).statusCode,404)
  }
  assert.equal((await get(segment)).body,'segment bytes')
  assert.equal(calls.at(-1),video+'/video.ts?private=3')
  assert.equal(calls.length,6)
})
