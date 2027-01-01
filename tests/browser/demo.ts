import { test as base, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { copyFile, cp, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'

export const test = base.extend<object, { demoDirectory: string }>({
  demoDirectory: [async ({}, provide) => {
    const sandbox = await mkdtemp(resolve('.next', 'browser-demo-'))
    try {
      await cp('.next/standalone', sandbox, { recursive: true })
      await cp('.next/static', resolve(sandbox, '.next/static'), { recursive: true })
      await cp('public', resolve(sandbox, 'public'), { recursive: true })
      await provide(sandbox)
    } finally {
      await rm(sandbox, { recursive: true, force: true, maxRetries: 3 })
    }
  }, { scope: 'worker', timeout: 90000 }],

  baseURL: async ({ demoDirectory }, provide, testInfo) => {
    const host = '127.0.0.1'
    const port = 3197 + testInfo.workerIndex
    const url = `http://${host}:${port}`
    const login = () => fetch(url + '/login', { method: 'HEAD', signal: AbortSignal.timeout(3000) }).catch(() => null)
    if (await login()) throw new Error(`Demo server port ${port} is already in use`)
    const database = 'data/routebridge.local.json'
    await copyFile(resolve('.next/standalone', database), resolve(demoDirectory, database))
    const server = spawn(process.execPath, [resolve(demoDirectory, 'server.js')], {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        HOSTNAME: host,
        PORT: String(port),
        ROUTEBRIDGE_SESSION_SECRET: randomBytes(32).toString('hex'),
        ROUTEBRIDGE_DATA_MODE: 'local',
        ROUTEBRIDGE_DEMO_TIME: '07:15',
        ROUTEBRIDGE_DEMO_PASSWORD: '',
      },
    })
    const stopped = once(server, 'exit')
    try {
      await expect.poll(async () => {
        if (server.exitCode !== null) throw new Error('Demo server exited during startup')
        return (await login())?.ok
      }, { timeout: 30000 }).toBe(true)
      await provide(url)
    } finally {
      server.kill()
      await stopped
    }
  },
})
