import { createDeployment } from '../server/deployment.js'

export default createDeployment(process.env).handle
