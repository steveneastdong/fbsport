# FB 只读接口接入

已接入 [FB APP 与 H5 客户端接口](https://doc.newsportspro.com/apidoc_app.html)，保留 [FB 数据服务 API](https://doc.newsportspro.com/apidoc_data.html)。[参考站](https://ns-client.st-newsports.com/#/bet) 是网页入口。公开文档要求客户端每次请求带授权会话，未列出免认证的游客查询方式。

## 本机启动

1. 将 `.env.fb.example` 复制为 `.env.fb.local`，已有文件可直接编辑。选用下面一种模式即可。所有凭据均保留在本地服务端，切勿加 `VITE_` 前缀或提交到版本库。
   - **H5 客户端**　设置 `FB_API_MODE=h5`。由已有授权的商户测试后端调用 `/fb/data/api/v2/token/get`，将同一次响应的 `data.serverInfo.apiServerAddress` 和 `data.token` 分别填到 `FB_H5_API_ORIGIN`、`FB_H5_TOKEN`。无需在本机配置商户密钥。服务地址使用授权后端返回的 HTTPS 源地址，不包含接口路径、账号、查询参数或片段。代理仅向服务端配置的域名发送 Token，不接受浏览器指定的上游地址，禁止重定向。超过两小时未请求会导致会话失效。收到授权失败时，停止轮询并清除缓存，需要更新授权会话、重启代理并刷新页面。
   - **商户数据服务**　设置 `FB_API_MODE=data`，填写 FB 测试环境的 `FB_MERCHANT_ID` 和 `FB_MERCHANT_API_SECRET`。多币种商户还需填写数字 `FB_CURRENCY_ID`。未指定模式时兼容原有商户配置。
2. 运行 `npm run dev:fb`，刷新配置时重启该进程。默认访问 [本机 H5](http://127.0.0.1:5190/#/bet)。页面顶部显示只读标识。
3. 核对滚球、今日、早盘、冠军、电竞筛选、单场详情及赛果。对照商户测试后台核验同一赛事 ID 的主客顺序、开赛时间、比分、玩法名称和锁盘状态。测试环境无赛事时可以切换球种或日期。
4. 运行 `npm test` 验证离线合约样例。运行 `npm run build:fb` 后用 `npm run preview:fb` 验证构建产物。单独托管 `dist-fb` 静态文件无法提供签名代理。

`npm run dev` 保留原模拟版功能和原有浏览器存储。接口版仅保存语言、主题、赔率显示格式和关注的赛事编号。两种模式使用独立入口，接口版不会加载模拟订单、余额或行情。

## H5 数据范围

| 入口 | 本地 POST 路径 | FB H5 POST 路径 | 查询范围 |
| --- | --- | --- | --- |
| 首页与电竞 | `/api/v1/match/getList` | `/v1/match/getList` | 滚球、今日、早盘、冠军、球种、语言和分页。冠军接口整批返回时由代理每页分发 50 场 |
| 单场 | `/api/v1/match/getMatchDetail` | `/v1/match/getMatchDetail` | 按赛事 ID 获取比分和玩法组，详情只显示该场数据 |
| 赛果 | `/api/v1/match/matchResultPage` | `/v1/match/matchResultPage` | 按球种和 UTC−4 开赛日查询普通赛事，仅展示完场记录。若首屏全是未完场赛事，自动继续查询，单次最多连续跳过 7 页 |

浏览器以 POST 访问同源代理，携带 `X-H5-Client: fb` 和 `Content-Type: application/json` 请求头。所有参数放在 JSON 请求体中，最大 4096 字节。GET 请求返回 405。

滚球首屏请求示例

```http
POST /api/v1/match/getList HTTP/1.1
Host: 127.0.0.1:5190
X-H5-Client: fb
Content-Type: application/json

{"lang":"CMN","type":1,"page":1}
```

详情传 `lang` 和 `id`，赛果传 `lang`、`sport`、`start` 和 `page`。服务端按[路径清单](../src/fb/routes.js)匹配，只转发上述三种查询。H5 模式会去掉 `/api` 前缀，将字段映射为 FB 所需的 JSON，在服务端加入授权头后通过 POST 转发。搜索、关注、联赛与早盘日期筛选作用于已加载的页面。

## 商户数据服务范围

| 页面 | FB 数据接口 | 行为 |
| --- | --- | --- |
| 列表 | `/fb/data/api/v2/match/page` | 按滚球、今日、早盘或冠军分组请求，球种及电竞可筛选。每页最多 50 场，搜索、关注、联赛和早盘日期仅过滤已加载记录 |
| 详情 | `/fb/data/api/v2/match/page` | 按赛事编号读取 FB 返回的盘口组及选项，仅显示开放赔率，暂停时显示锁。无赔率时保留赛事信息 |
| 赛果 | `/fb/data/api/v2/match/list` 与 `/fb/data/api/v2/matchWithScores/page` | 先按球种和开赛日期取已完场普通赛事，再按编号分批取比分。支持今天及前 30 天。日历和开赛时间统一使用 UTC−4 |

[本机代理](../server/fb.js) 只允许本机页面发出限定的查询，H5 模式使用配置的会话服务地址，商户模式使用 FB 测试主机。会话鉴权、签名、请求超时和上游错误处理都在服务端完成。相同请求合并并缓存 10 秒。列表与详情默认每 15 秒轮询，加载超过 5 页后延长间隔。页面更新时间为浏览器收到数据的本地时间，比赛计时为最近一份快照。没有接入推送服务。

## 联调状态

签名、分页、错误处理、赛果合并和移动端渲染已使用本地构造样例验证。已用授权 H5 会话验证列表、详情和赛果。商户签名模式仅完成离线测试。若页面显示未配置，请核对所选模式的配置项。若显示上游错误码，请对照服务方文档核验环境、权限、商户参数和系统时间。

本地调试代理不具备生产用户鉴权。单机调试使用一个测试会话。正式部署需将鉴权逻辑放到受保护的后端，隔离不同用户的会话和缓存，按商户授权范围配置访问控制、限流和监控。当前模式不支持真实登录、钱包、订单、结算、直播或 VR 数据。
