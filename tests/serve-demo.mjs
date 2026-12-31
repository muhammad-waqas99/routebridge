import { randomBytes } from 'node:crypto'
import { cp, mkdtemp } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const sandbox = await mkdtemp(resolve('.next', 'browser-demo-'))
await cp('.next/standalone', sandbox, { recursive: true })
await cp('.next/static', resolve(sandbox, '.next/static'), { recursive: true })
await cp('public', resolve(sandbox, 'public'), { recursive: true })

Object.assign(process.env, {
  HOSTNAME: '127.0.0.1',
  PORT: '3197',
  ROUTEBRIDGE_SESSION_SECRET: randomBytes(32).toString('hex'),
  ROUTEBRIDGE_DATA_MODE: 'local',
  ROUTEBRIDGE_DEMO_TIME: '07:15',
  ROUTEBRIDGE_DEMO_PASSWORD: '',
})

await import(pathToFileURL(resolve(sandbox, 'server.js')).href)
