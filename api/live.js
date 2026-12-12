import { createServer } from 'node:http'
import { createDeployment } from '../server/deployment.js'
import { mountLive } from '../server/live.js'

const { livePage, authorized } = createDeployment(process.env)
const server = createServer((_, res) => res.writeHead(426).end())
mountLive(server, livePage, authorized)
export default server
